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

  const { element, request, showError, offerEditor, money, perSpot, calendarDate, listingPeriod } = window.MarketplaceUI;
  const growth = window.KollabriGrowth;
  const list = byId("negotiations-list");
  const chat = byId("negotiation-chat");
  const placeholder = byId("negotiation-placeholder");
  const placeholderTitle = byId("negotiation-placeholder-title");
  const paneError = byId("negotiation-error");
  const listError = byId("negotiations-list-error");
  const log = byId("negotiation-log");
  const previous = byId("negotiation-earlier");
  const composer = byId("negotiation-message-form");
  const message = composer.elements.namedItem("text");
  const send = composer.querySelector("[type=submit]");
  const editor = byId("negotiation-editor");
  const editorNotice = byId("negotiation-editor-notice");
  const feeDialog = byId("negotiation-fees");
  const feeConfirm = byId("negotiation-fees-confirm");
  const feeError = byId("negotiation-fees-error");
  const collaborationDialog = byId("negotiation-collaboration");
  const collaborationContent = byId("collaboration-content");
  const collaborationError = byId("collaboration-error");
  const badgeText = { waiting: "Waiting", your_turn: "Your turn", agreed: "Agreed" };
  const collaborationStatus = {
    in_progress: "In progress", submitted: "Ready for review", revision_requested: "Revision requested", approved: "Approved"
  };
  const collaborationActivity = {
    collaboration_deadline_set: "set the delivery deadline",
    collaboration_submitted: "submitted a delivery",
    collaboration_revision_requested: "requested a revision",
    collaboration_approved: "approved the delivery"
  };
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
  let reviewedOffer;
  let collaborationVersion;
  let refreshing = false;
  let mutating = false;
  let signedIn = false;
  let reading = false;
  let readThrough = 0;

  function initials(name) {
    return name.trim().split(/\s+/, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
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
      if (badgeText[row.status]) {
        detail.append(element("span", "marketplace-badge is-" + row.status.replace("_", "-"), badgeText[row.status]));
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
    closeEditor();
    if (feeDialog.open) feeDialog.close();
    reviewedOffer = undefined;
    if (collaborationDialog.open) collaborationDialog.close();
    collaborationContent.replaceChildren();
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

  function dealRenderKey(data) {
    return offerKey(data) + ":" + (data.collaboration ? data.collaboration.status + ":" + Boolean(data.collaboration.myReview) : "none");
  }

  function showEditor() {
    const baseline = thread.currentOffer || thread.listing;
    const countering = Boolean(thread.currentOffer);
    const editing = thread.currentOffer?.isMine;
    const key = offerKey(thread);
    const replacesOfferId = thread.currentOffer?.id ?? null;
    editorKey = key;
    byId("negotiation-editor-title").textContent = editing ? "Edit offer" : countering ? "Counteroffer" : "Make an offer";
    showError(editorNotice, "");
    const field = offerEditor(byId("negotiation-offer-form"), { ...baseline, currency: thread.listing.currency }, {
      label: editing ? "Send updated offer" : countering ? "Send counteroffer" : "Send new offer",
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

  function contractUrl() {
    return "/contract?negotiation=" + encodeURIComponent(thread.id);
  }

  function renderDeal() {
    const deal = byId("negotiation-deal");
    const offer = thread.agreement || thread.currentOffer;
    const summary = element("div");
    const modeRow = element("div", "trust-badges-row offer-trust-row");
    if (thread.listing.deliveryMode === "ugc_only") modeRow.append(element("span", "trust-badge is-cyan", "UGC only"));
    else if (thread.listing.deliveryMode === "hybrid") modeRow.append(element("span", "trust-badge is-violet", "Post + UGC"));
    if (thread.listing.compensationType === "barter") modeRow.append(element("span", "trust-badge is-emerald", "Barter"));
    else if (thread.listing.compensationType === "barter_plus_fee") modeRow.append(element("span", "trust-badge is-blue", "Product + Fee"));
    summary.append(element("p", "negotiation-deal-label", thread.agreement ? "Agreed terms"
      : offer?.isMine ? "Offer sent" : offer ? "Offer received" : "Listed terms"), offerPrice(offer || thread.listing));
    if (modeRow.childElementCount) summary.append(modeRow);
    const period = listingPeriod(thread.listing);
    if (period) summary.append(element("p", "field-hint", period));
    if (thread.agreement) summary.append(element("p", "field-hint", "No payment was made."));
    if (offer && thread.fee && offer.totalMinor > 0) {
      const fees = action("Kollabri fees: " + thread.fee.rateBps / 100 + "% per side", () => reviewFees(offer));
      fees.className = "negotiation-fee-link";
      fees.setAttribute("aria-haspopup", "dialog");
      summary.append(fees);
    }
    deal.replaceChildren(summary);
    const buttons = element("div", "marketplace-offer-actions");
    if (thread.agreement) {
      if (thread.collaboration) {
        const collabLabel = thread.collaboration.status === "approved" && !thread.collaboration.myReview
          ? "Collaboration · Leave review"
          : "Collaboration";
        buttons.append(action(collabLabel, openCollaboration, thread.collaboration.status === "approved" && !thread.collaboration.myReview));
      }
      const contract = element("a", "btn btn-primary btn-sm", "Sign contract");
      contract.href = contractUrl();
      buttons.append(contract);
    } else if (offer?.isMine) {
      buttons.append(action("Edit offer", showEditor));
    } else if (offer) {
      buttons.append(action("Decline", () => decide(offer, "decline")),
        action("Counter", showEditor), action("Accept", () => reviewFees(offer, true), true));
    } else {
      buttons.append(action("Make an offer", showEditor, true));
    }
    deal.append(buttons);
  }

  const staleFeeReview = "The offer changed. Close this review and check the latest terms.";

  function reviewFees(offer, accepting = false) {
    const fee = thread.fee;
    if (!fee) {
      showError(paneError, "Could not load the fee breakdown. Refresh the conversation and try again.");
      return;
    }
    reviewedOffer = offer;
    const rate = fee.rateBps / 100;
    const amount = (minor) => money(minor, thread.listing.currency);
    const breakdown = element("dl", "marketplace-terms offer-fee-terms");
    [
      ["Offer amount", amount(offer.totalMinor)],
      ["Kollabri fees in total", amount(fee.feeMinor * 2)],
      ["Brand fee (" + rate + "% added)", "+ " + amount(fee.feeMinor)],
      ["Creator fee (" + rate + "% deducted)", "- " + amount(fee.feeMinor)],
      ["Brand total", amount(fee.brandTotalMinor)],
      ["Creator receives", amount(fee.creatorNetMinor)]
    ].forEach(([label, value]) => {
      const row = element("div");
      row.append(element("dt", "", label), element("dd", "", value));
      breakdown.append(row);
    });
    byId("negotiation-fees-title").textContent = accepting ? "Review offer and fees" : "Offer fees";
    const terms = byId("negotiation-fees-terms");
    const period = listingPeriod(thread.listing);
    terms.replaceChildren(offerPrice(offer));
    if (period) terms.append(element("p", "field-hint", "Collaboration period: " + period));
    terms.append(breakdown);
    byId("negotiation-fees-close").textContent = accepting ? "Cancel" : "Close";
    showError(feeError, "");
    feeConfirm.hidden = !accepting;
    feeConfirm.disabled = false;
    feeDialog.showModal();
  }

  function openCollaboration() {
    renderCollaboration();
    byId("collaboration-contract").href = contractUrl();
    collaborationDialog.showModal();
  }

  function collaborationForm(kind, label, field, submitLabel) {
    const form = element("form", "collaboration-form");
    const group = element("label", "field");
    field.required = true;
    group.append(element("span", "", label), field);
    const button = element("button", "btn btn-secondary btn-sm", submitLabel);
    button.type = "submit";
    form.append(group, button);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      saveCollaboration(kind, { [field.name]: field.value }, button);
    });
    return form;
  }

  function renderCollaboration() {
    const { status, dueDate, deliveryUrl, revisionNote, version, myReview, partnerReview } = thread.collaboration;
    const isBrand = thread.listing.isMine ? thread.listing.ownerRole === "brand" : thread.listing.ownerRole === "creator";
    collaborationVersion = version;
    showError(collaborationError, "");
    byId("collaboration-status").textContent = collaborationStatus[status];

    const details = element("dl", "marketplace-terms collaboration-details");
    const deadline = element("div");
    const delivery = element("div");
    const date = dueDate ? element("time", "", calendarDate(dueDate)) : "Not set";
    if (dueDate) date.dateTime = dueDate;
    const deliveryValue = element("dd");
    if (deliveryUrl) {
      const link = element("a", "", "Open delivery link");
      link.href = deliveryUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      deliveryValue.append(link);
    } else {
      deliveryValue.textContent = "Not submitted";
    }
    const deadlineValue = element("dd");
    deadlineValue.append(date);
    deadline.append(element("dt", "", "Deadline"), deadlineValue);
    delivery.append(element("dt", "", "Delivery"), deliveryValue);
    details.append(deadline, delivery);
    collaborationContent.replaceChildren(details);

    if (growth && growth.hasStructuredBrief(thread.listing)) {
      const briefDetails = element("details", "collaboration-brief-box");
      briefDetails.open = status !== "approved";
      briefDetails.append(element("summary", "", "Agreed creative brief & mode"));
      const dl = element("dl", "structured-brief-dl");
      const addItem = (k, v) => {
        if (!v) return;
        const r = element("div");
        r.append(element("dt", "", k), element("dd", "", v));
        dl.append(r);
      };
      addItem("Mode", growth.DELIVERY_MODE_DESCRIPTIONS[thread.listing.deliveryMode || "creator_post"]);
      if (thread.listing.giftedProduct) addItem("Product", thread.listing.giftedProduct);
      addItem("Hook", thread.listing.briefHook);
      addItem("Do's", thread.listing.briefDos);
      addItem("Don'ts", thread.listing.briefDonts);
      addItem("Tags", thread.listing.briefMandatoryTags);
      briefDetails.append(dl);
      collaborationContent.append(briefDetails);
    }

    if (revisionNote) {
      const note = element("p", "collaboration-note");
      note.append(element("strong", "", "Revision requested: "), revisionNote);
      collaborationContent.append(note);
    }

    if ((status === "in_progress" || status === "revision_requested") && (!isBrand || !thread.listing.endDate)) {
      const field = element("input");
      field.type = isBrand ? "date" : "url";
      field.name = isBrand ? "dueDate" : "deliveryUrl";
      if (isBrand) {
        field.min = new Date().toISOString().slice(0, 10);
        field.value = dueDate || "";
        collaborationContent.append(collaborationForm("set_deadline", "Delivery deadline", field, "Save deadline"));
      } else {
        field.maxLength = 2048;
        field.placeholder = "https://";
        collaborationContent.append(collaborationForm("submit", "HTTPS delivery link", field,
          status === "revision_requested" ? "Submit revised delivery" : "Submit delivery"));
      }
    } else if (status === "submitted" && isBrand) {
      const approve = action("Approve delivery", () => {
        if (window.confirm("Approve this delivery and complete the collaboration?")) {
          saveCollaboration("approve", {}, approve);
        }
      }, true);
      const note = element("textarea");
      note.name = "note";
      note.rows = 3;
      note.maxLength = 500;
      collaborationContent.append(approve, collaborationForm("request_revision", "What needs to change?", note, "Request revision"));
    } else if (status === "approved") {
      const reviewSection = element("section", "collaboration-review-panel");
      reviewSection.append(element("h3", "", "Verified collaboration reviews"));
      const starsFn = growth ? growth.formatStars : (r) => r + "/5";

      if (partnerReview) {
        const partnerBox = element("div", "verified-review-card is-compact");
        partnerBox.append(
          element("strong", "", thread.partnerName + " rated you " + starsFn(partnerReview.rating)),
          element("p", "verified-review-comment", "\u201c" + partnerReview.comment + "\u201d")
        );
        reviewSection.append(partnerBox);
      }

      if (myReview) {
        const myBox = element("div", "verified-review-card is-compact");
        myBox.append(
          element("strong", "", "Your verified review: " + starsFn(myReview.rating)),
          element("p", "verified-review-comment", "\u201c" + myReview.comment + "\u201d")
        );
        reviewSection.append(myBox);
      } else {
        const revForm = element("form", "collaboration-form review-submit-form");
        const ratingLabel = element("label", "field");
        ratingLabel.append(element("span", "", "Rating for " + thread.partnerName));
        const ratingSelect = element("select");
        ratingSelect.name = "rating";
        [
          ["5", "5 \u2605 \u2014 Exceptional collaboration"],
          ["4", "4 \u2605 \u2014 Great collaboration"],
          ["3", "3 \u2605 \u2014 Good, minor friction"],
          ["2", "2 \u2605 \u2014 Below expectations"],
          ["1", "1 \u2605 \u2014 Poor experience"]
        ].forEach(([val, txt]) => ratingSelect.append(new Option(txt, val)));
        ratingLabel.append(ratingSelect);

        const onTimeWrap = element("label", "portfolio-ugc-check");
        const onTimeCheck = element("input");
        onTimeCheck.type = "checkbox";
        onTimeCheck.checked = true;
        onTimeWrap.append(onTimeCheck, element("span", "", isBrand ? "Delivered on or before agreed deadline" : "Clear brief & timely review"));

        const commentLabel = element("label", "field");
        commentLabel.append(element("span", "", "Short public feedback"));
        const commentBox = element("textarea");
        commentBox.rows = 3;
        commentBox.maxLength = 400;
        commentBox.required = true;
        commentBox.placeholder = isBrand
          ? "e.g. Delivered crisp hooks ahead of schedule and followed every brief requirement."
          : "e.g. Super clear brief, smooth communication, and fast approval.";
        commentLabel.append(commentBox);

        const submitRev = element("button", "btn btn-primary btn-sm", "Publish verified review");
        submitRev.type = "submit";
        revForm.append(ratingLabel, onTimeWrap, commentLabel, submitRev);
        revForm.addEventListener("submit", async (event) => {
          event.preventDefault();
          showError(collaborationError, "");
          submitRev.disabled = true;
          try {
            const saved = await mutate("/reviews", {
              rating: Number(ratingSelect.value),
              onTime: onTimeCheck.checked,
              wouldCollaborateAgain: Number(ratingSelect.value) >= 4,
              comment: commentBox.value.trim()
            });
            if (saved && collaborationDialog.open) {
              renderCollaboration();
            }
          } catch (err) {
            showError(collaborationError, err.message);
          } finally {
            submitRev.disabled = false;
          }
        });
        reviewSection.append(revForm);
      }
      collaborationContent.append(reviewSection);
    }
  }

  const staleCollaboration = "The collaboration changed. Close and reopen to see the latest details.";

  async function saveCollaboration(kind, fields, button) {
    if (thread?.collaboration?.version !== collaborationVersion) {
      showError(collaborationError, staleCollaboration);
      return;
    }
    showError(collaborationError, "");
    button.disabled = true;
    try {
      const saved = await mutate("/collaboration", { action: kind, version: collaborationVersion, ...fields });
      if (saved && collaborationDialog.open && button.isConnected) {
        renderCollaboration();
        byId("collaboration-title").focus();
      }
    } catch (err) {
      if (collaborationDialog.open && button.isConnected) showError(collaborationError, err.message);
    } finally {
      button.disabled = false;
    }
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
      const activity = collaborationActivity[entry.kind];
      if (activity) {
        const update = element("div", "negotiation-decision");
        update.append(element("div", "", author + " " + activity), time);
        if (entry.text) update.append(element("div", "collaboration-note", entry.text));
        children.push(update);
        continue;
      }
      const row = element("div", "chat-bubble-row " + (entry.isMine ? "is-mine" : "is-theirs"));
      const bubble = element("div", "chat-bubble");
      bubble.append(element("span", "visually-hidden", author + ":"));
      if (entry.kind === "offer") {
        const label = thread.agreement?.id === entry.id ? "Accepted" : thread.currentOffer?.id === entry.id ? "Active"
          : declined.has(entry.id) ? "Declined" : "Replaced";
        const previousOffer = byEntryId.get(entry.offerId);
        const brandSentFirst = thread.listing.ownerRole === "brand" && (thread.listing.isMine === entry.isMine);
        const offerTitle = entry.sequence === 1 && thread.listing.ownerRole === "brand"
          ? (brandSentFirst ? "Campaign invite" : "Application")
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
    if (latest.id !== selected || (thread && latest.revision < thread.revision)) return;
    const openingChat = !thread;
    const oldDealKey = thread && dealRenderKey(thread);
    if (!thread || latest.entries[0]?.sequence > thread.revision + 1) {
      entries.clear();
      hasEarlier = latest.hasMore;
    }
    latest.entries.forEach((entry) => entries.set(entry.sequence, entry));
    thread = latest;
    const partner = byId("negotiation-partner");
    partner.textContent = thread.partnerName;
    byId("negotiation-avatar").textContent = initials(thread.partnerName);
    const listing = byId("negotiation-listing");
    listing.textContent = thread.listing.title;
    listing.href = "/marketplace?listing=" + encodeURIComponent(thread.listing.id);
    chat.hidden = false;
    placeholder.hidden = true;
    document.body.classList.add("inbox-has-thread");
    if (oldDealKey !== dealRenderKey(thread)) renderDeal();
    if (editor.open && editorKey !== offerKey(thread)) {
      showError(editorNotice, "Terms changed while you were editing. Close this draft and respond to the latest offer.");
    }
    const reviewTarget = feeConfirm.hidden ? thread.currentOffer || thread.agreement : thread.currentOffer;
    if (feeDialog.open && reviewedOffer?.id !== reviewTarget?.id) {
      feeConfirm.disabled = true;
      showError(feeError, staleFeeReview);
    }
    if (collaborationDialog.open && collaborationVersion !== thread.collaboration?.version) {
      showError(collaborationError, staleCollaboration);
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
    byId("negotiations-sign-in").href = "/login?messages=1" + (selected ? "&negotiation=" + encodeURIComponent(selected) : "");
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
    const accepting = choice === "accept";
    if (accepting) {
      if (!offer || thread?.currentOffer?.id !== offer.id) {
        showError(feeError, staleFeeReview);
        return;
      }
      showError(feeError, "");
      feeConfirm.disabled = true;
    }
    try {
      if (await mutate("/offers/" + encodeURIComponent(offer.id) + "/decision", { action: choice })) {
        if (accepting && feeDialog.open) feeDialog.close();
        closeEditor();
      }
    } catch (err) {
      if (!accepting) showError(paneError, err.message);
      else if (feeDialog.open) showError(feeError, err.message);
    } finally {
      if (accepting && thread?.currentOffer?.id === offer.id) feeConfirm.disabled = false;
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
  feeConfirm.addEventListener("click", () => decide(reviewedOffer, "accept"));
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
