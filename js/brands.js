(function () {
  "use strict";

  var API_BASE = "/api";
  var TRACKABLE_SECTIONS = 4; // about, industry, platforms/tiers, partner-niches
  var RING_CIRCUMFERENCE = 175.93;
  var matching = window.KollabriMatching;
  var growth = window.KollabriGrowth;
  var profiles = window.KollabriProfiles;
  var currentBrandId = null;
  var currentLogoUrl = null;
  var candidateCreators = [];
  var shortlistedIds = new Set();

  function setupChipGroups() {
    document.querySelectorAll("[data-chip-group]").forEach(function (group) {
      group.addEventListener("click", function (event) {
        var chip = event.target.closest(".chip");
        if (!chip || !group.contains(chip)) return;
        chip.classList.toggle("is-active");
        chip.setAttribute("aria-pressed", String(chip.classList.contains("is-active")));
        updateProgress();
      });
    });

    document.querySelectorAll("[data-single-chip-group]").forEach(function (group) {
      group.addEventListener("click", function (event) {
        var chip = event.target.closest(".chip");
        if (!chip || !group.contains(chip)) return;
        var alreadyActive = chip.classList.contains("is-active");
        group.querySelectorAll(".chip").forEach(function (c) {
          c.classList.remove("is-active");
          c.setAttribute("aria-pressed", "false");
        });
        if (!alreadyActive) {
          chip.classList.add("is-active");
          chip.setAttribute("aria-pressed", "true");
        }
        updateProgress();
      });
    });
  }

  function getSelectedIndustry() {
    var active = document.querySelector('[data-single-chip-group="industry"] .chip.is-active');
    return active ? active.textContent.trim() : "";
  }

  function setActiveIndustry(value) {
    var group = document.querySelector('[data-single-chip-group="industry"]');
    if (!group) return;
    group.querySelectorAll(".chip").forEach(function (chip) {
      var match = Boolean(value) && chip.textContent.trim() === value;
      chip.classList.toggle("is-active", match);
      chip.setAttribute("aria-pressed", String(match));
    });
  }

  function getSelectedChips(groupName) {
    var group = document.querySelector('[data-chip-group="' + groupName + '"]');
    if (!group) return [];
    return Array.prototype.map.call(group.querySelectorAll(".chip.is-active"), function (chip) {
      return chip.getAttribute("data-platform-value") || chip.textContent.trim();
    });
  }

  function setActiveChips(groupName, values) {
    var group = document.querySelector('[data-chip-group="' + groupName + '"]');
    if (!group || !Array.isArray(values)) return;
    group.querySelectorAll(".chip").forEach(function (chip) {
      var key = chip.getAttribute("data-platform-value") || chip.textContent.trim();
      var active = values.indexOf(key) !== -1;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
  }

  function buildCurrentBrandDraft() {
    return {
      id: currentBrandId || "me",
      companyName: document.getElementById("brand-company-name").value.trim() || "Your brand",
      location: document.getElementById("brand-location").value.trim(),
      website: document.getElementById("brand-website").value.trim(),
      typicalBudget: document.getElementById("brand-budget").value.trim(),
      description: document.getElementById("brand-description").value.trim(),
      industry: getSelectedIndustry(),
      targetPlatforms: getSelectedChips("target-platforms"),
      targetTiers: getSelectedChips("target-tiers"),
      partnerNiches: getSelectedChips("partner-niches"),
      logoUrl: currentLogoUrl
    };
  }

  function syncBrandDraft() {
    if (matching) {
      matching.saveBrandDraft(buildCurrentBrandDraft());
    }
  }

  function renderCreatorSuggestions() {
    if (!matching) return;
    var grid = document.getElementById("brand-suggestions-grid");
    var emptyEl = document.getElementById("brand-suggestions-empty");
    var countEl = document.getElementById("brand-suggestions-count");
    if (!grid || !emptyEl || !countEl) return;

    var draft = buildCurrentBrandDraft();
    var result = matching.suggestCreatorsForBrand(draft, candidateCreators, 6);
    if (!result.hasCriteria) {
      grid.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = "Choose your brand industry, target platforms, or creator niches above — matching creators will appear here automatically.";
      countEl.textContent = "Select preferences above";
      return;
    }

    if (!result.items.length) {
      grid.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = "No exact creator matches yet — try adding another content niche, platform, or audience tier.";
      countEl.textContent = "0 matches";
      return;
    }

    var esc = profiles ? profiles.escapeHtml : function (v) { return String(v || ""); };
    countEl.textContent = result.items.length + " matching creator" + (result.items.length === 1 ? "" : "s");
    emptyEl.hidden = true;
    grid.hidden = false;
    grid.innerHTML = result.items.map(function (entry) {
      var c = entry.creator;
      var avatarHtml = c.avatarUrl
        ? '<img src="' + esc(c.avatarUrl) + '" alt="">'
        : profiles
          ? profiles.creatorAvatarSvg(c.c1, c.c2, "sug-cr-" + c.id)
          : "";
      var reasonsHtml = entry.reasons.map(function (r) {
        return '<span class="suggestion-reason-chip">' + esc(r) + "</span>";
      }).join("");
      var sub = (c.totalFollowersLabel && c.totalFollowersLabel !== "—" && c.totalFollowersLabel !== "Self-reported optional"
        ? c.totalFollowersLabel + " followers"
        : c.handle) + (c.audienceTier ? " · " + c.audienceTier + " tier" : "");
      var href = "/creator-profile?id=" + encodeURIComponent(c.id);
      var canShortlist = !c.isSample && c.id && c.id !== "me";
      var isSaved = canShortlist && shortlistedIds.has(c.id);
      var ugcPill = c.offersUgc ? '<span class="trust-badge is-cyan">UGC Ready</span>' : "";
      return (
        '<div class="suggestion-card">' +
        '<div>' +
        '<div class="suggestion-top">' +
        '<div class="suggestion-avatar" aria-hidden="true">' + avatarHtml + "</div>" +
        '<div class="suggestion-title-wrap">' +
        '<h3><a class="discover-card-title-link" href="' + esc(href) + '">' + esc(c.name) + "</a></h3>" +
        '<p class="suggestion-sub">' + esc(sub) + "</p>" +
        "</div>" +
        "</div>" +
        "</div>" +
        '<div class="suggestion-match-row">' +
        '<span class="suggestion-match-badge">' + esc(entry.fitLabel) + "</span>" +
        ugcPill +
        '<span class="suggestion-budget">' + esc(c.channels.length + " platform" + (c.channels.length === 1 ? "" : "s")) + "</span>" +
        "</div>" +
        '<div class="suggestion-reasons">' + reasonsHtml + "</div>" +
        '<div class="suggestion-card-actions">' +
        '<a class="suggestion-cta-hint" href="' + esc(href) + '">Open Media Kit &rarr;</a>' +
        (canShortlist
          ? '<button type="button" class="btn btn-secondary btn-sm btn-shortlist-toggle' + (isSaved ? " is-saved" : "") + '" data-shortlist-creator="' + esc(c.id) + '">' +
            (isSaved ? "✓ Shortlisted" : "+ Shortlist") +
            "</button>"
          : "") +
        "</div>" +
        "</div>"
      );
    }).join("");
  }

  async function loadCandidateCreators() {
    if (!matching) return;
    if (growth) {
      try {
        var sl = await growth.fetchShortlists();
        shortlistedIds = new Set(sl.filter(function (s) { return s.campaignId == null; }).map(function (s) { return s.creatorId; }));
      } catch (err) {
        shortlistedIds = new Set();
      }
    }
    var sampleList = profiles ? profiles.CREATORS.map(function (c) { return matching.normalizeCreatorRecord(bOrC(c), true); }) : [];
    function bOrC(x) { return x; }
    try {
      var res = await fetch(API_BASE + "/creators", { credentials: "include" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      var live = await res.json();
      var liveNormalized = live.map(function (c) { return matching.normalizeCreatorRecord(c, false); });
      candidateCreators = liveNormalized.concat(sampleList);
    } catch (err) {
      candidateCreators = sampleList;
    }
    renderCreatorSuggestions();
  }

  function setupSuggestionShortlistClicks() {
    var grid = document.getElementById("brand-suggestions-grid");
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
        renderCreatorSuggestions();
      } catch (err) {
        btn.disabled = false;
      }
    });
  }

  function updateProgress() {
    var draft = buildCurrentBrandDraft();
    var completed = 0;
    if (draft.companyName && draft.description) completed += 1;
    if (draft.industry) completed += 1;
    if (draft.targetPlatforms.length || draft.targetTiers.length) completed += 1;
    if (draft.partnerNiches.length) completed += 1;

    var percent = Math.round((completed / TRACKABLE_SECTIONS) * 100);
    var fill = document.getElementById("brand-progress-ring-fill");
    var label = document.getElementById("brand-progress-ring-label");
    if (fill) fill.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - percent / 100));
    if (label) label.textContent = percent + "%";

    syncBrandDraft();
    renderCreatorSuggestions();
  }

  function setupLogoUpload() {
    var input = document.getElementById("brand-logo-upload");
    var preview = document.getElementById("brand-logo-preview");
    var status = document.getElementById("brand-logo-status");
    if (!input || !preview) return;

    input.addEventListener("change", async function () {
      var file = input.files && input.files[0];
      if (!file) return;

      var reader = new FileReader();
      reader.onload = function (event) {
        currentLogoUrl = event.target.result;
        preview.innerHTML = "";
        var img = document.createElement("img");
        img.src = event.target.result;
        img.alt = "Your uploaded brand logo";
        preview.appendChild(img);
        syncBrandDraft();
      };
      reader.readAsDataURL(file);

      if (status) status.textContent = "Uploading...";
      try {
        var formData = new FormData();
        formData.append("photo", file);
        var response = await fetch(API_BASE + "/brands/me/photo", {
          method: "POST",
          credentials: "include",
          body: formData
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        var uploaded = await response.json();
        if (uploaded && uploaded.logoUrl) currentLogoUrl = uploaded.logoUrl;
        syncBrandDraft();
        if (status) status.textContent = "Logo saved.";
      } catch (err) {
        if (status) status.textContent = "Could not upload your logo right now. Please try again.";
      }
    });
  }

  function renderTags(container, labels, emptyText) {
    if (!container) return;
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

  function populateForm(profile) {
    currentBrandId = profile.id || null;
    currentLogoUrl = profile.logoUrl || null;
    document.getElementById("brand-company-name").value = profile.companyName || "";
    document.getElementById("brand-location").value = profile.location || "";
    document.getElementById("brand-website").value = profile.website || "";
    document.getElementById("brand-budget").value = profile.typicalBudget || "";
    document.getElementById("brand-description").value = profile.description || "";

    var preview = document.getElementById("brand-logo-preview");
    if (profile.logoUrl && preview) {
      preview.innerHTML = "";
      var img = document.createElement("img");
      img.src = profile.logoUrl;
      img.alt = "Your brand logo";
      preview.appendChild(img);
    } else if (preview && profiles && matching) {
      var pair = matching.colorPairFor(profile.id || profile.companyName);
      preview.innerHTML = profiles.brandAvatarSvg(
        pair[0],
        pair[1],
        matching.initialsMark(profile.companyName),
        "editor-" + (profile.id || "me")
      );
    }

    setActiveIndustry(profile.industry || "");
    setActiveChips("target-platforms", profile.targetPlatforms || []);
    setActiveChips("target-tiers", profile.targetTiers || []);
    setActiveChips("partner-niches", profile.partnerNiches || []);
    updateProgress();
  }

  function setupInputsAndObserver() {
    var editor = document.getElementById("brand-profile-content");
    var ring = document.getElementById("brand-progress-ring");
    if (editor && ring) {
      var observer = new IntersectionObserver(function (entries) {
        ring.hidden = !entries[entries.length - 1].isIntersecting;
      });
      observer.observe(editor);
    }

    [
      "brand-company-name",
      "brand-location",
      "brand-website",
      "brand-budget",
      "brand-description"
    ].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", updateProgress);
    });

    document.querySelectorAll("[data-brand-public-view]").forEach(function (link) {
      link.addEventListener("click", syncBrandDraft);
    });
  }

  function setupSave() {
    var saveBtn = document.getElementById("save-brand-profile");
    var feedback = document.getElementById("save-brand-feedback");
    var previewCard = document.getElementById("brand-profile-preview");
    if (!saveBtn) return;

    saveBtn.addEventListener("click", async function () {
      var draft = buildCurrentBrandDraft();
      if (draft.website && !/^https?:\/\//i.test(draft.website)) {
        feedback.textContent = "Enter a full website URL starting with https:// or http://.";
        document.getElementById("brand-website").focus();
        return;
      }

      feedback.textContent = "Saving...";
      saveBtn.disabled = true;
      try {
        var response = await fetch(API_BASE + "/brands/me", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(draft)
        });
        var data = response.headers.get("Content-Type")?.includes("json") ? await response.json() : null;
        if (!response.ok) {
          throw new Error((data && data.error) || "Could not save brand profile (HTTP " + response.status + ").");
        }
        if (data && data.id) currentBrandId = data.id;
        syncBrandDraft();
        feedback.textContent = "Brand profile saved.";

        var logoPreview = document.getElementById("brand-logo-preview");
        var cardAvatar = document.getElementById("brand-preview-avatar");
        if (logoPreview && cardAvatar) cardAvatar.innerHTML = logoPreview.innerHTML;
        document.getElementById("brand-preview-name").textContent = draft.companyName || "Your brand";
        document.getElementById("brand-preview-bio").textContent = draft.description || "No brand bio added yet.";
        var summaryTags = [];
        if (draft.industry) summaryTags.push(draft.industry);
        if (draft.location) summaryTags.push(draft.location);
        if (draft.typicalBudget) summaryTags.push(draft.typicalBudget);
        renderTags(document.getElementById("brand-preview-summary"), summaryTags, "No industry or budget set yet.");
        renderTags(document.getElementById("brand-preview-niches"), draft.partnerNiches, "No partner niches selected yet.");
        previewCard.hidden = false;
      } catch (err) {
        feedback.textContent = err.message;
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  async function checkAuthAndLoad() {
    var authCard = document.getElementById("brand-auth-required");
    var authHint = document.getElementById("brand-auth-hint");
    var content = document.getElementById("brand-profile-content");
    try {
      var meRes = await fetch(API_BASE + "/auth/me", { credentials: "include" });
      if (!meRes.ok) {
        authCard.hidden = false;
        return;
      }
      var me = await meRes.json();
      if (me.role !== "brand") {
        if (authHint) {
          authHint.textContent = "This profile editor is for brand accounts. You're currently signed in as a creator.";
        }
        authCard.hidden = false;
        return;
      }

      var profileRes = await fetch(API_BASE + "/brands/me", { credentials: "include" });
      if (!profileRes.ok) throw new Error("HTTP " + profileRes.status);
      populateForm(await profileRes.json());
      content.hidden = false;
      loadCandidateCreators();
    } catch (err) {
      console.error("Could not load brand profile.", err);
      if (authHint) authHint.textContent = "Could not load your brand profile right now. Reload to try again.";
      authCard.hidden = false;
    }
  }

  setupChipGroups();
  setupLogoUpload();
  setupInputsAndObserver();
  setupSuggestionShortlistClicks();
  setupSave();
  checkAuthAndLoad();
})();
