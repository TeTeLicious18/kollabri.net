(function () {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  if (params.get("view") === "demo") {
    byId("demo-inbox-hero").hidden = false;
    byId("demo-inbox-workspace").hidden = false;
    return;
  }

  document.body.classList.add("live-inbox");
  byId("negotiations-workspace").hidden = false;

  const { element, request, showError, offerEditor, money, perSpot, isLocalPreview } = window.MarketplaceUI;
  if (isLocalPreview()) {
    document.querySelectorAll("[data-collaboration-preview-link]").forEach((link) => { link.hidden = false; });
  }
  const list = byId("negotiations-list");
  const chat = byId("negotiation-chat");
  const placeholder = byId("negotiation-placeholder");
  const placeholderTitle = byId("negotiation-placeholder-title");
  const paneError = byId("negotiation-error");
  const listError = byId("negotiations-list-error");
  const log = byId("negotiation-log");
  const previous = byId("negotiation-earlier");
  const composer = byId("negotiation-message-form");
  const chatLocked = byId("negotiation-chat-locked");
  const message = composer.elements.namedItem("text");
  const send = composer.querySelector("[type=submit]");
  const editor = byId("negotiation-editor");
  const editorNotice = byId("negotiation-editor-notice");
  const badgeText = { waiting: "Waiting", your_turn: "Your turn", agreed: "Agreed" };
  const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
  const timeFormat = new Intl.DateTimeFormat("en", { timeStyle: "short" });
  const summaryDateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
  const entries = new Map();
  let selected = params.get("negotiation");
  let thread = null;
  let summaries = [];
  let hasEarlier = false;
  let selectionVersion = 0;
  let editorKey;
  let refreshing = false;
  let mutating = false;
  let signedIn = false;
  let reading = false;
  let readThrough = 0;

  function initials(name) {
    return name.trim().split(/\s+/, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  }

  function isCampaign(thread) {
    return thread.listing.ownerRole === "brand";
  }

  function canSendMessage(thread) {
    return thread.canSendMessage !== false && (!isCampaign(thread) || Boolean(thread.agreement));
  }

  function renderList(focusId = document.activeElement?.dataset.threadId) {
    const items = summaries.map((row) => {
      const item = element("button", "thread-item" + (row.id === selected ? " is-selected" : ""));
      item.type = "button";
      item.dataset.threadId = row.id;
      item.setAttribute("aria-pressed", String(row.id === selected));
      const avatar = element("span", "negotiation-avatar", initials(row.partnerName));
      avatar.setAttribute("aria-hidden", "true");
      const top = element("span", "thread-top-row");
      const time = element("time", "thread-time", summaryDateFormat.format(new Date(row.updatedAt)));
      time.dateTime = row.updatedAt;
      top.append(element("span", "thread-name", row.partnerName), time);
      const detail = element("span", "thread-summary");
      detail.append(top, element("span", "thread-campaign", row.listingTitle));
      const badge = row.isCampaignApplication && row.status === "agreed" ? "Application accepted"
        : row.isCampaignApplication && row.status === "waiting" ? "Application pending" : badgeText[row.status];
      if (badge) {
        detail.append(element("span", "marketplace-badge is-" + row.status.replace("_", "-"), badge));
      }
      item.append(avatar, detail);
      if (row.unreadCount > 0) {
        const badge = element("span", "folder-badge", row.unreadCount > 99 ? "99+" : row.unreadCount);
        badge.setAttribute("aria-label", row.unreadCount + (row.unreadCount === 1 ? " unread message" : " unread messages"));
        item.append(badge);
      }
      return item;
    });
    list.replaceChildren(...items);
    if (focusId) {
      (items.find((item) => item.dataset.threadId === focusId) || byId("inbox-heading")).focus({ preventScroll: true });
    }
    byId("negotiations-empty").hidden = items.length > 0;
  }

  function resetChat() {
    thread = null;
    entries.clear();
    hasEarlier = false;
    readThrough = 0;
    chat.hidden = true;
    document.body.classList.remove("inbox-has-thread");
    placeholder.hidden = false;
    log.replaceChildren();
    composer.reset();
    composer.hidden = true;
    chatLocked.hidden = true;
    closeEditor();
    showError(paneError, "");
  }

  function changeSelection(id) {
    const priorId = selected;
    selected = id;
    selectionVersion++;
    resetChat();
    showError(listError, "");
    placeholderTitle.textContent = "Select a conversation";
    renderList(id ? undefined : priorId);
    if (signedIn) loadThread();
  }

  function closeEditor() {
    if (editor.open) editor.close();
    editorKey = undefined;
    byId("negotiation-offer-form").replaceChildren();
    showError(editorNotice, "");
  }

  function offerKey(data) {
    return data.id + ":" + (data.agreement ? "agreed" : data.currentOffer?.id || "open");
  }

  function showEditor() {
    const baseline = thread.currentOffer || thread.listing;
    const countering = Boolean(thread.currentOffer);
    const editing = thread.currentOffer?.isMine;
    const key = offerKey(thread);
    const replacesOfferId = thread.currentOffer?.id ?? null;
    editorKey = key;
    const application = isCampaign(thread);
    byId("negotiation-editor-title").textContent = application ? "Update application"
      : editing ? "Edit offer" : countering ? "Counteroffer" : "Make an offer";
    showError(editorNotice, "");
    const field = offerEditor(byId("negotiation-offer-form"), { ...baseline, currency: thread.listing.currency }, {
      label: application ? "Send updated application"
        : editing ? "Send updated offer" : countering ? "Send counteroffer" : "Send new offer",
      async submit(body) {
        if (!thread || key !== offerKey(thread)) throw new Error("The offer changed. Open the latest terms to respond.");
        if (await mutate("/offers", { ...body, replacesOfferId })) closeEditor();
      }
    });
    editor.showModal();
    field.focus();
  }

  function action(label, handler, primary = false) {
    const item = element("button", "btn btn-sm " + (primary ? "btn-primary" : "btn-secondary"), label);
    item.type = "button";
    item.addEventListener("click", handler);
    return item;
  }

  function offerPrice(offer, includeRate = false) {
    const currency = thread.listing.currency;
    const { totalMinor, spotCount } = offer;
    const price = element("div", "negotiation-price");
    const spots = spotCount + (spotCount === 1 ? " spot" : " spots");
    const detail = includeRate && spotCount > 1 ? spots + " / " + perSpot(totalMinor, spotCount, currency) + " per spot" : spots;
    price.append(element("strong", "", money(totalMinor, currency)), element("span", "field-hint", detail));
    return price;
  }

  function renderDeal() {
    const deal = byId("negotiation-deal");
    const offer = thread.agreement || thread.currentOffer;
    const summary = element("div");
    const application = isCampaign(thread);
    const label = thread.agreement ? (application ? "Application accepted" : "Agreed terms")
      : !offer ? "Listed terms"
        : application ? "Pending application" : offer.isMine ? "Offer sent" : "Offer received";
    summary.append(element("p", "negotiation-deal-label", label), offerPrice(offer || thread.listing));
    deal.replaceChildren(summary);
    if (thread.agreement) {
      deal.append(element("p", "field-hint", "No payment was made."));
      return;
    }
    const buttons = element("div", "marketplace-offer-actions");
    if (application) {
      if (thread.listing.isMine) {
        const review = element("a", "btn btn-secondary btn-sm", "Review in My campaigns");
        review.href = "marketplace.html?mine=1";
        buttons.append(review);
      } else {
        buttons.append(action("Update application", showEditor));
      }
      deal.append(buttons);
      return;
    }
    if (offer?.isMine) {
      buttons.append(action("Edit offer", showEditor));
    } else if (offer) {
      buttons.append(action("Decline", () => decide(offer, "decline")),
        action("Counter", showEditor), action("Accept", () => decide(offer, "accept"), true));
    } else {
      buttons.append(action("Make an offer", showEditor, true));
    }
    deal.append(buttons);
  }

  function renderHistory(prepending) {
    const originalHeight = log.scrollHeight;
    const originalTop = log.scrollTop;
    const atEnd = originalHeight - log.clientHeight - originalTop < 48;
    const timeline = [...entries.values()].sort((a, b) => a.sequence - b.sequence);
    const byEntryId = new Map(timeline.map((entry) => [entry.id, entry]));
    const declined = new Set(timeline.filter((entry) => entry.kind === "declined").map((entry) => entry.offerId));
    const children = [];
    let lastDay;
    for (const entry of timeline) {
      const author = entry.isMine ? "You" : thread.partnerName;
      const date = new Date(entry.createdAt);
      const day = dateFormat.format(date);
      if (day !== lastDay) {
        children.push(element("p", "negotiation-day", day));
        lastDay = day;
      }
      const time = element("time", "chat-bubble-time", timeFormat.format(date));
      time.dateTime = entry.createdAt;
      if (entry.kind === "accepted" || entry.kind === "declined") {
        const decision = element("p", "negotiation-decision", author + " " + entry.kind + " the offer");
        decision.append(time);
        children.push(decision);
        continue;
      }
      const row = element("div", "chat-bubble-row " + (entry.isMine ? "is-mine" : "is-theirs"));
      const bubble = element("div", "chat-bubble");
      bubble.append(element("span", "visually-hidden", author + ":"));
      if (entry.kind === "offer") {
        const label = thread.agreement?.id === entry.id ? "Accepted" : thread.currentOffer?.id === entry.id ? "Active"
          : declined.has(entry.id) ? "Declined" : "Replaced";
        const previousOffer = byEntryId.get(entry.offerId);
        const offerTitle = entry.sequence === 1 && thread.listing.ownerRole === "brand" ? "Application"
          : !entry.offerId ? "Offer"
            : previousOffer && previousOffer.isMine !== entry.isMine ? "Counteroffer" : "Updated offer";
        const heading = element("div", "negotiation-offer-heading");
        heading.append(element("strong", "", offerTitle), element("span", "marketplace-badge", label));
        bubble.classList.add("marketplace-offer-bubble");
        bubble.append(heading, offerPrice(entry, true));
      }
      if (entry.text) bubble.append(element("p", "", entry.text));
      bubble.append(time);
      row.append(bubble);
      children.push(row);
    }
    log.replaceChildren(...children);
    log.scrollTop = prepending ? originalTop + log.scrollHeight - originalHeight
      : atEnd ? log.scrollHeight : originalTop;
    previous.hidden = !hasEarlier;
  }

  function applyThread(latest) {
    if (latest.id !== selected || (thread && latest.revision <= thread.revision)) return;
    const openingChat = !thread;
    const oldKey = thread && offerKey(thread);
    if (!thread || latest.entries[0]?.sequence > thread.revision + 1) {
      entries.clear();
      hasEarlier = latest.hasMore;
    }
    latest.entries.forEach((entry) => entries.set(entry.sequence, entry));
    thread = latest;
    const canSend = canSendMessage(thread);
    composer.hidden = !canSend;
    chatLocked.hidden = canSend;
    const partner = byId("negotiation-partner");
    partner.textContent = thread.partnerName;
    byId("negotiation-avatar").textContent = initials(thread.partnerName);
    const listing = byId("negotiation-listing");
    listing.textContent = thread.listing.title;
    listing.href = "marketplace.html?listing=" + encodeURIComponent(thread.listing.id);
    chat.hidden = false;
    placeholder.hidden = true;
    document.body.classList.add("inbox-has-thread");
    if (oldKey !== offerKey(thread)) renderDeal();
    if (editor.open && editorKey !== offerKey(thread)) {
      showError(editorNotice, "Terms changed while you were editing. Close this draft and respond to the latest offer.");
    }
    renderHistory(false);
    if (openingChat) partner.focus({ preventScroll: true });
  }

  function path(id = selected) {
    return "/negotiations/" + encodeURIComponent(id);
  }

  async function markVisibleRead() {
    if (reading || !signedIn || !thread || document.visibilityState !== "visible" ||
      thread.revision <= readThrough || log.scrollHeight - log.clientHeight - log.scrollTop > 1 ||
      !summaries.some((row) => row.id === thread.id && row.unreadCount > 0)) return;

    const version = selectionVersion;
    reading = true;
    try {
      const result = await request(path() + "/read", { method: "POST", body: { throughSequence: thread.revision } });
      if (version === selectionVersion) readThrough = result.lastReadSequence;
    } catch (err) {
      if (err.status === 401) sessionExpired();
      else if (version === selectionVersion) showError(listError, "Could not mark messages as read. " + err.message);
      return;
    } finally {
      reading = false;
    }
    document.dispatchEvent(new Event("kollabri:messages-read"));
    if (signedIn) refresh();
  }

  function gate(text, login, retry) {
    signedIn = false;
    byId("negotiations-shell").hidden = true;
    byId("negotiations-gate").hidden = false;
    byId("negotiations-gate-status").textContent = text;
    byId("negotiations-sign-in").hidden = !login;
    byId("negotiations-retry").hidden = !retry;
    summaries = [];
    resetChat();
    showError(listError, "");
    list.replaceChildren();
  }

  function sessionExpired() {
    byId("negotiations-sign-in").href = "login.html?messages=1" + (selected ? "&negotiation=" + encodeURIComponent(selected) : "");
    gate("Log in to see your private messages and offers.", true, false);
  }

  async function loadThread() {
    if (!selected) return;
    const version = selectionVersion;
    if (!thread) placeholderTitle.textContent = "Opening conversation...";
    try {
      const latest = await request(path());
      if (version === selectionVersion && signedIn) {
        applyThread(latest);
        showError(listError, "");
        markVisibleRead();
      }
    } catch (err) {
      if (version !== selectionVersion) return;
      if (err.status === 401) sessionExpired();
      else {
        if (err.status === 404) resetChat();
        if (!thread) placeholderTitle.textContent = "Conversation unavailable";
        showError(listError, "Could not open the conversation. " + err.message);
      }
    }
  }

  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      const latest = await request("/negotiations");
      if (!signedIn || JSON.stringify(latest) !== JSON.stringify(summaries)) {
        summaries = latest;
        renderList();
      }
      signedIn = true;
      byId("negotiations-gate").hidden = true;
      byId("negotiations-shell").hidden = false;
      showError(listError, "");
      await loadThread();
    } catch (err) {
      if (err.status === 401) sessionExpired();
      else if (!signedIn) gate("Could not load messages. " + err.message, false, true);
      else showError(listError, "Could not refresh conversations. " + err.message);
    } finally {
      refreshing = false;
    }
  }

  async function mutate(suffix, body) {
    if (mutating) throw new Error("Wait for the current action to finish.");
    const version = selectionVersion;
    mutating = true;
    showError(paneError, "");
    try {
      const latest = await request(path() + suffix, { method: "POST", body });
      if (version !== selectionVersion || !signedIn) return false;
      applyThread(latest);
      return true;
    } catch (err) {
      if (err.status === 401) sessionExpired();
      if (err.status === 409 && version === selectionVersion) await loadThread();
      if (version !== selectionVersion) return false;
      throw err;
    } finally {
      mutating = false;
      if (signedIn) refresh();
    }
  }

  async function decide(offer, choice) {
    const currency = thread.listing.currency;
    if (choice === "accept" && !window.confirm("Accept " + money(offer.totalMinor, currency) + " for "
      + offer.spotCount + (offer.spotCount === 1 ? " spot?" : " spots?") + " No payment will be made.")) return;
    try {
      if (await mutate("/offers/" + encodeURIComponent(offer.id) + "/decision", { action: choice })) closeEditor();
    } catch (err) {
      showError(paneError, err.message);
    }
  }

  list.addEventListener("click", (event) => {
    const item = event.target.closest("[data-thread-id]");
    if (!item) return;
    const id = item.dataset.threadId;
    if (id === selected) {
      if (!thread) loadThread();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("negotiation", id);
    if (!selected) window.history.pushState({ fromInbox: true }, "", url);
    else window.history.replaceState(window.history.state, "", url);
    changeSelection(id);
  });
  byId("negotiation-back").addEventListener("click", () => {
    if (window.history.state?.fromInbox) {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("negotiation");
    window.history.replaceState(null, "", url);
    changeSelection(null);
  });
  window.addEventListener("popstate", () => {
    const id = new URLSearchParams(window.location.search).get("negotiation");
    if (id !== selected) changeSelection(id);
  });
  byId("negotiation-editor-close").addEventListener("click", closeEditor);
  editor.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeEditor();
  });
  byId("negotiations-retry").addEventListener("click", refresh);
  log.addEventListener("scroll", markVisibleRead);
  previous.addEventListener("click", async () => {
    const version = selectionVersion;
    previous.disabled = true;
    showError(paneError, "");
    try {
      const data = await request(path() + "?before=" + Math.min(...entries.keys()));
      if (version !== selectionVersion || !thread) return;
      data.entries.forEach((entry) => entries.set(entry.sequence, entry));
      hasEarlier = data.hasMore;
      renderHistory(true);
    } catch (err) {
      if (err.status === 401) sessionExpired();
      else if (version === selectionVersion) showError(paneError, err.message);
    } finally {
      previous.disabled = false;
    }
  });
  composer.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!thread || !canSendMessage(thread)) return;
    const text = message.value.trim();
    if (!text) {
      showError(paneError, "Enter a message before sending.");
      return;
    }
    send.disabled = true;
    try {
      if (await mutate("/messages", { text })) {
        if (message.value.trim() === text) message.value = "";
        log.scrollTop = log.scrollHeight;
      }
    } catch (err) {
      showError(paneError, err.message);
    } finally {
      send.disabled = false;
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && signedIn) refresh();
  });
  window.setInterval(() => {
    if (signedIn && document.visibilityState === "visible") refresh();
  }, 5000);
  refresh();
})();
