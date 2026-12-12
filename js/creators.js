(function () {
  "use strict";

  var API_BASE = "/api";
  var TRACKABLE_SECTIONS = 5; // about, platforms, age-groups, niches, promote
  var RING_CIRCUMFERENCE = 175.93; // 2 * PI * r(28), matches the SVG in creators.html
  var linkFields = { instagram: "instagramHandle", youtube: "youTubeHandle", tiktok: "tikTokHandle" };
  var savedHandles = {};
  var currentCreatorId = null;
  var currentAvatarUrl = null;
  var currentPortfolioItems = [];
  var currentTrustSummary = null;
  var candidateBrands = [];
  var matching = window.KollabriMatching;
  var growth = window.KollabriGrowth;
  var profiles = window.KollabriProfiles;

  // Toggles a chip's selected state within its multi-select group.
  function setupChipGroups() {
    document.querySelectorAll("[data-chip-group]").forEach(function (group) {
      group.addEventListener("click", function (event) {
        var chip = event.target.closest(".chip");
        if (!chip || !group.contains(chip)) {
          return;
        }
        chip.classList.toggle("is-active");
        chip.setAttribute("aria-pressed", chip.classList.contains("is-active"));
        updateProgress();
      });
    });
  }

  function refreshProfileLink(input) {
    var platform = input.dataset.profilePlatform;
    var reference = window.CreatorChannelLinks.parse(platform, input.value);
    var card = input.closest(".platform-card");
    var link = card.querySelector("[data-profile-link]");
    var invalid = !reference && Boolean(input.value.trim());
    input.setAttribute("aria-invalid", String(invalid));
    card.querySelector(".connect-feedback").textContent = invalid ? profileLinkError(platform) : "";
    link.hidden = !reference;
    if (reference) link.href = reference.url;
    else link.removeAttribute("href");
  }

  function profileLinkError(platform) {
    return "Enter your " + audiencePlatforms[platform] + " handle or a full " +
      (platform === "youtube" ? "channel" : "profile") + " link, not a post or a short link.";
  }

  function normalizeProfileLinks(handles) {
    Object.keys(linkFields).forEach(function (platform) {
      var field = linkFields[platform];
      var value = handles[field];
      if (!value || value === savedHandles[field]) return;
      var reference = window.CreatorChannelLinks.parse(platform, value);
      if (!reference) {
        document.getElementById(platform + "-handle").focus();
        throw new Error(profileLinkError(platform));
      }
      var previous = window.CreatorChannelLinks.parse(platform, savedHandles[field]);
      handles[field] = previous?.url === reference.url ? savedHandles[field] : reference.value;
    });
    return handles;
  }

  function setupConnectButtons() {
    document.querySelectorAll("[data-connect]").forEach(function (button) {
      button.addEventListener("click", function () {
        var card = button.closest(".platform-card");
        var feedback = card ? card.querySelector(".connect-feedback") : null;
        if (feedback) {
          feedback.textContent =
            "Live sync isn't available yet. This will connect automatically once Kollabri's backend integration with this platform is ready.";
        }
      });
    });
  }

  // Shows the chosen photo immediately (local preview), then uploads it to blob storage
  // via the API so it's actually saved to the account, not just visible in this browser.
  function setupAvatarUpload() {
    var input = document.getElementById("avatar-upload");
    var preview = document.getElementById("avatar-preview");
    var status = document.getElementById("avatar-upload-status");
    if (!input || !preview) {
      return;
    }

    input.addEventListener("change", async function () {
      var file = input.files && input.files[0];
      if (!file) {
        return;
      }
      var reader = new FileReader();
      reader.onload = function (event) {
        currentAvatarUrl = event.target.result;
        preview.innerHTML = "";
        var img = document.createElement("img");
        img.src = event.target.result;
        img.alt = "Your uploaded profile photo";
        preview.appendChild(img);
        syncCreatorDraft();
      };
      reader.readAsDataURL(file);

      if (status) status.textContent = "Uploading...";
      try {
        var formData = new FormData();
        formData.append("photo", file);
        var response = await fetch(API_BASE + "/creators/me/photo", {
          method: "POST",
          credentials: "include",
          body: formData
        });
        if (!response.ok) {
          throw new Error("HTTP " + response.status);
        }
        var uploaded = await response.json();
        if (uploaded && uploaded.avatarUrl) currentAvatarUrl = uploaded.avatarUrl;
        syncCreatorDraft();
        if (status) status.textContent = "Photo saved.";
      } catch (err) {
        if (status) status.textContent = "Could not upload your photo right now. Please try again.";
      }
    });
  }

  function getSelectedChipLabels(groupName) {
    var group = document.querySelector('[data-chip-group="' + groupName + '"]');
    if (!group) {
      return [];
    }
    return Array.prototype.map.call(group.querySelectorAll(".chip.is-active"), function (chip) {
      return chip.textContent.trim();
    });
  }

  function setActiveChips(groupName, values) {
    var group = document.querySelector('[data-chip-group="' + groupName + '"]');
    if (!group || !values) {
      return;
    }
    group.querySelectorAll(".chip").forEach(function (chip) {
      var isActive = values.indexOf(chip.textContent.trim()) !== -1;
      chip.classList.toggle("is-active", isActive);
      chip.setAttribute("aria-pressed", String(isActive));
    });
  }

  function renderTags(container, labels, emptyText) {
    if (!container) {
      return;
    }
    container.innerHTML = "";
    if (!labels.length) {
      var empty = document.createElement("p");
      empty.className = "preview-empty";
      empty.textContent = emptyText;
      container.appendChild(empty);
      return;
    }
    labels.forEach(function (label) {
      var tag = document.createElement("span");
      tag.className = "chip";
      tag.textContent = label;
      container.appendChild(tag);
    });
  }

  var audiencePlatforms = { instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", facebook: "Facebook" };
  var audienceRows = {};
  var reportDateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
  var audienceSupported = false;

  function setupAudience() {
    var container = document.getElementById("creator-audience-fields");
    var template = document.getElementById("creator-audience-template");
    Object.keys(audiencePlatforms).forEach(function (platform) {
      var row = template.content.firstElementChild.cloneNode(true);
      row.querySelector("legend").textContent = audiencePlatforms[platform];
      audienceRows[platform] = {
        handle: document.getElementById(platform + "-handle"),
        followers: row.querySelector("[data-followers]"),
        reach: row.querySelector("[data-reach]"),
        reported: row.querySelector("[data-reported]")
      };
      audienceRows[platform].followers.addEventListener("input", updateProgress);
      audienceRows[platform].reach.addEventListener("input", updateProgress);
      container.appendChild(row);
    });
  }

  function populateAudience(metrics, resetFields) {
    audienceSupported = Array.isArray(metrics);
    Object.keys(audienceRows).forEach(function (platform) {
      var row = audienceRows[platform];
      var metric = audienceSupported && metrics.find(function (item) { return item.platform === platform; });
      row.followers.disabled = row.reach.disabled = !audienceSupported;
      if (resetFields) {
        row.followers.value = metric ? metric.followers ?? "" : "";
        row.reach.value = metric ? metric.reach30d ?? "" : "";
      }
      row.reported.textContent = metric ? "Reported " + reportDateFormat.format(new Date(metric.reportedOn + "T00:00:00Z"))
        : audienceSupported ? "" : "Audience reporting is not available on this server.";
    });
  }

  function collectAudience() {
    var metrics = [];
    Object.keys(audienceRows).forEach(function (platform) {
      var row = audienceRows[platform];
      if (!row.followers.validity.valid || !row.reach.validity.valid) {
        throw new Error("Enter whole, non-negative audience numbers for " + audiencePlatforms[platform] + ".");
      }
      var followers = row.followers.value === "" ? null : row.followers.valueAsNumber;
      var reach30d = row.reach.value === "" ? null : row.reach.valueAsNumber;
      if (followers === null && reach30d === null) return;
      if (!row.handle.value.trim()) throw new Error("Add your " + audiencePlatforms[platform] + " profile before reporting audience numbers.");
      metrics.push({ platform: platform, followers: followers, reach30d: reach30d });
    });
    return metrics;
  }

  function getHandleValues() {
    var fbInput = document.getElementById("facebook-handle");
    return {
      instagramHandle: document.getElementById("instagram-handle").value.trim(),
      youTubeHandle: document.getElementById("youtube-handle").value.trim(),
      tikTokHandle: document.getElementById("tiktok-handle").value.trim(),
      facebookHandle: fbInput ? fbInput.value.trim() : ""
    };
  }

  function collectDraftAudience() {
    var metrics = [];
    Object.keys(audienceRows).forEach(function (platform) {
      var row = audienceRows[platform];
      if (!row) return;
      var followers = row.followers.value === "" ? null : Number(row.followers.value);
      var reach30d = row.reach.value === "" ? null : Number(row.reach.value);
      if ((Number.isFinite(followers) && followers >= 0) || (Number.isFinite(reach30d) && reach30d >= 0)) {
        metrics.push({
          platform: platform,
          followers: Number.isFinite(followers) ? followers : null,
          reach30d: Number.isFinite(reach30d) ? reach30d : null
        });
      }
    });
    return metrics;
  }

  function renderPortfolioEditor() {
    var listEl = document.getElementById("portfolio-editor-list");
    var emptyEl = document.getElementById("portfolio-editor-empty");
    var addBtn = document.getElementById("pf-add-btn");
    if (!listEl || !emptyEl) return;

    var esc = profiles ? profiles.escapeHtml : function (v) { return String(v || ""); };
    emptyEl.hidden = currentPortfolioItems.length > 0;
    listEl.hidden = currentPortfolioItems.length === 0;
    if (addBtn) addBtn.disabled = currentPortfolioItems.length >= 6;

    listEl.innerHTML = currentPortfolioItems.map(function (item) {
      var pLabel = (profiles && profiles.PLATFORM_LABELS[item.platform]) || item.platform;
      return (
        '<article class="portfolio-sample-card">' +
        '<div class="portfolio-sample-top">' +
        '<span class="platform-icon ' + esc(item.platform) + '">' + ((profiles && profiles.PLATFORM_ICONS[item.platform]) || "") + "</span>" +
        '<div class="portfolio-sample-meta">' +
        "<strong>" + esc(item.title) + "</strong>" +
        '<span>' + esc(pLabel + " · " + item.format) + (item.viewsLabel ? " · " + esc(item.viewsLabel) : "") + "</span>" +
        "</div>" +
        (item.isUgc ? '<span class="trust-badge is-cyan">UGC</span>' : "") +
        "</div>" +
        '<div class="portfolio-sample-actions">' +
        '<a href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer" class="suggestion-cta-hint">Open link &nearr;</a>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-remove-portfolio="' + esc(item.id) + '">Remove</button>' +
        "</div>" +
        "</article>"
      );
    }).join("");
  }

  function setupPortfolioEditor() {
    var addBtn = document.getElementById("pf-add-btn");
    var listEl = document.getElementById("portfolio-editor-list");
    var ugcCheckbox = document.getElementById("creator-offers-ugc");
    var errorEl = document.getElementById("pf-error");
    if (ugcCheckbox) {
      ugcCheckbox.addEventListener("change", function () {
        updateProgress();
      });
    }
    if (listEl) {
      listEl.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-remove-portfolio]");
        if (!btn) return;
        var targetId = btn.getAttribute("data-remove-portfolio");
        currentPortfolioItems = currentPortfolioItems.filter(function (item) { return item.id !== targetId; });
        renderPortfolioEditor();
        updateProgress();
      });
    }
    if (!addBtn) return;
    addBtn.addEventListener("click", function () {
      if (currentPortfolioItems.length >= 6) {
        if (errorEl) {
          errorEl.textContent = "You can feature up to 6 portfolio items on your Media Kit.";
          errorEl.hidden = false;
        }
        return;
      }
      var raw = {
        title: document.getElementById("pf-title").value,
        platform: document.getElementById("pf-platform").value,
        format: document.getElementById("pf-format").value,
        viewsLabel: document.getElementById("pf-views").value,
        url: document.getElementById("pf-url").value,
        isUgc: document.getElementById("pf-is-ugc").checked
      };
      var checked = growth ? growth.validatePortfolioItem(raw) : { ok: Boolean(raw.title && raw.url), item: raw };
      if (!checked.ok) {
        if (errorEl) {
          errorEl.textContent = checked.error;
          errorEl.hidden = false;
        }
        return;
      }
      if (errorEl) errorEl.hidden = true;
      currentPortfolioItems.push(checked.item);
      document.getElementById("pf-title").value = "";
      document.getElementById("pf-format").value = "";
      document.getElementById("pf-views").value = "";
      document.getElementById("pf-url").value = "";
      document.getElementById("pf-is-ugc").checked = false;
      renderPortfolioEditor();
      updateProgress();
    });
  }

  function buildCurrentCreatorDraft() {
    var handles = getHandleValues();
    var ugcEl = document.getElementById("creator-offers-ugc");
    return {
      id: currentCreatorId || "me",
      displayName: document.getElementById("creator-name").value.trim() || "Your creator profile",
      bio: document.getElementById("creator-bio").value.trim(),
      instagramHandle: handles.instagramHandle,
      youTubeHandle: handles.youTubeHandle,
      tikTokHandle: handles.tikTokHandle,
      facebookHandle: handles.facebookHandle,
      offersUgc: ugcEl ? ugcEl.checked : false,
      portfolioItems: currentPortfolioItems.slice(),
      trustSummary: currentTrustSummary,
      ageGroups: getSelectedChipLabels("age-groups"),
      niches: getSelectedChipLabels("niches"),
      promoteCategories: getSelectedChipLabels("promote"),
      channelMetrics: collectDraftAudience(),
      avatarUrl: currentAvatarUrl
    };
  }

  function syncCreatorDraft() {
    if (matching) {
      matching.saveCreatorDraft(buildCurrentCreatorDraft());
    }
  }

  function renderBrandSuggestions() {
    if (!matching) return;
    var grid = document.getElementById("creator-suggestions-grid");
    var emptyEl = document.getElementById("creator-suggestions-empty");
    var countEl = document.getElementById("creator-suggestions-count");
    if (!grid || !emptyEl || !countEl) return;

    var result = matching.suggestBrandsForCreator(buildCurrentCreatorDraft(), candidateBrands, 6);
    if (!result.hasCriteria) {
      grid.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = "Pick your content niches, platforms, or promotion categories above — matching brands will appear here automatically.";
      countEl.textContent = "Select preferences above";
      return;
    }

    if (!result.items.length) {
      grid.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = "No exact brand matches yet — try adding another content niche, platform, or product category.";
      countEl.textContent = "0 matches";
      return;
    }

    var esc = profiles ? profiles.escapeHtml : function (v) { return String(v || ""); };
    countEl.textContent = result.items.length + " matching brand" + (result.items.length === 1 ? "" : "s");
    emptyEl.hidden = true;
    grid.hidden = false;
    grid.innerHTML = result.items.map(function (entry) {
      var b = entry.brand;
      var avatarHtml = b.logoUrl
        ? '<img src="' + esc(b.logoUrl) + '" alt="">'
        : profiles
          ? profiles.brandAvatarSvg(b.c1, b.c2, b.mark, "sug-br-" + b.id)
          : "";
      var reasonsHtml = entry.reasons.map(function (r) {
        return '<span class="suggestion-reason-chip">' + esc(r) + "</span>";
      }).join("");
      var href = "/brand-profile?id=" + encodeURIComponent(b.id);
      return (
        '<a class="suggestion-card" href="' + esc(href) + '">' +
        '<div>' +
        '<div class="suggestion-top">' +
        '<div class="suggestion-avatar is-brand" aria-hidden="true">' + avatarHtml + "</div>" +
        '<div class="suggestion-title-wrap">' +
        "<h3>" + esc(b.name) + "</h3>" +
        '<p class="suggestion-sub">' + esc(b.category) + (b.location ? " · " + esc(b.location) : "") + "</p>" +
        "</div>" +
        "</div>" +
        "</div>" +
        '<div class="suggestion-match-row">' +
        '<span class="suggestion-match-badge">' + esc(entry.fitLabel) + "</span>" +
        '<span class="suggestion-budget">' + esc(b.typicalBudget) + "</span>" +
        "</div>" +
        '<div class="suggestion-reasons">' + reasonsHtml + "</div>" +
        '<span class="suggestion-cta-hint">View brand profile &rarr;</span>' +
        "</a>"
      );
    }).join("");
  }

  async function loadCandidateBrands() {
    if (!matching) return;
    var sampleList = profiles ? profiles.BRANDS.map(function (b) { return matching.normalizeBrandRecord(b, true); }) : [];
    try {
      var res = await fetch(API_BASE + "/brands", { credentials: "include" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      var live = await res.json();
      var liveNormalized = live.map(function (b) { return matching.normalizeBrandRecord(b, false); });
      candidateBrands = liveNormalized.concat(sampleList);
    } catch (err) {
      candidateBrands = sampleList;
    }
    renderBrandSuggestions();
  }

  // Recomputes how many of the 5 profile sections have any data, and
  // updates the fixed progress ring plus the profile count.
  function updateProgress() {
    var name = document.getElementById("creator-name").value.trim();
    var bio = document.getElementById("creator-bio").value.trim();
    var handles = getHandleValues();
    var platformsFilled = Object.keys(linkFields).filter(function (platform) {
      return window.CreatorChannelLinks.parse(platform, handles[linkFields[platform]]);
    }).length + Number(Boolean(handles.facebookHandle));

    var completed = 0;
    if (name && bio) completed += 1;
    if (platformsFilled > 0) completed += 1;
    if (getSelectedChipLabels("age-groups").length) completed += 1;
    if (getSelectedChipLabels("niches").length) completed += 1;
    if (getSelectedChipLabels("promote").length) completed += 1;

    var percent = Math.round((completed / TRACKABLE_SECTIONS) * 100);
    var fill = document.getElementById("progress-ring-fill");
    var label = document.getElementById("progress-ring-label");
    if (fill) fill.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - percent / 100));
    if (label) label.textContent = percent + "%";

    document.getElementById("creator-platform-count").textContent = platformsFilled + " / 4 platform profiles added";
    syncCreatorDraft();
    renderBrandSuggestions();
  }

  function populateForm(profile) {
    currentCreatorId = profile.id || null;
    currentAvatarUrl = profile.avatarUrl || null;
    currentTrustSummary = profile.trustSummary || null;
    currentPortfolioItems = growth ? growth.normalizePortfolioItems(profile.portfolioItems || []) : (profile.portfolioItems || []);
    var ugcEl = document.getElementById("creator-offers-ugc");
    if (ugcEl) ugcEl.checked = Boolean(profile.offersUgc);
    renderPortfolioEditor();
    document.getElementById("creator-name").value = profile.displayName || "";
    document.getElementById("creator-bio").value = profile.bio || "";
    document.getElementById("instagram-handle").value = profile.instagramHandle || "";
    document.getElementById("youtube-handle").value = profile.youTubeHandle || "";
    document.getElementById("tiktok-handle").value = profile.tikTokHandle || "";
    var fbInput = document.getElementById("facebook-handle");
    if (fbInput) {
      fbInput.value = profile.facebookHandle || "";
    }
    savedHandles = getHandleValues();
    document.querySelectorAll("[data-profile-platform]").forEach(refreshProfileLink);
    if (profile.avatarUrl) {
      var preview = document.getElementById("avatar-preview");
      preview.innerHTML = "";
      var img = document.createElement("img");
      img.src = profile.avatarUrl;
      img.alt = "Your profile photo";
      preview.appendChild(img);
    }
    setActiveChips("age-groups", profile.ageGroups || []);
    setActiveChips("niches", profile.niches || []);
    setActiveChips("promote", profile.promoteCategories || []);
    populateAudience(profile.channelMetrics, true);
    updateProgress();
  }

  // Only signed-in creators can build a profile here; everyone else is sent to log in.
  async function checkAuthAndLoad() {
    var authRequired = document.getElementById("auth-required");
    var profileContent = document.getElementById("profile-content");
    try {
      var meResponse = await fetch(API_BASE + "/auth/me", { credentials: "include" });
      if (!meResponse.ok) {
        authRequired.hidden = false;
        return;
      }
      var me = await meResponse.json();
      if (me.role !== "creator") {
        authRequired.hidden = false;
        document.querySelector("#auth-required .section-hint").textContent =
          "This page is for creator accounts. You're signed in as a brand.";
        return;
      }

      var profileResponse = await fetch(API_BASE + "/creators/me", { credentials: "include" });
      if (!profileResponse.ok) throw new Error("Profile request returned HTTP " + profileResponse.status);
      populateForm(await profileResponse.json());
      profileContent.hidden = false;
      void window.CreatorSocial.load();
      loadCandidateBrands();
    } catch (err) {
      console.error("Could not load the creator profile.", err);
      document.querySelector("#auth-required .section-hint").textContent =
        "Could not load your profile. Reload the page to try again.";
      authRequired.hidden = false;
    }
  }

  function setupProgressTracking() {
    var editor = document.getElementById("profile-content");
    var ring = document.getElementById("progress-ring");
    var observer = new IntersectionObserver(function (entries) {
      ring.hidden = !entries[entries.length - 1].isIntersecting;
    });
    observer.observe(editor);

    ["creator-name", "creator-bio", "instagram-handle", "youtube-handle", "tiktok-handle", "facebook-handle"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", function () {
        if (el.dataset.profilePlatform) refreshProfileLink(el);
        updateProgress();
      });
    });
  }

  function setupSave() {
    var saveBtn = document.getElementById("save-profile");
    var feedback = document.getElementById("save-feedback");
    var previewCard = document.getElementById("profile-preview");
    if (!saveBtn) {
      return;
    }

    saveBtn.addEventListener("click", async function () {
      var name = document.getElementById("creator-name").value.trim();
      var bio = document.getElementById("creator-bio").value.trim();
      var handles;
      var payload;
      try {
        handles = normalizeProfileLinks(getHandleValues());
        var ugcEl = document.getElementById("creator-offers-ugc");
        payload = {
          displayName: name,
          bio: bio,
          ...handles,
          offersUgc: ugcEl ? ugcEl.checked : false,
          portfolioItems: currentPortfolioItems.slice(),
          ageGroups: getSelectedChipLabels("age-groups"),
          niches: getSelectedChipLabels("niches"),
          promoteCategories: getSelectedChipLabels("promote")
        };
        if (audienceSupported) payload.channelMetrics = collectAudience();
      } catch (err) {
        feedback.textContent = err.message;
        return;
      }
      feedback.textContent = "Saving...";
      saveBtn.disabled = true;
      try {
        var response = await fetch(API_BASE + "/creators/me", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload)
        });
        if (!response.ok) {
          var failure = response.headers.get("Content-Type")?.includes("json") ? await response.json() : null;
          throw new Error(failure?.error || "Could not save the profile (HTTP " + response.status + ").");
        }
        if (audienceSupported) populateAudience((await response.json()).channelMetrics, false);
        savedHandles = handles;
        feedback.textContent = "Profile saved.";

        var avatarPreview = document.getElementById("avatar-preview");
        var previewAvatar = document.getElementById("preview-avatar");
        document.getElementById("preview-name").textContent = name || "Your name";
        document.getElementById("preview-bio").textContent = bio || "No bio added yet.";
        if (previewAvatar && avatarPreview) previewAvatar.innerHTML = avatarPreview.innerHTML;
        renderTags(document.getElementById("preview-age-groups"), payload.ageGroups, "No audience age groups selected yet.");
        renderTags(document.getElementById("preview-niches"), payload.niches, "No content focus selected yet.");
        renderTags(document.getElementById("preview-promote"), payload.promoteCategories, "No promotion interests selected yet.");
        previewCard.hidden = false;
      } catch (err) {
        feedback.textContent = err.message;
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  function setupPublicViewLinks() {
    document.querySelectorAll("[data-creator-public-view]").forEach(function (link) {
      link.addEventListener("click", function () {
        syncCreatorDraft();
      });
    });
  }

  setupChipGroups();
  setupConnectButtons();
  setupAvatarUpload();
  setupAudience();
  setupPortfolioEditor();
  setupProgressTracking();
  setupPublicViewLinks();
  setupSave();
  checkAuthAndLoad();
})();
