(function () {
  "use strict";

  const base = "/api/creators/me/connections";
  const configuration = {
    instagram: { name: "Instagram", authorize: "https://www.instagram.com/oauth/authorize",
      metrics: { followers: "Followers", reach30d: "Accounts reached, last 30 days", posts: "Posts" },
      hint: "Reach is available for eligible professional accounts." },
    youtube: { name: "YouTube", authorize: "https://accounts.google.com/o/oauth2/v2/auth",
      metrics: { followers: "Subscribers", views30d: "Views, up to the last 30 days", posts: "Videos" },
      hint: "Views count plays, not unique viewers. Recent data can be delayed." },
    tiktok: { name: "TikTok", authorize: "https://www.tiktok.com/v2/auth/authorize/",
      metrics: { followers: "Followers", likes: "Total likes", posts: "Public videos" },
      hint: "TikTok Display API does not return unique reach." }
  };
  const states = { unavailable: "Unavailable", disconnected: "Not connected", connected: "Connected", reconnect: "Reconnect needed" };
  const get = (id) => document.getElementById("social-" + id);
  const list = get("accounts");
  const status = get("status");
  const failure = get("error");
  const consent = get("consent");
  const retry = get("retry");
  const number = new Intl.NumberFormat("en");
  const date = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
  const query = new URLSearchParams(location.search);
  let items = [];
  let busy = false;

  function element(tag, text, style = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = style;
    return node;
  }

  async function request(path = "", method = "GET") {
    const response = await fetch(base + path, { method, credentials: "same-origin", cache: "no-store" });
    if (response.status === 204) return;
    if (!response.ok) {
      const body = response.headers.get("Content-Type")?.includes("json") ? await response.json() : null;
      throw new Error(body?.error || (response.status === 401 ? "Sign in again to manage connections."
        : "The request failed (HTTP " + response.status + ")."));
    }
    return response.json();
  }

  function error(message) {
    failure.textContent = message;
    failure.hidden = !message;
  }

  function button(text, action, needsConsent = false) {
    const node = element("button", text, "btn btn-secondary btn-sm");
    node.type = "button";
    node.disabled = busy || (needsConsent && !consent.checked);
    if (needsConsent) node.dataset.needsConsent = "";
    node.addEventListener("click", action);
    return node;
  }

  function card(item) {
    const provider = configuration[item.platform];
    const node = element("article", "", "platform-card");
    node.append(element("h3", provider.name, "platform-name"),
      element("span", states[item.status], "status-badge " + (item.status === "connected" ? "connected" : "pending")));
    if (item.status === "unavailable") {
      node.append(element("p", "Connection is not available here. You can still report numbers manually.", "field-hint"));
    } else if (item.status === "connected") {
      const profile = window.CreatorChannelLinks.parse(item.platform, item.profileUrl);
      if (profile) {
        const link = element("a", "Open authorized profile");
        link.href = profile.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        node.append(link);
      }
      for (const [key, label] of Object.entries(provider.metrics)) {
        const value = item.metrics?.[key];
        node.append(element("p", label + ": " + (value == null ? "Not available" : number.format(value)), "field-hint"));
      }
      node.append(element("p", "Imported " + date.format(new Date(item.importedAt)), "field-hint"),
        element("p", provider.hint, "field-hint"),
        button("Refresh " + provider.name, () => change(item.platform, "sync")));
    } else {
      node.append(button("Connect " + provider.name, () => change(item.platform, "connect"), true));
    }
    if (item.hasConnection)
      node.append(button("Disconnect " + provider.name, () => change(item.platform, "disconnect")));
    return node;
  }

  function render() {
    list.replaceChildren(...items.map(card));
    get("consent-label").hidden = !items.some((item) => item.status === "disconnected" || item.status === "reconnect");
  }

  async function refresh() {
    const result = await request();
    if (!Array.isArray(result?.items) || result.items.length !== Object.keys(configuration).length ||
        result.items.some((item) => !Object.hasOwn(configuration, item.platform) || !Object.hasOwn(states, item.status)))
      throw new Error("Could not read the connection list.");
    items = result.items;
  }

  function callbackNotice() {
    const platform = query.get("platform");
    const result = query.get("connection");
    if (!Object.hasOwn(configuration, platform) || !result) return;
    const name = configuration[platform].name;
    if (result === "connected" && items.some((item) => item.platform === platform && item.status === "connected")) {
      status.textContent = name + " connected. Available statistics were imported.";
    } else {
      error(result === "denied" ? name + " authorization was not granted."
        : result === "expired" ? "The connection request expired. Start again from your profile."
        : name + " did not connect. Check the account permissions and try again.");
    }
    const url = new URL(location.href);
    url.searchParams.delete("platform");
    url.searchParams.delete("connection");
    history.replaceState(null, "", url);
    query.delete("connection");
  }

  async function load() {
    if (busy) return;
    busy = true;
    status.textContent = "Loading connections...";
    retry.hidden = true;
    error("");
    try {
      await refresh();
      status.textContent = "";
      callbackNotice();
    } catch (err) {
      status.textContent = "";
      error(err.message);
      retry.hidden = false;
    } finally {
      busy = false;
      render();
    }
  }

  async function change(platform, action) {
    if (busy) return;
    if (action === "connect" && !consent.checked) {
      error("Read and agree to the privacy notice before connecting.");
      return;
    }
    const provider = configuration[platform];
    if (action === "disconnect" && !window.confirm("Disconnect " + provider.name + " and remove its imported statistics?"))
      return;
    busy = true;
    error("");
    status.textContent = action === "sync" ? "Importing statistics..." : "Working...";
    render();
    try {
      if (action === "connect") {
        const result = await request("/" + platform + "/connect", "POST");
        const url = new URL(result.authorizationUrl);
        if (url.origin + url.pathname !== provider.authorize || url.username || url.password)
          throw new Error("The authorization address was not recognized.");
        status.textContent = "Opening " + provider.name + "...";
        window.location.assign(url);
      } else if (action === "sync") {
        const result = await request("/" + platform + "/sync", "POST");
        if (result?.platform !== platform || result.status !== "connected")
          throw new Error("Could not read the imported statistics.");
        items = items.map((item) => item.platform === platform ? result : item);
        status.textContent = provider.name + " statistics imported.";
      } else {
        await request("/" + platform, "DELETE");
        await refresh();
        status.textContent = provider.name + " disconnected." +
          (platform === "instagram" ? " To revoke access on Instagram, remove Kollabri in your Instagram settings." : "");
      }
    } catch (err) {
      error(err.message);
      status.textContent = "";
      if (action !== "connect") {
        try { await refresh(); }
        catch (refreshError) {
          error(err.message + " " + refreshError.message);
          retry.hidden = false;
        }
      }
    } finally {
      busy = false;
      render();
    }
  }

  retry.addEventListener("click", load);
  consent.addEventListener("change", () => list.querySelectorAll("[data-needs-consent]").forEach((item) => {
    item.disabled = busy || !consent.checked;
  }));
  window.CreatorSocial = { load };
})();
