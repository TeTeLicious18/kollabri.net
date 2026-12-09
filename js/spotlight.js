(function () {
  "use strict";

  var profiles = window.KollabriProfiles;
  var brands = [
    { name: "eMAG", mark: "EM", url: "https://www.emag.ro/", colors: ["#3b82f6", "#ec4899"], logo: "a/af/Logo_eMAG_%282019%29.svg" },
    { name: "Dacia", mark: "D", url: "https://www.dacia.ro/", colors: ["#475569", "#0f766e"], logo: "f/f6/Dacia_2021_logo_green.svg" },
    { name: "Banca Transilvania", mark: "BT", url: "https://www.bancatransilvania.ro/", colors: ["#b45309", "#ea580c"], logo: "9/98/Banca_Transilvania_logo.svg" },
    { name: "Farmec", mark: "F", url: "https://www.farmec.ro/", colors: ["#a855f7", "#db2777"], logo: "b/b7/Farmec_logo.svg" },
    { name: "Altex", mark: "A", url: "https://altex.ro/", colors: ["#dc2626", "#f97316"], logo: "0/0e/Altex_logo.svg" },
    { name: "5 to go", mark: "5", url: "https://fivetogo.ro/", colors: ["#0284c7", "#14b8a6"], logo: "8/81/5_to_go_logo.svg" },
    { name: "Fashion Days", mark: "FD", url: "https://www.fashiondays.ro/", colors: ["#6366f1", "#9333ea"] },
    { name: "Global Records", mark: "GR", url: "https://globalrecords.com/", colors: ["#334155", "#7c3aed"] }
  ];
  var numbers = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

  function element(tag, className, text) {
    var node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function buildCard(name, url, avatar, subtitle, isBrand) {
    var card = element("a", isBrand ? "spotlight-card spotlight-card-brand" : "spotlight-card");
    card.href = url;
    var info = element("div", "spotlight-info");
    info.appendChild(element("span", "spotlight-name", name));
    if (subtitle) info.appendChild(element("span", "spotlight-sub", subtitle));
    card.append(avatar, info);
    return card;
  }

  function buildCreatorCard(creator) {
    var instagram = creator.channels.find(function (channel) { return channel.platform === "Instagram"; });
    var avatar = element("div", "spotlight-avatar spotlight-creator-avatar");
    avatar.setAttribute("aria-hidden", "true");
    window.renderEditorialAvatar(avatar, creator, "spotlight-initials");
    var link = "creator-demo.html";
    if (instagram) link += "?creator=" + encodeURIComponent(instagram.handle);
    var subtitle = instagram && instagram.followers != null
      ? (instagram.rounded ? "~" : "") + numbers.format(instagram.followers) + " Instagram followers"
      : "";
    return buildCard(creator.displayName, link, avatar, subtitle, false);
  }

  function buildBrandCard(brand, index, isClone) {
    var avatar = element("div", "spotlight-avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = profiles.brandAvatarSvg(brand.colors[0], brand.colors[1], brand.mark, "spotlight-brand-" + index + "-" + isClone);
    if (brand.logo) {
      avatar.classList.add("spotlight-logo-slot");
      var logo = document.createElement("img");
      logo.alt = "";
      logo.referrerPolicy = "no-referrer";
      logo.addEventListener("load", function () { avatar.replaceChildren(logo); }, { once: true });
      logo.src = "https://upload.wikimedia.org/wikipedia/commons/" + brand.logo;
    }
    return buildCard(brand.name, brand.url, avatar, "", true);
  }

  function setTrack(track, entries, build) {
    [false, true].forEach(function (isClone) {
      var group = element("div", "marquee-group");
      if (isClone) group.setAttribute("aria-hidden", "true");
      entries.forEach(function (entry, index) {
        var card = build(entry, index, isClone);
        if (isClone) card.tabIndex = -1;
        group.appendChild(card);
      });
      track.appendChild(group);
    });
  }

  async function loadCreators() {
    var track = document.getElementById("spotlight-creators-track");
    var status = document.getElementById("spotlight-creators-status");
    try {
      var response = await fetch("/api/demo/creators", { cache: "no-store" });
      if (!response.ok) throw new Error("Catalogue HTTP status: " + response.status);
      var creators = await response.json();
      if (!Array.isArray(creators) || !creators.length) throw new Error("No spotlight creators returned");
      track.style.setProperty("--spotlight-creator-count", creators.length);
      setTrack(track, creators, buildCreatorCard);
    } catch (error) {
      console.error("Unable to load spotlight creators.", error);
      status.hidden = false;
    }
  }

  setTrack(document.getElementById("spotlight-brands-track"), brands, buildBrandCard);
  loadCreators();
})();
