(function () {
  "use strict";

  var revealSelector = ".reveal, .reveal-repeat";
  var cardSelector = ".creator-card, .campaign-item, .platform-card, .stat-card, .channel-stat-card";
  var allAnimatedEls = Array.from(document.querySelectorAll(revealSelector));

  if (!allAnimatedEls.length) {
    return;
  }

  var motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (!("IntersectionObserver" in window)) {
    allAnimatedEls.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  var initialLoadPending = true;
  var revealFrame = 0;

  function isHeroElement(el) {
    return el.matches("[data-reveal-hero], .page-hero, .detail-hero");
  }

  function isEffectivelyHidden(el) {
    return Boolean(el.closest("[hidden]"));
  }

  function staggerCards(cards) {
    if (!cards.length || motionPreference.matches) return;
    var replaying = cards.some(function (card) {
      return card.classList.contains("card-pop-in");
    });
    if (replaying) {
      cards.forEach(function (card) {
        card.classList.remove("card-pop-in");
      });
      void cards[0].offsetWidth;
    }
    cards.forEach(function (card, idx) {
      card.style.animationDelay = Math.min(idx * 0.07, 0.45) + "s";
      card.classList.add("card-pop-in");
    });
  }

  function showSection(el) {
    if (isEffectivelyHidden(el)) return;
    el.classList.add("is-visible");
    staggerCards(Array.from(el.querySelectorAll(cardSelector)));
  }

  function revealElement(el, delayMs) {
    if (el.classList.contains("is-visible")) return;
    if (delayMs > 0) {
      if (el._revealTimer) return;
      el._revealTimer = window.setTimeout(function () {
        el._revealTimer = null;
        showSection(el);
      }, delayMs);
    } else {
      clearRevealTimer(el);
      showSection(el);
    }
  }

  function clearRevealTimer(el) {
    if (el._revealTimer) {
      window.clearTimeout(el._revealTimer);
      el._revealTimer = null;
    }
  }

  function resetElement(el) {
    clearRevealTimer(el);
    // Never hide a form section while the user is actively typing inside it
    if (el.matches && el.matches(":focus-within")) {
      return;
    }
    el.classList.remove("is-visible");
  }

  function syncAllReveals() {
    if (motionPreference.matches) return;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var visibleOrder = 0;

    allAnimatedEls.forEach(function (el) {
      if (isEffectivelyHidden(el)) {
        return;
      }

      var rect = el.getBoundingClientRect();

      if (isHeroElement(el)) {
        if (rect.bottom <= 24 || rect.top >= vh * 0.97) {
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

  function scheduleReveals() {
    if (revealFrame || motionPreference.matches) return;
    revealFrame = window.requestAnimationFrame(function () {
      revealFrame = 0;
      syncAllReveals();
    });
  }

  var boundaryObserver = new IntersectionObserver(scheduleReveals, {
    rootMargin: "0px 0px -8% 0px",
    threshold: [0, 0.05, 0.15, 0.3]
  });

  allAnimatedEls.forEach(function (el) {
    boundaryObserver.observe(el);
  });

  // Replay newly shown sections and only the cards added to an already visible grid.
  var domObserver = new MutationObserver(function (mutations) {
    if (motionPreference.matches) return;
    var changed = false;
    var addedCards = new Map();
    mutations.forEach(function (m) {
      var target = m.target;
      if (m.type === "attributes") {
        if (target.matches(revealSelector)) resetElement(target);
        target.querySelectorAll(revealSelector).forEach(resetElement);
        changed = true;
      } else if (target.matches("[data-reveal-grid]")) {
        var section = target.closest(revealSelector);
        if (isEffectivelyHidden(target) || (section && !section.classList.contains("is-visible"))) return;
        if (!addedCards.has(target)) addedCards.set(target, new Set());
        var cards = addedCards.get(target);
        m.addedNodes.forEach(function (node) {
          if (node.nodeType === Node.ELEMENT_NODE && node.parentElement === target && node.matches(cardSelector)) {
            cards.add(node);
          }
        });
      }
    });
    addedCards.forEach(function (cards) {
      staggerCards(Array.from(cards));
    });
    if (changed) scheduleReveals();
  });

  domObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["hidden"],
    childList: true,
    subtree: true
  });

  window.addEventListener("scroll", scheduleReveals, { passive: true });
  window.addEventListener("resize", scheduleReveals, { passive: true });
  motionPreference.addEventListener("change", scheduleReveals);
  document.addEventListener("focusin", function (event) {
    var section = event.target.closest(revealSelector);
    if (section && !motionPreference.matches) revealElement(section, 0);
  });

  // Defer initial non-hero reveal by one paint frame so above-the-fold panels
  // visibly animate in right after navigation rather than snapping immediately.
  allAnimatedEls.forEach(function (el) {
    if (!motionPreference.matches && isHeroElement(el) && !isEffectivelyHidden(el)) {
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

(function () {
  "use strict";

  var premiumPrice = "\u20ac4.99 / month";

  function navLink(label, href) {
    var item = document.createElement("li");
    var link = document.createElement("a");
    link.textContent = label;
    link.href = href;
    item.appendChild(link);
    return item;
  }

  function setupNavMenu(navLinks) {
    // Older cached pages may still contain relative .html links.
    navLinks.querySelectorAll("a[href]").forEach(function (link) {
      var href = link.getAttribute("href");
      var legacy = /^([a-z][a-z-]*)\.html(?=[?#]|$)/.exec(href);
      if (legacy) link.setAttribute("href", "/" + (legacy[1] === "index" ? "" : legacy[1]) + href.slice(legacy[0].length));
    });
    var marketplace = navLinks.querySelector('a[href="/marketplace"]');
    var marketplaceItem = marketplace ? marketplace.parentElement : navLink("Marketplace", "/marketplace");
    var signIn = navLinks.querySelector('.nav-guest-only a[href="/login"], .nav-guest-only #dashboard-nav-login');
    var menu = document.createElement("li");
    menu.className = "account-menu";
    menu.innerHTML =
      '<button type="button" class="account-menu-trigger" aria-expanded="false" aria-controls="site-menu-links">Menu</button>' +
      '<ul class="account-menu-dropdown" id="site-menu-links" hidden></ul>';
    var trigger = menu.firstElementChild;
    var dropdown = menu.lastElementChild;
    var premiumItem = document.createElement("li");
    var premiumButton = document.createElement("button");
    premiumButton.type = "button";
    premiumButton.textContent = "Join Premium - " + premiumPrice;
    premiumButton.setAttribute("aria-haspopup", "dialog");
    premiumItem.appendChild(premiumButton);

    Array.from(navLinks.children).forEach(function (item) {
      if (item === marketplaceItem || item === signIn?.parentElement) return;
      if (item.querySelector('a[href="/#top"]')) item.remove();
      else dropdown.appendChild(item);
    });
    dropdown.appendChild(premiumItem);
    navLinks.prepend(marketplaceItem);
    navLinks.appendChild(menu);

    function setOpen(open) {
      if (dropdown.hidden === !open) return;
      dropdown.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
    }

    trigger.addEventListener("click", function () {
      setOpen(dropdown.hidden);
    });
    premiumButton.addEventListener("click", function () {
      setOpen(false);
      openPremiumPreview(trigger);
    });
    document.addEventListener("click", function (event) {
      if (!menu.contains(event.target) || event.target.closest(".account-menu-dropdown a")) setOpen(false);
    });
    menu.addEventListener("focusout", function (event) {
      if (event.relatedTarget && !menu.contains(event.relatedTarget)) setOpen(false);
    });
    menu.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || dropdown.hidden) return;
      setOpen(false);
      trigger.focus();
    });
    return dropdown;
  }

  function openPremiumPreview(trigger) {
    var dialog = document.getElementById("premium-preview");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "glass-dialog";
      dialog.id = "premium-preview";
      dialog.setAttribute("aria-labelledby", "premium-preview-title");
      dialog.innerHTML =
        '<h2 id="premium-preview-title">Kollabri Premium</h2>' +
        '<p><strong>' + premiumPrice + '</strong></p>' +
        '<p>Coming soon. Subscriptions and payments are not available yet.</p>' +
        '<form method="dialog"><button type="submit" class="btn btn-secondary" autofocus>Close</button></form>';
      dialog.addEventListener("close", function () { trigger.focus(); });
      document.body.appendChild(dialog);
    }
    dialog.showModal();
  }

  function setupMessageBadge(link) {
    var badge = document.createElement("span");
    badge.className = "folder-badge";
    badge.hidden = true;
    badge.setAttribute("aria-hidden", "true");
    link.append("\u00a0", badge);
    var requestVersion = 0;

    async function refreshUnread() {
      if (document.visibilityState !== "visible") return;
      var version = ++requestVersion;
      try {
        var response = await fetch("/api/negotiations/unread", { credentials: "same-origin", cache: "no-store" });
        if (response.status !== 401 && !response.ok) throw new Error("HTTP " + response.status);
        var count = response.status === 401 ? 0 : (await response.json()).count;
        if (!Number.isInteger(count) || count < 0) throw new Error("Invalid unread count.");
        if (version !== requestVersion) return;
        badge.hidden = count === 0;
        badge.textContent = count > 99 ? "99+" : String(count);
        if (count > 0) link.setAttribute("aria-label", "Messages, " + count + (count === 1 ? " unread message" : " unread messages"));
        else link.removeAttribute("aria-label");
      } catch (error) {
        console.error("Could not refresh unread messages.", error);
      }
    }

    document.addEventListener("visibilitychange", refreshUnread);
    document.addEventListener("kollabri:messages-read", refreshUnread);
    window.setInterval(refreshUnread, 5000);
    refreshUnread();
  }

  async function setupAccountNav() {
    var navLinks = document.querySelector(".nav-links");
    var dropdown = navLinks ? setupNavMenu(navLinks) : null;
    var guestOnlyEls = document.querySelectorAll(".nav-links .nav-guest-only, .guest-only");
    var roleActions = document.querySelectorAll("[data-member-role]");
    if (!dropdown && !guestOnlyEls.length && !roleActions.length) return;

    var user;
    try {
      var response = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
      if (response.status === 401) return;
      if (!response.ok) throw new Error("HTTP " + response.status);
      user = await response.json();
      if (user?.role !== "brand" && user?.role !== "creator") throw new Error("Unexpected account role.");
    } catch (err) {
      console.error("Could not verify your account for navigation.", err);
      return;
    }

    guestOnlyEls.forEach(function (el) {
      el.hidden = true;
    });
    roleActions.forEach(function (el) {
      el.hidden = el.dataset.memberRole !== user.role;
    });

    if (!dropdown) return;

    var messagesLink = dropdown.querySelector('a[href="/messages"], a[href="/messages?view=negotiations"]');
    var messagesItem = messagesLink ? messagesLink.parentElement : navLink("Messages", "/messages");
    dropdown.parentElement.before(messagesItem);
    if (user.role === "brand") {
      var campaignsItem = navLink("My campaigns", "/my-campaigns");
      if (window.location.pathname === "/my-campaigns") campaignsItem.firstElementChild.setAttribute("aria-current", "page");
      messagesItem.before(campaignsItem);
    }
    setupMessageBadge(messagesItem.firstElementChild);

    var profileHref = user.role === "brand" ? "/brands" : "/creators";
    var profileLabel = user.role === "brand" ? "My brand profile" : "My creator profile";
    var existingProfile = dropdown.querySelector('a[href="' + profileHref + '"]');
    if (existingProfile) existingProfile.parentElement.remove();
    dropdown.prepend(navLink(profileLabel, profileHref));

    var signOutItem = document.createElement("li");
    var signOut = document.createElement("button");
    signOut.type = "button";
    signOut.textContent = "Sign out";
    signOutItem.appendChild(signOut);
    dropdown.appendChild(signOutItem);
    signOut.addEventListener("click", async function () {
      signOut.disabled = true;
      try {
        var response = await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
        if (!response.ok) throw new Error("HTTP " + response.status);
        window.location.reload();
      } catch (error) {
        signOut.disabled = false;
        console.error("Could not sign out.", error);
        window.alert("Could not sign out. Please try again.");
      }
    });
  }

  setupAccountNav();
})();

(function () {
  "use strict";

  var spotlight = document.getElementById("featured-spotlight");
  if (!spotlight) return;
  var playback = document.getElementById("spotlight-playback");
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var paused = false;

  spotlight.querySelectorAll(".spotlight-track").forEach(function (track) {
    var copy = track.firstElementChild.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.querySelectorAll("a").forEach(function (link) { link.tabIndex = -1; });
    track.appendChild(copy);
  });

  function updatePlayback() {
    spotlight.classList.toggle("is-scrolling", !paused && !motion.matches);
    playback.hidden = motion.matches;
    playback.textContent = paused ? "Resume scrolling" : "Pause scrolling";
  }

  playback.addEventListener("click", function () {
    paused = !paused;
    if (!paused) {
      spotlight.querySelectorAll(".spotlight-viewport").forEach(function (viewport) { viewport.scrollLeft = 0; });
    }
    updatePlayback();
  });
  motion.addEventListener("change", updatePlayback);
  updatePlayback();
})();
