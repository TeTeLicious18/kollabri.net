(function () {
  "use strict";

  var profiles = window.KollabriProfiles;
  var spotlight = document.getElementById("spotlight-marquee");
  var playback = document.getElementById("spotlight-marquee-playback");
  var viewports = spotlight.querySelectorAll(".marquee-viewport");
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var paused = false;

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
    return buildCard(creator.name, "/creator-profile?id=" + encodeURIComponent(creator.id),
      avatar, creator.totalFollowers + " followers", false);
  }

  function buildBrandCard(brand, index, isClone) {
    var avatar = element("div", "spotlight-avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML = profiles.brandAvatarSvg(brand.c1, brand.c2, brand.mark, "spotlight-brand-" + index + "-" + isClone);
    return buildCard(brand.name, "/brand-profile?id=" + encodeURIComponent(brand.id), avatar, "", true);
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

  function updatePlayback() {
    var playing = !paused && !motion.matches;
    if (playing && !spotlight.classList.contains("is-playing")) {
      viewports.forEach(function (viewport) { viewport.scrollLeft = 0; });
    }
    spotlight.classList.toggle("is-playing", playing);
    playback.hidden = motion.matches;
    playback.textContent = paused ? "Resume scrolling" : "Pause scrolling";
  }

  var creators = profiles?.getFeaturedCreators();
  var brands = profiles?.getFeaturedBrands();
  if (!creators?.length || !brands?.length) {
    console.error("Could not load the Featured Spotlight profiles.");
    document.getElementById("spotlight-marquee-note").textContent = "Spotlight previews are temporarily unavailable.";
    return;
  }
  var creatorsTrack = document.getElementById("spotlight-creators-track");
  creatorsTrack.style.setProperty("--spotlight-creator-count", creators.length);
  setTrack(creatorsTrack, creators, buildCreatorCard);
  setTrack(document.getElementById("spotlight-brands-track"), brands, buildBrandCard);

  playback.addEventListener("click", function () {
    paused = !paused;
    updatePlayback();
  });
  viewports.forEach(function (viewport) {
    viewport.addEventListener("focusout", function (event) {
      if (!paused && !motion.matches && !viewport.contains(event.relatedTarget)) viewport.scrollLeft = 0;
    });
  });
  motion.addEventListener("change", updatePlayback);
  updatePlayback();
})();
