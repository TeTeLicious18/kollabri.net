(function () {
  "use strict";

  const { element, showError, request, money, parseMoney, perSpot, validTerms, terms,
    openChat, offerEditor, platformNames, listingPeriod } = window.MarketplaceUI;
  const growth = window.KollabriGrowth;
  const byId = (id) => document.getElementById(id);
  const grid = byId("marketplace-grid");
  if (!grid) return;
  const sampleDeals = byId("marketplace-sample-deals");
  const sampleGrid = byId("marketplace-sample-grid");
  const sampleStatus = byId("marketplace-sample-status");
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
  const schedule = byId("post-listing-schedule");
  const startDate = postForm.elements.namedItem("startDate");
  const endDate = postForm.elements.namedItem("endDate");
  const signIn = byId("marketplace-sign-in");
  const initial = new URLSearchParams(window.location.search);
  const initialRole = initial.get("role");
  const sampleRates = {
    "maria-popescu": 220000, "cristian-vasile": 650000, "elena-constantin": 150000,
    "ana-marin": 240000, "mihai-stan": 520000, "larisa-nistor": 190000,
    "andrei-dumitrescu": 180000, "simona-dinu": 165000, "robert-toma": 100000, "ioana-radu": 85000
  };
  const sampleFormats = { instagram: "Reel", youtube: "integration", tiktok: "video" };
  let view;
  let member = null;
  let nextOffset = 0;
  let listVersion = 0;
  let detailVersion = 0;
  let searchTimer;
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
    filters.hidden = mine && !member;
    byId("marketplace-board-title").textContent = mine ? (campaigns ? "My campaigns" : "My listings")
      : view === "brand" ? "Active campaigns" : view === "creator" ? "Creator deals" : "Browse listings";
    sampleDeals.hidden = view !== "creator";
    signIn.href = mine ? "/login?mine=1" : "/login?post=1";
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

  function renderCard(listing) {
    const card = element("article", "creator-card marketplace-card");
    const badges = element("div", "marketplace-card-header");
    badges.append(roleBadge(listing), element("span", "marketplace-badge", platformNames[listing.platform]));
    if (listing.deliveryMode === "ugc_only") badges.append(element("span", "trust-badge is-cyan", "UGC only"));
    else if (listing.deliveryMode === "hybrid") badges.append(element("span", "trust-badge is-violet", "Post + UGC"));
    if (listing.compensationType === "barter") badges.append(element("span", "trust-badge is-emerald", "Barter / Gifted"));
    else if (listing.compensationType === "barter_plus_fee") badges.append(element("span", "trust-badge is-blue", "Product + Fee"));
    if (listing.status === "closed") badges.append(element("span", "marketplace-badge", "Closed"));

    const creator = listing.ownerRole === "creator";
    const pricing = element("div", "marketplace-card-price");
    const priceHeadline = listing.compensationType === "barter"
      ? "Barter" + (listing.productValueMinor ? " (val. " + money(listing.productValueMinor, listing.currency) + ")" : "")
      : creator
        ? perSpot(listing.totalMinor, listing.spotCount, listing.currency) + " per spot"
        : money(listing.totalMinor, listing.currency) + (listing.compensationType === "barter_plus_fee" ? " + Product" : " total");
    pricing.append(
      element("strong", "", priceHeadline),
      element("p", "field-hint", spots(listing.spotCount) + " / " + listing.format)
    );
    if (listing.giftedProduct) {
      pricing.append(element("p", "field-hint", "Includes: " + listing.giftedProduct));
    }
    const period = listingPeriod(listing);
    if (period) pricing.append(element("p", "field-hint", period));
    const details = link("View listing", "/marketplace?listing=" + encodeURIComponent(listing.id));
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
    card.append(badges, element("h3", "", listing.title), element("p", "field-hint", listing.ownerName),
      element("p", "marketplace-card-description", listing.description), pricing, actions, error);
    return card;
  }

  function renderSampleDeals(params) {
    const profiles = window.KollabriProfiles;
    sampleGrid.replaceChildren();
    if (!profiles) {
      sampleStatus.textContent = "Sample creator profiles are unavailable.";
      return;
    }
    const query = params.get("q")?.trim().toLowerCase();
    const platformFilter = params.get("platform");
    const currency = params.get("currency");
    const cards = [];
    if (!currency || currency === "RON") {
      for (const creator of profiles.getFeaturedCreators()) {
        const channel = creator.channels[0];
        const rate = sampleRates[creator.id];
        if (!channel || !sampleFormats[channel.platform] || rate == null ||
            (platformFilter && platformFilter !== channel.platform)) continue;
        const platformName = platformNames[channel.platform];
        const format = sampleFormats[channel.platform];
        const searchText = [creator.name, channel.handle, creator.niche, platformName, format].join(" ").toLowerCase();
        if (query && !searchText.includes(query)) continue;

        const card = element("article", "creator-card marketplace-card");
        const header = element("div", "creator-card-header");
        const avatar = element("span", "creator-avatar");
        avatar.setAttribute("aria-hidden", "true");
        avatar.innerHTML = profiles.creatorAvatarSvg(creator.c1, creator.c2, "deal-" + creator.id);
        const identity = element("div");
        identity.append(element("h3", "", creator.name),
          element("p", "field-hint", creator.niche + " · " + creator.totalFollowers + " sample followers"));
        header.append(avatar, identity);
        const pricing = element("div", "marketplace-card-price");
        pricing.append(element("strong", "", money(rate, "RON") + " per " + platformName + " " + format),
          element("p", "field-hint", "Sample rate"));
        const profile = link("View sample profile", "/creator-profile?id=" + encodeURIComponent(creator.id));
        profile.setAttribute("aria-label", "View sample profile: " + creator.name);
        const actions = element("div", "marketplace-card-actions");
        actions.append(profile);
        card.append(header, pricing, actions);
        cards.push(card);
      }
    }
    sampleGrid.append(...cards);
    sampleStatus.textContent = cards.length ? "" : "No sample creator deals match your filters.";
  }

  async function loadListings(append = false) {
    window.clearTimeout(searchTimer);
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
    for (const key of ["q", "platform", "currency", "deliveryMode", "compensationType"]) {
      if (!params.get(key)?.trim()) params.delete(key);
    }
    if (view === "creator" && !append) renderSampleDeals(params);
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
      status.textContent = nextOffset ? "Showing " + nextOffset + (nextOffset === 1 ? " live listing." : " live listings.")
        : activeCampaigns ? "No active campaigns match your filters."
          : mine ? "No listings here yet. Post a listing or clear your filters." : "No live listings match your filters.";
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

  async function startNegotiation(listingId, body, isCurrent) {
    const id = encodeURIComponent(listingId);
    try {
      const thread = await request("/listings/" + id + "/negotiations", { method: "POST", body });
      if (isCurrent()) window.location.href = openChat(thread.id);
    } catch (err) {
      if (!isCurrent()) return;
      if (err.status === 409 && err.data?.negotiationId) window.location.href = openChat(err.data.negotiationId);
      else if (err.status === 401) window.location.href = "/login?listing=" + id;
      else throw err;
    }
  }

  function chatAction(listing, error, isCurrent = () => true) {
    const applying = listing.ownerRole === "brand";
    if (listing.negotiationId) return link(applying ? "View application" : "Open chat",
      openChat(listing.negotiationId), "btn btn-primary");
    if (listing.status === "closed" || listing.isMine || member?.role === listing.ownerRole) return null;
    const login = "/login?listing=" + encodeURIComponent(listing.id);
    if (!member) return link(applying ? "Log in to apply" : "Log in to chat", login, "btn btn-primary");

    const label = applying ? "Apply" : "Start chat";
    const button = element("button", "btn btn-primary", label);
    button.type = "button";
    if (applying) {
      button.setAttribute("aria-haspopup", "dialog");
      button.addEventListener("click", () => openApplication(listing));
      return button;
    }
    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "Opening chat...";
      showError(error, "");
      try {
        await startNegotiation(listing.id, { totalMinor: listing.totalMinor, spotCount: listing.spotCount },
          () => isCurrent() && button.isConnected);
      } catch (err) {
        showError(error, err.message);
      } finally {
        button.disabled = false;
        button.textContent = label;
      }
    });
    return button;
  }

  function openApplication(listing) {
    const version = ++applicationVersion;
    byId("apply-listing-title").textContent = "Apply to " + listing.title;
    const period = listingPeriod(listing);
    const dates = byId("apply-listing-period");
    dates.textContent = period ? "Collaboration period: " + period : "";
    dates.hidden = !period;
    const field = offerEditor(byId("apply-listing-form"), listing, {
      label: "Submit application",
      submit: (body) => startNegotiation(listing.id, body, () => applyDialog.open && version === applicationVersion)
    });
    applyDialog.showModal();
    field.focus();
  }

  function renderStructuredBriefBox(listing) {
    if (!growth || !growth.hasStructuredBrief(listing)) return null;
    const box = element("div", "structured-brief-card");
    box.append(element("h3", "structured-brief-heading", "Structured brief & collaboration mode"));
    const dl = element("dl", "structured-brief-dl");
    const addRow = (dtText, ddText) => {
      if (!ddText) return;
      const row = element("div");
      row.append(element("dt", "", dtText), element("dd", "", ddText));
      dl.append(row);
    };
    addRow("Delivery mode", growth.DELIVERY_MODE_DESCRIPTIONS[listing.deliveryMode || "creator_post"]);
    if (listing.giftedProduct) {
      addRow("Gifted product", listing.giftedProduct + (listing.productValueMinor ? " (est. " + money(listing.productValueMinor, listing.currency) + ")" : ""));
    }
    addRow("Creative hook", listing.briefHook);
    addRow("Do's", listing.briefDos);
    addRow("Don'ts", listing.briefDonts);
    addRow("Mandatory tags", listing.briefMandatoryTags);
    if (listing.usageRights && listing.usageRights !== "none") {
      addRow("Usage rights", growth.USAGE_RIGHTS_LABELS[listing.usageRights] || listing.usageRights);
    }
    box.append(dl);
    return box;
  }

  function renderListing(listing, version) {
    byId("listing-dialog-title").textContent = listing.title;
    const intro = element("div", "marketplace-card-header");
    intro.append(roleBadge(listing), element("span", "field-hint", listing.ownerName + " / "
      + platformNames[listing.platform] + " / " + listing.format));
    if (listing.deliveryMode === "ugc_only") intro.append(element("span", "trust-badge is-cyan", "UGC only"));
    else if (listing.deliveryMode === "hybrid") intro.append(element("span", "trust-badge is-violet", "Post + UGC"));
    if (listing.compensationType === "barter") intro.append(element("span", "trust-badge is-emerald", "Barter / Gifted"));
    else if (listing.compensationType === "barter_plus_fee") intro.append(element("span", "trust-badge is-blue", "Product + Fee"));

    listingContent.replaceChildren(intro, element("p", "marketplace-description", listing.description),
      terms(listing.totalMinor, listing.spotCount, listing.currency));
    const period = listingPeriod(listing);
    if (period) listingContent.append(element("p", "field-hint", "Collaboration period: " + period));
    const briefBox = renderStructuredBriefBox(listing);
    if (briefBox) listingContent.append(briefBox);

    if (listing.status === "closed") {
      listingContent.append(element("p", "field-hint", "Closed to new offers. Existing conversations can continue."));
    }
    if (member?.role === "brand" && listing.ownerRole === "brand" && listing.isMine) {
      listingContent.append(link("Review campaign offers", "/my-campaigns?campaign=" + encodeURIComponent(listing.id),
        "btn btn-secondary btn-sm"));
    }
    const chat = chatAction(listing, listingError, () => version === detailVersion);
    if (chat) {
      if (member && !listing.negotiationId) {
        listingContent.append(element("p", "field-hint",
          listing.ownerRole === "brand" ? "Apply at the listed price or propose your own terms."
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

  function syncPostCompensationFields() {
    const comp = postForm.elements.namedItem("compensationType")?.value || "paid";
    const barterBox = byId("post-listing-barter");
    const priceInput = postForm.elements.namedItem("price");
    const giftedInput = postForm.elements.namedItem("giftedProduct");
    const needsProduct = comp === "barter" || comp === "barter_plus_fee";
    if (barterBox) {
      barterBox.hidden = !needsProduct;
      barterBox.disabled = !needsProduct;
    }
    if (giftedInput) giftedInput.required = needsProduct;
    if (priceInput) {
      if (comp === "barter") {
        priceInput.value = "0.00";
        priceInput.readOnly = true;
      } else {
        priceInput.readOnly = false;
      }
    }
  }

  function postTerms() {
    const data = new FormData(postForm);
    const comp = data.get("compensationType") || "paid";
    const price = comp === "barter" ? 0 : parseMoney(data.get("price"));
    const spotCount = Number(data.get("spotCount"));
    return {
      comp, price, spotCount, currency: data.get("currency"),
      totalMinor: comp === "barter" ? 0 : (member?.role === "creator" ? price * spotCount : price)
    };
  }

  function previewPost() {
    syncPostCompensationFields();
    const { comp, totalMinor, spotCount, currency } = postTerms();
    if (comp === "barter") {
      byId("post-listing-preview").textContent = "Product barter collaboration (" + spotCount + (spotCount === 1 ? " spot" : " spots") + " · " + money(0, currency) + " cash fee)";
      return;
    }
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
      schedule.hidden = schedule.disabled = creator;
      byId("marketplace-post").textContent = creator ? "Post a creator rate" : "Post a brand brief";
      byId("marketplace-post").hidden = false;
      const myListings = document.querySelector("[data-listings-view=mine]");
      myListings.hidden = !creator;
    } catch (err) {
      if (err.status === 401) signIn.hidden = false;
      else showError(byId("marketplace-session-error"), "Could not verify your account. " + err.message);
    }
  }

  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
  });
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
  filters.addEventListener("input", (event) => {
    if (event.target.name !== "q") return;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(loadListings, 250);
  });
  filters.addEventListener("change", (event) => {
    if (event.target.matches("select")) loadListings();
  });
  includeClosed.addEventListener("change", () => loadListings());
  more.addEventListener("click", () => loadListings(true));
  function updateEndDateMin() {
    endDate.min = startDate.value || startDate.min;
  }

  startDate.addEventListener("input", updateEndDateMin);
  function openPost() {
    byId("post-listing-title").textContent = byId("marketplace-post").textContent;
    startDate.min = new Date().toISOString().slice(0, 10);
    updateEndDateMin();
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
    const { comp, price, totalMinor, spotCount, currency } = postTerms();
    if (!validTerms(totalMinor, spotCount, comp === "barter")) {
      showError(error, "Enter at least 0.01 per spot (or choose Barter) and at most 1,000,000 total, using up to two decimal places.");
      return;
    }
    const data = new FormData(postForm);
    const rawProdVal = String(data.get("productValue") || "").trim();
    const productValueMinor = rawProdVal ? parseMoney(rawProdVal) : null;
    if (rawProdVal && !Number.isFinite(productValueMinor)) {
      showError(error, "Enter a valid estimated product value using up to two decimal places.");
      return;
    }
    const body = {
      title: data.get("title"), description: data.get("description"), format: data.get("format"),
      platform: data.get("platform"), currency, spotCount,
      deliveryMode: data.get("deliveryMode") || "creator_post",
      compensationType: comp,
      giftedProduct: data.get("giftedProduct") || null,
      productValueMinor,
      briefHook: data.get("briefHook") || null,
      briefDos: data.get("briefDos") || null,
      briefDonts: data.get("briefDonts") || null,
      briefMandatoryTags: data.get("briefMandatoryTags") || null,
      usageRights: data.get("usageRights") || "none",
      ...(member.role === "creator" ? (comp === "barter" ? {} : { pricePerSpotMinor: price })
        : { totalMinor, startDate: data.get("startDate"), endDate: data.get("endDate") })
    };
    showError(error, "");
    fieldset.disabled = true;
    try {
      const listing = await request("/listings", { method: "POST", body });
      postForm.reset();
      postDialog.close();
      if (member.role === "brand") {
        window.location.assign("/my-campaigns?campaign=" + encodeURIComponent(listing.id));
        return;
      }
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
    if (member?.role === "brand" && initial.get("mine") === "1" && !initial.has("listing") && initial.get("post") !== "1") {
      window.location.replace("/my-campaigns");
      return;
    }
    setView(initial.get("mine") === "1" ? "mine"
      : ["creator", "brand", "all"].includes(initialRole) ? initialRole
        : member?.role === "brand" ? "creator" : "brand");
    switcher.hidden = false;
    loadListings();
    if (initial.has("listing") && (view !== "mine" || member)) openListing(initial.get("listing"));
    else if (member && initial.get("post") === "1") openPost();
  });
})();
