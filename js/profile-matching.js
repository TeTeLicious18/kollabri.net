(function () {
  "use strict";

  var CREATOR_DRAFT_KEY = "kollabri.creatorDraft.v1";
  var BRAND_DRAFT_KEY = "kollabri.brandDraft.v1";

  var CATEGORY_TO_NICHES = {
    "Fashion & Apparel": ["Fashion & Style", "Lifestyle & Vlogging"],
    "Beauty & Cosmetics": ["Beauty & Skincare", "Fashion & Style", "Lifestyle & Vlogging"],
    "Tech & Gadgets": ["Technology", "Gaming", "Photography"],
    "Food & Beverage": ["Food & Cooking", "Lifestyle & Vlogging", "Parenting & Family"],
    "Fitness & Supplements": ["Fitness & Health", "Sports"],
    "Travel & Hospitality": ["Travel", "Photography", "Lifestyle & Vlogging"],
    "Gaming & Esports": ["Gaming", "Technology", "Comedy & Entertainment"],
    "Finance & Fintech": ["Finance & Business", "Education"],
    "Home & Lifestyle": ["Home & Decor", "DIY & Crafts", "Lifestyle & Vlogging", "Art & Design"],
    "Automotive": ["Automotive", "Technology", "Travel"],
    "Education": ["Education", "Books & Literature", "Finance & Business"],
    "Entertainment & Media": ["Comedy & Entertainment", "Music & Dance", "Books & Literature", "Gaming"],
    "Health & Wellness": ["Fitness & Health", "Beauty & Skincare", "Lifestyle & Vlogging"],
    "Family & Kids": ["Parenting & Family", "Education", "Food & Cooking"],
    "Fitness & Apparel": ["Fitness & Health", "Sports", "Fashion & Style"],
    "Music & Audio Tech": ["Music & Dance", "Technology", "Travel"],
    "Home & Travel Gear": ["Travel", "Home & Decor", "Lifestyle & Vlogging", "Fashion & Style"]
  };

  var RELATED_CATEGORIES = {
    "Fitness & Apparel": ["Fitness & Supplements", "Fashion & Apparel", "Health & Wellness"],
    "Music & Audio Tech": ["Tech & Gadgets", "Entertainment & Media"],
    "Home & Travel Gear": ["Travel & Hospitality", "Home & Lifestyle"]
  };

  var AVATAR_PAIRS = [
    ["#9b5cf6", "#7c3aed"],
    ["#8b5cf6", "#ec4899"],
    ["#6366f1", "#a855f7"],
    ["#7c3aed", "#c084fc"],
    ["#9b5cf6", "#f472b6"]
  ];

  function hashSeed(value) {
    var h = 0;
    var str = String(value || "kollabri");
    for (var i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  function colorPairFor(seed) {
    return AVATAR_PAIRS[hashSeed(seed) % AVATAR_PAIRS.length];
  }

  function initialsMark(name) {
    var words = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!words.length) return "KB";
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
  }

  function formatCompactCount(num) {
    var n = Number(num);
    if (!Number.isFinite(n) || n <= 0) return null;
    if (n >= 1000000) {
      var m = (n / 1000000).toFixed(n >= 10000000 ? 0 : 1).replace(/\.0$/, "");
      return m + "M";
    }
    if (n >= 1000) {
      var k = (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, "");
      return k + "K";
    }
    return String(Math.round(n));
  }

  function inferAudienceTier(totalFollowers) {
    var n = Number(totalFollowers);
    if (!Number.isFinite(n) || n <= 0) return null;
    if (n >= 1000000) return "Mega";
    if (n >= 250000) return "Macro";
    if (n >= 50000) return "Mid-tier";
    if (n >= 10000) return "Micro";
    return "Nano";
  }

  function normalizeTierName(label) {
    var s = String(label || "").toLowerCase();
    if (s.indexOf("mega") !== -1) return "Mega";
    if (s.indexOf("macro") !== -1) return "Macro";
    if (s.indexOf("mid") !== -1) return "Mid-tier";
    if (s.indexOf("micro") !== -1) return "Micro";
    if (s.indexOf("nano") !== -1) return "Nano";
    return null;
  }

  function extractTiersFromText(value) {
    if (Array.isArray(value)) {
      return value.map(normalizeTierName).filter(Boolean);
    }
    var text = String(value || "");
    var tiers = [];
    ["Nano", "Micro", "Mid-tier", "Macro", "Mega"].forEach(function (t) {
      if (text.toLowerCase().indexOf(t.toLowerCase()) !== -1) tiers.push(t);
    });
    return tiers;
  }

  function normalizeHandleDisplay(raw) {
    var trimmed = String(raw || "").trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        var u = new URL(trimmed);
        var seg = u.pathname.split("/").filter(Boolean).pop() || trimmed;
        return seg.charAt(0) === "@" ? seg : "@" + seg;
      } catch (err) {
        return trimmed;
      }
    }
    return trimmed.charAt(0) === "@" ? trimmed : "@" + trimmed;
  }

  function buildSamplePortfolio(raw) {
    var primaryPlatform = (raw.channels && raw.channels[0] && raw.channels[0].platform) || "instagram";
    var niche = raw.niche || "Lifestyle";
    return [
      {
        id: "sp-1-" + raw.id,
        title: niche + " Hero Showcase — Product Story",
        platform: primaryPlatform,
        format: primaryPlatform === "youtube" ? "60s Integration" : "45s Vertical Reel",
        url: "https://kollabri.net/creator-profile?id=" + encodeURIComponent(raw.id),
        viewsLabel: "84K organic views",
        isUgc: false
      },
      {
        id: "sp-2-" + raw.id,
        title: "Clean Studio UGC Ad Hook Pack (3 hooks)",
        platform: "tiktok",
        format: "30s UGC Video",
        url: "https://kollabri.net/marketplace?role=creator",
        viewsLabel: "3.2% CTR in brand test",
        isUgc: true
      }
    ];
  }

  function buildSampleTrust(role, seedName, offersUgc) {
    var h = hashSeed(seedName);
    var completed = 2 + (h % 4);
    var rating = h % 2 === 0 ? 5.0 : 4.9;
    var reviews = [
      role === "creator"
        ? {
            id: "sr-1-" + seedName,
            authorName: "NordGlow Skincare",
            authorRole: "brand",
            campaignTitle: "Seasonal Product Launch",
            rating: 5,
            onTime: true,
            wouldCollaborateAgain: true,
            comment: "Delivered crisp hooks ahead of deadline, followed every brief guideline, and needed zero revisions.",
            createdAt: "2026-11-28T14:00:00Z"
          }
        : {
            id: "sr-b1-" + seedName,
            authorName: "Mara Vale",
            authorRole: "creator",
            campaignTitle: "Autumn Creator Capsule",
            rating: 5,
            onTime: true,
            wouldCollaborateAgain: true,
            comment: "Super clear creative brief, fast feedback on the rough cut, and smooth approval right on schedule.",
            createdAt: "2026-11-25T11:30:00Z"
          }
    ];
    var badges = [
      { id: "verified_collab", label: completed + " Verified Collabs", tone: "blue" },
      { id: "top_rated", label: "Rated " + rating.toFixed(1) + "★", tone: "violet" },
      { id: "on_time", label: role === "brand" ? "100% On-Time Review" : "100% On-Time Delivery", tone: "emerald" }
    ];
    if (role === "creator" && offersUgc) {
      badges.push({ id: "ugc_ready", label: "UGC Ready", tone: "cyan" });
    }
    return {
      completedCount: completed,
      reviewCount: reviews.length,
      averageRating: rating,
      onTimeRatePct: 100,
      offersUgc: Boolean(offersUgc),
      badges: badges,
      reviews: reviews
    };
  }

  function normalizeCreatorRecord(raw, isSample) {
    if (isSample) {
      return {
        id: raw.id,
        userId: null,
        isSample: true,
        name: raw.name,
        handle: raw.handle,
        bio: raw.bio || "",
        avatarUrl: null,
        c1: raw.c1,
        c2: raw.c2,
        featured: Boolean(raw.featured),
        offersUgc: true,
        portfolioItems: Array.isArray(raw.portfolioItems) ? raw.portfolioItems : buildSamplePortfolio(raw),
        trustSummary: raw.trustSummary || buildSampleTrust("creator", raw.name, true),
        audienceTier: raw.audience || null,
        totalFollowersLabel: raw.totalFollowers || "Not reported",
        estimatedReachLabel: raw.estimatedReach || "Not reported",
        ageGroups: raw.ageGroups || [],
        niches: [raw.niche].concat(raw.extraNiches || []).filter(Boolean),
        promoteCategories: raw.promote || [],
        platforms: (raw.channels || []).map(function (c) { return c.platform; }),
        channels: raw.channels || []
      };
    }

    var pair = colorPairFor(raw.id || raw.displayName);
    var metricsByPlatform = {};
    var totalFollowers = 0;
    var totalReach = 0;
    (raw.channelMetrics || []).forEach(function (m) {
      if (!m || !m.platform) return;
      metricsByPlatform[m.platform] = m;
      if (Number.isFinite(m.followers) && m.followers > 0) totalFollowers += m.followers;
      if (Number.isFinite(m.reach30d) && m.reach30d > 0) totalReach += m.reach30d;
    });

    var handleMap = {
      instagram: raw.instagramHandle,
      youtube: raw.youTubeHandle,
      tiktok: raw.tikTokHandle,
      facebook: raw.facebookHandle
    };
    var channels = [];
    Object.keys(handleMap).forEach(function (platform) {
      var val = handleMap[platform];
      if (!val || !String(val).trim()) return;
      var metric = metricsByPlatform[platform];
      var followersLabel = metric && metric.followers != null ? formatCompactCount(metric.followers) : null;
      channels.push({
        platform: platform,
        handle: normalizeHandleDisplay(val),
        rawHandle: val,
        followers: followersLabel
      });
    });

    var primaryHandle = channels.length ? channels[0].handle : "@" + String(raw.displayName || "creator").toLowerCase().replace(/[^a-z0-9]+/g, "");
    var niches = Array.isArray(raw.niches) ? raw.niches : [];
    var tier = inferAudienceTier(totalFollowers);

    var offersUgc = Boolean(raw.offersUgc);
    var portfolioItems = Array.isArray(raw.portfolioItems) ? raw.portfolioItems : [];
    var trustSummary = raw.trustSummary || {
      completedCount: 0,
      reviewCount: 0,
      averageRating: null,
      onTimeRatePct: null,
      offersUgc: offersUgc,
      badges: offersUgc ? [{ id: "ugc_ready", label: "UGC Ready", tone: "cyan" }] : [],
      reviews: []
    };
    if (offersUgc && !(trustSummary.badges || []).some(function (b) { return b.id === "ugc_ready"; })) {
      trustSummary = Object.assign({}, trustSummary, {
        offersUgc: true,
        badges: (trustSummary.badges || []).concat([{ id: "ugc_ready", label: "UGC Ready", tone: "cyan" }])
      });
    }

    return {
      id: raw.id || "me",
      userId: raw.userId || null,
      isSample: false,
      name: raw.displayName || "Unnamed creator",
      handle: primaryHandle,
      bio: raw.bio || "Creator on Kollabri.",
      avatarUrl: raw.avatarUrl || raw.avatarDataUrl || null,
      c1: pair[0],
      c2: pair[1],
      featured: false,
      offersUgc: offersUgc,
      portfolioItems: portfolioItems,
      trustSummary: trustSummary,
      audienceTier: tier,
      totalFollowersLabel: formatCompactCount(totalFollowers) || (channels.length ? "Self-reported optional" : "—"),
      estimatedReachLabel: totalReach > 0 ? formatCompactCount(totalReach) + " / 30d" : "—",
      ageGroups: Array.isArray(raw.ageGroups) ? raw.ageGroups : [],
      niches: niches,
      promoteCategories: Array.isArray(raw.promoteCategories) ? raw.promoteCategories : [],
      platforms: channels.map(function (c) { return c.platform; }),
      channels: channels
    };
  }

  function normalizeBrandRecord(raw, isSample) {
    if (isSample) {
      return {
        id: raw.id,
        userId: null,
        isSample: true,
        name: raw.name,
        mark: raw.mark || initialsMark(raw.name),
        c1: raw.c1,
        c2: raw.c2,
        logoUrl: null,
        featured: true,
        trustSummary: raw.trustSummary || buildSampleTrust("brand", raw.name, false),
        category: raw.category || "Brand Partner",
        location: raw.location || "Europe",
        website: raw.website || "",
        typicalBudget: raw.typicalBudget || "Flexible per brief",
        targetTiersLabel: raw.targetTiers || "All creator tiers",
        targetTiers: extractTiersFromText(raw.targetTiers),
        platforms: raw.platforms || [],
        niches: raw.niches || [],
        bio: raw.bio || ""
      };
    }

    var pair = colorPairFor(raw.id || raw.companyName);
    var tiersList = Array.isArray(raw.targetTiers) ? raw.targetTiers : [];
    return {
      id: raw.id || "me",
      userId: raw.userId || null,
      isSample: false,
      name: raw.companyName || "Unnamed brand",
      mark: initialsMark(raw.companyName),
      c1: pair[0],
      c2: pair[1],
      logoUrl: raw.logoUrl || raw.logoDataUrl || null,
      featured: false,
      trustSummary: raw.trustSummary || {
        completedCount: 0,
        reviewCount: 0,
        averageRating: null,
        onTimeRatePct: null,
        offersUgc: false,
        badges: [],
        reviews: []
      },
      category: raw.industry || "Brand Partner",
      location: raw.location || "Location not set yet",
      website: raw.website || "",
      typicalBudget: raw.typicalBudget || "Discussed per campaign brief",
      targetTiersLabel: tiersList.length ? tiersList.join(", ") : "Open to all tiers",
      targetTiers: extractTiersFromText(tiersList),
      platforms: Array.isArray(raw.targetPlatforms) ? raw.targetPlatforms : [],
      niches: Array.isArray(raw.partnerNiches) ? raw.partnerNiches : [],
      bio: raw.description || "Registered brand looking for creator partnerships on Kollabri."
    };
  }

  function categoriesMatch(brandCategory, creatorPromoteCategories) {
    if (!brandCategory || !creatorPromoteCategories || !creatorPromoteCategories.length) return null;
    if (creatorPromoteCategories.indexOf(brandCategory) !== -1) return brandCategory;
    var related = RELATED_CATEGORIES[brandCategory] || [];
    for (var i = 0; i < related.length; i++) {
      if (creatorPromoteCategories.indexOf(related[i]) !== -1) return related[i];
    }
    return null;
  }

  function categoryBridgesNiches(category, niches) {
    if (!category || !niches || !niches.length) return [];
    var mapped = CATEGORY_TO_NICHES[category] || [];
    return niches.filter(function (n) { return mapped.indexOf(n) !== -1; });
  }

  function hasCreatorSelections(creator) {
    return Boolean(
      (creator.niches && creator.niches.length) ||
      (creator.promoteCategories && creator.promoteCategories.length) ||
      (creator.platforms && creator.platforms.length) ||
      (creator.ageGroups && creator.ageGroups.length) ||
      creator.audienceTier
    );
  }

  function hasBrandSelections(brand) {
    return Boolean(
      (brand.industry && brand.industry.trim()) ||
      (brand.partnerNiches && brand.partnerNiches.length) ||
      (brand.targetPlatforms && brand.targetPlatforms.length) ||
      (brand.targetTiers && brand.targetTiers.length)
    );
  }

  function suggestBrandsForCreator(creatorDraft, allBrands, maxResults) {
    var creator = normalizeCreatorRecord(creatorDraft, false);
    if (!hasCreatorSelections(creator)) {
      return { hasCriteria: false, items: [] };
    }

    var platformLabels = (window.KollabriProfiles && window.KollabriProfiles.PLATFORM_LABELS) || {
      instagram: "Instagram",
      youtube: "YouTube",
      tiktok: "TikTok",
      facebook: "Facebook"
    };

    var scored = [];
    (allBrands || []).forEach(function (brand) {
      var score = 0;
      var reasons = [];

      var directCat = categoriesMatch(brand.category, creator.promoteCategories);
      if (directCat) {
        score += 4;
        reasons.push(brand.category);
      }

      var sharedNiches = (brand.niches || []).filter(function (n) {
        return creator.niches.indexOf(n) !== -1;
      });
      if (sharedNiches.length) {
        score += sharedNiches.length * 3;
        sharedNiches.slice(0, 2).forEach(function (n) {
          if (reasons.indexOf(n) === -1) reasons.push(n);
        });
      } else if (brand.category && creator.niches.length) {
        var bridged = categoryBridgesNiches(brand.category, creator.niches);
        if (bridged.length) {
          score += 2;
          if (reasons.indexOf(bridged[0]) === -1) reasons.push(bridged[0]);
        }
      }

      if (!sharedNiches.length && !directCat && creator.promoteCategories.length && (brand.niches || []).length) {
        creator.promoteCategories.forEach(function (cat) {
          var catNiches = CATEGORY_TO_NICHES[cat] || [];
          (brand.niches || []).forEach(function (bn) {
            if (catNiches.indexOf(bn) !== -1 && reasons.indexOf(bn) === -1) {
              score += 2;
              reasons.push(bn);
            }
          });
        });
      }

      var sharedPlatforms = (brand.platforms || []).filter(function (p) {
        return creator.platforms.indexOf(p) !== -1;
      });
      if (sharedPlatforms.length) {
        score += sharedPlatforms.length * 2;
        reasons.push(sharedPlatforms.map(function (p) { return platformLabels[p] || p; }).join(" · "));
      }

      if (creator.audienceTier && (brand.targetTiers || []).indexOf(creator.audienceTier) !== -1) {
        score += 2;
        reasons.push(creator.audienceTier + " tier");
      }

      if (score > 0) {
        scored.push({
          brand: brand,
          score: score,
          fitLabel: score >= 8 ? "Top match" : score >= 5 ? "Strong fit" : "Good fit",
          reasons: reasons.slice(0, 4)
        });
      }
    });

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.brand.isSample !== b.brand.isSample) return a.brand.isSample ? 1 : -1;
      return a.brand.name.localeCompare(b.brand.name);
    });

    return {
      hasCriteria: true,
      items: scored.slice(0, maxResults || 6)
    };
  }

  function suggestCreatorsForBrand(brandDraft, allCreators, maxResults) {
    var brand = normalizeBrandRecord(brandDraft, false);
    if (!hasBrandSelections(brandDraft)) {
      return { hasCriteria: false, items: [] };
    }

    var platformLabels = (window.KollabriProfiles && window.KollabriProfiles.PLATFORM_LABELS) || {
      instagram: "Instagram",
      youtube: "YouTube",
      tiktok: "TikTok",
      facebook: "Facebook"
    };

    var scored = [];
    (allCreators || []).forEach(function (creator) {
      var score = 0;
      var reasons = [];

      var catMatch = categoriesMatch(brandDraft.industry, creator.promoteCategories);
      if (catMatch) {
        score += 4;
        reasons.push("Promotes " + catMatch);
      }

      var sharedNiches = (creator.niches || []).filter(function (n) {
        return brand.niches.indexOf(n) !== -1;
      });
      if (sharedNiches.length) {
        score += sharedNiches.length * 3;
        sharedNiches.slice(0, 2).forEach(function (n) {
          if (reasons.indexOf(n) === -1) reasons.push(n);
        });
      } else if (brandDraft.industry && (creator.niches || []).length) {
        var bridged = categoryBridgesNiches(brandDraft.industry, creator.niches);
        if (bridged.length) {
          score += 2;
          bridged.slice(0, 2).forEach(function (n) {
            if (reasons.indexOf(n) === -1) reasons.push(n);
          });
        }
      }

      var sharedPlatforms = (creator.platforms || []).filter(function (p) {
        return brand.platforms.indexOf(p) !== -1;
      });
      if (sharedPlatforms.length) {
        score += sharedPlatforms.length * 2;
        reasons.push(sharedPlatforms.map(function (p) { return platformLabels[p] || p; }).join(" · "));
      }

      if (creator.audienceTier && (brand.targetTiers || []).indexOf(creator.audienceTier) !== -1) {
        score += 2;
        reasons.push(creator.audienceTier + " (" + creator.totalFollowersLabel + ")");
      }

      if (score > 0) {
        scored.push({
          creator: creator,
          score: score,
          fitLabel: score >= 8 ? "Top match" : score >= 5 ? "Strong fit" : "Good fit",
          reasons: reasons.slice(0, 4)
        });
      }
    });

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.creator.isSample !== b.creator.isSample) return a.creator.isSample ? 1 : -1;
      return a.creator.name.localeCompare(b.creator.name);
    });

    return {
      hasCriteria: true,
      items: scored.slice(0, maxResults || 6)
    };
  }

  function saveDraft(key, data) {
    try {
      sessionStorage.setItem(key, JSON.stringify({
        savedAt: Date.now(),
        data: data
      }));
    } catch (err) {
      // Ignore storage quota errors in private browsing.
    }
  }

  function loadDraft(key) {
    try {
      var raw = sessionStorage.getItem(key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.data ? parsed.data : null;
    } catch (err) {
      return null;
    }
  }

  window.KollabriMatching = {
    initialsMark: initialsMark,
    colorPairFor: colorPairFor,
    formatCompactCount: formatCompactCount,
    inferAudienceTier: inferAudienceTier,
    normalizeCreatorRecord: normalizeCreatorRecord,
    normalizeBrandRecord: normalizeBrandRecord,
    suggestBrandsForCreator: suggestBrandsForCreator,
    suggestCreatorsForBrand: suggestCreatorsForBrand,
    saveCreatorDraft: function (data) { saveDraft(CREATOR_DRAFT_KEY, data); },
    loadCreatorDraft: function () { return loadDraft(CREATOR_DRAFT_KEY); },
    saveBrandDraft: function (data) { saveDraft(BRAND_DRAFT_KEY, data); },
    loadBrandDraft: function () { return loadDraft(BRAND_DRAFT_KEY); }
  };
})();
