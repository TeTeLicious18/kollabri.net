(function () {
  "use strict";

  var store = window.KollabriCampaigns;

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
    if (!form || !store) {
      return;
    }

    function field(name) { return document.getElementById("campaign-" + name); }
    function type() {
      var option = form.querySelector('input[name="campaign-type"]:checked');
      return option ? option.value : "";
    }

    function updateType() {
      var content = type() === "content";
      var creatorPost = type() === "creator_post";
      field("content-fit").hidden = !content;
      field("style").disabled = !content;
      field("style").required = content;
      field("post-fit").hidden = !creatorPost;
      field("audience-location").disabled = !creatorPost;
      field("audience-location").required = creatorPost;
      field("audience-block").hidden = !creatorPost;
      field("platform-label").textContent = content ? "Intended brand channels (optional)" : "Creator publishing platforms";
      field("fit-hint").textContent = content
        ? "Choose niches and describe the creative style you want. Creators will send a portfolio."
        : "Describe where you want to reach people. Creators will include their main audience location.";
      var rights = field("rights");
      var postOnly = rights.querySelector('[value="post_only"]');
      postOnly.disabled = content;
      postOnly.hidden = content;
      if (content && rights.value === "post_only") rights.value = "";
    }

    function setChips(name, values) {
      document.querySelectorAll('[data-chip-group="' + name + '"] .chip').forEach(function (chip) {
        var active = (values || []).includes(chip.dataset.value || chip.textContent.trim());
        chip.classList.toggle("is-active", active);
        chip.setAttribute("aria-pressed", String(active));
      });
    }

    function showError(message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      errorEl.scrollIntoView({ block: "nearest" });
    }

    var sourceId = new URLSearchParams(window.location.search).get("repeat");
    var repeatOf = "";
    if (sourceId) {
      var notice = field("repeat-notice");
      notice.hidden = false;
      try {
        var source = store.getById(sourceId);
        var collaboration = source && store.getWorkflow(sourceId).collaboration;
        if (!collaboration || collaboration.stage !== "approved") {
          notice.textContent = "The previous collaboration is not available in this browser. You can still start a new brief.";
        } else {
          var offer = collaboration.offer;
          repeatOf = source.id;
          notice.textContent = "Repeat brief for " + offer.creatorName + ". Previous offer: " +
            store.formatPrice(offer.price) + " total, " + offer.days + " days, " + offer.revisions +
            " revisions. " + store.formatRights(offer) + ". Review the brief before publishing.";
          var defaults = {
            "brand-name": source.brandName,
            "brand-website": source.brandWebsite,
            "brand-email": source.contactEmail,
            "brand-bio": source.brandBio,
            "campaign-title": source.title + " - follow-up",
            "campaign-summary": source.summary,
            "campaign-description": source.description,
            "campaign-deliverables": offer.deliverables,
            "campaign-budget": store.formatPrice(offer.price),
            "campaign-shoot-location": collaboration.shootLocation,
            "campaign-rights": offer.rights,
            "campaign-style": source.style,
            "campaign-audience-location": source.audienceLocation || offer.audienceLocation
          };
          Object.keys(defaults).forEach(function (id) {
            document.getElementById(id).value = defaults[id] || "";
          });
          form.querySelector('[name="campaign-type"][value="' + store.campaignType(source) + '"]').checked = true;
          setChips("campaign-niches", source.niches);
          setChips("campaign-audience", source.audienceSizes);
          setChips("campaign-platforms", source.platforms);
        }
      } catch (e) {
        notice.textContent = "The previous collaboration could not be read from this browser. You can still start a new brief.";
      }
    }
    form.querySelectorAll('[name="campaign-type"]').forEach(function (option) {
      option.addEventListener("change", updateType);
    });
    updateType();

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
      var campaignType = type();
      var isContent = campaignType === "content";
      var style = isContent ? field("style").value.trim() : "";
      var audienceLocation = isContent ? "" : field("audience-location").value.trim();
      var platforms = getSelectedValues("campaign-platforms");

      if (!campaignType || !brandName || !contactEmail || !title || !summary || !description || !deliverables ||
          !budget || (isContent ? !style : !audienceLocation) || !field("rights").value ||
          (brandWebsite && !store.safeWebUrl(brandWebsite))) {
        showError("Complete the required fields and use an http or https link for the website.");
        return;
      }
      if (!isContent && !platforms.length) {
        showError("Choose at least one platform for the creator to post on.");
        return;
      }

      errorEl.hidden = true;
      var created;
      try {
        created = store.add({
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
          type: campaignType,
          style: style,
          audienceLocation: audienceLocation,
          shootLocation: field("shoot-location").value.trim(),
          requestedRights: field("rights").value,
          repeatOf: repeatOf,
          niches: getSelectedValues("campaign-niches"),
          audienceSizes: isContent ? [] : getSelectedValues("campaign-audience"),
          platforms: platforms
        });
      } catch (e) {
        showError("This browser could not save the campaign. Check that local storage is available before trying again.");
        return;
      }

      document.getElementById("published-title").textContent =
        created.title + " — " + created.brandName;
      document.getElementById("published-summary").textContent =
        "The brief is saved in this browser. Open the creator preview to make an offer or manage offers as the brand.";
      document.getElementById("published-view-link").href = store.campaignUrl(created.id, "brand");
      document.getElementById("published-creator-link").href = store.campaignUrl(created.id, "creator");

      publishedCard.hidden = false;
      if (!repeatOf) {
        form.reset();
        setChips("campaign-niches", []);
        setChips("campaign-audience", []);
        setChips("campaign-platforms", ["instagram"]);
        updateType();
      }
      publishedCard.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  setupChipGroups();
  setupForm();
})();
