(function () {
  "use strict";

  const { element, request, showError, platformNames } = window.MarketplaceUI;
  const get = (id) => document.getElementById("dashboard-" + id);
  const fields = get("form").elements;
  const status = get("status");
  const campaign = get("campaign");
  const creator = get("creator");
  const params = new URLSearchParams(location.search);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const demo = isLocal && (params.get("demo") === "1" || document.body.dataset.page === "dashboard");
  const base = "/brand-dashboard/campaigns/";
  const number = new Intl.NumberFormat("en");
  const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
  const calendarDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
  const metricIds = ["views", "likes", "shares"];
  const trend = window.KollabriDashboardTrend.mount(get("trend"));
  if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(params.get("campaign") || "")) {
    const loginUrl = "login.html?" + new URLSearchParams({ dashboard: "1", campaign: params.get("campaign") });
    get("login").href = loginUrl;
    document.querySelector('.nav-guest-only a[href="login.html?dashboard=1"]').href = loginUrl;
  }
  let campaigns = [];
  let report = null;
  let reportRequest;
  let revision = 0;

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

  function access(heading, message, { login = false, retry = false, example = false } = {}) {
    get("access").hidden = false;
    get("workspace").hidden = true;
    document.getElementById("access-heading").textContent = heading;
    document.getElementById("access-message").textContent = message;
    get("login").hidden = !login;
    get("retry").hidden = !retry;
    get("example").hidden = !example || !isLocal;
  }

  function handleAccess(error) {
    if (error.status === 401) {
      access("Log in to your dashboard", "Sign in with a brand account to see your own campaigns.",
        { login: true, example: true });
      return true;
    }
    if (error.status === 403) {
      access("Dashboard is for brands", "Use a brand account to open campaign reports.",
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
        ? "As of " + calendarDate.format(new Date(post.observedOn + "T00:00:00Z"))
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
    get("source").textContent = "Totals use the latest reported counts per post. Missing values are excluded, and views and clicks are not unique people.";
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
    options(creator, [], "Choose a campaign first");
    resetEntry();
    const id = campaign.value;
    if (!id) {
      get("feedback").textContent = status.value === "closed" ? "No inactive campaigns to report."
        : "No active campaigns. Post a brief in Marketplace or choose inactive campaigns.";
      return;
    }
    reportRequest = new AbortController();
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
    access("Checking dashboard access", "Loading your brand account...");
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
      const initial = campaigns.find((item) => item.id === params.get("campaign"));
      status.value = initial?.status || (campaigns.some((item) => item.status === "open") ? "open"
        : campaigns.some((item) => item.status === "closed") ? "closed" : "open");
      get("demo-note").hidden = !demo;
      get("manage").hidden = demo;
      get("access").hidden = true;
      get("workspace").hidden = false;
      await filteredCampaigns(initial?.id);
    } catch (error) {
      if (!handleAccess(error)) access("Dashboard unavailable",
        "The campaign service could not be reached. On the static local preview, use the example instead.",
        { retry: true, example: true });
    }
  }

  status.addEventListener("change", () => filteredCampaigns());
  campaign.addEventListener("change", changeCampaign);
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
