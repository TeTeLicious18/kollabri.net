(function () {
  "use strict";

  var profiles = window.KollabriProfiles;
  var matching = window.KollabriMatching;
  var growth = window.KollabriGrowth;
  if (!profiles) {
    return;
  }

  var guidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  function formatMinorMoney(minor, currency) {
    var val = (Number(minor || 0) / 100).toLocaleString("en-US", {
      minimumFractionDigits: minor % 100 ? 2 : 0,
      maximumFractionDigits: 2
    });
    return currency === "EUR" ? "€" + val : val + " RON";
  }

  function parseDecimalMinor(value) {
    var match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(String(value || "").trim());
    return match ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0")) : NaN;
  }

  function renderTrustBadges(container, summary) {
    if (!container) return;
    var badges = (summary && summary.badges) || [];
    if (!badges.length) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    container.innerHTML = badges.map(function (b) {
      return '<span class="trust-badge is-' + profiles.escapeHtml(b.tone || "blue") + '">' + profiles.escapeHtml(b.label) + "</span>";
    }).join("");
  }

  function renderPortfolio(creator) {
    var grid = document.getElementById("cr-portfolio-grid");
    var ugcPill = document.getElementById("cr-ugc-pill");
    if (!grid) return;
    if (ugcPill) ugcPill.hidden = !creator.offersUgc;

    var items = creator.portfolioItems || [];
    if (!items.length) {
      grid.innerHTML = '<p class="preview-empty">No portfolio samples added yet.</p>';
      return;
    }
    grid.innerHTML = items.map(function (item) {
      var pLabel = profiles.PLATFORM_LABELS[item.platform] || item.platform;
      return (
        '<article class="portfolio-sample-card">' +
        '<div class="portfolio-sample-top">' +
        '<span class="platform-icon ' + profiles.escapeHtml(item.platform) + '">' + (profiles.PLATFORM_ICONS[item.platform] || "") + "</span>" +
        '<div class="portfolio-sample-meta">' +
        "<h3>" + profiles.escapeHtml(item.title) + "</h3>" +
        "<span>" + profiles.escapeHtml(pLabel + " · " + item.format) + "</span>" +
        "</div>" +
        "</div>" +
        '<div class="portfolio-sample-tags">' +
        (item.isUgc ? '<span class="trust-badge is-cyan">UGC Sample</span>' : '<span class="trust-badge is-blue">Creator Channel</span>') +
        (item.viewsLabel ? '<span class="chip audience-tag">' + profiles.escapeHtml(item.viewsLabel) + "</span>" : "") +
        "</div>" +
        '<a class="btn btn-secondary btn-sm" href="' + profiles.escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">Watch sample &nearr;</a>' +
        "</article>"
      );
    }).join("");
  }

  async function renderServicePackages(creator, isSelfPreview) {
    var section = document.getElementById("cr-packages-section");
    var grid = document.getElementById("cr-packages-grid");
    if (!section || !grid) return;

    var packages = [];
    if (!creator.isSample) {
      try {
        var qs = isSelfPreview
          ? "/api/listings?mine=true&status=open"
          : creator.userId
            ? "/api/listings?role=creator&ownerUserId=" + encodeURIComponent(creator.userId)
            : "/api/listings?role=creator&q=" + encodeURIComponent(creator.name);
        var res = await fetch(qs, { credentials: "include" });
        if (res.ok) {
          var payload = await res.json();
          packages = (payload.items || []).filter(function (item) {
            return item.ownerRole === "creator" && (isSelfPreview || item.ownerId === creator.userId);
          });
        }
      } catch (err) {
        packages = [];
      }
    }

    if (!packages.length) {
      section.hidden = true;
      return;
    }

    section.hidden = false;
    var modeMap = (growth && growth.DELIVERY_MODES) || { creator_post: "Creator post", ugc_only: "UGC only", hybrid: "Post + UGC pack" };
    grid.innerHTML = packages.map(function (pkg) {
      var pLabel = profiles.PLATFORM_LABELS[pkg.platform] || pkg.platform;
      var modeLabel = modeMap[pkg.deliveryMode || "creator_post"] || "Creator post";
      var spotText = pkg.spotCount + " " + (pkg.spotCount === 1 ? "spot" : "spots") + " · " + pkg.format;
      return (
        '<article class="portfolio-sample-card package-rate-card">' +
        '<div class="portfolio-sample-top">' +
        '<span class="platform-icon ' + profiles.escapeHtml(pkg.platform) + '">' + (profiles.PLATFORM_ICONS[pkg.platform] || "") + "</span>" +
        '<div class="portfolio-sample-meta">' +
        "<h3>" + profiles.escapeHtml(pkg.title) + "</h3>" +
        "<span>" + profiles.escapeHtml(pLabel + " · " + spotText) + "</span>" +
        "</div>" +
        "</div>" +
        '<p class="package-rate-desc">' + profiles.escapeHtml(pkg.description) + "</p>" +
        '<div class="portfolio-sample-tags">' +
        '<span class="trust-badge is-' + (pkg.deliveryMode === "ugc_only" ? "cyan" : "violet") + '">' + profiles.escapeHtml(modeLabel) + "</span>" +
        '<strong class="package-rate-price">' + profiles.escapeHtml(formatMinorMoney(pkg.totalMinor, pkg.currency)) + "</strong>" +
        "</div>" +
        '<a class="btn btn-primary btn-sm" href="/marketplace?listing=' + encodeURIComponent(pkg.id) + '">' +
        (isSelfPreview ? "View in Marketplace" : "Book or negotiate") +
        "</a>" +
        "</article>"
      );
    }).join("");
  }

  function renderReviews(creator) {
    var listEl = document.getElementById("cr-reviews-list");
    var kpiEl = document.getElementById("cr-reviews-kpi");
    if (!listEl) return;
    var summary = creator.trustSummary || {};
    var reviews = summary.reviews || [];

    if (kpiEl && summary.completedCount > 0) {
      kpiEl.hidden = false;
      kpiEl.textContent =
        (summary.averageRating ? summary.averageRating.toFixed(1) + "★ avg · " : "") +
        summary.completedCount + " completed " + (summary.completedCount === 1 ? "collab" : "collabs");
    }

    if (!reviews.length) {
      listEl.innerHTML = '<p class="preview-empty">No verified reviews published yet — reviews unlock automatically after an approved collaboration.</p>';
      return;
    }

    var starsFn = growth ? growth.formatStars : function (r) { return r + "/5"; };
    listEl.innerHTML = reviews.map(function (rev) {
      var dateStr = rev.createdAt ? new Date(rev.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
      return (
        '<article class="verified-review-card">' +
        '<div class="verified-review-head">' +
        "<div>" +
        "<strong>" + profiles.escapeHtml(rev.authorName) + "</strong>" +
        '<span class="verified-review-sub">Verified Brand · ' + profiles.escapeHtml(rev.campaignTitle) + "</span>" +
        "</div>" +
        '<span class="verified-stars" aria-label="' + rev.rating + ' out of 5 stars">' + profiles.escapeHtml(starsFn(rev.rating)) + "</span>" +
        "</div>" +
        '<p class="verified-review-comment">&ldquo;' + profiles.escapeHtml(rev.comment) + '&rdquo;</p>' +
        '<div class="verified-review-foot">' +
        (rev.onTime !== false ? '<span class="trust-badge is-emerald">Delivered on time</span>' : "") +
        (rev.wouldCollaborateAgain !== false ? '<span class="trust-badge is-blue">Would rehire</span>' : "") +
        (dateStr ? '<span class="field-hint">' + profiles.escapeHtml(dateStr) + "</span>" : "") +
        "</div>" +
        "</article>"
      );
    }).join("");
  }

  function setupMediaKitCopy(creator, isSelfPreview) {
    var btn = document.getElementById("cr-copy-mediakit");
    var feedback = document.getElementById("cr-action-feedback");
    if (!btn) return;
    btn.addEventListener("click", async function () {
      var shareUrl = new URL("/creator-profile", window.location.origin);
      if (creator.id && creator.id !== "me") {
        shareUrl.searchParams.set("id", creator.id);
      } else if (isSelfPreview) {
        shareUrl.searchParams.set("preview", "me");
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(shareUrl.href);
        }
        if (feedback) feedback.textContent = "Media Kit link copied: " + shareUrl.pathname + shareUrl.search;
      } catch (err) {
        if (feedback) feedback.textContent = shareUrl.href;
      }
    });
  }

  async function setupViewerBrandActions(creator, isSelfPreview) {
    var fallbackForm = document.getElementById("invite-creator-form");
    var realShell = document.getElementById("real-invite-shell");
    var noCampaignsEl = document.getElementById("brand-no-campaigns");
    var subtitleEl = document.getElementById("cr-invite-subtitle");
    var shortlistBtn = document.getElementById("cr-shortlist-btn");
    var feedback = document.getElementById("cr-action-feedback");

    if (isSelfPreview || creator.isSample || !guidPattern.test(creator.id || "")) {
      if (isSelfPreview && subtitleEl) {
        subtitleEl.textContent = "Signed-in brands see a live campaign selector here so they can send a real offer straight into your Kollabri Messages.";
      }
      return;
    }

    var viewer = null;
    try {
      var meRes = await fetch("/api/auth/me", { credentials: "include" });
      if (meRes.ok) viewer = await meRes.json();
    } catch (err) {
      viewer = null;
    }

    if (!viewer || viewer.role !== "brand") {
      if (subtitleEl) {
        subtitleEl.innerHTML = 'Want to send a live contract-ready offer? <a href="/login">Log in with a brand account</a> to invite ' + profiles.escapeHtml(creator.name) + " to an open brief, or leave an inquiry below.";
      }
      return;
    }

    // Signed-in brand: enable Shortlist button!
    if (shortlistBtn && growth) {
      shortlistBtn.hidden = false;
      var isSaved = false;
      try {
        var currentShortlist = await growth.fetchShortlists();
        isSaved = currentShortlist.some(function (s) { return s.creatorId === creator.id && s.campaignId == null; });
      } catch (err) {
        isSaved = false;
      }
      function updateShortlistBtn() {
        shortlistBtn.classList.toggle("is-saved", isSaved);
        shortlistBtn.textContent = isSaved ? "✓ Saved in shortlist" : "+ Save to shortlist";
      }
      updateShortlistBtn();
      shortlistBtn.addEventListener("click", async function () {
        shortlistBtn.disabled = true;
        try {
          if (isSaved) {
            await growth.removeShortlist(creator.id);
            isSaved = false;
            if (feedback) feedback.textContent = "Removed from shortlist.";
          } else {
            await growth.addShortlist({ creatorId: creator.id });
            isSaved = true;
            if (feedback) feedback.textContent = "Saved to your brand shortlist (see My campaigns -> Shortlist & CPM).";
          }
          updateShortlistBtn();
        } catch (err) {
          if (feedback) feedback.textContent = err.message;
        } finally {
          shortlistBtn.disabled = false;
        }
      });
    }

    // Load brand's open campaigns for direct 1-click campaign invite
    var openCampaigns = [];
    try {
      var campRes = await fetch("/api/listings?mine=true&role=brand&status=open", { credentials: "include" });
      if (campRes.ok) {
        var campData = await campRes.json();
        openCampaigns = (campData.items || []).filter(function (c) { return c.ownerRole === "brand" && c.status === "open"; });
      }
    } catch (err) {
      openCampaigns = [];
    }

    if (fallbackForm) fallbackForm.hidden = true;
    if (!openCampaigns.length) {
      if (noCampaignsEl) noCampaignsEl.hidden = false;
      return;
    }

    if (realShell) realShell.hidden = false;
    var selectEl = document.getElementById("invite-campaign-select");
    var amountEl = document.getElementById("invite-offer-amount");
    var spotsEl = document.getElementById("invite-spot-count");
    var currencyLabel = document.getElementById("invite-currency-label");
    var realForm = document.getElementById("real-invite-form");
    var realError = document.getElementById("real-invite-error");
    var realSubmit = document.getElementById("real-invite-submit");

    selectEl.innerHTML = openCampaigns.map(function (c) {
      return '<option value="' + profiles.escapeHtml(c.id) + '">' +
        profiles.escapeHtml(c.title + " (" + formatMinorMoney(c.totalMinor, c.currency) + " · " + c.spotCount + " spot" + (c.spotCount === 1 ? "" : "s") + ")") +
        "</option>";
    }).join("");

    function syncSelectedCampaign() {
      var chosen = openCampaigns.find(function (c) { return c.id === selectEl.value; }) || openCampaigns[0];
      if (!chosen) return;
      currencyLabel.textContent = chosen.currency;
      amountEl.value = (chosen.totalMinor / 100).toFixed(2);
      spotsEl.value = String(chosen.spotCount);
    }
    selectEl.addEventListener("change", syncSelectedCampaign);
    syncSelectedCampaign();

    realForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      var chosen = openCampaigns.find(function (c) { return c.id === selectEl.value; });
      if (!chosen) return;
      var totalMinor = parseDecimalMinor(amountEl.value);
      var spotCount = Number(spotsEl.value);
      var isBarter = chosen.compensationType === "barter";
      if (!Number.isInteger(spotCount) || spotCount < 1 || spotCount > 100 || !Number.isFinite(totalMinor) || (isBarter ? totalMinor < 0 : totalMinor < spotCount)) {
        realError.textContent = "Enter a valid offer total and between 1 and 100 spots.";
        realError.hidden = false;
        return;
      }
      realError.hidden = true;
      realSubmit.disabled = true;
      realSubmit.textContent = "Sending invite...";
      try {
        var res = await fetch("/api/listings/" + encodeURIComponent(chosen.id) + "/invite", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            creatorId: creator.id,
            totalMinor: totalMinor,
            spotCount: spotCount,
            note: document.getElementById("invite-real-note").value.trim()
          })
        });
        var data = res.headers.get("Content-Type")?.includes("json") ? await res.json() : null;
        if (res.status === 409 && data && data.negotiationId) {
          window.location.href = "/messages?view=negotiations&negotiation=" + encodeURIComponent(data.negotiationId);
          return;
        }
        if (!res.ok) {
          throw new Error((data && data.error) || "Could not send campaign invite.");
        }
        window.location.href = "/messages?view=negotiations&negotiation=" + encodeURIComponent(data.id);
      } catch (err) {
        realError.textContent = err.message;
        realError.hidden = false;
      } finally {
        realSubmit.disabled = false;
        realSubmit.textContent = "Send campaign invite";
      }
    });
  }

  function renderChipList(container, items, emptyText) {
    if (!items || !items.length) {
      container.innerHTML = '<span class="preview-empty">' + profiles.escapeHtml(emptyText || "None added yet.") + "</span>";
      return;
    }
    container.innerHTML = items
      .map(function (label) {
        return '<span class="chip">' + profiles.escapeHtml(label) + "</span>";
      })
      .join("");
  }

  function showNotFound(title, message, ctaText, ctaHref) {
    if (title) document.getElementById("creator-not-found-title").textContent = title;
    if (message) document.getElementById("creator-not-found-text").textContent = message;
    var cta = document.getElementById("creator-not-found-cta");
    if (cta && ctaText) cta.textContent = ctaText;
    if (cta && ctaHref) cta.href = ctaHref;
    document.getElementById("creator-not-found").hidden = false;
  }

  function renderCreator(creator, isSelfPreview) {
    document.title = "Kollabri — " + creator.name;
    var avatarEl = document.getElementById("cr-avatar");
    if (creator.avatarUrl) {
      avatarEl.innerHTML = '<img src="' + profiles.escapeHtml(creator.avatarUrl) + '" alt="">';
    } else {
      avatarEl.innerHTML = profiles.creatorAvatarSvg(creator.c1, creator.c2, creator.id);
    }

    document.getElementById("cr-handle").textContent = creator.handle;
    document.getElementById("cr-name").textContent = creator.name;
    document.getElementById("cr-bio").textContent = creator.bio || "No bio added yet.";
    document.getElementById("cr-featured-badge").hidden = !creator.featured;

    var tags = [];
    if (creator.niches && creator.niches.length) {
      tags.push('<span class="chip niche-tag">' + profiles.escapeHtml(creator.niches[0]) + "</span>");
    }
    if (creator.audienceTier) {
      tags.push('<span class="chip audience-tag">' + profiles.escapeHtml(creator.audienceTier) + " tier</span>");
    }
    document.getElementById("cr-primary-tags").innerHTML = tags.join("");

    document.getElementById("cr-total-followers").textContent = creator.totalFollowersLabel || "—";
    document.getElementById("cr-reach").textContent = creator.estimatedReachLabel || "—";
    document.getElementById("cr-platform-count").textContent = String((creator.channels || []).length);

    if (creator.channels && creator.channels.length) {
      document.getElementById("cr-channels").innerHTML = creator.channels
        .map(function (ch) {
          var label = profiles.PLATFORM_LABELS[ch.platform] || ch.platform;
          var subText = ch.handle + (ch.followers ? " · " + ch.followers + " followers" : "");
          return (
            '<div class="channel-stat-card">' +
            '<span class="platform-icon ' +
            profiles.escapeHtml(ch.platform) +
            '">' +
            profiles.PLATFORM_ICONS[ch.platform] +
            "</span>" +
            "<div>" +
            "<strong>" +
            profiles.escapeHtml(label) +
            "</strong>" +
            '<span class="channel-handle">' +
            profiles.escapeHtml(subText) +
            "</span>" +
            "</div>" +
            "</div>"
          );
        })
        .join("");
    } else {
      document.getElementById("cr-channels").innerHTML =
        '<p class="preview-empty">No social channels added yet.</p>';
    }

    renderTrustBadges(document.getElementById("cr-trust-badges"), creator.trustSummary);
    renderPortfolio(creator);
    renderServicePackages(creator, isSelfPreview);
    renderReviews(creator);
    setupMediaKitCopy(creator, isSelfPreview);
    setupViewerBrandActions(creator, isSelfPreview);

    renderChipList(document.getElementById("cr-ages"), creator.ageGroups, "No audience age groups listed yet.");
    renderChipList(document.getElementById("cr-niches"), creator.niches, "No content niches listed yet.");
    renderChipList(document.getElementById("cr-promote"), creator.promoteCategories, "No promotion preferences listed yet.");

    var view = document.getElementById("creator-profile-view");
    view.hidden = false;

    var form = document.getElementById("invite-creator-form");
    var errorEl = document.getElementById("invite-error");
    var confirmedEl = document.getElementById("invite-confirmed");

    if (isSelfPreview) {
      var banner = document.getElementById("creator-preview-banner");
      if (banner) banner.hidden = false;
      var submitHint = form.querySelector(".submit-hint");
      if (submitHint) {
        submitHint.textContent = "Preview mode — brands visiting your public profile can send you a partnership inquiry from this section.";
      }
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var brand = document.getElementById("invite-brand").value.trim();
      var email = document.getElementById("invite-email").value.trim();
      var msg = document.getElementById("invite-message").value.trim();
      if (!brand || !email || !msg) {
        errorEl.textContent = "Please fill in all required (*) fields before sending.";
        errorEl.hidden = false;
        return;
      }
      errorEl.hidden = true;
      document.getElementById("invite-confirmed-title").textContent =
        "Invite prepared for " + creator.name;
      document.getElementById("invite-confirmed-text").textContent =
        "From " + brand + " (" + email + "): " + msg;
      confirmedEl.hidden = false;
      form.reset();
      confirmedEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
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
            "Sign in as a creator to preview your profile",
            "Only signed-in creators can open their personal profile preview.",
            "Log in as creator",
            "/login"
          );
          return;
        }
        var me = await meRes.json();
        if (me.role !== "creator") {
          showNotFound(
            "Creator account required",
            "You're signed in as a brand. Use My brand profile to preview your brand page.",
            "Go to My brand profile",
            "/brands"
          );
          return;
        }

        var profileRes = await fetch("/api/creators/me", { credentials: "include" });
        if (!profileRes.ok) throw new Error("Profile request returned HTTP " + profileRes.status);
        var serverData = await profileRes.json();
        var draftData = matching ? matching.loadCreatorDraft() : null;
        var merged = Object.assign({}, serverData, draftData?.id === serverData.id ? draftData : {});
        if (!merged.avatarUrl && serverData.avatarUrl) merged.avatarUrl = serverData.avatarUrl;
        renderCreator(matching.normalizeCreatorRecord(merged, false), true);
        return;
      } catch (err) {
        console.error("Could not load your creator profile preview.", err);
        showNotFound("Could not load preview", "Please reload the page and try again.", "Back to creator profile", "/creators");
        return;
      }
    }

    var sample = profiles.getCreatorById(id);
    if (sample && matching) {
      renderCreator(matching.normalizeCreatorRecord(sample, true), false);
      return;
    }

    if (guidPattern.test(id) && matching) {
      try {
        var res = await fetch("/api/creators/" + encodeURIComponent(id), { credentials: "include" });
        if (res.ok) {
          renderCreator(matching.normalizeCreatorRecord(await res.json(), false), false);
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
