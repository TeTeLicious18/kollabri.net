import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const storage = new Map();
const sessionStorage = {
  setItem: (k, v) => storage.set(k, String(v)),
  getItem: (k) => (storage.has(k) ? storage.get(k) : null)
};
const document = {
  createElement() {
    let text = "";
    return {
      set textContent(v) { text = String(v ?? ""); },
      get innerHTML() {
        return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      }
    };
  }
};
const window = {};
const ctx = { window, document, sessionStorage, URL, Date, Math, Number, String, Array, Object, Boolean };
runInNewContext(readFileSync(new URL("../../js/profiles-data.js", import.meta.url), "utf8"), ctx);
runInNewContext(readFileSync(new URL("../../js/profile-matching.js", import.meta.url), "utf8"), ctx);

const {
  normalizeCreatorRecord,
  normalizeBrandRecord,
  suggestBrandsForCreator,
  suggestCreatorsForBrand,
  saveCreatorDraft,
  loadCreatorDraft,
  saveBrandDraft,
  loadBrandDraft
} = window.KollabriMatching;

const sampleBrands = window.KollabriProfiles.BRANDS.map((b) => normalizeBrandRecord(b, true));
const sampleCreators = window.KollabriProfiles.CREATORS.map((c) => normalizeCreatorRecord(c, true));

test("returns empty state when creator or brand has selected no settings yet", () => {
  const emptyCreator = suggestBrandsForCreator({ displayName: "New Creator" }, sampleBrands, 6);
  assert.equal(emptyCreator.hasCriteria, false);
  assert.equal(emptyCreator.items.length, 0);

  const emptyBrand = suggestCreatorsForBrand({ companyName: "New Brand" }, sampleCreators, 6);
  assert.equal(emptyBrand.hasCriteria, false);
  assert.equal(emptyBrand.items.length, 0);
});

test("ranks gaming and tech brands first for a creator choosing Gaming, Tech & Gadgets, and YouTube", () => {
  const res = suggestBrandsForCreator(
    {
      displayName: "Alex Streamer",
      youTubeHandle: "@alexstreams",
      tikTokHandle: "@alexstreams",
      niches: ["Gaming", "Technology"],
      promoteCategories: ["Gaming & Esports", "Tech & Gadgets"],
      channelMetrics: [{ platform: "youtube", followers: 120000, reach30d: 350000 }]
    },
    sampleBrands,
    5
  );
  assert.equal(res.hasCriteria, true);
  assert.ok(res.items.length >= 2);
  const topIds = res.items.slice(0, 2).map((x) => x.brand.id);
  assert.ok(topIds.includes("arcadia-gaming"));
  assert.ok(topIds.includes("velotech-gear"));
});

test("ranks skincare and lifestyle creators first for a Beauty & Cosmetics brand on Instagram", () => {
  const res = suggestCreatorsForBrand(
    {
      companyName: "Aura Glow",
      industry: "Beauty & Cosmetics",
      targetPlatforms: ["instagram", "tiktok"],
      targetTiers: ["Macro (250K–1M)"],
      partnerNiches: ["Beauty & Skincare", "Fashion & Style"]
    },
    sampleCreators,
    5
  );
  assert.equal(res.hasCriteria, true);
  assert.ok(res.items.length >= 1);
  assert.equal(res.items[0].creator.id, "maria-popescu");
  assert.equal(res.items[0].fitLabel, "Top match");
});

test("persists creator and brand drafts in sessionStorage for public profile preview", () => {
  saveCreatorDraft({ id: "c-1", displayName: "Mara", niches: ["Travel"] });
  assert.deepEqual(JSON.parse(JSON.stringify(loadCreatorDraft())), { id: "c-1", displayName: "Mara", niches: ["Travel"] });

  saveBrandDraft({ id: "b-1", companyName: "Northstar", industry: "Food & Beverage" });
  assert.deepEqual(JSON.parse(JSON.stringify(loadBrandDraft())), { id: "b-1", companyName: "Northstar", industry: "Food & Beverage" });
});
