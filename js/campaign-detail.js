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

  function showExistingApplication(campaignId) {
    var existing = store.getApplication(campaignId);
    var confirmedCard = document.getElementById("application-confirmed");
    var summaryEl = document.getElementById("application-summary");
    if (!existing || !confirmedCard || !summaryEl) {
      return;
    }
    summaryEl.textContent =
      "Submitted as " +
      existing.creatorName +
      " (" +
      existing.creatorEmail +
      ") — " +
      existing.note;
    confirmedCard.hidden = false;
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
    detailEl.querySelectorAll(".reveal").forEach(function (el) {
      el.classList.add("is-visible");
    });

    showExistingApplication(campaign.id);

    var form = document.getElementById("campaign-apply-form");
    var errorEl = document.getElementById("apply-form-error");
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var creatorName = document.getElementById("applicant-name").value.trim();
      var creatorEmail = document.getElementById("applicant-email").value.trim();
      var portfolioUrl = document.getElementById("applicant-portfolio").value.trim();
      var note = document.getElementById("applicant-note").value.trim();

      if (!creatorName || !creatorEmail || !portfolioUrl || !note) {
        errorEl.textContent = "Please fill in all required (*) fields before submitting.";
        errorEl.hidden = false;
        return;
      }

      errorEl.hidden = true;
      store.saveApplication(campaign.id, {
        creatorName: creatorName,
        creatorEmail: creatorEmail,
        portfolioUrl: portfolioUrl,
        note: note
      });
      form.reset();
      showExistingApplication(campaign.id);
      document.getElementById("application-confirmed").scrollIntoView({
        behavior: "smooth",
        block: "nearest"
      });
    });
  }

  init();
})();
