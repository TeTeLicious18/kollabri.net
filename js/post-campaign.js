(function () {
  "use strict";

  function setupChipGroups() {
    document.querySelectorAll("[data-chip-group]").forEach(function (group) {
      group.addEventListener("click", function (event) {
        var chip = event.target.closest(".chip");
        if (!chip || !group.contains(chip)) {
          return;
        }
        chip.classList.toggle("is-active");
        chip.setAttribute("aria-pressed", chip.classList.contains("is-active"));
      });
    });
  }

  function getSelectedValues(groupName) {
    var group = document.querySelector('[data-chip-group="' + groupName + '"]');
    if (!group) {
      return [];
    }
    return Array.prototype.map.call(group.querySelectorAll(".chip.is-active"), function (chip) {
      return chip.getAttribute("data-value") || chip.textContent.trim();
    });
  }

  function setupForm() {
    var form = document.getElementById("post-campaign-form");
    var errorEl = document.getElementById("campaign-form-error");
    var publishedCard = document.getElementById("campaign-published-card");
    if (!form || !window.KollabriCampaigns) {
      return;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var brandName = document.getElementById("brand-name").value.trim();
      var brandWebsite = document.getElementById("brand-website").value.trim();
      var contactEmail = document.getElementById("brand-email").value.trim();
      var brandBio = document.getElementById("brand-bio").value.trim();
      var title = document.getElementById("campaign-title").value.trim();
      var summary = document.getElementById("campaign-summary").value.trim();
      var description = document.getElementById("campaign-description").value.trim();
      var deliverables = document.getElementById("campaign-deliverables").value.trim();
      var budget = document.getElementById("campaign-budget").value.trim();
      var deadline = document.getElementById("campaign-deadline").value;

      if (!brandName || !contactEmail || !title || !summary || !description || !deliverables || !budget) {
        errorEl.textContent = "Please complete all required (*) brand and campaign fields before publishing.";
        errorEl.hidden = false;
        return;
      }

      errorEl.hidden = true;

      var created = window.KollabriCampaigns.add({
        brandName: brandName,
        brandWebsite: brandWebsite,
        contactEmail: contactEmail,
        brandBio: brandBio,
        title: title,
        summary: summary,
        description: description,
        deliverables: deliverables,
        budget: budget,
        deadline: deadline,
        niches: getSelectedValues("campaign-niches"),
        audienceSizes: getSelectedValues("campaign-audience"),
        platforms: getSelectedValues("campaign-platforms")
      });

      document.getElementById("published-title").textContent =
        created.title + " — " + created.brandName;
      document.getElementById("published-summary").textContent =
        "Your announcement is now visible in the creator campaign list and has its own dedicated page.";
      document.getElementById("published-view-link").setAttribute(
        "href",
        "campaign.html?id=" + encodeURIComponent(created.id)
      );

      publishedCard.hidden = false;
      form.reset();
      publishedCard.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  setupChipGroups();
  setupForm();
})();
