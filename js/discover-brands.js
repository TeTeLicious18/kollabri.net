(function () {
  "use strict";

  var API_BASE = "/api";
  var profiles = window.KollabriProfiles;
  var matching = window.KollabriMatching;

  function buildCard(brand) {
    var esc = profiles ? profiles.escapeHtml : function (v) { return String(v || ""); };
    var card = document.createElement(brand.id ? "a" : "article");
    card.className = brand.id ? "creator-card creator-card-link" : "creator-card";
    if (brand.id) {
      card.href = "/brand-profile?id=" + encodeURIComponent(brand.id);
    }

    var avatarInner = brand.logoUrl
      ? '<img src="' + esc(brand.logoUrl) + '" alt="">'
      : profiles
        ? profiles.brandAvatarSvg(brand.c1, brand.c2, brand.mark, "dir-" + brand.id)
        : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v16H4V4zm9 6a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v10h-7V10z"/></svg>';

    var tags = (brand.niches || []).slice(0, 3).map(function (n) {
      return '<span class="chip niche-tag">' + esc(n) + "</span>";
    }).join("");
    if (brand.typicalBudget) {
      tags += '<span class="chip audience-tag">' + esc(brand.typicalBudget) + "</span>";
    }

    card.innerHTML =
      '<div class="creator-card-header">' +
      '<div class="creator-avatar is-brand-logo" aria-hidden="true">' + avatarInner + "</div>" +
      "<div>" +
      "<h3>" + esc(brand.name) + "</h3>" +
      '<p class="creator-followers">' + esc(brand.category || "Industry not listed yet") + "</p>" +
      "</div>" +
      "</div>" +
      '<div class="creator-meta">' +
      (tags || (brand.bio ? '<span class="chip">' + esc(brand.bio) + "</span>" : "")) +
      "</div>";
    return card;
  }

  async function loadBrands() {
    var grid = document.getElementById("brand-grid");
    var countEl = document.getElementById("results-count");
    var emptyEl = document.getElementById("empty-state");
    var sampleBrands = profiles && matching
      ? profiles.BRANDS.map(function (b) { return matching.normalizeBrandRecord(b, true); })
      : [];
    var brands = [];
    try {
      var response = await fetch(API_BASE + "/brands", { credentials: "include" });
      if (!response.ok) throw new Error("API returned " + response.status);
      var liveBrands = await response.json();
      brands = (matching
        ? liveBrands.map(function (b) { return matching.normalizeBrandRecord(b, false); })
        : liveBrands
      ).concat(sampleBrands);
    } catch (err) {
      brands = sampleBrands;
    }

    grid.innerHTML = "";
    brands.forEach(function (brand) {
      grid.appendChild(buildCard(brand));
    });

    countEl.textContent = brands.length
      ? "Showing " + brands.length + " brand" + (brands.length === 1 ? "" : "s") + "."
      : "No brands have signed up yet.";
    emptyEl.hidden = brands.length !== 0;
    emptyEl.textContent = "No brands have signed up yet. Check back soon, or sign up yourself on the login page.";
    grid.hidden = brands.length === 0;
  }

  loadBrands();
})();
