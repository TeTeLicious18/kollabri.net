import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const window = {};
const ctx = { window, URL, Math, Number, String, Array, Object, Boolean };
runInNewContext(readFileSync(new URL("../../js/kollabri-growth.js", import.meta.url), "utf8"), ctx);

const {
  validatePortfolioItem,
  normalizePortfolioItems,
  calculateEstimatedCpm,
  annotateAndSortOffers,
  computeTrustSummary,
  formatStructuredBriefForContract
} = window.KollabriGrowth;

test("validates portfolio Media Kit items and rejects non-HTTPS or unsupported platforms", () => {
  const valid = validatePortfolioItem({
    title: "Cold-Brew 3-Hook UGC Pack",
    platform: "tiktok",
    format: "3x 30s UGC Clips",
    url: "https://www.tiktok.com/@maravale",
    viewsLabel: "4.1% CTR",
    isUgc: true
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.item.isUgc, true);
  assert.equal(valid.item.platform, "tiktok");

  const insecure = validatePortfolioItem({
    title: "Insecure Link",
    platform: "instagram",
    format: "Reel",
    url: "http://example.com/reel"
  });
  assert.equal(insecure.ok, false);

  const capped = normalizePortfolioItems(
    Array.from({ length: 8 }, (_, idx) => ({
      title: "Sample " + idx,
      platform: "instagram",
      format: "Reel",
      url: "https://www.instagram.com/p/" + idx
    }))
  );
  assert.equal(capped.length, 6);
});

test("calculates Estimated CPM accurately and flags Best Est. CPM when comparing offers", () => {
  // 1,800.00 RON (180000 minor) over 135,000 reach -> 13.33 RON (1333 minor) per 1K reach
  const cpm = calculateEstimatedCpm(
    180000,
    [
      { platform: "instagram", followers: 42000, reach30d: 135000 },
      { platform: "youtube", followers: 26000, reach30d: 94000 }
    ],
    "instagram"
  );
  assert.equal(cpm.cpmMinor, 1333);
  assert.equal(cpm.platform, "instagram");

  const sorted = annotateAndSortOffers(
    [
      {
        negotiationId: "n-tudor",
        status: "your_turn",
        creator: { name: "Tudor", channels: [{ platform: "instagram", reach30d: 110000 }] },
        offer: { totalMinor: 210000, spotCount: 1 }
      },
      {
        negotiationId: "n-elena",
        status: "your_turn",
        creator: { name: "Elena", channels: [{ platform: "instagram", reach30d: 160000 }] },
        offer: { totalMinor: 160000, spotCount: 1 }
      }
    ],
    { campaignPlatform: "instagram", sortBy: "cpm_asc" }
  );

  assert.equal(sorted[0].item.creator.name, "Elena");
  assert.equal(sorted[0].cpm.cpmMinor, 1000); // 10.00 RON / 1K reach
  assert.equal(sorted[0].isBestCpm, true);
  assert.equal(sorted[1].isBestCpm, false);

  assert.equal(calculateEstimatedCpm(180000, [
    { platform: "instagram", reach30d: 0 },
    { platform: "youtube", reach30d: 94000 }
  ], "instagram"), null);
});

test("computes verified trust badges from completed collaborations and reviews", () => {
  const trust = computeTrustSummary({
    role: "creator",
    completedCount: 3,
    offersUgc: true,
    reviews: [
      { rating: 5, onTime: true, comment: "Great hooks" },
      { rating: 5, onTime: true, comment: "Ahead of deadline" }
    ]
  });
  assert.equal(trust.averageRating, 5);
  assert.equal(trust.onTimeRatePct, 100);
  const badgeIds = Array.from(trust.badges, (b) => b.id);
  assert.deepEqual(badgeIds, ["verified_collab", "top_rated", "on_time", "ugc_ready"]);

  const withoutReviews = computeTrustSummary({ completedCount: 1 });
  assert.equal(withoutReviews.onTimeRatePct, null);
  assert.deepEqual(Array.from(withoutReviews.badges, (b) => b.id), ["verified_collab"]);
});

test("formats structured UGC & barter brief into Romanian B2B contract deliverables", () => {
  const text = formatStructuredBriefForContract({
    description: "3 clipuri verticale pentru campanii social ads.",
    deliveryMode: "ugc_only",
    compensationType: "barter_plus_fee",
    giftedProduct: "Cutie degustare Northstar",
    briefHook: "Deschidere cu sunetul cutiei cold-brew în primele 2 secunde.",
    briefDos: "Lumină naturală, format 9:16 4K.",
    briefDonts: "Fără muzică protejată de drepturi de autor.",
    briefMandatoryTags: "#ParteneriatPlatit @northstar"
  });
  assert.match(text, /Mod de livrare \(UGC\)/);
  assert.match(text, /Cutie degustare Northstar/);
  assert.match(text, /Cerințe obligatorii \(Do's\)/);
  assert.match(text, /Restricții \(Don'ts\)/);
});
