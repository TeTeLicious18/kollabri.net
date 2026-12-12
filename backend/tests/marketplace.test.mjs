import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

const origin = process.env.KOLLABRI_TEST_API;
assert.ok(origin, "Set KOLLABRI_TEST_API to the loopback API for a disposable PostgreSQL database.");
const url = new URL(origin);
assert.ok(url.protocol === "http:" && ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname)
  && !url.username && !url.password && !url.search && !url.hash, "These tests must only run on loopback.");
const base = url.href.replace(/\/$/, "");

async function call(path, { method = "GET", cookie, body } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(base + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error", signal: AbortSignal.timeout(15000)
  });
  const data = response.headers.get("Content-Type")?.includes("json") ? await response.json() : null;
  return { status: response.status, data, cookies: response.headers.getSetCookie() };
}

const post = (path, cookie, body) => call(path, { cookie, method: "POST", body });

function expectStatus(response, status) {
  assert.equal(response.status, status, response.data?.error || `Expected HTTP ${status}, got ${response.status}.`);
  return response.data;
}

async function register(role) {
  const response = await post("/auth/register", null, {
    role, displayName: "Test " + role, email: randomUUID() + "@example.invalid", password: randomUUID()
  });
  expectStatus(response, 200);
  const cookie = response.cookies.find((value) => value.startsWith("kollabri.auth="));
  assert.ok(cookie, "Registration did not create a session.");
  return cookie.split(";")[0];
}

function listing(title, extra) {
  return {
    title, description: "Marketplace integration test.", platform: "instagram", format: "Reel",
    currency: "RON", spotCount: 3, ...extra
  };
}

