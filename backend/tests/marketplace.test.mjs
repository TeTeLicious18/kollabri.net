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

test("a brand can still negotiate a creator rate in chat before an agreement", async () => {
  const creator = await register("creator");
  const brand = await register("brand");
  const outsider = await register("brand");
  const rate = expectStatus(await post("/listings", creator, listing("Creator rate " + randomUUID(), {
    pricePerSpotMinor: 15000
  })), 201);
  const start = "/listings/" + rate.id + "/negotiations";
  const terms = { totalMinor: rate.totalMinor, spotCount: rate.spotCount };
  expectStatus(await post(start, creator, terms), 403);
  expectStatus(await post(start, brand, { ...terms, spotCount: 101 }), 400);

  const starts = await Promise.all([post(start, brand, terms), post(start, brand, terms)]);
  assert.deepEqual(starts.map((result) => result.status).sort(), [201, 409]);
  const first = starts.find((result) => result.status === 201).data;
  assert.equal(starts.find((result) => result.status === 409).data.negotiationId, first.id);
  assert.equal(first.currentOffer.totalMinor, 45000);
  assert.equal(first.currentOffer.spotCount, 3);
  assert.equal(first.currentOffer.isMine, true);
  assert.equal(first.canSendMessage, true);
  const path = "/negotiations/" + first.id;
  const decide = (offer) => path + "/offers/" + offer.id + "/decision";
  expectStatus(await call(path), 401);
  expectStatus(await call(path, { cookie: outsider }), 404);
  expectStatus(await post(path + "/messages", outsider, { text: "Not a participant" }), 404);
  assert.deepEqual(expectStatus(await call("/negotiations", { cookie: outsider }), 200), []);
  expectStatus(await post(decide(first.currentOffer), brand, { action: "accept" }), 403);

  const seen = expectStatus(await call(path, { cookie: creator }), 200);
  assert.equal(seen.partnerName, "Test brand");
  assert.equal(seen.currentOffer.isMine, false);
  expectStatus(await call("/listings/" + rate.id, {
    method: "PATCH", cookie: creator, body: { status: "closed" }
  }), 200);
  expectStatus(await post(start, outsider, terms), 409);

  const edited = expectStatus(await post(path + "/offers", brand, {
    totalMinor: 32001, spotCount: 2, replacesOfferId: first.currentOffer.id, note: "Could we do two spots?"
  }), 200);
  assert.equal(edited.currentOffer.isMine, true);
  assert.equal(edited.currentOffer.totalMinor, 32001);
  assert.equal(edited.currentOffer.spotCount, 2);
  expectStatus(await post(decide(first.currentOffer), creator, { action: "accept" }), 409);
  expectStatus(await post(decide(edited.currentOffer), brand, { action: "accept" }), 403);

  const counter = expectStatus(await post(path + "/offers", creator, {
    totalMinor: 41000, spotCount: 3, replacesOfferId: edited.currentOffer.id
  }), 200);
  assert.equal(counter.currentOffer.offerId, edited.currentOffer.id);
  assert.equal(counter.currentOffer.totalMinor, 41000);
  assert.equal(counter.currentOffer.spotCount, 3);
  const declined = expectStatus(await post(decide(counter.currentOffer), brand, { action: "decline" }), 200);
  assert.equal(declined.currentOffer, null);
  assert.equal(declined.entries.at(-1).kind, "declined");

  const revised = expectStatus(await post(path + "/offers", brand, { totalMinor: 33000, spotCount: 2 }), 200);
  const decisions = await Promise.all(Array.from({ length: 2 }, () =>
    post(decide(revised.currentOffer), creator, { action: "accept" })));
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

test("the campaign owner sees all its applicants and only acceptance unlocks messages", async () => {
  const brand = await register("brand");
  const outsider = await register("brand");
  const first = await register("creator");
  const second = await register("creator");
  const create = async () => expectStatus(await post("/listings", brand,
    listing("Campaign " + randomUUID(), { totalMinor: 45000 })), 201);
  const campaign = await create();
  const unrelated = await create();
  const start = (id, cookie, totalMinor, note) => post(`/listings/${id}/negotiations`, cookie,
    { totalMinor, spotCount: 3, note });
  const budgetApplication = expectStatus(await start(campaign.id, first, 45000), 201);
  const customApplication = expectStatus(await start(campaign.id, second, 52000, "Includes a second cut."), 201);
  const otherApplication = expectStatus(await start(unrelated.id, first, 60000), 201);
  const applications = `/listings/${campaign.id}/applications`;
  expectStatus(await call(applications), 401);
  expectStatus(await call(applications, { cookie: outsider }), 404);
  expectStatus(await call(applications, { cookie: first }), 403);
  assert.equal(budgetApplication.canSendMessage, false);

  const readApps = async () => expectStatus(await call(applications, { cookie: brand }), 200);
  const rows = await readApps();
  assert.equal(rows.length, 2);
  assert.ok(!rows.some((row) => row.id === otherApplication.id));
  assert.equal(rows.find((row) => row.id === budgetApplication.id).offer.totalMinor, 45000);
  assert.equal(rows.find((row) => row.id === customApplication.id).offer.totalMinor, 52000);
  assert.equal(rows.find((row) => row.id === customApplication.id).offer.note, "Includes a second cut.");
  assert.ok(rows.every((row) => row.status === "pending" && row.creatorName === "Test creator"));

  const thread = `/negotiations/${customApplication.id}`;
  const send = (cookie, path = thread) => post(path + "/messages", cookie, { text: "Let's discuss the brief." });
  expectStatus(await send(brand), 403);
  expectStatus(await send(second), 403);
  expectStatus(await send(outsider), 404);
  expectStatus(await post(thread + "/offers", brand, {
    totalMinor: 47000, spotCount: 3, replacesOfferId: customApplication.currentOffer.id
  }), 403);
  const updated = expectStatus(await post(thread + "/offers", second, {
    totalMinor: 51000, spotCount: 3, replacesOfferId: customApplication.currentOffer.id
  }), 200);
  const accept = (cookie, offer) => post(`${thread}/offers/${offer.id}/decision`, cookie, { action: "accept" });
  expectStatus(await accept(brand, customApplication.currentOffer), 409);
  expectStatus(await accept(second, updated.currentOffer), 403);
  expectStatus(await accept(outsider, updated.currentOffer), 404);
  const accepted = expectStatus(await accept(brand, updated.currentOffer), 200);
  assert.equal(accepted.canSendMessage, true);
  const after = await readApps();
  assert.equal(after.find((row) => row.id === budgetApplication.id).status, "pending");
  assert.equal(after.find((row) => row.id === customApplication.id).status, "accepted");
  assert.equal(after.find((row) => row.id === customApplication.id).offer.totalMinor, 51000);

  const inbox = expectStatus(await call("/negotiations", { cookie: second }), 200);
  assert.ok(inbox.some(({ id, status, isCampaignApplication }) =>
    id === customApplication.id && status === "agreed" && isCampaignApplication));
  expectStatus(await send(brand), 200);
  expectStatus(await send(second), 200);
  expectStatus(await send(brand, `/negotiations/${budgetApplication.id}`), 403);
});
