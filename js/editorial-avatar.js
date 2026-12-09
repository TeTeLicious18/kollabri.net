(function () {
  "use strict";

  window.renderEditorialAvatar = function (container, profile, initialsClass) {
    var monogram = document.createElement("span");
    monogram.className = initialsClass;
    monogram.textContent = profile.displayName.trim().split(/\s+/).slice(0, 2).map(function (word) {
      return Array.from(word)[0];
    }).join("").toUpperCase();
    monogram.setAttribute("aria-hidden", "true");
    container.appendChild(monogram);
    if (!profile.photo || !URL.canParse(profile.photo.url)) return;
    var url = new URL(profile.photo.url);
    if (url.protocol !== "https:" || url.hostname !== "upload.wikimedia.org") return;
    var image = document.createElement("img");
    image.alt = "";
    image.title = profile.photo.credit + " (" + profile.photo.license + ")";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", function () { image.remove(); }, { once: true });
    image.src = url.href;
    container.appendChild(image);
  };
})();
