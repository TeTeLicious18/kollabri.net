(function () {
  "use strict";

  var API_BASE = "/api";
  var TRACKABLE_SECTIONS = 5; // about, platforms, age-groups, niches, promote
  var RING_CIRCUMFERENCE = 175.93; // 2 * PI * r(28), matches the SVG in creators.html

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

  // "Connect" only reports status today: real OAuth sync needs each platform's
  // API approval and a backend, which don't exist yet (see repo issues).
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
        preview.innerHTML = "";
        var img = document.createElement("img");
        img.src = event.target.result;
        img.alt = "Your uploaded profile photo";
        preview.appendChild(img);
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
      if (!row.handle.value.trim()) throw new Error("Add your " + audiencePlatforms[platform] + " handle before reporting audience numbers.");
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

  // Recomputes how many of the 5 profile sections have any data, and
  // updates the fixed progress ring plus the "Platforms connected" stat.
  function updateProgress() {
    var name = document.getElementById("creator-name").value.trim();
    var bio = document.getElementById("creator-bio").value.trim();
    var handles = getHandleValues();
    var platformsFilled = [
      handles.instagramHandle,
      handles.youTubeHandle,
      handles.tikTokHandle,
      handles.facebookHandle
    ].filter(Boolean).length;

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

    document.getElementById("creator-platform-count").textContent = platformsFilled + " / 4 platform handles added";
  }

  function populateForm(profile) {
    document.getElementById("creator-name").value = profile.displayName || "";
    document.getElementById("creator-bio").value = profile.bio || "";
    document.getElementById("instagram-handle").value = profile.instagramHandle || "";
    document.getElementById("youtube-handle").value = profile.youTubeHandle || "";
    document.getElementById("tiktok-handle").value = profile.tikTokHandle || "";
    var fbInput = document.getElementById("facebook-handle");
    if (fbInput) {
      fbInput.value = profile.facebookHandle || "";
    }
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
      if (el) el.addEventListener("input", updateProgress);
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
      var handles = getHandleValues();
      var payload = {
        displayName: name,
        bio: bio,
        instagramHandle: handles.instagramHandle,
        youTubeHandle: handles.youTubeHandle,
        tikTokHandle: handles.tikTokHandle,
        facebookHandle: handles.facebookHandle,
        ageGroups: getSelectedChipLabels("age-groups"),
        niches: getSelectedChipLabels("niches"),
        promoteCategories: getSelectedChipLabels("promote")
      };

      if (audienceSupported) {
        try {
          payload.channelMetrics = collectAudience();
        } catch (err) {
          feedback.textContent = err.message;
          return;
        }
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

  setupChipGroups();
  setupConnectButtons();
  setupAvatarUpload();
  setupAudience();
  setupProgressTracking();
  setupSave();
  checkAuthAndLoad();
})();
