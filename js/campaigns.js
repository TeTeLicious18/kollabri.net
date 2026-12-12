(function () {
  "use strict";

  var store = window.KollabriCampaigns;
  if (!store) {
    return;
  }

  var state = {
    platform: "all",
    expandedId: null
  };

  function buildCampaignItem(campaign) {
    var esc = store.escapeHtml;
    var isExpanded = state.expandedId === campaign.id;

    var nichesHtml = (campaign.niches || [])
      .map(function (niche) {
        return '<span class="chip niche-tag">' + esc(niche) + "</span>";
      })
      .join("");

    var audienceText = (campaign.audienceSizes || []).join(", ") || "All sizes";
    var deadlineText = campaign.deadline || "Rolling applications";
    var detailUrl = "campaign.html?id=" + encodeURIComponent(campaign.id);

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
      (campaign.isCustom ? '<span class="status-badge connected">New</span>' : "") +
      "</div>" +
      '<h3 class="campaign-title">' + esc(campaign.title) + "</h3>" +
      '<p class="campaign-teaser">' + esc(campaign.summary) + "</p>" +
      '<div class="creator-meta campaign-tags">' +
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
      '<span class="detail-label">Target audience size</span>' +
      '<p class="detail-value">' + esc(audienceText) + "</p>" +
      "</div>" +
      "<div>" +
      '<span class="detail-label">Application deadline</span>' +
      '<p class="detail-value">' + esc(deadlineText) + "</p>" +
      "</div>" +
      "</div>" +
      '<p class="campaign-details-excerpt">' + esc(campaign.description) + "</p>" +
      '<div class="campaign-details-actions">' +
      '<a class="btn btn-primary btn-sm" href="' + esc(detailUrl) + '">Open campaign page</a>' +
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

    var all = store.getAll();
    var filtered = all.filter(function (c) {
      if (state.platform === "all") {
        return true;
      }
      return (c.platforms || []).indexOf(state.platform) !== -1;
    });

    listEl.innerHTML = "";
    filtered.forEach(function (campaign) {
      listEl.appendChild(buildCampaignItem(campaign));
    });

    if (countEl) {
      countEl.textContent =
        "Showing " + filtered.length + " of " + all.length + " open campaigns. Click an announcement to preview details.";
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
        render();
        listEl.querySelector('[data-campaign-id="' + CSS.escape(id) + '"] .campaign-summary-btn')?.focus({ preventScroll: true });
      });
    }

    var filterGroup = document.querySelector('[data-campaign-filter="platform"]');
    if (filterGroup) {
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
        state.platform = chip.getAttribute("data-filter-value");
        render();
      });
    }
  }

  setupInteractions();
  render();
})();
