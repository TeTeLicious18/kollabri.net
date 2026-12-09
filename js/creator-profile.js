(function () {
  "use strict";

  var profiles = window.KollabriProfiles;
  if (!profiles) {
    return;
  }

  function renderChipList(container, items) {
    container.innerHTML = (items || [])
      .map(function (label) {
        return '<span class="chip">' + profiles.escapeHtml(label) + "</span>";
      })
      .join("");
  }

  function init() {
    var params = new URLSearchParams(window.location.search);
    var id = params.get("id") || "";
    var creator = profiles.getCreatorById(id);

    if (!creator) {
      document.getElementById("creator-not-found").hidden = false;
      return;
    }

    document.title = "Kollabri — " + creator.name;
    document.getElementById("cr-avatar").innerHTML = profiles.creatorAvatarSvg(
      creator.c1,
      creator.c2,
      creator.id
    );
    document.getElementById("cr-handle").textContent = creator.handle;
    document.getElementById("cr-name").textContent = creator.name;
    document.getElementById("cr-bio").textContent = creator.bio;

    if (creator.featured) {
      document.getElementById("cr-featured-badge").hidden = false;
    }

    document.getElementById("cr-primary-tags").innerHTML =
      '<span class="chip niche-tag">' +
      profiles.escapeHtml(creator.niche) +
      "</span>" +
      '<span class="chip audience-tag">' +
      profiles.escapeHtml(creator.audience) +
      " tier</span>";

    document.getElementById("cr-total-followers").textContent = creator.totalFollowers;
    document.getElementById("cr-reach").textContent = creator.estimatedReach;
    document.getElementById("cr-platform-count").textContent = String(
      creator.channels.length
    );

    document.getElementById("cr-channels").innerHTML = creator.channels
      .map(function (ch) {
        var label = profiles.PLATFORM_LABELS[ch.platform] || ch.platform;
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
          profiles.escapeHtml(ch.handle) +
          " · " +
          profiles.escapeHtml(ch.followers) +
          " followers</span>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");

    renderChipList(document.getElementById("cr-ages"), creator.ageGroups);
    renderChipList(
      document.getElementById("cr-niches"),
      [creator.niche].concat(creator.extraNiches || [])
    );
    renderChipList(document.getElementById("cr-promote"), creator.promote);

    var view = document.getElementById("creator-profile-view");
    view.hidden = false;
    view.querySelectorAll(".reveal").forEach(function (el) {
      el.classList.add("is-visible");
    });

    var form = document.getElementById("invite-creator-form");
    var errorEl = document.getElementById("invite-error");
    var confirmedEl = document.getElementById("invite-confirmed");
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

  init();
})();