function dateIn(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

function brandListing(title, extra) {
  return listing(title, { startDate: dateIn(1), endDate: dateIn(7), ...extra });
}

test("social connections require a creator session and disabled providers do not start OAuth", async () => {
  const path = "/creators/me/connections";
  const [creator, brand] = await Promise.all([register("creator"), register("brand")]);
  expectStatus(await call(path), 401);
  expectStatus(await call(path, { cookie: brand }), 403);
  const data = expectStatus(await call(path, { cookie: creator }), 200);
  assert.deepEqual(data.items, ["instagram", "youtube", "tiktok"].map((platform) => ({
    platform, status: "unavailable", profileUrl: null, importedAt: null, metrics: null, hasConnection: false
  })));
  expectStatus(await post(`${path}/instagram/connect`, creator), 503);
  expectStatus(await post(`${path}/facebook/connect`, creator), 404);
});

test("public listing filters and publishing use role-specific prices", async () => {
  const creator = await register("creator");
  const brand = await register("brand");
  const keyword = randomUUID();
  const creatorData = listing("Creator " + keyword, { pricePerSpotMinor: 12345 });
  expectStatus(await post("/listings", null, creatorData), 401);
  expectStatus(await post("/listings", brand, creatorData), 400);
  expectStatus(await post("/listings", creator, { ...creatorData, spotCount: 0 }), 400);

  const rate = expectStatus(await post("/listings", creator, creatorData), 201);
  assert.equal(rate.totalMinor, 37035);
  assert.equal(rate.ownerRole, "creator");
  assert.equal(rate.ownerName, "Test creator");
  const brief = expectStatus(await post("/listings", brand, brandListing("Brand " + keyword, {
    totalMinor: 75001, currency: "EUR", spotCount: 2
  })), 201);
  assert.equal(brief.totalMinor, 75001);
  assert.equal(brief.ownerRole, "brand");

  const browse = expectStatus(await call("/listings?role=creator&currency=RON&q=" + keyword), 200);
  assert.deepEqual(browse.items.map(({ id, isMine }) => [id, isMine]), [[rate.id, false]]);
  expectStatus(await call("/listings?mine=true"), 401);
  expectStatus(await call("/listings/" + rate.id, { method: "PATCH", cookie: brand, body: { status: "closed" } }), 404);
  const closed = expectStatus(await call("/listings/" + rate.id, {
    method: "PATCH", cookie: creator, body: { status: "closed" }
  }), 200);
  assert.equal(closed.status, "closed");
  const publicAfter = expectStatus(await call("/listings?q=" + keyword), 200);
  assert.deepEqual(publicAfter.items.map((item) => item.id), [brief.id]);
  const owned = expectStatus(await call("/listings?mine=true&q=" + keyword, { cookie: creator }), 200);
  assert.deepEqual(owned.items.map(({ id, status }) => [id, status]), [[rate.id, "closed"]]);
  expectStatus(await call("/listings?mine=true&status=open"), 401);
  const openCreator = expectStatus(await call("/listings?mine=true&status=open&q=" + keyword, { cookie: creator }), 200);
  assert.deepEqual(openCreator.items, []);
  const openBrand = expectStatus(await call("/listings?mine=true&status=open&q=" + keyword, { cookie: brand }), 200);
  assert.deepEqual(openBrand.items.map(({ id }) => id), [brief.id]);
});

test("brand briefs require a valid period and the agreed collaboration keeps it", async () => {
  const brand = await register("brand");
  const creator = await register("creator");
  const title = "Dated brief " + randomUUID();
  const period = brandListing(title, { totalMinor: 50000 });
  expectStatus(await post("/listings", brand, listing(title, { totalMinor: 50000 })), 400);
  expectStatus(await post("/listings", brand, { ...period, startDate: dateIn(-1) }), 400);
  expectStatus(await post("/listings", brand, { ...period, endDate: dateIn(0) }), 400);
  expectStatus(await post("/listings", brand, { ...period, endDate: "2030-02-30" }), 400);
  expectStatus(await post("/listings", creator, listing(title, {
    pricePerSpotMinor: 10000, startDate: period.startDate, endDate: period.endDate
  })), 400);

  const brief = expectStatus(await post("/listings", brand, period), 201);
  const listingPath = "/listings/" + brief.id;
  const detail = expectStatus(await call(listingPath), 200);
  assert.deepEqual([detail.startDate, detail.endDate], [period.startDate, period.endDate]);
  const thread = expectStatus(await post(listingPath + "/negotiations", creator,
    { totalMinor: 50000, spotCount: 3 }), 201);
  assert.deepEqual([thread.listing.startDate, thread.listing.endDate], [period.startDate, period.endDate]);
  const path = "/negotiations/" + thread.id;
  const agreed = expectStatus(await post(path + "/offers/" + thread.currentOffer.id + "/decision",
    brand, { action: "accept" }), 200);
  assert.equal(agreed.collaboration.dueDate, period.endDate);
  expectStatus(await post(path + "/collaboration", brand,
    { action: "set_deadline", version: 0, dueDate: dateIn(14) }), 409);
  assert.equal(expectStatus(await call(path, { cookie: creator }), 200).collaboration.dueDate, period.endDate);
});

test("unread text messages are private and each participant can advance only their own read position", async () => {
  const brand = await register("brand");
  const creator = await register("creator");
  const outsider = await register("creator");
  const brief = expectStatus(await post("/listings", brand, brandListing("Unread demo " + randomUUID(),
    { totalMinor: 75000 })), 201);
  const thread = expectStatus(await post("/listings/" + brief.id + "/negotiations", creator,
    { totalMinor: 75000, spotCount: 3, note: "This is an offer, not a text message." }), 201);
  const path = "/negotiations/" + thread.id;
  const unread = async cookie => expectStatus(await call("/negotiations/unread", { cookie }), 200).count;
  const mark = (cookie, throughSequence) => post(path + "/read", cookie, { throughSequence });

  expectStatus(await call("/negotiations/unread"), 401);
  assert.equal(await unread(brand), 0);
  expectStatus(await post(`${path}/offers/${thread.currentOffer.id}/decision`, brand, { action: "accept" }), 200);
  assert.equal(await unread(creator), 0);
  const first = expectStatus(await post(path + "/messages", creator, { text: "First question" }), 200);
  const second = expectStatus(await post(path + "/messages", creator, { text: "Second question" }), 200);
  assert.equal(await unread(creator), 0);
  assert.equal(await unread(brand), 2);
  assert.equal(await unread(outsider), 0);
  expectStatus(await mark(outsider, first.revision), 404);
  expectStatus(await mark(brand, second.revision + 1), 400);
  const summaries = expectStatus(await call("/negotiations", { cookie: brand }), 200);
  assert.equal(summaries.find(summary => summary.id === thread.id).unreadCount, 2);

  assert.equal(expectStatus(await mark(brand, first.revision), 200).lastReadSequence, first.revision);
  assert.equal(await unread(brand), 1);
  const reply = expectStatus(await post(path + "/messages", brand, { text: "Here are the details" }), 200);
  await Promise.all([mark(brand, second.revision), mark(brand, first.revision)]).then(results => {
    results.forEach(result => expectStatus(result, 200));
  });
  assert.equal(expectStatus(await mark(brand, first.revision), 200).lastReadSequence, second.revision);
  assert.equal(await unread(brand), 0);
  assert.equal(await unread(creator), 1);
  assert.equal(expectStatus(await mark(creator, reply.revision), 200).lastReadSequence, reply.revision);
  assert.equal(await unread(creator), 0);
});

test("a creator applies at the posted budget, edits in chat, and only the recipient can decide", async () => {
  const creator = await register("creator");
  const brand = await register("brand");
  const outsider = await register("creator");
  const rate = expectStatus(await post("/listings", brand, brandListing("Campaign " + randomUUID(), {
    totalMinor: 45000
  })), 201);
  const start = "/listings/" + rate.id + "/negotiations";
  const terms = { totalMinor: rate.totalMinor, spotCount: rate.spotCount };
  expectStatus(await post(start, brand, terms), 403);
  expectStatus(await post(start, creator, { ...terms, spotCount: 101 }), 400);

  const starts = await Promise.all([post(start, creator, terms), post(start, creator, terms)]);
  assert.deepEqual(starts.map((result) => result.status).sort(), [201, 409]);
  const first = starts.find((result) => result.status === 201).data;
  assert.equal(starts.find((result) => result.status === 409).data.negotiationId, first.id);
  assert.equal(first.currentOffer.totalMinor, 45000);
  assert.equal(first.currentOffer.spotCount, 3);
  assert.equal(first.currentOffer.isMine, true);
  assert.deepEqual(first.fee, { rateBps: 500, feeMinor: 2250, brandTotalMinor: 47250, creatorNetMinor: 42750 });
  const path = "/negotiations/" + first.id;
  const decide = (offer) => path + "/offers/" + offer.id + "/decision";
  expectStatus(await call(path), 401);
  expectStatus(await call(path, { cookie: outsider }), 404);
  expectStatus(await post(path + "/messages", outsider, { text: "Not a participant" }), 404);
  assert.deepEqual(expectStatus(await call("/negotiations", { cookie: outsider }), 200), []);
  expectStatus(await post(decide(first.currentOffer), creator, { action: "accept" }), 403);

  const seen = expectStatus(await call(path, { cookie: brand }), 200);
  assert.equal(seen.partnerName, "Test creator");
  assert.equal(seen.currentOffer.isMine, false);
  expectStatus(await call("/listings/" + rate.id, {
    method: "PATCH", cookie: brand, body: { status: "closed" }
  }), 200);
  expectStatus(await post(start, outsider, terms), 409);

  const edited = expectStatus(await post(path + "/offers", creator, {
    totalMinor: 32001, spotCount: 2, replacesOfferId: first.currentOffer.id, note: "Could we do two spots?"
  }), 200);
  assert.equal(edited.currentOffer.isMine, true);
  assert.equal(edited.currentOffer.totalMinor, 32001);
  assert.equal(edited.currentOffer.spotCount, 2);
  expectStatus(await post(decide(first.currentOffer), brand, { action: "accept" }), 409);
  expectStatus(await post(decide(edited.currentOffer), creator, { action: "accept" }), 403);

  const counter = expectStatus(await post(path + "/offers", brand, {
    totalMinor: 41010, spotCount: 3, replacesOfferId: edited.currentOffer.id
  }), 200);
  assert.equal(counter.currentOffer.offerId, edited.currentOffer.id);
  assert.equal(counter.currentOffer.totalMinor, 41010);
  assert.equal(counter.currentOffer.spotCount, 3);
  assert.deepEqual(counter.fee, { rateBps: 500, feeMinor: 2051, brandTotalMinor: 43061, creatorNetMinor: 38959 });
  const declined = expectStatus(await post(decide(counter.currentOffer), creator, { action: "decline" }), 200);
  assert.equal(declined.currentOffer, null);
  assert.equal(declined.fee, null);
  assert.equal(declined.entries.at(-1).kind, "declined");

  const revised = expectStatus(await post(path + "/offers", creator, { totalMinor: 33000, spotCount: 2 }), 200);
  const decisions = await Promise.all(Array.from({ length: 2 }, () =>
    post(decide(revised.currentOffer), brand, { action: "accept" })));
  assert.deepEqual(decisions.map((result) => result.status).sort(), [200, 409]);
  const agreed = decisions.find((result) => result.status === 200).data;
  assert.equal(agreed.status, "agreed");
  assert.equal(agreed.agreement.id, revised.currentOffer.id);
  assert.equal(agreed.currentOffer, null);
  assert.deepEqual(agreed.fee, revised.fee);
  expectStatus(await post(path + "/offers", brand, terms), 409);

  for (let i = 0; i < 50; i++) {
    expectStatus(await post(path + "/messages", brand, { text: "Delivery detail " + i }), 200);
  }
  const recent = expectStatus(await call(path, { cookie: creator }), 200);
  assert.equal(recent.entries.length, 50);
  assert.equal(recent.entries.at(-1).text, "Delivery detail 49");
  assert.equal(recent.hasMore, true);
  assert.equal(recent.agreement.totalMinor, 33000);
  const older = expectStatus(await call(path + "?before=" + recent.entries[0].sequence, { cookie: creator }), 200);
  assert.equal(older.entries[0].id, first.currentOffer.id);
  assert.equal(older.entries.at(-1).kind, "accepted");
  assert.equal(older.hasMore, false);
});

test("accepted collaborations persist the deadline, revision, and approved delivery for both participants", async () => {
  const brand = await register("brand");
  const creator = await register("creator");
  const outsider = await register("brand");
  const rate = expectStatus(await post("/listings", creator, listing("Delivery " + randomUUID(),
    { pricePerSpotMinor: 10000 })), 201);
  const thread = expectStatus(await post("/listings/" + rate.id + "/negotiations", brand,
    { totalMinor: 30000, spotCount: 3 }), 201);
  assert.equal(thread.collaboration, null);
  const path = "/negotiations/" + thread.id;
  const update = (cookie, action, version, fields) => post(path + "/collaboration", cookie, { action, version, ...fields });
  const dueDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const first = "https://example.invalid/clip?review=1";
  const revised = "https://example.invalid/clip?review=2";
  expectStatus(await update(brand, "set_deadline", 0, { dueDate }), 409);
  const accepted = expectStatus(await post(path + "/offers/" + thread.currentOffer.id + "/decision",
    creator, { action: "accept" }), 200);
  assert.deepEqual(accepted.collaboration, {
    status: "in_progress", dueDate: null, deliveryUrl: null, revisionNote: null, version: 0,
    myReview: null, partnerReview: null
  });

  expectStatus(await update(null, "set_deadline", 0, { dueDate }), 401);
  expectStatus(await update(outsider, "set_deadline", 0, { dueDate }), 404);
  expectStatus(await update(creator, "set_deadline", 0, { dueDate }), 403);
  expectStatus(await update(brand, "submit", 0, { deliveryUrl: first }), 403);
  expectStatus(await update(brand, "approve", 0), 409);
  expectStatus(await update(brand, "set_deadline", 0, { dueDate: "2026-02-30" }), 400);
  assert.equal(expectStatus(await update(brand, "set_deadline", 0, { dueDate }), 200).collaboration.dueDate, dueDate);

  expectStatus(await update(creator, "submit", 0, { deliveryUrl: first }), 409);
  expectStatus(await update(creator, "submit", 1, { deliveryUrl: "http://example.invalid/clip" }), 400);
  expectStatus(await update(creator, "submit", 1, { deliveryUrl: "https://user:secret@example.invalid/clip" }), 400);
  assert.equal(expectStatus(await update(creator, "submit", 1, { deliveryUrl: first }), 200)
    .collaboration.status, "submitted");
  expectStatus(await update(creator, "approve", 2), 403);
  expectStatus(await update(brand, "request_revision", 2, { note: " " }), 400);
  const review = expectStatus(await update(brand, "request_revision", 2, { note: "  Shorten the intro. " }), 200);
  assert.equal(review.collaboration.status, "revision_requested");
  assert.equal(review.collaboration.revisionNote, "Shorten the intro.");
  assert.equal(review.collaboration.deliveryUrl, first);

  const submitted = expectStatus(await update(creator, "submit", 3, { deliveryUrl: revised }), 200);
  assert.equal(submitted.collaboration.revisionNote, null);
  const feedback = { rating: 5, onTime: true, comment: "Delivered the agreed revision." };
  expectStatus(await post(path + "/reviews", brand, feedback), 409);
  expectStatus(await update(brand, "approve", 3), 409);
  expectStatus(await update(brand, "approve", 4), 200);
  expectStatus(await update(creator, "submit", 5, { deliveryUrl: first }), 409);
  const reload = expectStatus(await call(path, { cookie: creator }), 200);
  assert.deepEqual(reload.collaboration, {
    status: "approved", dueDate, deliveryUrl: revised, revisionNote: null, version: 5,
    myReview: null, partnerReview: null
  });
  assert.deepEqual(reload.entries.slice(-5).map(({ kind }) => kind), [
    "collaboration_deadline_set", "collaboration_submitted", "collaboration_revision_requested",
    "collaboration_submitted", "collaboration_approved"
  ]);
  assert.equal(expectStatus(await call("/negotiations/unread", { cookie: creator }), 200).count, 0);
  const creatorProfile = expectStatus(await call("/creators/me", { cookie: creator }), 200);
  const publicReviewPath = `/reviews/creator/${creatorProfile.id}`;
  const withoutReviews = expectStatus(await call(publicReviewPath), 200);
  assert.equal(withoutReviews.completedCount, 1);
  assert.equal(withoutReviews.onTimeRatePct, null);
  expectStatus(await post(path + "/reviews", outsider, feedback), 404);
  const attempts = await Promise.all([post(path + "/reviews", brand, feedback), post(path + "/reviews", brand, feedback)]);
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [201, 409]);
  const after = expectStatus(await call(path, { cookie: creator }), 200).collaboration;
  assert.equal(after.myReview, null);
  assert.equal(after.partnerReview.comment, feedback.comment);
  const summary = expectStatus(await call(publicReviewPath), 200);
  assert.equal(summary.reviewCount, 1);
  assert.equal(summary.onTimeRatePct, 100);
});

