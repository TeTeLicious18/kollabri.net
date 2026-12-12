(function () {
  "use strict";

  const page = document.body.dataset.page;
  const photos = {
    brands: ["studio", "Brand team planning a creator campaign", "Brand Workspace · 21 Niches"],
    creators: ["creator-studio", "Creator filming and illustrating in her studio", "Creator Studio · 4 Channels"],
    discover: ["camera", "Filmmaker framing a shot on set", "Verified Talent · Audience Fit"],
    "discover-brands": ["studio", "Creative team reviewing brand partnerships", "Brand Directory · Open Briefs"],
    "creator-demo": ["city", "Bucharest architecture from above", "Romania Selection · Top Profiles"],
    campaigns: ["coffee", "Specialty coffee campaign shoot", "Structured Briefs · Deliverables"],
    "post-campaign": ["brief", "Campaign brief planning table", "Brief Publisher · RON & EUR"],
    login: ["desk", "Modern creator workspace", "One Account · Brand & Creator"]
  };
  const covers = {
    "weekend-brew": "coffee",
    "city-weekend": "city",
    "focus-desk": "desk",
    "short-video": "camera",
    "studio-audio": "edit-bay",
    "nordic-glow": "studio",
    "creator-pack": "creator-studio",
    "fitness-reel": "brief",
    "terraroast-coffee": "coffee",
    "lumahome-studio": "desk",
    "velotech-gear": "edit-bay",
    "nordglow-skincare": "studio",
    "aether-audio": "camera",
    "pulsefit-apparel": "city",
    "arcadia-gaming": "creator-studio",
    "solace-botanicals": "studio",
    "kinetix-lab": "camera",
    "verve-drinkware": "coffee"
  };
  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

  function node(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text) item.textContent = text;
    return item;
  }

  function image(file, alt, lazy = true) {
    const img = node("img");
    img.src = "img/editorial/" + file + ".webp";
    img.alt = alt;
    if (lazy) {
      img.loading = "lazy";
      img.decoding = "async";
    } else {
      img.decoding = "sync";
    }
    return img;
  }

  function makeFigure([file, alt, title]) {
    const figure = node("figure", "editorial-photo editorial-photo-hero-" + file);
    figure.append(image(file, alt, false), node("figcaption", "", title));
    return figure;
  }

  const hero = document.querySelector(".page-hero");
  if (hero && photos[page] && page !== "login") {
    const copy = node("div", "editorial-page-copy");
    copy.append(...hero.childNodes);
    hero.classList.add("editorial-page-grid");
    hero.append(copy, makeFigure(photos[page]));
  }

  const nav = document.querySelector(".site-header .nav .nav-links");
  const menu = document.getElementById("site-menu-links");
  const items = [
    ["For Brands", "brands.html"],
    ["For Creators", "creators.html"],
    ["Discover", "discover.html"],
    ["Marketplace", "marketplace.html"]
  ];
  const currentPath = page === "index" ? "index.html" : page + ".html";
  if (nav) {
    const links = node("ul", "editorial-primary");
    for (const [label, href] of items) {
      const link = node("a", "", label);
      link.href = href;
      if (href === currentPath) link.setAttribute("aria-current", "page");
      const item = node("li");
      item.append(link);
      links.append(item);
    }
    nav.before(links);
  }

  function addMenuLink(label, href) {
    if (!menu || menu.querySelector('a[href="' + href + '"]')) return;
    const entry = node("li");
    const link = node("a", "", label);
    link.href = href;
    if (href === currentPath) link.setAttribute("aria-current", "page");
    entry.append(link);
    menu.append(entry);
  }

  for (const [label, href] of [...items, ["Discover brands", "discover-brands.html"], ["How it works", "index.html#how-it-works"]]) {
    addMenuLink(label, href);
  }

  const footer = document.querySelector(".site-footer .container");
  if (footer) {
    const row = node("div", "editorial-footer-row");
    const destinations = node("nav", "editorial-footer-nav");
    destinations.setAttribute("aria-label", "Explore Kollabri");
    row.append(...footer.childNodes);
    const footerItems = [["How it works", "index.html#how-it-works"], ["Marketplace", "marketplace.html"], ["Sample campaigns", "campaigns.html"]];
    if (isLoopback) footerItems.push(["Dashboard demo", "dashboard.html?demo=1"]);
    for (const [label, href] of footerItems) {
      const link = node("a", "", label);
      link.href = href;
      destinations.append(link);
    }
    row.append(destinations);
    footer.append(row);
  }

  function decorateCards(board) {
    if (!board) return;
    const decorate = () => board.querySelectorAll("[data-editorial-cover]").forEach((card) => {
      if (card.firstElementChild?.classList.contains("editorial-card-cover")) return;
      const cover = image(covers[card.dataset.editorialCover] || "brief", "", false);
      cover.className = "editorial-card-cover";
      card.prepend(cover);
    });
    new MutationObserver(decorate).observe(board, {childList: true});
    decorate();
  }
  if (page === "marketplace") document.body.classList.add("editorial-market");
  decorateCards(document.getElementById("marketplace-grid"));
  decorateCards(document.getElementById("brand-grid"));

  const detail = document.querySelector(".profile-hero-card, #campaign-detail > .detail-hero");
  if (detail) {
    const id = new URLSearchParams(location.search).get("id");
    const banner = image(page === "creator-profile" ? "camera" :
      page === "brand-profile" ? covers[id] || "studio" : "coffee", "", false);
    banner.className = "editorial-profile-banner";
    const intro = node("div", "editorial-profile-intro");
    detail.before(intro);
    intro.append(banner, detail);
  }

  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const reveal = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (entry.boundingClientRect.top > innerHeight * .38) entry.target.classList.add("preview-rise");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -32px" });
    document.querySelectorAll("main .reveal:not(.page-hero, .detail-hero, .reveal .reveal), .spotlight-section")
      .forEach((section) => reveal.observe(section));

    document.addEventListener("pointermove", (event) => {
      const card = event.target.closest?.(".showcase-shell, .how-half, .how-card, .creator-card, .marketplace-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--spot-x", (event.clientX - rect.left).toFixed(1) + "px");
      card.style.setProperty("--spot-y", (event.clientY - rect.top).toFixed(1) + "px");
    }, { passive: true });
  }

  if (!isLoopback) return;
  addMenuLink("Dashboard demo", "dashboard.html?demo=1");

  const shortcuts = [
    ["Guest", "guest", "index.html"],
    ["Brand", "brand", "marketplace.html?mine=1"],
    ["Creator", "creator", "creators.html"]
  ];
  const params = new URLSearchParams(location.search);
  function accountTarget(role, fallback) {
    if (page !== "login" || role === "guest") return fallback;
    if (params.get("dashboard") === "1" && role === "brand") return "dashboard.html?demo=1";
    if (params.get("negotiation")) return "messages.html?negotiation=" + encodeURIComponent(params.get("negotiation"));
    if (params.get("messages") === "1") return "messages.html";
    if (params.get("listing")) return "marketplace.html?listing=" + encodeURIComponent(params.get("listing"));
    if (params.get("mine") === "1" && role === "brand") return "marketplace.html?mine=1";
    if (params.get("post") === "1") return "marketplace.html?post=1";
    return fallback;
  }

  const demo = node("div", "editorial-demo-bar");
  const inner = node("div", "container editorial-demo-inner");
  const label = node("p", "editorial-demo-label");
  label.append(node("strong", "", "Local design preview"), document.createTextNode(" / Sample data"));
  const tools = node("div", "editorial-role-actions");
  tools.setAttribute("role", "group");
  tools.setAttribute("aria-label", "Try a sample account");
  const status = node("span", "visually-hidden");
  status.setAttribute("role", "status");
  const buttons = [];
  function sampleButton(title, role, target, className = "") {
    const button = node("button", className, title);
    button.type = "button";
    button.dataset.demoRole = role;
    button.addEventListener("click", async () => {
      buttons.forEach((item) => { item.disabled = true; });
      label.lastChild.textContent = " / Opening preview…";
      try {
        const response = await fetch("/api/preview/session", {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({role})
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const destination = new URL(accountTarget(role, target), location.href);
        const theme = params.get("scoutTheme");
        if (theme) destination.searchParams.set("scoutTheme", theme);
        location.assign(destination);
      } catch (error) {
        label.lastChild.textContent = " / Could not switch roles";
        status.textContent = "The local preview server could not switch accounts. Refresh and retry.";
        console.error("Could not switch preview role.", error);
        buttons.forEach((item) => { item.disabled = false; });
      }
    });
    buttons.push(button);
    return button;
  }
  for (const [title, role, target] of shortcuts) {
    const button = sampleButton(title, role, target);
    button.setAttribute("aria-pressed", "false");
    tools.append(button);
  }
  const themeToggle = node("button", "editorial-theme-toggle");
  themeToggle.type = "button";
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeToggle.textContent = theme === "dark" ? "Light" : "Dark";
    themeToggle.setAttribute("aria-label", "Switch to " + themeToggle.textContent.toLowerCase() + " theme");
  }
  setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  themeToggle.addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("kollabri-editorial-theme", theme); }
    catch (error) { console.warn("Theme could not be saved for later visits.", error); }
    params.delete("scoutTheme");
    const url = new URL(location.href);
    url.searchParams.delete("scoutTheme");
    history.replaceState(history.state, "", url);
    setTheme(theme);
  });
  tools.append(themeToggle);
  inner.append(label, status, tools);
  demo.append(inner);
  document.querySelector(".site-header").after(demo);

  if (page === "login") {
    const card = document.querySelector(".auth-card-section");
    const layout = node("div", "container editorial-login-layout");
    const actions = node("div", "editorial-login-actions");
    const note = node("p", "editorial-login-note", "Choose a sample account. The forms below are for design review only; do not enter credentials.");
    card.before(layout);
    layout.append(card, makeFigure(photos.login));
    for (const [title, role, target] of shortcuts.slice(1)) {
      actions.append(sampleButton("Try as " + title, role, target, role === "brand" ? "btn btn-primary" : "btn btn-secondary"));
    }
    card.prepend(note, actions);
    for (const form of card.querySelectorAll("form")) {
      form.setAttribute("aria-disabled", "true");
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
      }, true);
      for (const field of form.elements) field.disabled = true;
    }
  }

  fetch("/api/preview/session", {cache: "no-store"}).then((response) => {
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  }).then(({role}) => {
    tools.querySelectorAll("[data-demo-role]").forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.demoRole === role)));
  }).catch((error) => {
    label.lastChild.textContent = " / Preview API unavailable";
    console.error("Could not load preview role.", error);
  });
})();
