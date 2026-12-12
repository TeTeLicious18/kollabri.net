(function () {
  "use strict";

  var store = window.KollabriCampaigns;
  if (!store) {
    return;
  }

  var brandView = new URLSearchParams(window.location.search).get("view") === "brand";
  var state = {
    platform: "all",
    type: "all",
    expandedId: null
  };

  function buildCampaignItem(campaign, workflow) {
    var esc = store.escapeHtml;
    var isExpanded = state.expandedId === campaign.id;
    var type = store.campaignType(campaign);
    var content = type === "content";
    var collaboration = workflow.collaboration;
    var offerCount = workflow.offers.length;
    var applied = workflow.offers.some(function (offer) { return !offer.sample; }) || store.getLegacyApplication(campaign.id);

    var nichesHtml = (campaign.niches || [])
      .map(function (niche) {
        return '<span class="chip niche-tag">' + esc(niche) + "</span>";
      })
      .join("");

    var audienceText = [campaign.audienceLocation, (campaign.audienceSizes || []).join(", ")].filter(Boolean).join(" · ");
    var fit = content ? (campaign.style || "See campaign brief") : (audienceText || "Open to all audiences");
    var deadlineText = campaign.deadline || "Rolling applications";
    var detailUrl = store.campaignUrl(campaign.id, brandView ? "brand" : "creator");
    var status = collaboration ? store.COLLABORATION_STAGES[collaboration.stage] :
      brandView ? (offerCount + (offerCount === 1 ? " offer" : " offers")) : (applied ? "Offer or application saved" : "");

    var item = document.createElement("article");
    item.className = "campaign-item" + (isExpanded ? " is-expanded" : "");
    item.setAttribute("data-campaign-id", campaign.id);

    item.innerHTML =
      '<button type="button" class="campaign-summary-btn" aria-expanded="' +
      (isExpanded ? "true" : "false") +
      '">' +
      '<div class="campaign-summary-main">' +
      '<div class="campaign-brand-row">' +
      '<span class="campaign-brand">' + esc(campaign.brandName) + "</span>" +
      (status ? '<span class="status-badge connected">' + esc(status) + "</span>" : "") +
      (campaign.repeatOf ? '<span class="status-badge">Repeat brief</span>' : "") +
      "</div>" +
      '<h3 class="campaign-title">' + esc(campaign.title) + "</h3>" +
      '<p class="campaign-teaser">' + esc(campaign.summary) + "</p>" +
      '<div class="creator-meta campaign-tags">' +
      '<span class="workflow-type">' + esc(store.TYPES[type]) + "</span>" +
      nichesHtml +
      '<span class="chip audience-tag">' + esc(campaign.budget) + "</span>" +
      "</div>" +
      "</div>" +
      '<div class="campaign-summary-side">' +
      '<div class="creator-platforms">' + store.renderPlatformBadges(campaign.platforms) + "</div>" +
      '<span class="campaign-chevron" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>' +
      "</span>" +
      "</div>" +
      "</button>" +
      '<div class="campaign-details-panel"' + (isExpanded ? "" : " hidden") + ">" +
      '<div class="campaign-details-grid">' +
      "<div>" +
      '<span class="detail-label">Deliverables</span>' +
      '<p class="detail-value">' + esc(campaign.deliverables) + "</p>" +
      "</div>" +
      "<div>" +
      '<span class="detail-label">' + (content ? "Preferred creative style" : "Target audience") + "</span>" +
      '<p class="detail-value">' + esc(fit) + "</p>" +
      "</div>" +
      "<div>" +
      '<span class="detail-label">Application deadline</span>' +
      '<p class="detail-value">' + esc(deadlineText) + "</p>" +
      "</div>" +
      "</div>" +
      '<p class="campaign-details-excerpt">' + esc(campaign.description) + "</p>" +
      '<div class="campaign-details-actions">' +
      '<a class="btn btn-primary btn-sm" href="' + esc(detailUrl) + '">' +
      (collaboration ? "Open collaboration sheet" : brandView ? "Compare offers" : "Open campaign page") + "</a>" +
      "</div>" +
      "</div>";

    return item;
  }

  function render() {
    var listEl = document.getElementById("campaign-list");
    var countEl = document.getElementById("campaign-count");
    var emptyEl = document.getElementById("campaign-empty");
    if (!listEl) {
      return;
    }

    var errorEl = document.getElementById("campaign-list-error");
    errorEl.hidden = true;
    listEl.replaceChildren();
    var all, filtered;
    try {
      all = store.getAll().map(function (campaign) {
        return { campaign: campaign, workflow: store.getWorkflow(campaign.id) };
      }).filter(function (entry) {
        var campaign = entry.campaign;
        if (!brandView) return !campaign.repeatOf;
        return campaign.isCustom || campaign.id === store.DEMO_ID || entry.workflow.offers.length > 0;
      });
      filtered = all.filter(function (entry) {
        var campaign = entry.campaign;
        return (state.type === "all" || store.campaignType(campaign) === state.type) &&
          (state.platform === "all" || (campaign.platforms || []).includes(state.platform));
      });
      filtered.forEach(function (entry) {
        listEl.appendChild(buildCampaignItem(entry.campaign, entry.workflow));
      });
    } catch (error) {
      errorEl.textContent = "The campaign list could not be loaded from this browser. Check that local storage is available.";
      errorEl.hidden = false;
      listEl.replaceChildren();
      listEl.hidden = true;
      countEl.textContent = "";
      emptyEl.hidden = true;
      return;
    }

    if (countEl) {
      countEl.textContent =
        "Showing " + filtered.length + " of " + all.length + " briefs" +
        (brandView ? " in this browser preview, including the sample campaign." : ". Select an announcement to preview it.");
    }
    if (emptyEl) {
      emptyEl.hidden = filtered.length !== 0;
    }
    listEl.hidden = filtered.length === 0;
  }

  function setupInteractions() {
    var listEl = document.getElementById("campaign-list");
    if (listEl) {
      listEl.addEventListener("click", function (event) {
        if (event.target.closest("a")) {
          return;
        }
        var summaryBtn = event.target.closest(".campaign-summary-btn");
        if (!summaryBtn) {
          return;
        }
        var item = summaryBtn.closest(".campaign-item");
        if (!item) {
          return;
        }
        var id = item.getAttribute("data-campaign-id");
        state.expandedId = state.expandedId === id ? null : id;
        listEl.querySelectorAll(".campaign-item").forEach(function (card) {
          var open = card.dataset.campaignId === state.expandedId;
          card.classList.toggle("is-expanded", open);
          card.querySelector(".campaign-summary-btn").setAttribute("aria-expanded", String(open));
          card.querySelector(".campaign-details-panel").hidden = !open;
        });
      });
    }

    document.querySelectorAll("[data-campaign-filter]").forEach(function (filterGroup) {
      filterGroup.addEventListener("click", function (event) {
        var chip = event.target.closest(".chip");
        if (!chip || !filterGroup.contains(chip)) {
          return;
        }
        filterGroup.querySelectorAll(".chip").forEach(function (c) {
          c.classList.remove("is-active");
          c.setAttribute("aria-pressed", "false");
        });
        chip.classList.add("is-active");
        chip.setAttribute("aria-pressed", "true");
        state[filterGroup.dataset.campaignFilter] = chip.dataset.filterValue;
        render();
      });
    });
  }

  function setupBrandView() {
    function link(id, href, label) {
      var el = document.getElementById(id);
      el.href = href;
      el.textContent = label;
    }
    var heading = document.getElementById("campaigns-heading");
    var accent = heading.querySelector("span");
    accent.classList.remove("creator-gradient");
    accent.textContent = "campaigns";
    heading.replaceChildren("Manage ", accent);
    heading.closest(".page-hero").classList.remove("creator-hero");
    heading.parentElement.querySelector(".showcase-eyebrow").classList.remove("creator-theme");
    document.title = "Kollabri — Manage Campaigns";
    document.getElementById("campaigns-intro").textContent =
      "Compare creator offers and open your collaboration sheets. Try the sample brief to see how it works without posting a campaign.";
    document.getElementById("campaign-list-heading").textContent = "Your campaign previews";
    link("campaigns-workspace-link", "brands.html", "Brand workspace");
    link("campaigns-messages-link", "messages.html?role=brand", "Messages");
    link("campaigns-guide-link", "brands.html#how-it-works", "How it works");
    link("campaigns-primary-link", "post-campaign.html", "Post a campaign");
    link("campaigns-role-link", "campaigns.html", "Creator preview");
  }

  if (brandView) setupBrandView();

  function initCampaignsContent() {
    setupInteractions();
    render();
    window.addEventListener("storage", function (event) {
      if (event.key === store.WORKFLOW_KEY || event.key === null) render();
    });
    window.addEventListener("pageshow", function (event) {
      if (event.persisted) render();
    });
  }

  // Only signed-in accounts can browse campaign briefs; everyone else sees a sign-in prompt
  // instead of the filters and listings (mirrors creators.js's checkAuthAndLoad).
  async function checkAuthAndInit() {
    var authRequired = document.getElementById("auth-required");
    var content = document.getElementById("campaigns-content");
    try {
      var response = await fetch("/api/auth/me", { credentials: "include" });
      if (!response.ok) {
        authRequired.hidden = false;
        return;
      }
      await response.json();
    } catch (err) {
      authRequired.hidden = false;
      return;
    }
    content.hidden = false;
    initCampaignsContent();
  }

  checkAuthAndInit();
})();
