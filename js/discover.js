(function () {
  "use strict";

  var API_BASE = "/api";

  var PLATFORM_ICONS = {
    instagram:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg>',
    youtube:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
    tiktok:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>',
    facebook:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/></svg>'
  };

  var PLATFORM_FIELDS = {
    instagram: "instagramHandle",
    youtube: "youTubeHandle",
    tiktok: "tikTokHandle",
    facebook: "facebookHandle"
  };

  var profiles = window.KollabriProfiles;
  var growth = window.KollabriGrowth;
  var isBrandViewer = false;
  var shortlistedIds = new Set();

  function mapSampleCreators() {
    if (!profiles) return [];
    return profiles.CREATORS.map(function (c) {
      var mapped = {
        sampleId: c.id,
        displayName: c.name,
        bio: c.totalFollowers + " total followers · " + c.audience + " tier",
        offersUgc: true,
        niches: [c.niche].concat(c.extraNiches || []),
        ageGroups: c.ageGroups || [],
        c1: c.c1,
        c2: c.c2
      };
      (c.channels || []).forEach(function (ch) {
        if (PLATFORM_FIELDS[ch.platform]) {
          mapped[PLATFORM_FIELDS[ch.platform]] = ch.handle;
        }
      });
      return mapped;
    });
  }

  var creators = [];
  var state = { niche: "all", audience: "all", ugc: "all" };

  function buildCard(creator) {
    var platformsHtml = Object.keys(PLATFORM_FIELDS)
      .filter(function (key) { return creator[PLATFORM_FIELDS[key]]; })
      .map(function (key) {
        var label = key.charAt(0).toUpperCase() + key.slice(1);
        return '<span class="platform-icon ' + key + '" title="' + label + '">' + PLATFORM_ICONS[key] + "</span>";
      })
      .join("");

    var niches = creator.niches || [];
    var ageGroups = creator.ageGroups || [];
    var trust = creator.trustSummary || {};
    var trustBadgesHtml = "";
    if (trust.averageRating) {
      trustBadgesHtml += '<span class="trust-badge is-violet">' + trust.averageRating.toFixed(1) + "★</span>";
    }
    if (trust.completedCount > 0) {
      trustBadgesHtml += '<span class="trust-badge is-blue">' + trust.completedCount + (trust.completedCount === 1 ? " Collab" : " Collabs") + "</span>";
    }
    if (creator.offersUgc) {
      trustBadgesHtml += '<span class="trust-badge is-cyan">UGC Ready</span>';
    }
    var tagsHtml =
      trustBadgesHtml +
      niches.map(function (n) { return '<span class="chip niche-tag">' + n + "</span>"; }).join("") +
      ageGroups.map(function (a) { return '<span class="chip audience-tag">' + a + "</span>"; }).join("");

    var avatarInner = creator.avatarUrl
      ? '<img src="' + creator.avatarUrl + '" alt="">'
      : creator.sampleId && profiles
        ? profiles.creatorAvatarSvg(creator.c1, creator.c2, "disc-" + creator.sampleId)
        : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v1a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1v-1c0-3.33-6.67-5-10-5z"/></svg>';

    var profileId = creator.sampleId || creator.id;
    var canShortlist = isBrandViewer && Boolean(creator.id) && !creator.sampleId;
    var saved = canShortlist && shortlistedIds.has(creator.id);

    var card = document.createElement("article");
    card.className = "creator-card discover-card-shell";
    var profileHref = profileId ? "/creator-profile?id=" + encodeURIComponent(profileId) : "#";
    card.innerHTML =
      '<div class="creator-card-header">' +
      '<div class="creator-avatar" aria-hidden="true">' + avatarInner + "</div>" +
      '<div class="discover-card-title-col">' +
      '<h3><a class="discover-card-title-link" href="' + profileHref + '">' + creator.displayName + "</a></h3>" +
      '<p class="creator-followers">' + (creator.bio || "No bio yet.") + "</p>" +
      "</div>" +
      "</div>" +
      '<div class="creator-meta">' + (tagsHtml || '<span class="chip">No niches or audience set yet</span>') + "</div>" +
      '<div class="discover-card-foot">' +
      '<div class="creator-platforms">' + platformsHtml + "</div>" +
      '<div class="discover-card-actions">' +
      (canShortlist
        ? '<button type="button" class="btn btn-secondary btn-sm btn-shortlist-toggle' + (saved ? " is-saved" : "") + '" data-shortlist-creator="' + creator.id + '">' +
          (saved ? "✓ Shortlisted" : "+ Shortlist") +
          "</button>"
        : "") +
      (profileId ? '<a class="btn btn-secondary btn-sm" href="' + profileHref + '">Media kit</a>' : "") +
      "</div>" +
      "</div>";
    return card;
  }

  function render() {
    var grid = document.getElementById("creator-grid");
    var countEl = document.getElementById("results-count");
    var emptyEl = document.getElementById("empty-state");
    if (!grid) {
      return;
    }

    var filtered = creators.filter(function (creator) {
      var nicheMatch = state.niche === "all" || (creator.niches || []).indexOf(state.niche) !== -1;
      var audienceMatch = state.audience === "all" || (creator.ageGroups || []).indexOf(state.audience) !== -1;
      var ugcMatch = state.ugc === "all" || Boolean(creator.offersUgc);
      return nicheMatch && audienceMatch && ugcMatch;
    });

    grid.innerHTML = "";
    filtered.forEach(function (creator) {
      grid.appendChild(buildCard(creator));
    });

    if (countEl) {
      countEl.textContent = creators.length
        ? "Showing " + filtered.length + " of " + creators.length + " creators."
        : "No creators have joined yet.";
    }
    if (emptyEl) {
      emptyEl.hidden = filtered.length !== 0;
      emptyEl.textContent = creators.length
        ? "No creators match this niche and audience age group combination yet."
        : "No creators have signed up yet. Check back soon, or sign up yourself on the login page.";
    }
    grid.hidden = filtered.length === 0;
  }

  // Each filter group (niche, audience) behaves as a single-select: picking
  // a chip deactivates its siblings within the same group.
  function setupFilterGroups() {
    document.querySelectorAll("[data-filter-group]").forEach(function (group) {
      var groupName = group.getAttribute("data-filter-group");
      group.addEventListener("click", function (event) {
        var chip = event.target.closest(".chip");
        if (!chip || !group.contains(chip)) {
          return;
        }
        group.querySelectorAll(".chip").forEach(function (c) {
          c.classList.remove("is-active");
          c.setAttribute("aria-pressed", "false");
        });
        chip.classList.add("is-active");
        chip.setAttribute("aria-pressed", "true");
        state[groupName] = chip.getAttribute("data-filter-value");
        render();
      });
    });
  }

  function setupShortlistClicks() {
    var grid = document.getElementById("creator-grid");
    if (!grid || !growth) return;
    grid.addEventListener("click", async function (event) {
      var btn = event.target.closest("[data-shortlist-creator]");
      if (!btn) return;
      event.preventDefault();
      var cid = btn.getAttribute("data-shortlist-creator");
      btn.disabled = true;
      try {
        if (shortlistedIds.has(cid)) {
          await growth.removeShortlist(cid);
          shortlistedIds.delete(cid);
        } else {
          await growth.addShortlist({ creatorId: cid });
          shortlistedIds.add(cid);
        }
        render();
      } catch (err) {
        btn.disabled = false;
      }
    });
  }

  async function loadCreators() {
    try {
      var meRes = await fetch(API_BASE + "/auth/me", { credentials: "include" });
      if (meRes.ok) {
        var me = await meRes.json();
        if (me.role === "brand" && growth) {
          isBrandViewer = true;
          var saved = await growth.fetchShortlists();
          shortlistedIds = new Set(saved.filter(function (s) { return s.campaignId == null; }).map(function (s) { return s.creatorId; }));
        }
      }
    } catch (err) {
      isBrandViewer = false;
    }

    try {
      var response = await fetch(API_BASE + "/creators", { credentials: "include" });
      if (!response.ok) throw new Error("API returned " + response.status);
      var liveCreators = await response.json();
      creators = liveCreators.concat(mapSampleCreators());
    } catch (err) {
      creators = mapSampleCreators();
    }
    render();
  }

  setupFilterGroups();
  setupShortlistClicks();
  loadCreators();
})();
