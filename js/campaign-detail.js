(function () {
  "use strict";

  var store = window.KollabriCampaigns;
  var params = new URLSearchParams(window.location.search);
  var id = params.get("id") || "";
  var brandView = params.get("view") === "brand";
  var campaign = store.getById(id);
  var creatorPost = campaign && store.campaignType(campaign) === "creator_post";
  var dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
  var dateTimeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });
  var comparison = byId("offer-comparison");
  var sheet = byId("collaboration-sheet");

  function byId(name) { return document.getElementById(name); }
  function text(name, value) { byId(name).textContent = value; }
  function value(name) { return byId(name).value.trim(); }

  function make(tag, className, content) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (content != null) el.textContent = content;
    return el;
  }

  function button(label, style, type) {
    var el = make("button", "btn btn-" + style + " btn-sm", label);
    el.type = type || "button";
    return el;
  }

  function webLink(url, label) {
    var href = store.safeWebUrl(url);
    if (!href) return null;
    var link = make("a", "workflow-link", label);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }

  function fields(rows) {
    var list = make("dl", "workflow-facts");
    rows.forEach(function (row) {
      var item = make("div");
      item.append(make("dt", "detail-label", row[0]), make("dd", "", row[1]));
      list.append(item);
    });
    return list;
  }

  function offerFields(offer) {
    var rows = [
      ["Total price", store.formatPrice(offer.price)],
      ["Deliverables", offer.deliverables],
      ["Delivery after acceptance", offer.days + (offer.days === 1 ? " day" : " days")],
      ["Included revision rounds", offer.revisions],
      ["Usage rights after approval", store.formatRights(offer)]
    ];
    if (creatorPost) rows.push(["Main audience location (self-reported)", offer.audienceLocation]);
    return rows;
  }

  function syncRights() {
    var rights = value("offer-rights");
    var reuse = rights === "organic" || rights === "paid";
    byId("offer-rights-days-field").hidden = !reuse;
    byId("offer-rights-days").disabled = !reuse;
    byId("offer-rights-days").required = reuse;
  }

  function fillOffer(offer) {
    byId("offer-deliverables").value = offer.deliverables;
    byId("offer-price").value = offer.price / 100;
    byId("offer-days").value = offer.days;
    byId("offer-revisions").value = offer.revisions;
    byId("offer-rights").value = creatorPost || offer.rights !== "post_only" ? offer.rights : "";
    byId("offer-rights-days").value = offer.rightsDays || "";
    syncRights();
  }

  function showFailure(error) {
    var alert = byId("workflow-error");
    alert.textContent = error instanceof DOMException ?
      "This browser could not save the change. Check that local storage is available." : error.message;
    alert.hidden = false;
    alert.scrollIntoView({ block: "nearest" });
  }

  function perform(action, message) {
    byId("workflow-error").hidden = true;
    byId("workflow-feedback").hidden = true;
    var workflow;
    try {
      workflow = action();
    } catch (error) {
      showFailure(error);
      return;
    }
    renderWorkflow(workflow);
    var feedback = byId("workflow-feedback");
    feedback.textContent = message;
    feedback.hidden = false;
    feedback.focus();
  }

  function renderOffers(workflow) {
    var offers = workflow.offers;
    text("offer-count", offers.length === 0 ? "No offers yet. Open the creator view to submit an offer in this browser." :
      workflow.collaboration ? "The accepted offer is saved in the collaboration sheet below." :
        offers.length + (offers.length === 1 ? " offer." : " offers.") + " Compare the terms before accepting one offer for this brief.");
    comparison.replaceChildren();
    if (!offers.length) return;
    var grid = make("div", "workflow-choice-grid");
    offers.forEach(function (offer) {
      var accepted = workflow.collaboration && workflow.collaboration.offer.id === offer.id;
      var card = make("article", "workflow-offer" + (accepted ? " is-accepted" : ""));
      var header = make("div", "workflow-offer-header");
      header.append(make("h3", "", offer.creatorName));
      if (accepted) header.append(make("span", "status-badge connected", "Accepted"));
      card.append(header, fields(offerFields(offer)));
      var portfolio = webLink(offer.portfolioUrl, creatorPost ? "View channel or portfolio" : "View portfolio");
      if (portfolio) card.append(portfolio);
      card.append(make("p", "workflow-pitch", offer.note));
      if (!workflow.collaboration) {
        var accept = button("Accept offer", "primary");
        accept.setAttribute("aria-label", "Accept offer from " + offer.creatorName);
        accept.addEventListener("click", function () {
          if (!window.confirm("Accept " + offer.creatorName + "'s offer for " + store.formatPrice(offer.price) + " in this preview?")) return;
          perform(function () { return store.acceptOffer(id, offer.id); }, "Offer accepted. The collaboration sheet is now available in both views.");
          if (!byId("workflow-error").hidden) return;
          byId("collaboration-section").scrollIntoView({ block: "start" });
          byId("collaboration-heading").focus({ preventScroll: true });
        });
        card.append(accept);
      }
      grid.append(card);
    });
    comparison.append(grid);
  }

  function inputField(container, name, labelText, type, initialValue, required) {
    var field = make("div", "field");
    var label = make("label", "", labelText);
    label.htmlFor = name;
    var input = make(type === "textarea" ? "textarea" : "input");
    input.id = name;
    if (type !== "textarea") input.type = type;
    input.value = initialValue || "";
    input.required = required;
    if (type !== "datetime-local") input.maxLength = 500;
    field.append(label, input);
    container.append(field);
    return input;
  }

  function renderSheet(collaboration) {
    var offer = collaboration.offer;
    var stage = collaboration.stage;
    var actions = make("div", "workflow-actions");
    var info = make("div", "workflow-sheet-grid");
    var status = make("span", "status-badge" + (stage === "approved" ? " connected" : ""), store.COLLABORATION_STAGES[stage]);
    var heading = make("div", "workflow-offer-header");
    heading.append(make("h3", "", campaign.brandName + " × " + offer.creatorName), status);
    var agreed = make("div", "workflow-offer");
    agreed.append(make("h3", "", "Agreed terms"), fields(offerFields(offer)));
    var plan = make("div", "workflow-offer");
    plan.append(make("h3", "", "Schedule & approval"), fields([
      ["Filming", collaboration.shootDate ? dateTimeFormat.format(new Date(collaboration.shootDate)) + " (local time)" : "Not scheduled"],
      ["Location", collaboration.shootLocation || "To be agreed"],
      ["Delivery due", dateFormat.format(new Date(collaboration.deliveryDue))],
      ["Revisions requested", collaboration.changesRequested + " / " + offer.revisions]
    ]));
    var delivery = webLink(collaboration.deliveryUrl, "Open submitted delivery");
    if (delivery) plan.append(delivery);
    if (collaboration.reviewNote) plan.append(make("p", "workflow-pitch", "Changes requested: " + collaboration.reviewNote));
    info.append(agreed, plan);
    sheet.replaceChildren(heading, info, actions);

    if (brandView && stage !== "approved") {
      var schedule = make("form", "workflow-action");
      schedule.append(make("h3", "", "Plan the shoot"));
      var grid = make("div", "field-grid");
      var shootDate = inputField(grid, "shoot-date", "Filming date and time (local time)", "datetime-local", collaboration.shootDate, false);
      var location = inputField(grid, "shoot-location", "Filming location", "text", collaboration.shootLocation, false);
      schedule.append(grid, button("Save schedule", "secondary", "submit"));
      schedule.addEventListener("submit", function (event) {
        event.preventDefault();
        perform(function () {
          return store.updateCollaboration(id, "schedule", { date: shootDate.value, location: location.value.trim() });
        }, "Filming schedule saved.");
      });
      actions.append(schedule);
    }

    if (!brandView && (stage === "in_progress" || stage === "changes")) {
      var deliver = make("form", "workflow-action");
      deliver.append(make("h3", "", "Send work for review"));
      var url = inputField(deliver, "delivery-link", "Link to the files or creator post", "url", collaboration.deliveryUrl, true);
      url.placeholder = "https://example.com/delivery";
      deliver.append(button("Submit delivery", "primary", "submit"));
      deliver.addEventListener("submit", function (event) {
        event.preventDefault();
        perform(function () { return store.updateCollaboration(id, "deliver", { url: url.value.trim() }); }, "Delivery submitted for brand review.");
      });
      actions.append(deliver);
    }

    if (brandView && stage === "review") {
      var review = make("div", "workflow-action");
      var approve = button("Approve delivery", "primary");
      approve.addEventListener("click", function () {
        perform(function () { return store.updateCollaboration(id, "approve"); }, "Delivery approved.");
      });
      review.append(make("h3", "", "Review the delivery"), approve);
      if (collaboration.changesRequested < offer.revisions) {
        var request = make("form", "workflow-revision");
        var note = inputField(request, "revision-note", "What needs changing?", "textarea", "", true);
        request.append(button("Request revision", "secondary", "submit"));
        request.addEventListener("submit", function (event) {
          event.preventDefault();
          if (!note.value.trim()) {
            showFailure(new Error("Describe the revision before sending it."));
            return;
          }
          perform(function () { return store.updateCollaboration(id, "changes", { note: note.value.trim() }); }, "Revision requested.");
        });
        review.append(request);
      } else {
        review.append(make("p", "field-hint", "No included revisions remain."));
      }
      actions.append(review);
    }

    if (brandView && stage === "approved") {
      var repeat = make("a", "btn btn-primary btn-sm", "Repeat collaboration");
      repeat.href = "post-campaign.html?" + new URLSearchParams({ repeat: id });
      actions.append(repeat);
    }
  }

  function renderWorkflow(workflow) {
    byId("apply-section").hidden = brandView || Boolean(workflow.collaboration);
    byId("offers-section").hidden = !brandView;
    byId("collaboration-section").hidden = !workflow.collaboration;
    if (brandView) renderOffers(workflow);
    else {
      var hasSavedOffer = workflow.offers.some(function (offer) { return !offer.sample; });
      byId("application-confirmed").hidden = !hasSavedOffer;
      if (hasSavedOffer) {
        text("application-confirmed", "An offer is saved in this browser. Switch to Brand view to review it.");
      }
    }
    if (workflow.collaboration) renderSheet(workflow.collaboration);
  }

  function refreshWorkflow() {
    try {
      renderWorkflow(store.getWorkflow(id));
    } catch (error) {
      showFailure(error);
    }
  }

  function init() {
    if (brandView) {
      byId("campaign-back").href = "campaigns.html?view=brand";
      text("campaign-back", "← Back to manage campaigns");
      byId("detail-campaigns-link").href = "campaigns.html?view=brand";
      text("detail-campaigns-link", "Manage campaigns");
      byId("detail-messages-link").href = "messages.html?role=brand";
      byId("detail-workspace-link").href = "brands.html";
      text("detail-workspace-link", "Brand workspace");
      byId("detail-guide-link").href = "brands.html#how-it-works";
    }
    if (!campaign) {
      byId("campaign-not-found").hidden = false;
      return;
    }
    document.title = "Kollabri — " + campaign.title;
    text("detail-brand", campaign.brandName);
    text("detail-title", campaign.title);
    text("detail-summary", campaign.summary);
    text("detail-description", campaign.description);
    text("detail-type", store.TYPES[store.campaignType(campaign)]);
    text("detail-budget", campaign.budget);
    text("detail-deliverables", campaign.deliverables);
    text("detail-fit-label", creatorPost ? "Target audience" : "Preferred creative style");
    var audience = [campaign.audienceLocation, (campaign.audienceSizes || []).join(", ")].filter(Boolean);
    text("detail-fit", creatorPost ? (audience.join(" · ") || "Open to all audiences") : (campaign.style || "See campaign brief"));
    text("detail-deadline", campaign.deadline ? dateFormat.format(new Date(campaign.deadline + "T00:00:00")) : "Rolling");
    text("detail-location", campaign.shootLocation || "To be agreed");
    text("detail-rights", store.RIGHTS[campaign.requestedRights] || "To be agreed in the offer");
    if (campaign.brandBio) text("detail-brand-bio", "About " + campaign.brandName + ": " + campaign.brandBio);
    else byId("detail-brand-bio").hidden = true;
    var site = store.safeWebUrl(campaign.brandWebsite);
    if (site) {
      byId("detail-website").href = site;
      byId("detail-website").hidden = false;
    }
    (campaign.niches || []).forEach(function (niche) {
      byId("detail-tags").append(make("span", "chip niche-tag", niche));
    });
    byId("detail-platforms").innerHTML = store.renderPlatformBadges(campaign.platforms);
    byId("creator-preview-link").href = store.campaignUrl(id, "creator");
    byId("brand-preview-link").href = store.campaignUrl(id, "brand");
    var active = byId(brandView ? "brand-preview-link" : "creator-preview-link");
    active.classList.add("is-active");
    active.setAttribute("aria-current", "page");
    byId("campaign-detail").hidden = false;
    byId("campaign-detail").querySelectorAll(".reveal").forEach(function (el) { el.classList.add("is-visible"); });

    if (!brandView) {
      byId("applicant-audience-field").hidden = !creatorPost;
      byId("applicant-audience").disabled = !creatorPost;
      byId("applicant-audience").required = creatorPost;
      text("applicant-portfolio-label", creatorPost ? "Publishing channel URL *" : "Portfolio or work sample URL *");
      var postOnly = byId("offer-rights").querySelector('[value="post_only"]');
      postOnly.disabled = !creatorPost;
      postOnly.hidden = !creatorPost;
      if (campaign.requestedRights) byId("offer-rights").value = campaign.requestedRights;
      byId("offer-rights").addEventListener("change", syncRights);

      var legacy = store.getLegacyApplication(id);
      if (legacy) {
        byId("legacy-application-notice").hidden = false;
        byId("applicant-name").value = legacy.creatorName;
        byId("applicant-email").value = legacy.creatorEmail;
        byId("applicant-portfolio").value = legacy.portfolioUrl;
        byId("applicant-note").value = legacy.note;
      }
      byId("campaign-apply-form").addEventListener("submit", function (event) {
        event.preventDefault();
        var offer = {
          creatorName: value("applicant-name"),
          creatorEmail: value("applicant-email"),
          portfolioUrl: value("applicant-portfolio"),
          audienceLocation: creatorPost ? value("applicant-audience") : "",
          note: value("applicant-note"),
          deliverables: value("offer-deliverables"),
          price: Math.round(byId("offer-price").valueAsNumber * 100),
          days: byId("offer-days").valueAsNumber,
          revisions: byId("offer-revisions").valueAsNumber,
          rights: value("offer-rights"),
          rightsDays: value("offer-rights") === "post_only" ? null : byId("offer-rights-days").valueAsNumber
        };
        perform(function () { return store.submitOffer(id, offer); },
          "Offer saved for " + offer.creatorName + " at " + store.formatPrice(offer.price) + ". Open Brand view to compare offers.");
      });
    }

    try {
      var workflow = store.getWorkflow(id);
      if (!brandView && campaign.repeatOf && !workflow.collaboration) {
        var prior = store.getWorkflow(campaign.repeatOf).collaboration;
        if (prior) {
          text("repeat-creator-notice", "Follow-up for " + prior.offer.creatorName + ". Your previous terms are prefilled; review them before submitting.");
          byId("repeat-creator-notice").hidden = false;
          byId("applicant-name").value = prior.offer.creatorName || "";
          byId("applicant-email").value = prior.offer.creatorEmail || "";
          byId("applicant-portfolio").value = prior.offer.portfolioUrl || "";
          byId("applicant-audience").value = creatorPost ? prior.offer.audienceLocation || "" : "";
          fillOffer(prior.offer);
        }
      }
      renderWorkflow(workflow);
    } catch (error) {
      showFailure(error);
    }
    syncRights();
    window.addEventListener("storage", function (event) {
      if (event.key === store.WORKFLOW_KEY || event.key === null) refreshWorkflow();
    });
    window.addEventListener("pageshow", function (event) {
      if (event.persisted) refreshWorkflow();
    });
  }

  init();
})();
