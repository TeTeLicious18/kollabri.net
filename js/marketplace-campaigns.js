(function () {
  "use strict";

  const { element, showError, request, money, parseMoney, perSpot, validTerms, terms, openChat, offerEditor, isLocalPreview, platformNames } =
    window.MarketplaceUI;
  const byId = (id) => document.getElementById(id);
  const grid = byId("marketplace-grid");
  if (!grid) return;
  const filters = byId("marketplace-filters");
  const includeClosed = byId("marketplace-include-closed");
  const switcher = document.querySelector(".marketplace-switcher");
  const tabs = switcher.querySelectorAll("[data-listings-view]");
  const more = byId("marketplace-more");
  const status = byId("marketplace-status");
  const listingDialog = byId("listing-dialog");
  const listingContent = byId("listing-dialog-content");
  const listingError = byId("listing-dialog-error");
  const applyDialog = byId("apply-listing-dialog");
  const postDialog = byId("post-listing-dialog");
  const postForm = byId("post-listing-form");
  const signIn = byId("marketplace-sign-in");
  const initial = new URLSearchParams(window.location.search);
  const initialRole = initial.get("role");
  let view;
  let member = null;
  let nextOffset = 0;
  let listVersion = 0;
  let detailVersion = 0;
  let applicationVersion = 0;

  function changeUrl(change) {
    const url = new URL(window.location.href);
    change(url.searchParams);
    window.history.replaceState(null, "", url);
  }

  function setView(next) {
    view = next;
    const mine = view === "mine";
    const campaigns = mine && member?.role !== "creator";
    includeClosed.closest("label").hidden = !campaigns || !member;
    byId("marketplace-collaboration-preview").hidden = !mine || !isLocalPreview();
    filters.hidden = mine && !member;
    byId("marketplace-board-title").textContent = mine ? (campaigns ? "My campaigns" : "My listings") : "Browse listings";
    signIn.href = mine ? "login.html?mine=1" : "login.html?post=1";
    signIn.textContent = mine ? "Log in to see your " + (campaigns ? "campaigns" : "listings") : "Log in to post";
    tabs.forEach((tab) => {
      const active = tab.dataset.listingsView === view;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
    changeUrl((params) => {
      if (mine) {
        params.set("mine", "1");
        params.delete("role");
      } else {
        params.delete("mine");
        params.set("role", view);
      }
    });
  }

  function roleBadge(listing) {
    return element("span", "marketplace-badge", listing.ownerRole === "creator" ? "Creator rate" : "Brand budget");
  }

  function spots(count) {
    return count + (count === 1 ? " spot" : " spots");
  }

  function link(text, href, className = "btn btn-secondary btn-sm") {
    const anchor = element("a", className, text);
    anchor.href = href;
    return anchor;
  }

  function applicationsFor(listing, heading) {
    const listingPath = "/listings/" + encodeURIComponent(listing.id);
    const panel = element("section", "campaign-applicants");
    const toggle = element("button", "campaign-applicants-toggle");
    const toolbar = element("div", "campaign-applicants-toolbar");
    const refresh = element("button", "btn btn-secondary btn-sm", "Refresh");
    const feedback = element("p", "field-hint");
    const error = element("p", "marketplace-error");
    const list = element("ul", "campaign-applicant-list");
    let busy = false;
    let applicants = [];
    panel.id = "campaign-applicants-" + listing.id;
    panel.hidden = true;
    panel.setAttribute("aria-label", "Creator applications for " + listing.title);
    toggle.type = refresh.type = "button";
    toggle.setAttribute("aria-controls", panel.id);
    toggle.setAttribute("aria-expanded", "false");
    toggle.append(element("span", "", listing.title), element("small", "", "View applications"));
    heading.replaceChildren(toggle);
    feedback.setAttribute("role", "status");
    error.setAttribute("role", "alert");
    error.hidden = true;
    toolbar.append(element("h4", "", "Creator applications"), refresh);
    panel.append(toolbar, feedback, error, list);

    function render(focusId) {
      let focus;
      list.replaceChildren(...applicants.map((applicant) => {
        const row = element("li", "campaign-applicant");
        const identity = element("div", "campaign-applicant-identity");
        const accepted = applicant.status === "accepted";
        const pending = applicant.status === "pending";
        const state = accepted ? "Accepted" : pending ? "Pending"
          : applicant.status === "awaiting_update" ? "Awaiting updated application" : "Not accepted";
        identity.append(element("strong", "", applicant.creatorName),
          element("span", "marketplace-badge" + (accepted ? " is-agreed" : ""), state));
        row.append(identity);
        if (applicant.offer) {
          row.append(element("p", "field-hint",
            money(applicant.offer.totalMinor, listing.currency) + " total / " + spots(applicant.offer.spotCount)));
          if (applicant.offer.note) row.append(element("p", "campaign-applicant-note", applicant.offer.note));
        }
        if (accepted) {
          const message = link("Message creator", openChat(applicant.id), "btn btn-primary btn-sm");
          row.append(message);
          if (applicant.id === focusId) focus = message;
        } else if (pending && applicant.offer) {
          const actions = element("div", "marketplace-offer-actions");
          const accept = element("button", "btn btn-primary btn-sm", "Accept application");
          const decline = element("button", "btn btn-secondary btn-sm", "Decline");
          accept.type = decline.type = "button";
          accept.addEventListener("click", () => decideApplication(applicant, "accept"));
          decline.addEventListener("click", () => decideApplication(applicant, "decline"));
          actions.append(accept, decline);
          row.append(actions);
        }
        return row;
      }));
      if (focusId && panel.isConnected && !panel.hidden) (focus || toggle).focus();
    }

    function setBusy(value) {
      busy = value;
      refresh.disabled = value;
      list.querySelectorAll("button").forEach((button) => { button.disabled = value; });
    }

    async function refreshApplications() {
      if (busy) return;
      setBusy(true);
      showError(error, "");
      feedback.textContent = "Loading applications...";
      try {
        applicants = await request(listingPath + "/applications");
        render();
        feedback.textContent = applicants.length ? "" : "No creators have applied to this campaign yet.";
      } catch (err) {
        applicants = [];
        render();
        feedback.textContent = "";
        showError(error, "Could not load applications. " + err.message);
      } finally {
        setBusy(false);
      }
    }

    async function decideApplication(applicant, action) {
      if (busy) return;
      const accepting = action === "accept";
      if (accepting && !window.confirm("Accept " + applicant.creatorName + "'s application for " +
          money(applicant.offer.totalMinor, listing.currency) + "? This opens chat but does not send payment.")) return;
      setBusy(true);
      showError(error, "");
      feedback.textContent = "Saving decision...";
      try {
        const thread = await request("/negotiations/" + encodeURIComponent(applicant.id) + "/offers/" +
          encodeURIComponent(applicant.offer.id) + "/decision", { method: "POST", body: { action } });
        const agreement = thread.agreement;
        applicant.status = agreement ? "accepted" : "not_accepted";
        applicant.offer = agreement ? { ...agreement, note: agreement.text } : null;
        render(applicant.id);
        feedback.textContent = agreement ? "Application accepted. You can now message " + applicant.creatorName + "."
          : "Application declined.";
      } catch (err) {
        feedback.textContent = "";
        if (err.status === 409) {
          setBusy(false);
          await refreshApplications();
        }
        showError(error, err.message);
      } finally {
        setBusy(false);
      }
    }

    toggle.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
      toggle.lastElementChild.textContent = panel.hidden ? "View applications" : "Hide applications";
      if (!panel.hidden) refreshApplications();
    });
    refresh.addEventListener("click", refreshApplications);
    return panel;
  }

  function renderCard(listing) {
    const card = element("article", "creator-card marketplace-card");
    card.dataset.editorialCover = listing.id;
    const badges = element("div", "marketplace-card-header");
    badges.append(roleBadge(listing), element("span", "marketplace-badge", platformNames[listing.platform]));
    if (listing.status === "closed") badges.append(element("span", "marketplace-badge", "Closed"));

    const creator = listing.ownerRole === "creator";
    const pricing = element("div", "marketplace-card-price");
    pricing.append(
      element("strong", "", creator ? perSpot(listing.totalMinor, listing.spotCount, listing.currency) + " per spot"
        : money(listing.totalMinor, listing.currency) + " total"),
      element("p", "field-hint", spots(listing.spotCount) + " / " + listing.format)
    );
    const details = link("View listing", "marketplace.html?listing=" + encodeURIComponent(listing.id));
    details.setAttribute("aria-label", "View listing: " + listing.title);
    details.addEventListener("click", (event) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openListing(listing.id);
    });
    const actions = element("div", "marketplace-card-actions");
    const error = element("p", "marketplace-error");
    error.setAttribute("role", "alert");
    error.hidden = true;
    const chat = chatAction(listing, error);
    if (chat) actions.append(chat);
    actions.append(details);
    const heading = element("h3", "", listing.title);
    card.append(badges, heading, element("p", "field-hint", listing.ownerName),
      element("p", "marketplace-card-description", listing.description), pricing, actions, error);
    if (view === "mine" && member?.role === "brand" && listing.ownerRole === "brand" && listing.isMine) {
      card.append(applicationsFor(listing, heading));
    }
    return card;
  }

  async function loadListings(append = false) {
    const version = ++listVersion;
    const mine = view === "mine";
    const error = byId("marketplace-error");
    if (!append) {
      nextOffset = 0;
      grid.replaceChildren();
      more.hidden = true;
    }
    showError(error, "");
    if (mine && !member) {
      status.textContent = signIn.hidden ? "" : "Log in to view campaigns from your account.";
      return;
    }

    const params = new URLSearchParams(new FormData(filters));
    for (const key of ["q", "platform", "currency"]) {
      if (!params.get(key).trim()) params.delete(key);
    }
    const activeCampaigns = mine && member.role === "brand" && !includeClosed.checked;
    if (mine) {
      params.set("mine", "true");
      if (activeCampaigns) params.set("status", "open");
    } else if (view !== "all") params.set("role", view);
    if (append) params.set("offset", String(nextOffset));
    more.disabled = true;
    status.textContent = "Loading listings...";
    try {
      const { items, hasMore } = await request("/listings?" + params);
      if (version !== listVersion) return;
      if (mine && items.some((listing) => listing.isMine !== true)) {
        throw new Error("The server returned listings that do not belong to your account.");
      }
      nextOffset += items.length;
      grid.append(...items.map(renderCard));
      more.hidden = !hasMore;
      status.textContent = nextOffset ? "Showing " + nextOffset + (nextOffset === 1 ? " listing." : " listings.")
        : activeCampaigns ? "No active campaigns match your filters."
          : mine ? "No listings here yet. Post a listing or clear your filters." : "No listings match your filters.";
    } catch (err) {
      if (version === listVersion) {
        if (mine && err.status === 401) {
          byId("marketplace-post").hidden = true;
          signIn.hidden = false;
        }
        status.textContent = "";
        showError(error, "Could not load listings. " + err.message);
      }
    } finally {
      if (version === listVersion) more.disabled = false;
    }
  }

  function chatAction(listing, error, isCurrent = () => true) {
    const applying = listing.ownerRole === "brand";
    if (listing.negotiationId) return link(applying ? "View application" : "Open chat",
      openChat(listing.negotiationId), "btn btn-primary");
    if (listing.status === "closed" || listing.isMine || member?.role === listing.ownerRole) return null;
    const listingPath = "/listings/" + encodeURIComponent(listing.id);
    const login = "login.html?listing=" + encodeURIComponent(listing.id);
    if (!member) return link(applying ? "Log in to apply" : "Log in to chat", login, "btn btn-primary");

    const label = applying ? "Apply" : "Start chat";
    const button = element("button", "btn btn-primary", label);
    button.type = "button";
    if (applying) {
      button.addEventListener("click", () => openApplication(listing));
      return button;
    }
    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "Opening chat...";
      showError(error, "");
      try {
        const thread = await request(listingPath + "/negotiations", {
          method: "POST",
          body: { totalMinor: listing.totalMinor, spotCount: listing.spotCount }
        });
        if (isCurrent() && button.isConnected) window.location.href = openChat(thread.id);
      } catch (err) {
        if (!isCurrent() || !button.isConnected) return;
        if (err.status === 409 && err.data?.negotiationId) window.location.href = openChat(err.data.negotiationId);
        else if (err.status === 401) window.location.href = login;
        else showError(error, err.message);
      } finally {
        button.disabled = false;
        button.textContent = label;
      }
    });
    return button;
  }

  function openApplication(listing) {
    const version = ++applicationVersion;
    const id = encodeURIComponent(listing.id);
    byId("apply-listing-title").textContent = "Apply to " + listing.title;
    byId("apply-listing-intro").textContent = "Keep the listed budget of " +
      money(listing.totalMinor, listing.currency) + " or enter your own price. Chat opens after the brand accepts.";
    const field = offerEditor(byId("apply-listing-form"), listing, {
      label: "Submit application",
      async submit(body) {
        try {
          const thread = await request("/listings/" + id + "/negotiations", { method: "POST", body });
          if (version === applicationVersion) window.location.href = openChat(thread.id);
        } catch (err) {
          if (version !== applicationVersion) return;
          if (err.status === 409 && err.data?.negotiationId) window.location.href = openChat(err.data.negotiationId);
          else if (err.status === 401) window.location.href = "login.html?listing=" + id;
          else throw err;
        }
      }
    });
    applyDialog.showModal();
    field.focus();
  }

  function renderListing(listing, version) {
    byId("listing-dialog-title").textContent = listing.title;
    const intro = element("div", "marketplace-card-header");
    intro.append(roleBadge(listing), element("span", "field-hint", listing.ownerName + " / "
      + platformNames[listing.platform] + " / " + listing.format));
    listingContent.replaceChildren(intro, element("p", "marketplace-description", listing.description),
      terms(listing.totalMinor, listing.spotCount, listing.currency));

    if (listing.status === "closed") {
      listingContent.append(element("p", "field-hint", "Closed to new offers. Existing conversations can continue."));
    }
    const chat = chatAction(listing, listingError, () => version === detailVersion);
    if (chat) {
      if (member && !listing.negotiationId) {
        listingContent.append(element("p", "field-hint",
          listing.ownerRole === "brand" ? "Apply at the listed price or propose your own. Chat opens after the brand accepts."
            : "Start with the listed terms. You can adjust the price or number of spots in chat."));
      }
      listingContent.append(chat);
    } else if (listing.status === "closed") {
      return;
    } else if (listing.isMine) {
      const close = element("button", "btn btn-secondary btn-sm", "Close listing");
      close.type = "button";
      close.addEventListener("click", async () => {
        if (!window.confirm("Close this listing to new offers? Existing chats stay open.")) return;
        close.disabled = true;
        showError(listingError, "");
        try {
          const updated = await request("/listings/" + listing.id, { method: "PATCH", body: { status: "closed" } });
          if (version === detailVersion) renderListing(updated, version);
          loadListings();
        } catch (err) {
          if (version === detailVersion) showError(listingError, err.message);
        } finally {
          close.disabled = false;
        }
      });
      listingContent.append(close);
    } else {
      listingContent.append(element("p", "field-hint", "Offers must come from the other side of the marketplace."));
    }
  }

  async function openListing(id) {
    const version = ++detailVersion;
    changeUrl((params) => params.set("listing", id));
    byId("listing-dialog-title").textContent = "Listing details";
    listingContent.replaceChildren(element("p", "field-hint", "Loading listing..."));
    showError(listingError, "");
    if (!listingDialog.open) listingDialog.showModal();
    try {
      const listing = await request("/listings/" + encodeURIComponent(id));
      if (version === detailVersion) renderListing(listing, version);
    } catch (err) {
      if (version !== detailVersion) return;
      listingContent.replaceChildren();
      showError(listingError, err.message);
    }
  }

  function postTerms() {
    const data = new FormData(postForm);
    const price = parseMoney(data.get("price"));
    const spotCount = Number(data.get("spotCount"));
    return {
      price, spotCount, currency: data.get("currency"),
      totalMinor: member.role === "creator" ? price * spotCount : price
    };
  }

  function previewPost() {
    const { totalMinor, spotCount, currency } = postTerms();
    byId("post-listing-preview").textContent = validTerms(totalMinor, spotCount)
      ? money(totalMinor, currency) + " total / " + perSpot(totalMinor, spotCount, currency) + " per spot"
      : "Enter a valid amount and number of spots.";
  }

  async function checkMember() {
    try {
      member = await request("/auth/me");
      const creator = member.role === "creator";
      byId("post-listing-price-label").textContent = creator ? "Price per spot" : "Total budget";
      byId("post-listing-count-label").textContent = creator ? "Spots in package" : "Spots requested";
      byId("marketplace-post").textContent = creator ? "Post a creator rate" : "Post a brand brief";
      byId("marketplace-post").hidden = false;
      const myListings = document.querySelector("[data-listings-view=mine]");
      if (!creator) myListings.textContent = "My campaigns";
      myListings.hidden = false;
    } catch (err) {
      if (err.status === 401) signIn.hidden = false;
      else showError(byId("marketplace-session-error"), "Could not verify your account. " + err.message);
    }
  }

  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
  });
  applyDialog.addEventListener("close", () => { applicationVersion++; });
  listingDialog.addEventListener("close", () => {
    detailVersion++;
    changeUrl((params) => params.delete("listing"));
  });
  tabs.forEach((tab) => tab.addEventListener("click", () => {
    setView(tab.dataset.listingsView);
    loadListings();
  }));
  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    loadListings();
  });
  includeClosed.addEventListener("change", () => loadListings());
  more.addEventListener("click", () => loadListings(true));
  function openPost() {
    byId("post-listing-title").textContent = byId("marketplace-post").textContent;
    previewPost();
    postDialog.showModal();
  }
  byId("marketplace-post").addEventListener("click", openPost);
  postDialog.addEventListener("close", () => changeUrl((params) => params.delete("post")));
  postForm.addEventListener("input", previewPost);
  postForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fieldset = postForm.querySelector("fieldset");
    if (fieldset.disabled) return;
    const error = byId("post-listing-error");
    const { price, totalMinor, spotCount, currency } = postTerms();
    if (!validTerms(totalMinor, spotCount)) {
      showError(error, "Enter at least 0.01 per spot and at most 1,000,000 total, using up to two decimal places.");
      return;
    }
    const data = new FormData(postForm);
    const body = {
      title: data.get("title"), description: data.get("description"), format: data.get("format"),
      platform: data.get("platform"), currency, spotCount,
      ...(member.role === "creator" ? { pricePerSpotMinor: price } : { totalMinor })
    };
    showError(error, "");
    fieldset.disabled = true;
    try {
      const listing = await request("/listings", { method: "POST", body });
      postForm.reset();
      postDialog.close();
      setView("mine");
      filters.reset();
      loadListings();
      openListing(listing.id);
    } catch (err) {
      showError(error, err.message);
    } finally {
      fieldset.disabled = false;
    }
  });
  filters.hidden = true;
  switcher.hidden = true;
  checkMember().then(() => {
    setView(initial.get("mine") === "1" ? "mine"
      : ["creator", "brand", "all"].includes(initialRole) ? initialRole
        : member ? (member.role === "creator" ? "brand" : "creator") : "all");
    switcher.hidden = false;
    loadListings();
    if (initial.has("listing") && (view !== "mine" || member)) openListing(initial.get("listing"));
    else if (member && initial.get("post") === "1") openPost();
  });
})();
