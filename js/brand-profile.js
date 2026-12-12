(function () {
  "use strict";

  var profiles = window.KollabriProfiles;
  var campaignsStore = window.KollabriCampaigns;
  if (!profiles) {
    return;
  }

  function init() {
    var params = new URLSearchParams(window.location.search);
    var id = params.get("id") || "";
    var brand = profiles.getBrandById(id);

    if (!brand) {
      document.getElementById("brand-not-found").hidden = false;
      return;
    }

    document.title = "Kollabri — " + brand.name;
    document.getElementById("br-avatar").innerHTML = profiles.brandAvatarSvg(
      brand.c1,
      brand.c2,
      brand.mark,
      brand.id
    );
    document.getElementById("br-category").textContent = brand.category;
    document.getElementById("br-name").textContent = brand.name;
    document.getElementById("br-location").textContent = brand.location;
    document.getElementById("br-bio").textContent = brand.bio;

    var websiteEl = document.getElementById("br-website");
    if (brand.website) {
      websiteEl.href = brand.website;
    } else {
      websiteEl.hidden = true;
    }

    document.getElementById("br-budget").textContent = brand.typicalBudget;
    document.getElementById("br-tiers").textContent = brand.targetTiers;

    document.getElementById("br-platforms").innerHTML = (brand.platforms || [])
      .map(function (p) {
        var label = profiles.PLATFORM_LABELS[p] || p;
        return (
          '<span class="platform-icon ' +
          profiles.escapeHtml(p) +
          '" title="' +
          profiles.escapeHtml(label) +
          '">' +
          profiles.PLATFORM_ICONS[p] +
          "</span>"
        );
      })
      .join("");

    document.getElementById("br-niches").innerHTML = (brand.niches || [])
      .map(function (niche) {
        return '<span class="chip">' + profiles.escapeHtml(niche) + "</span>";
      })
      .join("");

    var listEl = document.getElementById("br-campaigns-list");
    var hintEl = document.getElementById("br-campaigns-hint");
    var matching = campaignsStore
      ? campaignsStore.getAll().filter(function (c) {
          return !c.repeatOf && c.brandName.toLowerCase() === brand.name.toLowerCase();
        })
      : [];

    if (matching.length) {
      hintEl.textContent =
        brand.name + " currently has " + matching.length + " open campaign announcement(s).";
      listEl.innerHTML = matching
        .map(function (c) {
          var url = "campaign.html?id=" + encodeURIComponent(c.id);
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
            profiles.escapeHtml(url) +
            '">Open campaign</a>' +
            "</div>"
          );
        })
        .join("");
    } else {
      hintEl.textContent =
        "No public campaign brief is open right now — check all active announcements from other brands below.";
      listEl.hidden = true;
    }

    var view = document.getElementById("brand-profile-view");
    view.hidden = false;
    view.querySelectorAll(".reveal").forEach(function (el) {
      el.classList.add("is-visible");
    });
  }

  init();
})();