test("brand reports include only the owner's campaigns and accepted collaborators", async () => {
  const brand = await register("brand");
  const otherBrand = await register("brand");
  const creator = await register("creator");
  const secondCreator = await register("creator");
  const thirdCreator = await register("creator");
  const create = async (cookie) => expectStatus(await post("/listings", cookie,
    brandListing("Reporting " + randomUUID(), { totalMinor: 45000 })), 201);
  const brief = await create(brand);
  const other = await create(brand);
  const terms = { totalMinor: brief.totalMinor, spotCount: brief.spotCount };
  const apply = async (id, cookie) => expectStatus(await post(`/listings/${id}/negotiations`, cookie, terms), 201);
  const accept = async (thread) => expectStatus(await post(
    `/negotiations/${thread.id}/offers/${thread.currentOffer.id}/decision`, brand, { action: "accept" }), 200);
  const first = await apply(brief.id, creator);
  const second = await apply(brief.id, secondCreator);
  const pending = await apply(brief.id, thirdCreator);
  const elsewhere = await apply(other.id, creator);
  await accept(first);
  await accept(second);
  await accept(elsewhere);

  const path = "/brand-dashboard/campaigns/" + brief.id;
  const save = (cookie, body) => call(path + "/posts", { method: "PUT", cookie, body });
  const now = Date.now();
  const day = (offset) => new Date(now + (offset - 61) * 86400000).toISOString().slice(0, 10);
  const metrics = { creatorId: first.id, postUrl: "https://example.invalid/coffee",
    views: 230, likes: null, shares: 0, hasLink: true, linkClicks: 0, publishedOn: day(0), observedOn: day(1) };
  expectStatus(await call(path), 401);
  expectStatus(await call(path, { cookie: creator }), 403);
  expectStatus(await call(path, { cookie: otherBrand }), 404);
  expectStatus(await save(creator, metrics), 403);
  expectStatus(await save(otherBrand, metrics), 404);
  expectStatus(await save(brand, { ...metrics, creatorId: pending.id }), 404);
  expectStatus(await save(brand, { ...metrics, creatorId: elsewhere.id }), 404);
  expectStatus(await save(brand, { ...metrics, hasLink: false }), 400);
  expectStatus(await save(brand, { ...metrics, views: -1 }), 400);
  expectStatus(await save(brand, { ...metrics, observedOn: day(-1) }), 400);
  expectStatus(await save(brand, { ...metrics, observedOn: day(62) }), 400);
  expectStatus(await save(brand, metrics), 204);
  expectStatus(await save(brand, { ...metrics, views: 260 }), 204);
  expectStatus(await save(brand, { ...metrics, observedOn: day(0), views: 140 }), 204);
  expectStatus(await save(brand, { ...metrics, publishedOn: day(-1) }), 409);
  expectStatus(await save(brand, { ...metrics, creatorId: second.id, postUrl: "https://example.invalid/story",
    hasLink: false, linkClicks: null }), 204);

  const report = expectStatus(await call(path, { cookie: brand }), 200);
  assert.equal(report.status, "open");
  assert.deepEqual(new Set(report.creators.map(({ id }) => id)), new Set([first.id, second.id]));
  const posts = report.creators.find(({ id }) => id === first.id).posts;
  assert.equal(posts.length, 1);
  assert.equal(posts[0].views, 260);
  assert.equal(posts[0].likes, null);
  assert.equal(posts[0].shares, 0);
  assert.equal(posts[0].linkClicks, 0);
  assert.equal(posts[0].observedOn, day(1));
  assert.deepEqual(posts[0].history.map(({ observedOn, views }) => [observedOn, views]),
    [[day(0), 140], [day(1), 260]]);
  assert.equal(report.creators.find(({ id }) => id === second.id).posts[0].linkClicks, null);

  expectStatus(await call("/listings/" + brief.id, {
    method: "PATCH", cookie: brand, body: { status: "closed" }
  }), 200);
  const closed = expectStatus(await call(path, { cookie: brand }), 200);
  assert.equal(closed.status, "closed");
  assert.equal(closed.creators.find(({ id }) => id === first.id).posts[0].views, 260);
  expectStatus(await save(brand, { ...metrics, observedOn: day(30), views: 1000 }), 204);
  expectStatus(await save(brand, { ...metrics, observedOn: day(29), views: 900 }), 204);
  const later = expectStatus(await call(path, { cookie: brand }), 200);
  const postMetrics = later.creators.find(({ id }) => id === first.id).posts[0];
  assert.equal(postMetrics.views, 1000);
  assert.equal(postMetrics.history.at(-1).observedOn, day(29));
  assert.equal(postMetrics.history.at(-1).views, 900);
  expectStatus(await save(brand, { ...metrics, observedOn: day(60), views: 1100 }), 204);
  const recent = expectStatus(await call(path, { cookie: brand }), 200);
  assert.equal(recent.creators.find(({ id }) => id === first.id).posts[0].history.at(-1).observedOn, day(60));
});

