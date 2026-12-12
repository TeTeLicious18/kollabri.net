(function () {
  "use strict";

  var profiles = window.KollabriProfiles;
  var matching = window.KollabriMatching;
  var growth = window.KollabriGrowth;
  var campaignsStore = window.KollabriCampaigns;
  if (!profiles) {
    return;
  }

  var guidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  function showNotFound(title, message, ctaText, ctaHref) {
    if (title) document.getElementById("brand-not-found-title").textContent = title;
    if (message) document.getElementById("brand-not-found-text").textContent = message;
    var cta = document.getElementById("brand-not-found-cta");
    if (cta && ctaText) cta.textContent = ctaText;
    if (cta && ctaHref) cta.href = ctaHref;
    document.getElementById("brand-not-found").hidden = false;
  }

  function formatMinorMoney(minor, currency) {
    var val = (Number(minor || 0) / 100).toLocaleString("en-US", {
      minimumFractionDigits: minor % 100 ? 2 : 0,
      maximumFractionDigits: 2
    });
    return currency === "EUR" ? "€" + val : val + " RON";
  }

  async function renderBrand(brand, isSelfPreview) {
    document.title = "Kollabri — " + brand.name;
    var avatarEl = document.getElementById("br-avatar");
    avatarEl.classList.add("is-brand-logo");
    if (brand.logoUrl) {
      avatarEl.innerHTML = '<img src="' + profiles.escapeHtml(brand.logoUrl) + '" alt="">';
    } else {
      avatarEl.innerHTML = profiles.brandAvatarSvg(
        brand.c1,
        brand.c2,
        brand.mark,
        brand.id
      );
    }

    var badgeEl = document.querySelector("#brand-profile-view .status-badge");
    if (badgeEl) {
      badgeEl.textContent = brand.featured ? "Featured Brand" : "Verified Brand";
    }

    document.getElementById("br-category").textContent = brand.category || "Brand Partner";
    document.getElementById("br-name").textContent = brand.name;
    document.getElementById("br-location").textContent = brand.location || "Location not set yet";
    document.getElementById("br-bio").textContent = brand.bio || "No brand bio added yet.";

    var trustRow = document.getElementById("br-trust-badges");
    var summary = brand.trustSummary || {};
    var badges = summary.badges || [];
    if (trustRow && badges.length) {
      trustRow.hidden = false;
      trustRow.innerHTML = badges.map(function (b) {
        return '<span class="trust-badge is-' + profiles.escapeHtml(b.tone || "blue") + '">' + profiles.escapeHtml(b.label) + "</span>";
      }).join("");
    }

    var reviewsList = document.getElementById("br-reviews-list");
    var reviewsKpi = document.getElementById("br-reviews-kpi");
    if (reviewsKpi && summary.completedCount > 0) {
      reviewsKpi.hidden = false;
      reviewsKpi.textContent =
        (summary.averageRating ? summary.averageRating.toFixed(1) + "★ avg · " : "") +
        summary.completedCount + " completed " + (summary.completedCount === 1 ? "collab" : "collabs");
    }
    if (reviewsList) {
      var reviews = summary.reviews || [];
      if (!reviews.length) {
        reviewsList.innerHTML = '<p class="preview-empty">No creator reviews yet — verified reviews appear automatically once a collaboration is approved.</p>';
      } else {
        var starsFn = growth ? growth.formatStars : function (r) { return r + "/5"; };
        reviewsList.innerHTML = reviews.map(function (rev) {
          var dateStr = rev.createdAt ? new Date(rev.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
          return (
            '<article class="verified-review-card">' +
            '<div class="verified-review-head">' +
            "<div>" +
            "<strong>" + profiles.escapeHtml(rev.authorName) + "</strong>" +
            '<span class="verified-review-sub">Verified Creator · ' + profiles.escapeHtml(rev.campaignTitle) + "</span>" +
            "</div>" +
            '<span class="verified-stars">' + profiles.escapeHtml(starsFn(rev.rating)) + "</span>" +
            "</div>" +
            '<p class="verified-review-comment">&ldquo;' + profiles.escapeHtml(rev.comment) + '&rdquo;</p>' +
            '<div class="verified-review-foot">' +
            (rev.onTime !== false ? '<span class="trust-badge is-emerald">Clear brief &amp; fast approval</span>' : "") +
            (dateStr ? '<span class="field-hint">' + profiles.escapeHtml(dateStr) + "</span>" : "") +
            "</div>" +
            "</article>"
          );
        }).join("");
      }
    }

    var websiteEl = document.getElementById("br-website");
    if (brand.website) {
      websiteEl.href = brand.website;
      websiteEl.hidden = false;
    } else {
      websiteEl.hidden = true;
    }

    document.getElementById("br-budget").textContent = brand.typicalBudget || "Discussed per brief";
    document.getElementById("br-tiers").textContent = brand.targetTiersLabel || "Open to all tiers";

    var platformsEl = document.getElementById("br-platforms");
    if (brand.platforms && brand.platforms.length) {
      platformsEl.innerHTML = brand.platforms
        .map(function (p) {
          var label = profiles.PLATFORM_LABELS[p] || p;
          return (
            '<span class="platform-icon ' +
            profiles.escapeHtml(p) +
            '" title="' +
            profiles.escapeHtml(label) +
            '">' +
            (profiles.PLATFORM_ICONS[p] || "") +
            "</span>"
          );
        })
        .join("");
    } else {
      platformsEl.innerHTML = '<span class="preview-empty">All platforms</span>';
    }

    var nichesEl = document.getElementById("br-niches");
    if (brand.niches && brand.niches.length) {
      nichesEl.innerHTML = brand.niches
        .map(function (niche) {
          return '<span class="chip">' + profiles.escapeHtml(niche) + "</span>";
        })
        .join("");
    } else {
      nichesEl.innerHTML = '<span class="preview-empty">No specific creator niches selected yet.</span>';
    }

    var listEl = document.getElementById("br-campaigns-list");
    var hintEl = document.getElementById("br-campaigns-hint");
    var cards = [];
    var listingsFailed = false;

    if (campaignsStore && brand.isSample) {
      campaignsStore.getAll().forEach(function (c) {
        if (c.brandName.toLowerCase() === brand.name.toLowerCase()) {
          cards.push({
            title: c.title,
            summary: c.summary,
            budget: c.budget,
            href: "/campaign?id=" + encodeURIComponent(c.id),
            cta: "Open campaign"
          });
        }
      });
    }

    if (isSelfPreview || brand.userId) {
      try {
        var listUrl = isSelfPreview ? "/api/listings?mine=true&role=brand&status=open"
          : "/api/listings?role=brand&ownerUserId=" + encodeURIComponent(brand.userId);
        var listRes = await fetch(listUrl, { credentials: "include" });
        if (!listRes.ok) throw new Error("Listings request returned HTTP " + listRes.status);
        var listPayload = await listRes.json();
        for (var item of listPayload.items) {
          if (item.ownerRole === "brand" && (isSelfPreview || item.ownerId === brand.userId)) {
            var modeTag = item.deliveryMode === "ugc_only" ? " · UGC only" : item.deliveryMode === "hybrid" ? " · Post + UGC" : "";
            var budgetLabel = item.compensationType === "barter"
              ? "Barter" + (item.giftedProduct ? " (" + item.giftedProduct + ")" : "")
              : formatMinorMoney(item.totalMinor, item.currency) + (item.compensationType === "barter_plus_fee" ? " + Product" : "");
            cards.push({
              title: item.title,
              summary: item.format + " · " + item.spotCount + " spot" + (item.spotCount === 1 ? "" : "s") + modeTag,
              budget: budgetLabel,
              href: "/marketplace?listing=" + encodeURIComponent(item.id),
              cta: "View brief"
            });
          }
        }
      } catch (err) {
        console.error("Could not load this brand's campaign briefs.", err);
        listingsFailed = true;
      }
    }

    if (cards.length) {
      hintEl.textContent =
        brand.name + " currently has " + cards.length + " open campaign announcement" + (cards.length === 1 ? "." : "s.");
      listEl.hidden = false;
      listEl.innerHTML = cards
        .map(function (c) {
          return (
            '<div class="brand-campaign-card">' +
            "<div>" +
            "<h3>" +
            profiles.escapeHtml(c.title) +
            "</h3>" +
            '<p class="campaign-teaser">' +
            profiles.escapeHtml(c.summary) +
            "</p>" +
            '<span class="chip audience-tag">' +
            profiles.escapeHtml(c.budget) +
            "</span>" +
            "</div>" +
            '<a class="btn btn-primary btn-sm" href="' +
            profiles.escapeHtml(c.href) +
            '">' +
            profiles.escapeHtml(c.cta) +
            "</a>" +
            "</div>"
          );
        })
        .join("");
    } else {
      hintEl.textContent = listingsFailed ? "Could not load this brand's campaign briefs."
        : "No public campaign brief is open right now — check all active announcements from brands below.";
      listEl.hidden = true;
    }

    if (isSelfPreview) {
      var banner = document.getElementById("brand-preview-banner");
      if (banner) banner.hidden = false;
    }

    var view = document.getElementById("brand-profile-view");
    view.hidden = false;
  }

  async function init() {
    var params = new URLSearchParams(window.location.search);
    var isPreview = params.get("preview") === "me";
    var id = params.get("id") || "";

    if (isPreview) {
      try {
        var meRes = await fetch("/api/auth/me", { credentials: "include" });
        if (!meRes.ok) {
          showNotFound(
            "Sign in as a brand to preview your profile",
            "Only signed-in brands can open their personal brand profile preview.",
            "Log in as brand",
            "/login"
          );
          return;
        }
        var me = await meRes.json();
        if (me.role !== "brand") {
          showNotFound(
            "Brand account required",
            "You're signed in as a creator. Use My creator profile to preview how brands see you.",
            "Go to My creator profile",
            "/creators"
          );
          return;
        }

        var profileRes = await fetch("/api/brands/me", { credentials: "include" });
        if (!profileRes.ok) throw new Error("Profile request returned HTTP " + profileRes.status);
        var serverData = await profileRes.json();
        var draftData = matching ? matching.loadBrandDraft() : null;
        var merged = Object.assign({}, serverData, draftData?.id === serverData.id ? draftData : {});
        if (!merged.logoUrl && serverData.logoUrl) merged.logoUrl = serverData.logoUrl;
        await renderBrand(matching.normalizeBrandRecord(merged, false), true);
        return;
      } catch (err) {
        console.error("Could not load your brand profile preview.", err);
        showNotFound("Could not load preview", "Please reload the page and try again.", "Back to brand profile", "/brands");
        return;
      }
    }

    var sample = profiles.getBrandById(id);
    if (sample && matching) {
      await renderBrand(matching.normalizeBrandRecord(sample, true), false);
      return;
    }

    if (guidPattern.test(id) && matching) {
      try {
        var res = await fetch("/api/brands/" + encodeURIComponent(id), { credentials: "include" });
        if (res.ok) {
          await renderBrand(matching.normalizeBrandRecord(await res.json(), false), false);
          return;
        }
      } catch (err) {
        // Fall through to not-found state.
      }
    }

    showNotFound();
  }

  init();
})();
