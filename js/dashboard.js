(function () {
  "use strict";

  const { element, request, showError, calendarDate, listingPeriod, money, openChat, platformNames } =
    window.MarketplaceUI;
  const get = (id) => document.getElementById("dashboard-" + id);
  const fields = get("form").elements;
  const status = get("status");
  const campaign = get("campaign");
  const creator = get("creator");
  const offerFilter = get("offer-filter");
  const offerSort = get("offer-sort");
  const moreOffers = get("offers-more");
  const viewButtons = get("views-switch").querySelectorAll("[data-campaign-view]");
  const growth = window.KollabriGrowth;
  const params = new URLSearchParams(location.search);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const demo = isLocal && params.get("demo") === "1";
  const base = "/brand-dashboard/campaigns/";
  const number = new Intl.NumberFormat("en");
  const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
  const metricIds = ["views", "likes", "shares"];
  const trend = window.KollabriDashboardTrend.mount(get("trend"));
  const guidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const offerStatus = { your_turn: "Needs review", waiting: "Waiting for creator", agreed: "Accepted", open: "No active offer" };
  const initialView = params.get("view");
  let view = demo ? "performance" : ["performance", "shortlist"].includes(initialView) ? initialView : "offers";
  let campaigns = [];
  let cachedOffers = [];
  let cachedOfferMeta = { currency: "RON", platform: "", productValueMinor: 0 };
  let report = null;
  let reportRequest;
  let revision = 0;
  let offerOffset = 0;

  function demoReports() {
    function post(path, publishedOn, counts, phase) {
      const hasLink = Object.hasOwn(counts, "linkClicks");
      const weights = Array.from({ length: 30 }, (_, day) => (day === 14 + phase ? -0.8
        : 1 + ((day * (phase + 3) + 2) % 9) / 3 + 2.4 * Math.exp(-day / 8)));
      const target = weights.reduce((sum, weight) => sum + weight, 0);
      let cumulative = 0;
      const history = weights.map((weight, day) => {
        cumulative += weight;
        const observedOn = new Date(Date.parse(publishedOn) + day * 86400000).toISOString().slice(0, 10);
        const point = { observedOn, hasLink };
        [...metricIds, "linkClicks"].forEach((metric) => {
          point[metric] = counts[metric] == null ? null : Math.round(counts[metric] * cumulative / target);
        });
        return point;
      });
      const latest = history.at(-1);
      return { postUrl: "https://example.com/" + path, publishedOn, ...latest,
        updatedAt: latest.observedOn + "T12:00:00Z", history };
    }
    return [
      { id: "coffee", title: "Winter coffee menu", ownerName: "Juniper Coffee (fictional)", platform: "instagram", status: "open",
        creators: [
          { id: "mara", name: "Mara (sample)", posts: [
            post("sample-reel", "2026-11-04", { views: 22400, likes: 2150, shares: 186, linkClicks: 612 }, 0)
          ] },
          { id: "vlad", name: "Vlad (sample)", posts: [
            post("sample-story", "2026-11-11", { views: 4850, likes: 412, shares: 38, linkClicks: 104 }, 3)
          ] }
        ] },
      { id: "roastery", title: "Meet the roasters", ownerName: "Juniper Coffee (fictional)", platform: "tiktok", status: "open",
        creators: [{ id: "mara", name: "Mara (sample)", posts: [
          post("sample-roastery", "2026-11-08", { views: 11200, likes: 1340, shares: 95 }, 2)
        ] }] },
      { id: "launch", title: "Terrace opening", ownerName: "Juniper Coffee (fictional)", platform: "facebook", status: "closed",
        creators: [{ id: "vlad", name: "Vlad (sample)", posts: [
          post("sample-opening", "2026-10-02", { views: 26800, likes: 2410, shares: 203, linkClicks: 0 }, 1)
        ] }] }
    ];
  }

  function updateLogin() {
    const id = new URLSearchParams(location.search).get("campaign");
    const query = new URLSearchParams({ campaigns: "1" });
    if (guidPattern.test(id || "")) query.set("campaign", id);
    if (view === "performance") query.set("view", view);
    get("login").href = get("nav-login").href = "/login?" + query;
  }

  function access(heading, message, { login = false, retry = false, example = false } = {}) {
    get("post").hidden = true;
    get("access").hidden = false;
    get("workspace").hidden = true;
    get("offers-list").replaceChildren();
    updateLogin();
    document.getElementById("access-heading").textContent = heading;
    document.getElementById("access-message").textContent = message;
    get("login").hidden = !login;
    get("retry").hidden = !retry;
    get("example").hidden = !example || !isLocal;
  }

  function handleAccess(error) {
    if (error.status === 401) {
      access("Log in to My campaigns", "Sign in with a brand account to see your own campaigns.",
        { login: true, example: true });
      return true;
    }
    if (error.status === 403) {
      access("My campaigns is for brands", "Use a brand account to review offers and performance.",
        { login: true, example: true });
      return true;
    }
    return false;
  }

  async function loadCampaigns() {
    const entries = new Map();
    let offset = 0;
    for (;;) {
      const page = await request("/listings?mine=true&role=brand&offset=" + offset);
      if (!Array.isArray(page.items) || page.items.some((item) => item.isMine !== true || item.ownerRole !== "brand")
          || (page.hasMore && !page.items.length)) throw new Error("The campaign list could not be loaded.");
      page.items.forEach((item) => entries.set(item.id, item));
      if (!page.hasMore) return Array.from(entries.values());
      offset += page.items.length;
    }
  }

  function options(select, items, emptyLabel) {
    select.replaceChildren(...(items.length ? items.map(({ id, title }) => new Option(title, id))
      : [new Option(emptyLabel, "")]));
    select.disabled = !items.length;
  }

  function filteredCampaigns(preferredId) {
    const items = campaigns.filter((item) => item.status === status.value);
    options(campaign, items, "No campaigns");
    if (items.some((item) => item.id === preferredId)) campaign.value = preferredId;
    return changeCampaign();
  }

  function loadReport(id, signal) {
    return demo ? Promise.resolve(campaigns.find((item) => item.id === id))
      : request(base + encodeURIComponent(id), { signal });
  }

  function format(value) {
    return value == null ? "\u2014" : number.format(value);
  }

  function offerCard(annotated, currency) {
    const { item: { negotiationId, status, creator, offer }, cpm, isBestCpm } = annotated;
    const card = element("article", "creator-card campaign-offer" + (isBestCpm ? " is-best-cpm" : ""));
    const heading = element("div", "campaign-offer-heading");
    const titleWrap = element("div", "campaign-offer-title-wrap");
    if (creator.id) {
      const profileLink = element("a", "discover-card-title-link", creator.name);
      profileLink.href = "/creator-profile?id=" + encodeURIComponent(creator.id);
      const h3 = element("h3");
      h3.append(profileLink);
      titleWrap.append(h3);
    } else {
      titleWrap.append(element("h3", "", creator.name));
    }
    const badge = element("span", "campaign-offer-status", offerStatus[status]);
    badge.dataset.status = status;
    heading.append(titleWrap, badge);
    card.append(heading);

    const trustBadges = element("div", "trust-badges-row offer-trust-row");
    if (isBestCpm) trustBadges.append(element("span", "trust-badge is-emerald", "Best Est. CPM"));
    if (creator.offersUgc) trustBadges.append(element("span", "trust-badge is-cyan", "UGC Ready"));
    if (creator.trustSummary?.averageRating) {
      trustBadges.append(element("span", "trust-badge is-violet", creator.trustSummary.averageRating.toFixed(1) + "★"));
    }
    if (trustBadges.childElementCount) card.append(trustBadges);

    if (offer) {
      const count = offer.spotCount;
      card.append(element("p", "campaign-offer-price",
        `${money(offer.totalMinor, currency)} total \u00b7 ${count} ${count === 1 ? "spot" : "spots"}`));
      const cpmLine = element("p", "offer-cpm-pill");
      if (cpm) {
        cpmLine.textContent = `Est. CPM: ${money(cpm.cpmMinor, currency)} / 1K reach (${platformNames[cpm.platform] || cpm.platform}${cpm.usesBarterValue ? " \u00b7 barter value" : ""})`;
      } else {
        cpmLine.textContent = "Est. CPM: Reach not reported yet";
        cpmLine.classList.add("is-muted");
      }
      card.append(cpmLine);
    }
    if (creator.niches.length || creator.ageGroups.length) {
      const profile = [creator.niches.length ? "Niches: " + creator.niches.join(", ") : "",
        creator.ageGroups.length ? "Audience ages: " + creator.ageGroups.join(", ") : ""];
      card.append(element("p", "field-hint", profile.filter(Boolean).join(" \u00b7 ")));
    }
    const channels = element("ul", "campaign-offer-channels");
    creator.channels.forEach((channel) => {
      const platform = platformNames[channel.platform];
      const followerLabel = channel.platform === "youtube" ? "subscribers" : "followers";
      const counts = [
        channel.followers == null ? "Followers not reported" : number.format(channel.followers) + " " + followerLabel,
        channel.reach30d == null ? "30-day reach not reported" : number.format(channel.reach30d) + " reached in 30 days"
      ];
      const item = element("li");
      const title = element("strong");
      const reference = window.CreatorChannelLinks.parse(channel.platform, channel.handle);
      if (reference) {
        const link = element("a", "", platform + " " + reference.label);
        link.href = reference.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        title.append(link);
      } else {
        title.textContent = platform + " " + channel.handle;
      }
      item.append(title, element("div", "", counts.join(" \u00b7 ")));
      if (channel.reportedOn) item.append(element("div", "field-hint", "Reported " + calendarDate(channel.reportedOn)));
      channels.append(item);
    });
    if (channels.childElementCount) card.append(channels);
    else card.append(element("p", "field-hint", "No platform handles or audience numbers shared."));
    if (offer?.note || creator.bio) {
      const details = element("details");
      details.append(element("summary", "", "Creator and offer notes"));
      if (creator.bio) details.append(element("p", "", creator.bio));
      if (offer?.note) details.append(element("p", "", "Offer note: " + offer.note));
      card.append(details);
    }
    const chat = element("a", "btn btn-secondary btn-sm", status === "your_turn" ? "Review offer" : "Open chat");
    chat.href = openChat(negotiationId);
    chat.setAttribute("aria-label", chat.textContent + ": " + creator.name);
    card.append(chat);
    return card;
  }

  function renderCachedOffers() {
    const annotated = growth
      ? growth.annotateAndSortOffers(cachedOffers, {
          campaignPlatform: cachedOfferMeta.platform,
          sortBy: offerSort ? offerSort.value : "default",
          productValueMinor: cachedOfferMeta.productValueMinor
        })
      : cachedOffers.map((item, idx) => ({ originalIndex: idx, item, cpm: null, isBestCpm: false }));
    get("offers-list").replaceChildren(...annotated.map((entry) => offerCard(entry, cachedOfferMeta.currency)));
  }

  async function loadOffers(id, current) {
    moreOffers.disabled = true;
    showError(get("offers-error"), "");
    if (!offerOffset) {
      cachedOffers = [];
      get("offers-status").textContent = "Loading offers...";
    }
    const query = new URLSearchParams({ view: offerFilter.value, offset: String(offerOffset) });
    try {
      const page = await request(base + encodeURIComponent(id) + "/offers?" + query, { signal: reportRequest.signal });
      if (revision !== current) return;
      if (!Array.isArray(page.items) || (page.hasMore && !page.items.length))
        throw new Error("The offer list could not be loaded.");
      cachedOfferMeta = {
        currency: page.currency,
        platform: page.platform || "",
        productValueMinor: page.productValueMinor || 0
      };
      cachedOffers.push(...page.items);
      renderCachedOffers();
      offerOffset += page.items.length;
      moreOffers.hidden = !page.hasMore;
      get("offers-status").textContent = offerOffset ? "" : offerFilter.value === "your_turn"
        ? "No offers need review. Choose All offers to see existing chats."
        : "No creator has made an offer for this campaign yet.";
    } catch (error) {
      if (revision !== current || error.name === "AbortError") return;
      if (!handleAccess(error)) {
        get("offers-status").textContent = "";
        showError(get("offers-error"), "Could not load offers. " + error.message);
      }
    } finally {
      if (revision === current) moreOffers.disabled = false;
    }
  }

  async function loadShortlist(id, current) {
    const statusEl = get("shortlist-status");
    const errorEl = get("shortlist-error");
    const wrapEl = get("shortlist-wrap");
    const rowsEl = get("shortlist-rows");
    showError(errorEl, "");
    wrapEl.hidden = true;
    rowsEl.replaceChildren();
    statusEl.textContent = "Loading saved creators...";

    const brief = campaigns.find((item) => item.id === id);
    try {
      const data = await request("/shortlists?campaignId=" + encodeURIComponent(id), { signal: reportRequest.signal });
      if (revision !== current) return;
      const items = Array.isArray(data.items) ? data.items : [];
      if (!items.length) {
        statusEl.textContent = "No creators shortlisted yet. Save candidates from Discover creators, My brand profile suggestions, or any Creator Media Kit.";
        return;
      }
      statusEl.textContent = "";
      wrapEl.hidden = false;

      const computed = items.map((entry) => {
        const c = entry.creator;
        const cpm = brief && growth
          ? growth.calculateEstimatedCpm(brief.totalMinor, c.channels || [], brief.platform, brief.productValueMinor || 0)
          : null;
        return { entry, c, cpm };
      });
      const validCpms = computed.filter((x) => x.cpm && x.cpm.cpmMinor > 0);
      const lowestCpm = validCpms.length >= 2 ? Math.min(...validCpms.map((x) => x.cpm.cpmMinor)) : null;

      rowsEl.replaceChildren(...computed.map(({ entry, c, cpm }) => {
        const tr = element("tr");

        const nameTd = element("td");
        const link = element("a", "discover-card-title-link", c.displayName);
        link.href = "/creator-profile?id=" + encodeURIComponent(c.id);
        nameTd.append(element("strong", "", ""));
        nameTd.firstChild.append(link);
        if (entry.note) nameTd.append(element("div", "field-hint", entry.note));
        else if (c.niches?.length) nameTd.append(element("div", "field-hint", c.niches.slice(0, 2).join(" \u00b7 ")));

        const reachTd = element("td");
        const bestCh = growth ? (c.channels || []).find((ch) => ch.platform === brief?.platform && ch.reach30d) || (c.channels || []).find((ch) => ch.reach30d) : null;
        if (bestCh && bestCh.reach30d) {
          reachTd.append(element("strong", "", number.format(bestCh.reach30d)),
            element("div", "field-hint", (platformNames[bestCh.platform] || bestCh.platform) + " (30d)"));
        } else {
          reachTd.textContent = "Not reported";
        }

        const trustTd = element("td");
        const pills = element("div", "trust-badges-row");
        if (c.trustSummary?.averageRating) pills.append(element("span", "trust-badge is-violet", c.trustSummary.averageRating.toFixed(1) + "★"));
        if (c.trustSummary?.completedCount) pills.append(element("span", "trust-badge is-blue", c.trustSummary.completedCount + " collabs"));
        if (c.offersUgc) pills.append(element("span", "trust-badge is-cyan", "UGC Ready"));
        if (!pills.childElementCount) pills.textContent = "New creator";
        trustTd.append(pills);

        const rateTd = element("td");
        if (c.lowestRate) {
          rateTd.append(element("strong", "", money(c.lowestRate.totalMinor, c.lowestRate.currency)),
            element("div", "field-hint", c.lowestRate.format));
        } else {
          rateTd.textContent = "Custom per brief";
        }

        const cpmTd = element("td");
        if (cpm && brief) {
          cpmTd.append(element("strong", "", money(cpm.cpmMinor, brief.currency) + " / 1K"));
          if (lowestCpm !== null && cpm.cpmMinor === lowestCpm) {
            cpmTd.append(element("div", "", ""));
            cpmTd.lastChild.append(element("span", "trust-badge is-emerald", "Best CPM"));
          }
        } else {
          cpmTd.textContent = "\u2014";
        }

        const actionsTd = element("td");
        const actionGroup = element("div", "shortlist-row-actions");
        if (brief && brief.status === "open") {
          const inviteBtn = element("button", "btn btn-primary btn-sm", "Invite to brief");
          inviteBtn.type = "button";
          inviteBtn.addEventListener("click", async () => {
            inviteBtn.disabled = true;
            inviteBtn.textContent = "Inviting...";
            showError(errorEl, "");
            try {
              const thread = await request("/listings/" + encodeURIComponent(brief.id) + "/invite", {
                method: "POST",
                body: {
                  creatorId: c.id,
                  totalMinor: brief.totalMinor,
                  spotCount: brief.spotCount,
                  note: "Hi " + c.displayName + "! We shortlisted your profile for " + brief.title + " and would love to collaborate."
                }
              });
              window.location.href = openChat(thread.id);
            } catch (err) {
              if (err.status === 409 && err.data?.negotiationId) {
                window.location.href = openChat(err.data.negotiationId);
                return;
              }
              showError(errorEl, err.message);
              inviteBtn.disabled = false;
              inviteBtn.textContent = "Invite to brief";
            }
          });
          actionGroup.append(inviteBtn);
        }
        const removeBtn = element("button", "btn btn-secondary btn-sm", "Remove");
        removeBtn.type = "button";
        removeBtn.addEventListener("click", async () => {
          removeBtn.disabled = true;
          try {
            await request("/shortlists/" + encodeURIComponent(c.id), { method: "DELETE" });
            loadShortlist(id, current);
          } catch (err) {
            showError(errorEl, err.message);
            removeBtn.disabled = false;
          }
        });
        actionGroup.append(removeBtn);
        actionsTd.append(actionGroup);

        tr.append(nameTd, reachTd, trustTd, rateTd, cpmTd, actionsTd);
        return tr;
      }));
    } catch (error) {
      if (revision !== current || error.name === "AbortError") return;
      if (!handleAccess(error)) {
        statusEl.textContent = "";
        showError(errorEl, "Could not load shortlist. " + error.message);
      }
    }
  }

  function total(posts, metric) {
    const values = posts.map((post) => post[metric]).filter(Number.isInteger);
    return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
  }

  function syncLinkField() {
    const hasLink = fields.hasLink.value === "yes";
    get("click-field").hidden = !hasLink;
    fields.clicks.disabled = !hasLink;
  }

  function syncDates() {
    const today = new Date().toISOString().slice(0, 10);
    fields.publishedOn.max = today;
    fields.observedOn.max = today;
    fields.observedOn.min = fields.publishedOn.value;
  }

  function resetEntry() {
    get("form").reset();
    if (creator.value) fields.creator.value = creator.value;
    fields.observedOn.value = new Date().toISOString().slice(0, 10);
    syncDates();
    get("entry").open = false;
    get("save-status").textContent = "";
    showError(get("save-error"), "");
    syncLinkField();
  }

  function editPost(collaborator, post) {
    fields.creator.value = collaborator.id;
    fields.url.value = post.postUrl;
    fields.publishedOn.value = post.publishedOn ?? "";
    fields.observedOn.value = post.observedOn ?? new Date().toISOString().slice(0, 10);
    syncDates();
    metricIds.forEach((metric) => { fields[metric].value = post[metric] ?? ""; });
    fields.hasLink.value = post.hasLink ? "yes" : "no";
    fields.clicks.value = post.linkClicks ?? "";
    get("save-status").textContent = "";
    showError(get("save-error"), "");
    syncLinkField();
    get("entry").open = true;
    fields.observedOn.focus();
  }

  function renderPosts(selected) {
    const rows = [];
    selected.forEach((collaborator) => collaborator.posts.forEach((post) => {
      const row = element("tr");
      const postCell = element("td");
      if (demo) postCell.textContent = "Sample post";
      else {
        const url = new URL(post.postUrl);
        if (url.protocol === "https:" || url.protocol === "http:") {
          const link = element("a", "", "View post");
          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          postCell.append(link);
        }
      }
      postCell.append(element("div", "field-hint", post.observedOn
        ? "As of " + calendarDate(post.observedOn)
        : "Reported " + date.format(new Date(post.updatedAt))));
      const action = element("td");
      if (!demo) {
        const button = element("button", "btn btn-secondary btn-sm", "Edit stats");
        button.type = "button";
        button.setAttribute("aria-label", "Edit post stats for " + collaborator.name);
        button.addEventListener("click", () => editPost(collaborator, post));
        action.append(button);
      } else action.textContent = "Demo";
      row.append(postCell, element("td", "", collaborator.name),
        ...metricIds.map((metric) => element("td", "", format(post[metric]))),
        element("td", "", !post.hasLink ? "No link" : post.linkClicks == null ? "Not reported" : format(post.linkClicks)),
        action);
      rows.push(row);
    }));
    get("posts").replaceChildren(...rows);
    get("table-wrap").hidden = !rows.length;
    get("empty").hidden = Boolean(rows.length);
    get("empty").textContent = !report.creators.length
      ? "Accepted collaborations appear here. Once you agree on an offer in Messages, you can report the creator's posts."
      : "No post reports match this selection yet.";
  }

  function renderComparison(selected) {
    const views = selected.map(({ name, posts }) => ({ name, value: total(posts, "views") }));
    const max = Math.max(0, ...views.map(({ value }) => value ?? 0));
    get("comparison").hidden = views.length < 2 || views.every(({ value }) => value == null);
    get("bars").replaceChildren(...views.map(({ name, value }) => {
      const row = element("li");
      const label = element("div", "dashboard-bar-label");
      label.append(element("span", "", name), element("strong", "", value == null ? "Not reported" : format(value)));
      const track = element("div", "dashboard-bar-track");
      track.setAttribute("aria-hidden", "true");
      const fill = element("span", "dashboard-bar-fill");
      fill.style.width = (max ? 100 * (value ?? 0) / max : 0) + "%";
      track.append(fill);
      row.append(label, track);
      return row;
    }));
  }

  function renderReport() {
    const selected = creator.value ? report.creators.filter((item) => item.id === creator.value) : report.creators;
    const posts = selected.flatMap((item) => item.posts);
    const linked = posts.filter((post) => post.hasLink);
    const reportedClicks = linked.filter((post) => Number.isInteger(post.linkClicks)).length;
    get("report-heading").textContent = report.title;
    get("brand-name").textContent = report.ownerName;
    get("context").textContent = [platformNames[report.platform] || report.platform,
      `${selected.length} ${selected.length === 1 ? "creator" : "creators"}`,
      `${posts.length} ${posts.length === 1 ? "reported post" : "reported posts"}`].join(" \u00b7 ");
    get("status-tag").dataset.status = report.status;
    get("status-tag").textContent = report.status === "closed" ? "Inactive" : "Active";
    metricIds.forEach((metric) => { get(metric).textContent = format(total(posts, metric)); });
    get("clicks").textContent = format(total(linked, "linkClicks"));
    get("click-note").textContent = !posts.length ? "No reports yet" : !linked.length ? "No posts with a link"
      : `${reportedClicks} of ${linked.length} linked posts reported`;
    get("source").textContent = "Totals use the latest manually reported counts per post. Missing values are excluded; views and clicks are not unique people.";
    get("entry").hidden = demo || !report.creators.length;
    renderComparison(selected);
    renderPosts(selected);
    get("report").hidden = false;
  }

  function showReport(data, preferredCreator = "") {
    report = data;
    const choices = data.creators.map(({ id, name }) => ({ id, title: name }));
    options(creator, choices.length ? [{ id: "", title: "All creators" }, ...choices] : [], "No accepted creators");
    if (choices.some((item) => item.id === preferredCreator)) creator.value = preferredCreator;
    options(fields.creator, choices, "No accepted creators");
    get("feedback").textContent = "";
    renderReport();
    trend.update(data.id, data.creators, demo ? "2026-12-12" : data.asOf);
  }

  async function changeCampaign() {
    const current = ++revision;
    reportRequest?.abort();
    report = null;
    get("report").hidden = true;
    get("offers").hidden = true;
    get("shortlist").hidden = true;
    get("offers-list").replaceChildren();
    moreOffers.hidden = true;
    offerOffset = 0;
    get("brief").hidden = true;
    get("brief-summary").hidden = true;
    get("views-switch").hidden = demo || !campaign.value;
    options(creator, [], "Choose a campaign first");
    resetEntry();
    const id = campaign.value;
    if (!id) {
      get("feedback").textContent = status.value === "closed" ? "No closed campaigns."
        : "No active campaigns. Post a campaign above or choose Closed campaigns.";
      return;
    }
    if (!demo) {
      const url = new URL(location.href);
      url.searchParams.set("campaign", id);
      if (view === "performance" || view === "shortlist") url.searchParams.set("view", view);
      else url.searchParams.delete("view");
      history.replaceState(history.state, "", url);
      updateLogin();
      const brief = campaigns.find((item) => item.id === id);
      get("brief").href = "/marketplace?listing=" + encodeURIComponent(id);
      get("brief").hidden = false;
      const modeText = brief.deliveryMode === "ugc_only" ? "UGC only" : brief.deliveryMode === "hybrid" ? "Post + UGC" : "";
      const priceText = brief.compensationType === "barter" ? "Barter (" + (brief.giftedProduct || "Product") + ")" : money(brief.totalMinor, brief.currency);
      get("brief-summary").textContent = [platformNames[brief.platform], modeText, priceText,
        listingPeriod(brief)].filter(Boolean).join(" \u00b7 ");
      get("brief-summary").hidden = false;
    }
    viewButtons.forEach((button) => {
      const active = button.dataset.campaignView === view;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    reportRequest = new AbortController();
    if (view === "offers") {
      get("feedback").textContent = "";
      get("offers").hidden = false;
      await loadOffers(id, current);
      return;
    }
    if (view === "shortlist") {
      get("feedback").textContent = "";
      get("shortlist").hidden = false;
      await loadShortlist(id, current);
      return;
    }
    get("feedback").textContent = "Loading campaign report...";
    try {
      const data = await loadReport(id, reportRequest.signal);
      if (revision === current) showReport(data);
    } catch (error) {
      if (revision !== current || error.name === "AbortError") return;
      if (!handleAccess(error)) get("feedback").textContent = "Could not load this campaign report. Change your selection or reload the dashboard.";
    }
  }

  async function init() {
    revision++;
    reportRequest?.abort();
    get("report").hidden = true;
    access("Checking campaign access", "Loading your brand account...");
    try {
      if (demo) campaigns = demoReports();
      else {
        const account = await request("/auth/me");
        if (account.role !== "brand") {
          handleAccess({ status: 403 });
          return;
        }
        campaigns = await loadCampaigns();
      }
      const initial = campaigns.find((item) => item.id === new URLSearchParams(location.search).get("campaign"));
      status.value = initial?.status || (campaigns.some((item) => item.status === "open") ? "open"
        : campaigns.some((item) => item.status === "closed") ? "closed" : "open");
      get("demo-note").hidden = !demo;
      get("post").hidden = demo;
      get("access").hidden = true;
      get("workspace").hidden = false;
      await filteredCampaigns(initial?.id);
    } catch (error) {
      if (!handleAccess(error)) access("Campaign workspace unavailable", isLocal
        ? "The campaign service could not be reached. You can open the local demo instead."
        : "The campaign service could not be reached. Try again in a moment.", { retry: true, example: true });
    }
  }

  status.addEventListener("change", () => filteredCampaigns());
  campaign.addEventListener("change", changeCampaign);
  viewButtons.forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.campaignView === view) return;
    view = button.dataset.campaignView;
    changeCampaign();
  }));
  offerFilter.addEventListener("change", changeCampaign);
  if (offerSort) offerSort.addEventListener("change", renderCachedOffers);
  moreOffers.addEventListener("click", () => loadOffers(campaign.value, revision));
  creator.addEventListener("change", () => {
    resetEntry();
    if (report) renderReport();
  });
  fields.hasLink.addEventListener("change", syncLinkField);
  fields.publishedOn.addEventListener("change", syncDates);
  get("retry").addEventListener("click", init);
  window.addEventListener("pageshow", (event) => { if (event.persisted) init(); });

  get("form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (demo || !report || get("save").disabled) return;
    const current = revision;
    const id = report.id;
    const value = (input) => input.value === "" ? null : input.valueAsNumber;
    const hasLink = fields.hasLink.value === "yes";
    const body = {
      creatorId: fields.creator.value, postUrl: fields.url.value.trim(),
      publishedOn: fields.publishedOn.value, observedOn: fields.observedOn.value,
      views: value(fields.views), likes: value(fields.likes), shares: value(fields.shares),
      hasLink, linkClicks: hasLink ? value(fields.clicks) : null
    };
    showError(get("save-error"), "");
    get("save-status").textContent = "Saving...";
    get("save").disabled = true;
    get("form-fields").disabled = true;
    creator.disabled = true;
    let saved = false;
    try {
      await request(base + encodeURIComponent(id) + "/posts", { method: "PUT", body });
      saved = true;
      if (revision !== current) return;
      const data = await loadReport(id, reportRequest.signal);
      if (revision !== current) return;
      showReport(data, creator.value);
      get("save-status").textContent = "Post metrics saved.";
    } catch (error) {
      if (revision === current && !handleAccess(error)) {
        get("save-status").textContent = "";
        showError(get("save-error"), saved ? "Metrics saved, but the display could not refresh. Reload the report." : error.message);
      }
    } finally {
      get("save").disabled = false;
      get("form-fields").disabled = false;
      if (revision === current && report) creator.disabled = !report.creators.length;
    }
  });

  init();
})();