test("creator audience numbers stay private and appear before the owner accepts an offer", async () => {
  const brand = await register("brand");
  const otherBrand = await register("brand");
  const creator = await register("creator");
  const name = "Audience " + randomUUID();
  const profile = { displayName: name, instagramHandle: "@teststudio", youTubeHandle: "@testchannel",
    niches: ["Fashion"], ageGroups: ["25–34"], channelMetrics: [
      { platform: "instagram", followers: 41000, reach30d: 0 },
      { platform: "youtube", followers: 3000, reach30d: null }
    ] };
  const save = (body) => call("/creators/me", { method: "PUT", cookie: creator, body });
  for (const invalid of [
    [{ platform: "instagram", followers: -1 }],
    [{ platform: "tiktok", reach30d: 100 }],
    [profile.channelMetrics[0], profile.channelMetrics[0]],
    [null]
  ]) expectStatus(await save({ ...profile, channelMetrics: invalid }), 400);
  expectStatus(await save(profile), 200);
  const mine = expectStatus(await call("/creators/me", { cookie: creator }), 200);
  assert.deepEqual(mine.channelMetrics.map(({ platform, followers, reach30d }) => [platform, followers, reach30d]),
    [["instagram", 41000, 0], ["youtube", 3000, null]]);
  assert.match(mine.channelMetrics[0].reportedOn, /^\d{4}-\d{2}-\d{2}$/);
  const publicProfile = expectStatus(await call("/creators"), 200).find((item) => item.displayName === name);
  assert.ok(publicProfile);
  assert.equal(Object.hasOwn(publicProfile, "channelMetrics"), false);

  const brief = expectStatus(await post("/listings", brand, brandListing(name, { totalMinor: 50000 })), 201);
  const negotiation = expectStatus(await post(`/listings/${brief.id}/negotiations`, creator,
    { totalMinor: 46000, spotCount: 2, note: "A short demo note" }), 201);
  const path = `/brand-dashboard/campaigns/${brief.id}/offers`;
  expectStatus(await call(path), 401);
  expectStatus(await call(path, { cookie: creator }), 403);
  expectStatus(await call(path, { cookie: otherBrand }), 404);
  expectStatus(await call(path + "?offset=-1", { cookie: brand }), 400);
  const result = expectStatus(await call(path + "?view=your_turn", { cookie: brand }), 200);
  assert.equal(result.currency, "RON");
  assert.equal(result.hasMore, false);
  assert.deepEqual(result.items.map(({ negotiationId, status, offer }) => [negotiationId, status, offer]), [
    [negotiation.id, "your_turn", { totalMinor: 46000, spotCount: 2, note: "A short demo note" }]
  ]);
  const applicant = result.items[0].creator;
  assert.deepEqual(applicant.niches, ["Fashion"]);
  assert.deepEqual(applicant.ageGroups, ["25–34"]);
  assert.deepEqual(applicant.channels[0], { platform: "instagram", handle: "@teststudio",
    followers: 41000, reach30d: 0, reportedOn: mine.channelMetrics[0].reportedOn });
  assert.equal(applicant.channels[1].reach30d, null);
  assert.equal(Object.hasOwn(applicant, "email"), false);
  assert.equal(Object.hasOwn(applicant, "userId"), false);

  const thread = `/negotiations/${negotiation.id}`;
  const counter = expectStatus(await post(thread + "/offers", brand, {
    totalMinor: 43000, spotCount: 2, replacesOfferId: negotiation.currentOffer.id
  }), 200);
  assert.deepEqual(expectStatus(await call(path + "?view=your_turn", { cookie: brand }), 200).items, []);
  const waiting = expectStatus(await call(path, { cookie: brand }), 200).items[0];
  assert.equal(waiting.status, "waiting");
  assert.equal(waiting.offer.totalMinor, 43000);
  expectStatus(await post(`${thread}/offers/${counter.currentOffer.id}/decision`, creator, { action: "accept" }), 200);
  expectStatus(await save({ ...profile, channelMetrics: [] }), 200);
  const updated = expectStatus(await call(path, { cookie: brand }), 200).items[0];
  assert.equal(updated.status, "agreed");
  assert.equal(updated.creator.channels[0].followers, null);
  assert.equal(updated.creator.channels[0].reportedOn, null);
});

