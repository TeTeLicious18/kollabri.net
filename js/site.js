(function () {
  "use strict";

  var revealEls = document.querySelectorAll(".reveal");
  if (!revealEls.length) {
    return;
  }

  if (!("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05 }
  );

  revealEls.forEach(function (el) {
    observer.observe(el);
  });
})();

// Replaces the Log in / Sign up nav links with a "My Profile" account menu once signed in.
// Runs on every page (this script is included site-wide), so the nav stays consistent everywhere.
(function () {
  "use strict";

  async function setupAccountNav() {
    var navLinks = document.querySelector(".nav-links");
    var guestItems = navLinks ? navLinks.querySelectorAll(".nav-guest-only") : [];
    // Any other "Log in / Sign up" style link outside the nav (e.g. bottom-of-page CTAs)
    // can opt into the same signed-in hiding by using this class instead of nav-guest-only.
    var guestOnlyEls = document.querySelectorAll(".guest-only");
    if (!guestItems.length && !guestOnlyEls.length) return;

    var user;
    try {
      var response = await fetch("/api/auth/me", { credentials: "include" });
      if (!response.ok) return;
      user = await response.json();
    } catch (err) {
      return;
    }

    guestItems.forEach(function (li) {
      li.hidden = true;
    });
    guestOnlyEls.forEach(function (el) {
      el.hidden = true;
    });

    if (!navLinks) return;

    var profileHref = user.role === "brand" ? "brands.html" : "creators.html";
    var profileLabel = user.role === "brand" ? "Complete my brand profile" : "Complete my profile";

    var li = document.createElement("li");
    li.className = "account-menu";
    li.innerHTML =
      '<button type="button" class="account-menu-trigger" aria-expanded="false">My Profile</button>' +
      '<div class="account-menu-dropdown" hidden>' +
      '<a href="' + profileHref + '">' + profileLabel + "</a>" +
      '<button type="button" class="account-menu-signout">Sign out</button>' +
      "</div>";
    navLinks.appendChild(li);

    var trigger = li.querySelector(".account-menu-trigger");
    var dropdown = li.querySelector(".account-menu-dropdown");

    trigger.addEventListener("click", function (event) {
      event.stopPropagation();
      var willOpen = dropdown.hidden;
      dropdown.hidden = !willOpen;
      trigger.setAttribute("aria-expanded", String(willOpen));
      li.setAttribute("data-open", String(willOpen));
    });

    document.addEventListener("click", function () {
      dropdown.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      li.removeAttribute("data-open");
    });

    li.querySelector(".account-menu-signout").addEventListener("click", async function () {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      window.location.reload();
    });
  }

  setupAccountNav();
})();
