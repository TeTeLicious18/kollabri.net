(function () {
  "use strict";

  var store = window.KollabriCampaigns;
  if (!store) {
    return;
  }

  function getCampaignIdFromUrl() {
    var params = new URLSearchParams(window.location.search);
    return params.get("id") || "";
  }

  function init() {
    var id = getCampaignIdFromUrl();
    var campaign = store.getById(id);
    var notFoundEl = document.getElementById("campaign-not-found");
    var detailEl = document.getElementById("campaign-detail");

    if (!campaign) {
      if (notFoundEl) {
        notFoundEl.hidden = false;
      }
      return;
    }

    document.title = "Kollabri — " + campaign.title;
    document.getElementById("detail-brand").textContent = campaign.brandName;
    document.getElementById("detail-title").textContent = campaign.title;
    document.getElementById("detail-summary").textContent = campaign.summary;
    document.getElementById("detail-description").textContent = campaign.description;

    var bioEl = document.getElementById("detail-brand-bio");
    if (campaign.brandBio) {
      bioEl.textContent = "About " + campaign.brandName + ": " + campaign.brandBio;
    } else {
      bioEl.hidden = true;
    }

    var siteEl = document.getElementById("detail-website");
    if (campaign.brandWebsite && /^https?:\/\//i.test(campaign.brandWebsite)) {
      siteEl.href = campaign.brandWebsite;
      siteEl.hidden = false;
    }

    var tagsEl = document.getElementById("detail-tags");
    tagsEl.innerHTML = (campaign.niches || [])
      .map(function (niche) {
        return '<span class="chip niche-tag">' + store.escapeHtml(niche) + "</span>";
      })
      .join("");

    document.getElementById("detail-platforms").innerHTML = store.renderPlatformBadges(
      campaign.platforms
    );

    document.getElementById("detail-budget").textContent = campaign.budget;
    document.getElementById("detail-deliverables").textContent = campaign.deliverables;
    var audienceText = (campaign.audienceSizes || []).join(", ") || "All sizes";
    var deadlineText = campaign.deadline || "Rolling";
    document.getElementById("detail-audience-deadline").textContent =
      audienceText + " · Deadline: " + deadlineText;

    detailEl.hidden = false;
  }

  init();
})();
