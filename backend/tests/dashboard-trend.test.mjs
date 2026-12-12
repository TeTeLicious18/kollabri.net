import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const window = {};
runInNewContext(readFileSync(new URL("../../js/dashboard-trend.js", import.meta.url), "utf8"), { window });
const { buildSeries } = window.KollabriDashboardTrend;

function observation(observedOn, views, linkClicks = null, hasLink = true) {
  return { observedOn, views, linkClicks, hasLink };
}

test("aligns posts by age and sums signed changes across comparable posts per creator", () => {
  const creators = [
    { id: "a", name: "A", posts: [
      { publishedOn: "2026-11-01", history: [
        observation("2026-11-01", 20), observation("2026-11-02", 22), observation("2026-11-03", 22),
        observation("2026-11-05", 90), observation("2026-11-06", 80)
      ] },
      { publishedOn: "2026-11-10", history: [
        observation("2026-11-10", 10), observation("2026-11-11", 15)
      ] }
    ] },
    { id: "b", name: "B", posts: [
      { publishedOn: "2026-11-23", history: [
        observation("2026-11-23", 49), observation("2026-11-24", 45),
        observation("2026-12-21", 75), observation("2026-12-22", 80), observation("2026-12-23", 90)
      ] }
    ] }
  ];
  const [a, b] = buildSeries(creators, "views");
  assert.equal(a.values.length, 30);
  assert.equal(a.values[0].value, null);
  assert.equal(a.values[1].value, 7);
  assert.equal(a.values[1].posts, 2);
  assert.equal(a.values[2].value, 0);
  assert.equal(a.values[3].value, null);
  assert.equal(a.values[4].value, null);
  assert.equal(a.values[5].value, -10);
  assert.equal(b.values[1].value, -4);
  assert.equal(b.values[29].value, 5);
});

test("does not treat unknown or non-applicable link clicks as zero", () => {
  const [line] = buildSeries([{ id: "a", name: "A", posts: [{ publishedOn: "2026-11-01", history: [
    observation("2026-11-01", 10, 0, false), observation("2026-11-02", 20, 2),
    observation("2026-11-03", 30, null), observation("2026-11-04", 40, 0),
    observation("2026-11-05", 50, 0), observation("2026-11-06", 60, 3)
  ] }] }], "linkClicks");
  assert.equal(line.values[1].value, null);
  assert.equal(line.values[2].value, null);
  assert.equal(line.values[3].value, null);
  assert.equal(line.values[4].value, 0);
  assert.equal(line.values[5].value, 3);
});

test("aligns the rolling period by calendar date and uses the preceding day as a baseline", () => {
  const [first, second] = buildSeries([
    { id: "a", name: "A", posts: [{ publishedOn: "2026-09-21", history: [
      observation("2026-11-14", 100), observation("2026-11-15", 110),
      observation("2026-12-14", 210), observation("2026-12-15", 220)
    ] }] },
    { id: "b", name: "B", posts: [{ publishedOn: "2026-11-16", history: [
      observation("2026-11-16", 20), observation("2026-11-17", 35)
    ] }] }
  ], "views", "2026-11-15");
  assert.equal(first.values[0].value, 10);
  assert.equal(first.values[29].value, null);
  assert.equal(second.values[1].value, null);
  assert.equal(second.values[2].value, 15);
});
