(function () {
  "use strict";

  var profiles = window.KollabriProfiles;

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

  function buildCreatorCard(creator, index, isClone) {
    var avatar = element("div", "spotlight-avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = profiles.creatorAvatarSvg(creator.c1, creator.c2, "spotlight-creator-" + index + "-" + isClone);
    return buildCard(creator.name, "creator-profile.html?id=" + encodeURIComponent(creator.id),
      avatar, creator.totalFollowers + " followers", false);
  }

  function buildBrandCard(brand, index, isClone) {
    var avatar = element("div", "spotlight-avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = profiles.brandAvatarSvg(brand.c1, brand.c2, brand.mark, "spotlight-brand-" + index + "-" + isClone);
    return buildCard(brand.name, "brand-profile.html?id=" + encodeURIComponent(brand.id), avatar, brand.category || "Featured Brand", true);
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

  var creators = profiles.getFeaturedCreators();
  var creatorsTrack = document.getElementById("spotlight-creators-track");
  creatorsTrack.style.setProperty("--spotlight-creator-count", creators.length);
  setTrack(creatorsTrack, creators, buildCreatorCard);
  setTrack(document.getElementById("spotlight-brands-track"), profiles.getFeaturedBrands(), buildBrandCard);
})();
