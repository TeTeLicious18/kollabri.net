(function () {
  "use strict";

  var API_BASE = "/api";
  var isPreview = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) && document.body.dataset.page === "discover-brands";

  function buildSampleCard(brand) {
    var card = document.createElement("a");
    card.className = "creator-card creator-card-link editorial-brand-card";
    card.href = "brand-profile.html?id=" + encodeURIComponent(brand.id);
    card.dataset.editorialCover = brand.id;
    var name = document.createElement("h3");
    name.textContent = brand.name;
    var industry = document.createElement("p");
    industry.className = "creator-followers";
    industry.textContent = brand.category;
    var bio = document.createElement("p");
    bio.className = "marketplace-card-description";
    bio.textContent = brand.bio;
    card.append(name, industry, bio);
    return card;
  }

  function buildCard(brand) {
    var card = document.createElement("article");
    card.className = "creator-card";
    card.innerHTML =
      '<div class="creator-card-header">' +
      '<div class="creator-avatar" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v16H4V4zm9 6a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v10h-7V10zM6 6v2h2V6H6zm0 4v2h2v-2H6zm0 4v2h2v-2H6zm8-2v2h2v-2h-2zm0 4v2h2v-2h-2z"/></svg></div>' +
      "<div>" +
      "<h3>" + brand.companyName + "</h3>" +
      '<p class="creator-followers">' + (brand.industry || "Industry not listed yet") + "</p>" +
      "</div>" +
      "</div>" +
      '<div class="creator-meta">' +
      (brand.description ? '<span class="chip">' + brand.description + "</span>" : "") +
      "</div>";
    return card;
  }

  async function loadBrands() {
    var grid = document.getElementById("brand-grid");
    var countEl = document.getElementById("results-count");
    var emptyEl = document.getElementById("empty-state");
    var brands = [];
    try {
      if (isPreview) {
        brands = window.KollabriProfiles.getFeaturedBrands();
      } else {
        var response = await fetch(API_BASE + "/brands", { credentials: "include" });
        if (!response.ok) throw new Error("API returned " + response.status);
        brands = await response.json();
      }
    } catch (err) {
      countEl.textContent = "Could not load brands right now. Please try again later.";
      return;
    }

    grid.innerHTML = "";
    brands.forEach(function (brand) {
      grid.appendChild(isPreview ? buildSampleCard(brand) : buildCard(brand));
    });

    countEl.textContent = brands.length
      ? "Showing " + brands.length + (isPreview ? " sample" : "") + " brand" + (brands.length === 1 ? "" : "s") + "."
      : "No brands have signed up yet.";
    emptyEl.hidden = brands.length !== 0;
    emptyEl.textContent = "No brands have signed up yet. Check back soon, or sign up yourself on the login page.";
    grid.hidden = brands.length === 0;
  }

  loadBrands();
})();
