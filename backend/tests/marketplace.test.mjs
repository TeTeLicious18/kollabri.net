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
  const brief = expectStatus(await post("/listings", brand, listing("Brand " + keyword, {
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

test("unread text messages are private and each participant can advance only their own read position", async () => {
  const brand = await register("brand");
  const creator = await register("creator");
  const outsider = await register("creator");
  const brief = expectStatus(await post("/listings", brand, listing("Unread demo " + randomUUID(),
    { totalMinor: 75000 })), 201);
  const thread = expectStatus(await post("/listings/" + brief.id + "/negotiations", creator,
    { totalMinor: 75000, spotCount: 3, note: "This is an offer, not a text message." }), 201);
  const path = "/negotiations/" + thread.id;
  const unread = async cookie => expectStatus(await call("/negotiations/unread", { cookie }), 200).count;
  const mark = (cookie, throughSequence) => post(path + "/read", cookie, { throughSequence });

  expectStatus(await call("/negotiations/unread"), 401);
  assert.equal(await unread(brand), 0);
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
  const rate = expectStatus(await post("/listings", brand, listing("Campaign " + randomUUID(), {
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
    totalMinor: 41000, spotCount: 3, replacesOfferId: edited.currentOffer.id
  }), 200);
  assert.equal(counter.currentOffer.offerId, edited.currentOffer.id);
  assert.equal(counter.currentOffer.totalMinor, 41000);
  assert.equal(counter.currentOffer.spotCount, 3);
  const declined = expectStatus(await post(decide(counter.currentOffer), creator, { action: "decline" }), 200);
  assert.equal(declined.currentOffer, null);
  assert.equal(declined.entries.at(-1).kind, "declined");

  const revised = expectStatus(await post(path + "/offers", creator, { totalMinor: 33000, spotCount: 2 }), 200);
  const decisions = await Promise.all(Array.from({ length: 2 }, () =>
    post(decide(revised.currentOffer), brand, { action: "accept" })));
  assert.deepEqual(decisions.map((result) => result.status).sort(), [200, 409]);
  const agreed = decisions.find((result) => result.status === 200).data;
  assert.equal(agreed.status, "agreed");
  assert.equal(agreed.agreement.id, revised.currentOffer.id);
  assert.equal(agreed.currentOffer, null);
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

test("brand reports include only the owner's campaigns and accepted collaborators", async () => {
  const brand = await register("brand");
  const otherBrand = await register("brand");
  const creator = await register("creator");
  const secondCreator = await register("creator");
  const thirdCreator = await register("creator");
  const create = async (cookie) => expectStatus(await post("/listings", cookie,
    listing("Reporting " + randomUUID(), { totalMinor: 45000 })), 201);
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
