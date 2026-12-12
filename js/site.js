(function () {
  "use strict";

  var allAnimatedEls = Array.prototype.slice.call(
    document.querySelectorAll(".reveal, .reveal-repeat")
  );

  if (!allAnimatedEls.length) {
    return;
  }

  var prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!("IntersectionObserver" in window) || prefersReduced) {
    allAnimatedEls.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  var initialLoadPending = true;

  function isHeroElement(el) {
    return el.hasAttribute("data-reveal-hero") || el.classList.contains("page-hero");
  }

  function isEffectivelyHidden(el) {
    return Boolean(el.closest("[hidden]"));
  }

  function staggerGridChildren(sectionEl) {
    var cards = sectionEl.querySelectorAll(
      ".creator-card, .campaign-item, .platform-card, .stat-card, .channel-stat-card"
    );
    cards.forEach(function (card, idx) {
      card.style.animationDelay = Math.min(idx * 0.07, 0.45) + "s";
      card.classList.remove("card-pop-in");
      void card.offsetWidth;
      card.classList.add("card-pop-in");
    });
  }

  function revealElement(el, delayMs) {
    if (el.classList.contains("is-visible")) {
      return;
    }
    if (delayMs && delayMs > 0) {
      if (el._revealTimer) return;
      el._revealTimer = window.setTimeout(function () {
        el._revealTimer = null;
        el.classList.add("is-visible");
        staggerGridChildren(el);
      }, delayMs);
    } else {
      el.classList.add("is-visible");
      staggerGridChildren(el);
    }
  }

  function resetElement(el) {
    if (el._revealTimer) {
      window.clearTimeout(el._revealTimer);
      el._revealTimer = null;
    }
    // Never hide a form section while the user is actively typing inside it
    if (el.matches && el.matches(":focus-within")) {
      return;
    }
    el.classList.remove("is-visible");
  }

  function syncAllReveals() {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var visibleOrder = 0;

    allAnimatedEls.forEach(function (el) {
      if (isEffectivelyHidden(el)) {
        return;
      }

      var rect = el.getBoundingClientRect();

      if (isHeroElement(el)) {
        if (rect.bottom <= 24) {
          resetElement(el);
        } else if (rect.bottom >= vh * 0.15 && rect.top <= vh * 0.88) {
          revealElement(el, 0);
        }
        return;
      }

      var resetAtTop = scrollY <= 24 && rect.top >= vh * 0.86;
      var exitedBelow = rect.top >= vh * 0.97;
      var exitedAbove = rect.bottom <= 24;

      if (resetAtTop || exitedBelow || exitedAbove) {
        resetElement(el);
        return;
      }

      if (rect.top <= vh * 0.88 && rect.bottom >= vh * 0.1) {
        if (initialLoadPending) {
          visibleOrder += 1;
          revealElement(el, visibleOrder * 150);
        } else {
          revealElement(el, 0);
        }
      }
    });
  }

  var boundaryObserver = new IntersectionObserver(syncAllReveals, {
    rootMargin: "0px 0px -8% 0px",
    threshold: [0, 0.05, 0.15, 0.3]
  });

  allAnimatedEls.forEach(function (el) {
    boundaryObserver.observe(el);
  });

  // Watch async [hidden] toggles (e.g. #auth-required, #profile-content, #campaign-detail)
  // and dynamically rendered card lists (#creator-grid, #brand-grid, #campaign-list)
  var domObserver = new MutationObserver(function (mutations) {
    var needsSync = false;
    mutations.forEach(function (m) {
      if (m.type === "attributes" && m.attributeName === "hidden") {
        var target = m.target;
        if (target && !target.hidden) {
          if (target.classList && target.classList.contains("reveal")) {
            target.classList.remove("is-visible");
          }
          target.querySelectorAll(".reveal, .reveal-repeat").forEach(function (child) {
            child.classList.remove("is-visible");
          });
          needsSync = true;
        }
      } else if (m.type === "childList" && m.addedNodes.length) {
        var container = m.target;
        if (
          container &&
          container.id &&
          (container.id === "creator-grid" ||
            container.id === "brand-grid" ||
            container.id === "campaign-list")
        ) {
          Array.prototype.slice.call(container.children).forEach(function (card, idx) {
            card.style.animationDelay = Math.min(idx * 0.065, 0.45) + "s";
            card.classList.remove("card-pop-in");
            void card.offsetWidth;
            card.classList.add("card-pop-in");
          });
        }
      }
    });
    if (needsSync) {
      window.requestAnimationFrame(syncAllReveals);
    }
  });

  domObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["hidden"],
    childList: true,
    subtree: true
  });

  window.addEventListener("scroll", syncAllReveals, { passive: true });
  window.addEventListener("resize", syncAllReveals, { passive: true });

  // Defer initial non-hero reveal by one paint frame so above-the-fold panels
  // visibly animate in right after navigation rather than snapping immediately.
  allAnimatedEls.forEach(function (el) {
    if (isHeroElement(el) && !isEffectivelyHidden(el)) {
      el.classList.add("is-visible");
    }
  });

  window.requestAnimationFrame(function () {
    window.requestAnimationFrame(function () {
      syncAllReveals();
      window.setTimeout(function () {
        initialLoadPending = false;
      }, 650);
    });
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
    // The inverse: links/buttons/nav items that only make sense once signed in (e.g.
    // "Browse open campaigns", "Messages") start `hidden` in the markup and are revealed
    // here once a session is confirmed. They stay hidden for guests and if the auth
    // check fails (including on this local preview, which has no backend to call).
    var memberOnlyEls = document.querySelectorAll(".member-only");
    if (!guestItems.length && !guestOnlyEls.length && !memberOnlyEls.length) return;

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
    memberOnlyEls.forEach(function (el) {
      el.hidden = false;
    });

    if (!navLinks) return;

    var profileHref = user.role === "brand" ? "brands.html" : "creators.html";
    var profileLabel = user.role === "brand" ? "Complete my brand profile" : "Complete my profile";
    var messagesHref = "messages.html?role=" + encodeURIComponent(user.role === "brand" ? "brand" : "creator");

    var li = document.createElement("li");
    li.className = "account-menu";
    li.innerHTML =
      '<button type="button" class="account-menu-trigger" aria-expanded="false">My Profile</button>' +
      '<div class="account-menu-dropdown" hidden>' +
      '<a href="' + profileHref + '">' + profileLabel + "</a>" +
      '<a href="' + messagesHref + '">Messages</a>' +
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