test("shortlisting and inviting do not reveal audience data until the creator makes an offer", async () => {
  const [brand, otherBrand, creator] = await Promise.all([register("brand"), register("brand"), register("creator")]);
  const profile = expectStatus(await call("/creators/me", { cookie: creator }), 200);
  const creatorId = profile.id;
  expectStatus(await call("/creators/me", {
    method: "PUT", cookie: creator, body: { instagramHandle: "@teststudio", channelMetrics: [
      { platform: "instagram", followers: 20000, reach30d: 31000 }
    ], portfolioItems: [{ title: "Demo clip", platform: "instagram", format: "Reel", url: "https://example.invalid/clip" }] }
  }), 200);
  const publicProfile = expectStatus(await call(`/creators/${creatorId}`), 200);
  assert.equal(publicProfile.portfolioItems[0].title, "Demo clip");
  assert.equal(Object.hasOwn(publicProfile, "channelMetrics"), false);

  const brief = expectStatus(await post("/listings", brand, brandListing("Shortlist " + randomUUID(), {
    totalMinor: 0, deliveryMode: "ugc_only", compensationType: "barter", giftedProduct: "Demo sample",
    productValueMinor: 5200, briefHook: "Show the fictional sample", usageRights: "organic_30d"
  })), 201);
  assert.equal(brief.deliveryMode, "ugc_only");
  const shortlist = `/shortlists?campaignId=${brief.id}`;
  const offers = `/brand-dashboard/campaigns/${brief.id}/offers`;
  expectStatus(await post("/shortlists", otherBrand, { creatorId, campaignId: brief.id }), 400);
  expectStatus(await call(shortlist, { cookie: otherBrand }), 404);
  expectStatus(await post("/shortlists", brand, { creatorId }), 201);
  expectStatus(await post("/shortlists", brand, { creatorId, campaignId: brief.id }), 201);
  expectStatus(await call(`/shortlists/${creatorId}`, { method: "DELETE", cookie: creator }), 403);
  expectStatus(await call(`/shortlists/${creatorId}`, { method: "DELETE", cookie: brand }), 204);
  const saved = async (path) => expectStatus(await call(path, { cookie: brand }), 200).items;
  assert.deepEqual((await saved(shortlist)).map(({ campaignId }) => campaignId), [brief.id]);
  assert.equal((await saved(shortlist))[0].creator.channels[0].reach30d, null);

  const invite = `/listings/${brief.id}/invite`;
  expectStatus(await post(invite, otherBrand, { creatorId }), 404);
  const invited = expectStatus(await post(invite, brand, { creatorId }), 201);
  assert.equal(invited.currentOffer.totalMinor, 0);
  assert.equal(invited.listing.briefHook, brief.briefHook);
  assert.equal(expectStatus(await post(invite, brand, { creatorId }), 409).negotiationId, invited.id);
  const thread = `/negotiations/${invited.id}`;
  assert.equal(expectStatus(await call(thread, { cookie: creator }), 200).currentOffer.isMine, false);
  assert.equal((await saved(offers))[0].creator.channels[0].reach30d, null);
  assert.equal((await saved(shortlist))[0].creator.channels[0].reach30d, null);

  expectStatus(await post(thread + "/offers", creator, {
    totalMinor: 0, spotCount: 2, replacesOfferId: invited.currentOffer.id
  }), 200);
  assert.equal((await saved(offers))[0].creator.channels[0].reach30d, 31000);
  assert.equal((await saved(shortlist))[0].creator.channels[0].followers, 20000);
  assert.equal((await saved("/shortlists"))[0].creator.channels[0].reach30d, null);
});
