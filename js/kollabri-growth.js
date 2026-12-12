/* Shared helpers for Portfolio Media Kit, Shortlists & Est. CPM, Verified Reviews & Trust Badges, and UGC / Barter / Structured Briefs. */
(function (root) {
  "use strict";

  var SUPPORTED_PLATFORMS = ["instagram", "youtube", "tiktok", "facebook"];

  var DELIVERY_MODES = {
    creator_post: "Creator post",
    ugc_only: "UGC only",
    hybrid: "Post + UGC pack"
  };

  var DELIVERY_MODE_DESCRIPTIONS = {
    creator_post: "Published on the creator's own channel",
    ugc_only: "Delivered to the brand for brand channels/ads — no post on creator's feed",
    hybrid: "Published on creator's channel + raw/clean UGC assets for the brand"
  };

  var COMPENSATION_TYPES = {
    paid: "Paid fee",
    barter_plus_fee: "Product + Fee",
    barter: "Barter / Gifted"
  };

  var USAGE_RIGHTS_LABELS = {
    none: "Creator post / internal review only",
    organic_30d: "30 days organic brand repost",
    organic_90d: "90 days organic brand repost",
    paid_ads_90d: "90 days organic + paid ads usage"
  };

  function isValidHttpsUrl(value) {
    var trimmed = String(value || "").trim();
    if (!trimmed || trimmed.length > 500) return false;
    try {
      var parsed = new URL(trimmed);
      return parsed.protocol === "https:" && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
    } catch (err) {
      return false;
    }
  }

  function validatePortfolioItem(raw) {
    if (!raw || typeof raw !== "object") {
      return { ok: false, error: "Invalid portfolio item." };
    }
    var title = String(raw.title || "").trim();
    var platform = String(raw.platform || "instagram").trim().toLowerCase();
    var format = String(raw.format || "").trim();
    var url = String(raw.url || "").trim();
    var viewsLabel = String(raw.viewsLabel || "").trim();
    var isUgc = Boolean(raw.isUgc);

    if (!title || title.length > 90) {
      return { ok: false, error: "Enter a sample title (up to 90 characters)." };
    }
    if (SUPPORTED_PLATFORMS.indexOf(platform) === -1) {
      return { ok: false, error: "Choose a supported platform (Instagram, YouTube, TikTok, or Facebook)." };
    }
    if (!format || format.length > 60) {
      return { ok: false, error: "Enter the content format (e.g. 45s Reel, TikTok UGC, 60s Integration)." };
    }
    if (!isValidHttpsUrl(url)) {
      return { ok: false, error: "Enter a valid HTTPS link to the sample video or post." };
    }
    if (viewsLabel.length > 40) {
      return { ok: false, error: "Views / result note must be 40 characters or fewer." };
    }

    return {
      ok: true,
      item: {
        id: String(raw.id || ("pf-" + Math.random().toString(36).slice(2, 10))),
        title: title,
        platform: platform,
        format: format,
        url: url,
        viewsLabel: viewsLabel || null,
        isUgc: isUgc
      }
    };
  }

  function normalizePortfolioItems(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    for (var i = 0; i < list.length && out.length < 6; i++) {
      var checked = validatePortfolioItem(list[i]);
      if (checked.ok) out.push(checked.item);
    }
    return out;
  }

  function pickReachChannel(channels, preferredPlatform) {
    if (!Array.isArray(channels) || !channels.length) return null;
    if (preferredPlatform) {
      for (var i = 0; i < channels.length; i++) {
        var ch = channels[i];
        if (ch && ch.platform === preferredPlatform && Number.isFinite(ch.reach30d) && ch.reach30d > 0) {
          return ch;
        }
      }
    }
    var best = null;
    for (var j = 0; j < channels.length; j++) {
      var candidate = channels[j];
      if (candidate && Number.isFinite(candidate.reach30d) && candidate.reach30d > 0) {
        if (!best || candidate.reach30d > best.reach30d) {
          best = candidate;
        }
      }
    }
    return best;
  }

  function calculateEstimatedCpm(totalMinor, channels, preferredPlatform, productValueMinor) {
    var effectiveMinor = Number(totalMinor);
    var usesBarterValue = false;
    if ((!Number.isFinite(effectiveMinor) || effectiveMinor <= 0) && Number.isFinite(productValueMinor) && productValueMinor > 0) {
      effectiveMinor = Number(productValueMinor);
      usesBarterValue = true;
    }
    if (!Number.isFinite(effectiveMinor) || effectiveMinor <= 0) return null;

    var channel = pickReachChannel(channels, preferredPlatform);
    if (!channel || !channel.reach30d || channel.reach30d <= 0) return null;

    var cpmMinor = Math.round((effectiveMinor * 1000) / channel.reach30d);
    return {
      cpmMinor: Math.max(1, cpmMinor),
      platform: channel.platform,
      reach30d: channel.reach30d,
      followers: channel.followers ?? null,
      usesBarterValue: usesBarterValue
    };
  }

  function bestReportedReach(channels) {
    var ch = pickReachChannel(channels, null);
    return ch ? ch.reach30d : 0;
  }

  function annotateAndSortOffers(items, options) {
    var opts = options || {};
    var preferredPlatform = opts.campaignPlatform || "";
    var sortBy = opts.sortBy || "default";
    var productValueMinor = opts.productValueMinor || 0;

    var annotated = (items || []).map(function (entry, index) {
      var channels = (entry.creator && entry.creator.channels) || [];
      var totalMinor = entry.offer ? entry.offer.totalMinor : null;
      var cpm = totalMinor !== null ? calculateEstimatedCpm(totalMinor, channels, preferredPlatform, productValueMinor) : null;
      return {
        originalIndex: index,
        item: entry,
        cpm: cpm,
        bestReach30d: bestReportedReach(channels),
        isBestCpm: false
      };
    });

    var withCpm = annotated.filter(function (a) { return a.cpm && a.cpm.cpmMinor > 0; });
    if (withCpm.length >= 2) {
      var minCpm = Math.min.apply(null, withCpm.map(function (a) { return a.cpm.cpmMinor; }));
      annotated.forEach(function (a) {
        if (a.cpm && a.cpm.cpmMinor === minCpm) {
          a.isBestCpm = true;
        }
      });
    }

    annotated.sort(function (a, b) {
      if (sortBy === "cpm_asc") {
        var ac = a.cpm ? a.cpm.cpmMinor : Number.POSITIVE_INFINITY;
        var bc = b.cpm ? b.cpm.cpmMinor : Number.POSITIVE_INFINITY;
        if (ac !== bc) return ac - bc;
        return b.bestReach30d - a.bestReach30d;
      }
      if (sortBy === "reach_desc") {
        if (b.bestReach30d !== a.bestReach30d) return b.bestReach30d - a.bestReach30d;
        return a.originalIndex - b.originalIndex;
      }
      if (sortBy === "price_asc") {
        var ap = a.item.offer ? a.item.offer.totalMinor : Number.POSITIVE_INFINITY;
        var bp = b.item.offer ? b.item.offer.totalMinor : Number.POSITIVE_INFINITY;
        if (ap !== bp) return ap - bp;
        return a.originalIndex - b.originalIndex;
      }
      return a.originalIndex - b.originalIndex;
    });

    return annotated;
  }

  function computeTrustSummary(input) {
    var data = input || {};
    var role = data.role === "brand" ? "brand" : "creator";
    var reviews = Array.isArray(data.reviews) ? data.reviews : [];
    var completedCount = Math.max(Number(data.completedCount || 0), reviews.length);
    var reviewCount = reviews.length;
    var avgRating = null;
    var onTimeCount = Number.isFinite(data.onTimeCount) ? Number(data.onTimeCount) : 0;

    if (reviewCount > 0) {
      var sum = 0;
      var reviewOnTime = 0;
      for (var i = 0; i < reviews.length; i++) {
        sum += Number(reviews[i].rating || 0);
        if (reviews[i].onTime !== false) reviewOnTime++;
      }
      avgRating = Math.round((sum / reviewCount) * 10) / 10;
      if (!Number.isFinite(data.onTimeCount)) {
        onTimeCount = reviewOnTime;
      }
    }

    var onTimeDenominator = Number.isFinite(data.onTimeCount) ? completedCount : (reviewCount > 0 ? reviewCount : completedCount);
    var effectiveOnTime = Number.isFinite(data.onTimeCount) ? onTimeCount : (reviewCount > 0 ? onTimeCount : completedCount);
    var onTimeRatePct = onTimeDenominator > 0
      ? Math.min(100, Math.round((Math.min(onTimeDenominator, effectiveOnTime) / onTimeDenominator) * 100))
      : null;

    var badges = [];
    if (completedCount >= 1) {
      badges.push({
        id: "verified_collab",
        label: completedCount + (completedCount === 1 ? " Verified Collab" : " Verified Collabs"),
        tone: "blue"
      });
    }
    if (reviewCount >= 1 && avgRating !== null && avgRating >= 4.7) {
      badges.push({
        id: "top_rated",
        label: (reviewCount >= 2 ? "Top Rated · " : "Rated ") + avgRating.toFixed(1) + "★",
        tone: "violet"
      });
    }
    if (completedCount >= 1 && onTimeRatePct !== null && onTimeRatePct >= 90) {
      badges.push({
        id: "on_time",
        label: role === "brand" ? onTimeRatePct + "% On-Time Review" : onTimeRatePct + "% On-Time Delivery",
        tone: "emerald"
      });
    }
    if (role === "creator" && data.offersUgc) {
      badges.push({
        id: "ugc_ready",
        label: "UGC Ready",
        tone: "cyan"
      });
    }
    if (role === "brand" && Number(data.activeBriefsCount || 0) > 0) {
      var n = Number(data.activeBriefsCount);
      badges.push({
        id: "active_briefs",
        label: n + " Active " + (n === 1 ? "Brief" : "Briefs"),
        tone: "cyan"
      });
    }

    return {
      completedCount: completedCount,
      reviewCount: reviewCount,
      averageRating: avgRating,
      onTimeRatePct: onTimeRatePct,
      offersUgc: Boolean(data.offersUgc),
      badges: badges,
      reviews: reviews
    };
  }

  function formatStars(rating) {
    var r = Math.max(0, Math.min(5, Math.round(Number(rating || 0))));
    return "★★★★★".slice(0, r) + "☆☆☆☆☆".slice(0, 5 - r);
  }

  function hasStructuredBrief(listing) {
    if (!listing) return false;
    return Boolean(
      (listing.briefHook && listing.briefHook.trim()) ||
      (listing.briefDos && listing.briefDos.trim()) ||
      (listing.briefDonts && listing.briefDonts.trim()) ||
      (listing.briefMandatoryTags && listing.briefMandatoryTags.trim()) ||
      (listing.giftedProduct && listing.giftedProduct.trim()) ||
      (listing.deliveryMode && listing.deliveryMode !== "creator_post") ||
      (listing.compensationType && listing.compensationType !== "paid") ||
      (listing.usageRights && listing.usageRights !== "none")
    );
  }

  function formatStructuredBriefForContract(listing) {
    if (!listing) return "";
    var lines = [];
    var baseDesc = String(listing.description || "").trim();
    if (baseDesc) lines.push(baseDesc);

    if (listing.deliveryMode === "ugc_only") {
      lines.push("Mod de livrare (UGC): Materialele foto/video se predau exclusiv Beneficiarului (fără obligația publicării pe conturile sociale ale Prestatorului).");
    } else if (listing.deliveryMode === "hybrid") {
      lines.push("Mod de livrare (Hibrid — Postare + Pachet UGC): Prestatorul publică materialul pe canalul său și predă Beneficiarului fișierele UGC curate convenite.");
    } else {
      lines.push("Mod de livrare: Publicare pe canalul Prestatorului conform platformei și formatului agreat.");
    }

    if (listing.compensationType === "barter" && listing.giftedProduct) {
      lines.push("Produs oferit în regim barter de Beneficiar: " + listing.giftedProduct.trim() + ".");
    } else if (listing.compensationType === "barter_plus_fee" && listing.giftedProduct) {
      lines.push("Produs inclus suplimentar pe lângă onorariu: " + listing.giftedProduct.trim() + ".");
    }

    if (listing.briefHook && listing.briefHook.trim()) {
      lines.push("Unghi creativ / mesaj cheie: " + listing.briefHook.trim());
    }
    if (listing.briefDos && listing.briefDos.trim()) {
      lines.push("Cerințe obligatorii (Do's): " + listing.briefDos.trim());
    }
    if (listing.briefDonts && listing.briefDonts.trim()) {
      lines.push("Restricții (Don'ts): " + listing.briefDonts.trim());
    }
    if (listing.briefMandatoryTags && listing.briefMandatoryTags.trim()) {
      lines.push("Tag-uri și marcaje obligatorii: " + listing.briefMandatoryTags.trim());
    }

    return lines.join("\n\n").slice(0, 1600);
  }

  // Shortlist client state for signed-in brands (backed by /api/shortlists with local fallback)
  var shortlistCache = null;

  async function fetchShortlists(campaignId) {
    var qs = campaignId ? "?campaignId=" + encodeURIComponent(campaignId) : "";
    var res = await fetch("/api/shortlists" + qs, { credentials: "include", cache: "no-store" });
    if (!res.ok) {
      var err = new Error("Could not load shortlist.");
      err.status = res.status;
      throw err;
    }
    var data = await res.json();
    if (!campaignId) {
      shortlistCache = Array.isArray(data.items) ? data.items : [];
    }
    return Array.isArray(data.items) ? data.items : [];
  }

  async function addShortlist(payload) {
    var res = await fetch("/api/shortlists", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    var data = res.headers.get("Content-Type")?.includes("json") ? await res.json() : null;
    if (!res.ok) {
      var err = new Error((data && data.error) || "Could not save creator to shortlist.");
      err.status = res.status;
      throw err;
    }
    shortlistCache = null;
    return data;
  }

  async function removeShortlist(creatorId, campaignId) {
    var qs = campaignId ? "?campaignId=" + encodeURIComponent(campaignId) : "";
    var res = await fetch("/api/shortlists/" + encodeURIComponent(creatorId) + qs, {
      method: "DELETE",
      credentials: "include"
    });
    if (!res.ok && res.status !== 204) {
      var data = res.headers.get("Content-Type")?.includes("json") ? await res.json() : null;
      var err = new Error((data && data.error) || "Could not remove creator from shortlist.");
      err.status = res.status;
      throw err;
    }
    shortlistCache = null;
    return true;
  }

  root.KollabriGrowth = {
    SUPPORTED_PLATFORMS: SUPPORTED_PLATFORMS,
    DELIVERY_MODES: DELIVERY_MODES,
    DELIVERY_MODE_DESCRIPTIONS: DELIVERY_MODE_DESCRIPTIONS,
    COMPENSATION_TYPES: COMPENSATION_TYPES,
    USAGE_RIGHTS_LABELS: USAGE_RIGHTS_LABELS,
    isValidHttpsUrl: isValidHttpsUrl,
    validatePortfolioItem: validatePortfolioItem,
    normalizePortfolioItems: normalizePortfolioItems,
    calculateEstimatedCpm: calculateEstimatedCpm,
    bestReportedReach: bestReportedReach,
    annotateAndSortOffers: annotateAndSortOffers,
    computeTrustSummary: computeTrustSummary,
    formatStars: formatStars,
    hasStructuredBrief: hasStructuredBrief,
    formatStructuredBriefForContract: formatStructuredBriefForContract,
    fetchShortlists: fetchShortlists,
    addShortlist: addShortlist,
    removeShortlist: removeShortlist
  };
})(typeof window !== "undefined" ? window : globalThis);
