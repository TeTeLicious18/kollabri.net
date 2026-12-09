(function () {
  "use strict";

  var profiles = window.KollabriProfiles;
  if (!profiles) {
    return;
  }

  function buildCreatorGroup(isClone, prefix) {
    var group = document.createElement("div");
    group.className = "marquee-group";
    if (isClone) {
      group.setAttribute("aria-hidden", "true");
    }

    profiles.getFeaturedCreators().forEach(function (creator) {
      var card = document.createElement("a");
      card.className = "spotlight-card";
      card.href = "creator-profile.html?id=" + encodeURIComponent(creator.id);
      if (isClone) {
        card.tabIndex = -1;
      }
      card.innerHTML =
        '<div class="spotlight-avatar">' +
        profiles.creatorAvatarSvg(creator.c1, creator.c2, prefix + "-" + creator.id) +
        "</div>" +
        '<div class="spotlight-info">' +
        '<span class="spotlight-name">' + profiles.escapeHtml(creator.name) + "</span>" +
        '<span class="spotlight-sub">' + profiles.escapeHtml(creator.totalFollowers) + " followers</span>" +
        "</div>";
      group.appendChild(card);
    });

    return group;
  }

  function buildBrandGroup(isClone, prefix) {
    var group = document.createElement("div");
    group.className = "marquee-group";
    if (isClone) {
      group.setAttribute("aria-hidden", "true");
    }

    profiles.getFeaturedBrands().forEach(function (brand, i) {
      var card = document.createElement("a");
      card.className = "spotlight-card spotlight-card-brand";
      card.href = "brand-profile.html?id=" + encodeURIComponent(brand.id);
      if (isClone) {
        card.tabIndex = -1;
      }
      card.innerHTML =
        '<div class="spotlight-avatar">' +
        profiles.brandAvatarSvg(brand.c1, brand.c2, brand.mark, prefix + "-" + i) +
        "</div>" +
        '<div class="spotlight-info">' +
        '<span class="spotlight-name">' + profiles.escapeHtml(brand.name) + "</span>" +
        "</div>";
      group.appendChild(card);
    });

    return group;
  }

  function initSpotlight() {
    var creatorsTrack = document.getElementById("spotlight-creators-track");
    var brandsTrack = document.getElementById("spotlight-brands-track");

    if (creatorsTrack) {
      creatorsTrack.appendChild(buildCreatorGroup(false, "c0"));
      creatorsTrack.appendChild(buildCreatorGroup(true, "c1"));
    }
    if (brandsTrack) {
      brandsTrack.appendChild(buildBrandGroup(false, "b0"));
      brandsTrack.appendChild(buildBrandGroup(true, "b1"));
    }
  }

  initSpotlight();
})();
