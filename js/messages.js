(function () {
  "use strict";

  var STORAGE_KEY = "kollabri_messages_v1";
  var profiles = window.KollabriProfiles;

  var DEFAULT_THREADS = {
    brand: [
      {
        id: "br-req-1",
        folder: "requests",
        unread: true,
        partnerType: "creator",
        partnerName: "Ioana Radu",
        partnerTag: "Beauty & Skincare · 54K",
        c1: "#d946ef",
        c2: "#818cf8",
        campaign: "Campaign pitch · Winter Barrier Skincare Routine",
        messages: [
          {
            sender: "them",
            time: "Today, 11:20",
            text: "Hi team! Sensitive-skin routines are the core of my Instagram and Facebook pages (54K combined). I'd love to film a 14-day texture & hydration diary for your ceramide set."
          },
          {
            sender: "them",
            time: "Today, 11:22",
            text: "Happy to share past Reel retention screenshots if you accept my message request!"
          }
        ]
      },
      {
        id: "br-req-2",
        folder: "requests",
        unread: true,
        partnerType: "creator",
        partnerName: "Andrei Dumitrescu",
        partnerTag: "Technology · 142K",
        c1: "#3b82f6",
        c2: "#8b5cf6",
        campaign: "Campaign pitch · Minimalist Creator Desk Upgrade",
        messages: [
          {
            sender: "them",
            time: "Yesterday, 18:05",
            text: "Hello! Saw your desk setup announcement — I'm filming my 2027 developer workstation tour next month on YouTube (95K) and Facebook (47K) and your WaveDock Pro fits right in."
          }
        ]
      },
      {
        id: "br-msg-1",
        folder: "messages",
        unread: false,
        partnerType: "creator",
        partnerName: "Maria Popescu",
        partnerTag: "Fashion & Style · 610K",
        c1: "#9b5cf6",
        c2: "#f472b6",
        campaign: "Active partnership · Winter Capsule Lookbook",
        messages: [
          {
            sender: "me",
            time: "Mon, 10:15",
            text: "Hi Maria! Welcome aboard — we loved your capsule wardrobe concept. Shipping your sample kit to Bucharest today."
          },
          {
            sender: "them",
            time: "Mon, 14:40",
            text: "Amazing, thank you! As soon as the parcel arrives I'll film the first draft Reel and drop the private preview link right here."
          },
          {
            sender: "me",
            time: "Tue, 09:30",
            text: "Sounds great — target go-live is January 18, no rush on the rough cut until next Thursday."
          }
        ]
      },
      {
        id: "br-msg-2",
        folder: "messages",
        unread: false,
        partnerType: "creator",
        partnerName: "Elena Constantin",
        partnerTag: "Food & Cooking · 235K",
        c1: "#ec4899",
        c2: "#fb923c",
        campaign: "Active partnership · Morning Espresso Pairing",
        messages: [
          {
            sender: "them",
            time: "Sun, 16:10",
            text: "Just tested the Ethiopian roast with a cardamom tiramisu recipe — the crema looks incredible on camera!"
          },
          {
            sender: "me",
            time: "Mon, 09:05",
            text: "Love that angle! Feel free to include the 15% community code in both the Instagram caption and Facebook Reel."
          }
        ]
      },
      {
        id: "br-blk-1",
        folder: "blocked",
        unread: false,
        partnerType: "creator",
        partnerName: "ViralBoost Agency Bot",
        partnerTag: "Automated outreach",
        c1: "#475569",
        c2: "#334155",
        campaign: "Blocked · Unsolicited follower-pack spam",
        messages: [
          {
            sender: "them",
            time: "Last week",
            text: "Buy 100K instant followers and guaranteed viral comments in 24 hours — click external link now!"
          }
        ]
      }
    ],
    creator: [
      {
        id: "cr-req-1",
        folder: "requests",
        unread: true,
        partnerType: "brand",
        partnerName: "Aether Audio",
        partnerMark: "AA",
        partnerTag: "Music & Audio Tech",
        c1: "#6366f1",
        c2: "#a855f7",
        campaign: "Direct invite · Studio Wireless Headphones Launch (€950)",
        messages: [
          {
            sender: "them",
            time: "Today, 12:10",
            text: "Hi! Our partnerships team discovered your profile on Kollabri and loved your recent travel & editing workflow videos."
          },
          {
            sender: "them",
            time: "Today, 12:11",
            text: "We'd love to send our new Aether One wireless headphones and offer €950 for 1 integration + 2 short vertical clips. Let us know if you're open to chatting!"
          }
        ]
      },
      {
        id: "cr-req-2",
        folder: "requests",
        unread: true,
        partnerType: "brand",
        partnerName: "Solace Botanicals",
        partnerMark: "SB",
        partnerTag: "Health & Wellness",
        c1: "#14b8a6",
        c2: "#8b5cf6",
        campaign: "Direct invite · Evening Wind-Down Ritual (€450 + bundle)",
        messages: [
          {
            sender: "them",
            time: "Yesterday, 15:45",
            text: "Hello! Would you be interested in featuring our cold-pressed magnesium balm and herbal sleep mist in an evening routine vlog next month?"
          }
        ]
      },
      {
        id: "cr-msg-1",
        folder: "messages",
        unread: false,
        partnerType: "brand",
        partnerName: "NordGlow Skincare",
        partnerMark: "NG",
        partnerTag: "Beauty & Cosmetics",
        c1: "#8b5cf6",
        c2: "#ec4899",
        campaign: "Active campaign · Winter Barrier Skincare Routine",
        messages: [
          {
            sender: "them",
            time: "Mon, 11:00",
            text: "Thanks for applying to our Winter Barrier campaign! We reviewed your channel and would love to move forward at €650 + the full 3-step ceramide kit."
          },
          {
            sender: "me",
            time: "Mon, 13:25",
            text: "Thank you! Excited to work together — I'll focus on morning hydration under winter makeup. Where should I confirm my shipping details?"
          },
          {
            sender: "them",
            time: "Tue, 09:50",
            text: "Drop your preferred courier address right here and we'll share tracking tomorrow morning."
          }
        ]
      },
      {
        id: "cr-msg-2",
        folder: "messages",
        unread: false,
        partnerType: "brand",
        partnerName: "LumaHome Studio",
        partnerMark: "LH",
        partnerTag: "Home & Lifestyle",
        c1: "#a855f7",
        c2: "#f59e0b",
        campaign: "Active campaign · Warm Ambient Lighting Makeover",
        messages: [
          {
            sender: "them",
            time: "Sun, 17:30",
            text: "Your two modular table lamps just cleared dispatch! Full creative freedom on whether you style your desk corner or reading nook."
          }
        ]
      },
      {
        id: "cr-blk-1",
        folder: "blocked",
        unread: false,
        partnerType: "brand",
        partnerName: "CryptoPump Tokens",
        partnerMark: "CP",
        partnerTag: "Unverified sender",
        c1: "#475569",
        c2: "#334155",
        campaign: "Blocked · Unverified financial promotion",
        messages: [
          {
            sender: "them",
            time: "2 weeks ago",
            text: "Promote our guaranteed 50x token presale to your followers with no disclosure needed!"
          }
        ]
      }
    ]
  };

  var FOLDER_META = {
    requests: {
      title: "Request messages",
      brandHint: "Creator pitches and outreach waiting for your approval.",
      creatorHint: "Brand partnership invites waiting for your approval.",
      empty: "You have no pending message requests right now."
    },
    messages: {
      title: "Messages",
      brandHint: "Active conversations with approved creators.",
      creatorHint: "Active conversations with approved brands.",
      empty: "No active conversations yet — accept a request to start chatting."
    },
    blocked: {
      title: "Blocked",
      brandHint: "Blocked accounts cannot message your brand or pitch campaigns.",
      creatorHint: "Blocked brands cannot send you invites or messages.",
      empty: "You haven't blocked any accounts."
    }
  };

  var memoryStore = null;

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_THREADS));
  }

  function loadStore() {
    if (memoryStore) return memoryStore;
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.brand) && Array.isArray(parsed.creator)) {
          memoryStore = parsed;
          return memoryStore;
        }
      }
    } catch (e) {
      // Fall back to defaults.
    }
    memoryStore = cloneDefaults();
    return memoryStore;
  }

  function saveStore() {
    if (!memoryStore) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryStore));
    } catch (e) {
      // Ignore private-browsing quota issues.
    }
  }

  function escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = str == null ? "" : String(str);
    return div.innerHTML;
  }

  function renderAvatar(thread, uidPrefix) {
    if (profiles) {
      if (thread.partnerType === "brand") {
        return profiles.brandAvatarSvg(
          thread.c1,
          thread.c2,
          thread.partnerMark || "BR",
          uidPrefix + "-" + thread.id
        );
      }
      return profiles.creatorAvatarSvg(
        thread.c1,
        thread.c2,
        uidPrefix + "-" + thread.id
      );
    }
    return "";
  }

  var state = {
    role: "brand",
    folder: "requests",
    selectedId: null
  };

  function getThreadsForRole() {
    var data = loadStore();
    return data[state.role] || [];
  }

  function getThreadsInFolder(folder) {
    return getThreadsForRole().filter(function (t) {
      return t.folder === folder;
    });
  }

  function findThread(id) {
    var list = getThreadsForRole();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function ensureValidSelection() {
    var current = state.selectedId ? findThread(state.selectedId) : null;
    if (current && current.folder === state.folder) {
      return;
    }
    var visible = getThreadsInFolder(state.folder);
    state.selectedId = visible.length ? visible[0].id : null;
  }

  function updateRoleHeaderAndNav() {
    var isBrand = state.role === "brand";
    document.querySelectorAll("#messages-role-switcher .chip").forEach(function (btn) {
      var active = btn.getAttribute("data-role-view") === state.role;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    document.querySelectorAll("[data-nav-role]").forEach(function (li) {
      li.hidden = li.getAttribute("data-nav-role") !== state.role;
    });

    document.getElementById("messages-heading").textContent = isBrand
      ? "Keep all brand communication in one place"
      : "Your creator partnership inbox";
    document.getElementById("messages-subtitle").textContent = isBrand
      ? "Review incoming creator pitches in Request messages, coordinate deliverables in Messages, and manage Blocked accounts."
      : "Review direct brand invites in Request messages, chat on active campaigns in Messages, and manage Blocked senders.";
  }

  function renderFolderCountsAndTabs() {
    document.getElementById("count-requests").textContent = String(
      getThreadsInFolder("requests").length
    );
    document.getElementById("count-messages").textContent = String(
      getThreadsInFolder("messages").length
    );
    document.getElementById("count-blocked").textContent = String(
      getThreadsInFolder("blocked").length
    );

    document.querySelectorAll(".folder-tab").forEach(function (tab) {
      var active = tab.getAttribute("data-folder") === state.folder;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    var meta = FOLDER_META[state.folder];
    document.getElementById("folder-list-title").textContent = meta.title;
    document.getElementById("folder-list-hint").textContent =
      state.role === "brand" ? meta.brandHint : meta.creatorHint;
  }

  function renderThreadList() {
    var listEl = document.getElementById("thread-list");
    var emptyEl = document.getElementById("thread-list-empty");
    var visible = getThreadsInFolder(state.folder);

    listEl.innerHTML = "";
    if (!visible.length) {
      listEl.hidden = true;
      emptyEl.hidden = false;
      document.getElementById("thread-empty-text").textContent =
        FOLDER_META[state.folder].empty;
      return;
    }

    listEl.hidden = false;
    emptyEl.hidden = true;

    visible.forEach(function (thread) {
      var lastMsg = thread.messages[thread.messages.length - 1];
      var preview = lastMsg ? lastMsg.text : "";
      var time = lastMsg ? lastMsg.time : "";
      var isSelected = thread.id === state.selectedId;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "thread-item" +
        (isSelected ? " is-selected" : "") +
        (thread.partnerType === "brand" ? " is-brand-avatar" : "");
      btn.setAttribute("data-thread-id", thread.id);
      btn.innerHTML =
        '<div class="thread-avatar">' +
        renderAvatar(thread, "list") +
        "</div>" +
        '<div class="thread-summary">' +
        '<div class="thread-top-row">' +
        '<span class="thread-name">' + escapeHtml(thread.partnerName) + "</span>" +
        '<span class="thread-time">' + escapeHtml(time) + "</span>" +
        "</div>" +
        '<span class="thread-campaign">' + escapeHtml(thread.campaign) + "</span>" +
        '<span class="thread-snippet">' + escapeHtml(preview) + "</span>" +
        "</div>" +
        (thread.unread ? '<span class="thread-unread-dot" aria-label="Unread"></span>' : "");
      listEl.appendChild(btn);
    });
  }

  function renderChatPane() {
    var emptyPane = document.getElementById("chat-empty-placeholder");
    var activePane = document.getElementById("chat-active");
    var thread = state.selectedId ? findThread(state.selectedId) : null;

    if (!thread) {
      emptyPane.hidden = false;
      activePane.hidden = true;
      return;
    }

    emptyPane.hidden = true;
    activePane.hidden = false;
    thread.unread = false;
    saveStore();

    var avatarEl = document.getElementById("chat-avatar");
    avatarEl.className =
      "chat-partner-avatar" + (thread.partnerType === "brand" ? " is-brand-avatar" : "");
    avatarEl.innerHTML = renderAvatar(thread, "chat");

    document.getElementById("chat-partner-name").textContent = thread.partnerName;
    document.getElementById("chat-partner-tag").textContent = thread.partnerTag;
    document.getElementById("chat-campaign-title").textContent = thread.campaign;

    var reqBanner = document.getElementById("chat-request-banner");
    var blkBanner = document.getElementById("chat-blocked-banner");
    var headerActions = document.getElementById("chat-header-actions");
    var composer = document.getElementById("chat-composer");
    var input = document.getElementById("chat-input");
    var sendBtn = document.getElementById("chat-send-btn");

    reqBanner.hidden = thread.folder !== "requests";
    blkBanner.hidden = thread.folder !== "blocked";

    headerActions.innerHTML = "";
    if (thread.folder === "messages") {
      var blockBtn = document.createElement("button");
      blockBtn.type = "button";
      blockBtn.className = "btn btn-secondary btn-sm btn-danger-outline";
      blockBtn.textContent = "Block";
      blockBtn.addEventListener("click", function () {
        moveSelectedThread("blocked");
      });
      headerActions.appendChild(blockBtn);
    }

    var canReply = thread.folder === "messages";
    input.disabled = !canReply;
    sendBtn.disabled = !canReply;
    composer.classList.toggle("is-disabled", !canReply);
    input.placeholder =
      thread.folder === "requests"
        ? "Accept this request above to start replying…"
        : thread.folder === "blocked"
        ? "Unblock this contact above to send messages…"
        : "Write a message about deliverables, timeline, or next steps…";

    var stream = document.getElementById("chat-messages-stream");
    stream.innerHTML = thread.messages
      .map(function (m) {
        var mine = m.sender === "me";
        return (
          '<div class="chat-bubble-row ' + (mine ? "is-mine" : "is-theirs") + '">' +
          '<div class="chat-bubble">' +
          "<p>" + escapeHtml(m.text) + "</p>" +
          '<span class="chat-bubble-time">' + escapeHtml(m.time) + "</span>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");
    stream.scrollTop = stream.scrollHeight;
  }

  function renderAll() {
    ensureValidSelection();
    updateRoleHeaderAndNav();
    renderFolderCountsAndTabs();
    renderThreadList();
    renderChatPane();
  }

  function moveSelectedThread(targetFolder) {
    var thread = state.selectedId ? findThread(state.selectedId) : null;
    if (!thread) return;
    var movedId = thread.id;
    thread.folder = targetFolder;
    saveStore();
    state.folder = targetFolder;
    state.selectedId = movedId;
    renderAll();
  }

  function setupEvents() {
    document.getElementById("messages-role-switcher").addEventListener("click", function (event) {
      var chip = event.target.closest(".chip");
      if (!chip) return;
      var nextRole = chip.getAttribute("data-role-view");
      if (!nextRole || nextRole === state.role) return;
      state.role = nextRole;
      state.selectedId = null;
      var url = new URL(window.location.href);
      url.searchParams.set("role", nextRole);
      window.history.replaceState({}, "", url.toString());
      renderAll();
    });

    document.querySelector(".messages-folder-bar").addEventListener("click", function (event) {
      var tab = event.target.closest(".folder-tab");
      if (!tab) return;
      state.folder = tab.getAttribute("data-folder");
      state.selectedId = null;
      renderAll();
    });

    document.getElementById("thread-list").addEventListener("click", function (event) {
      var item = event.target.closest(".thread-item");
      if (!item) return;
      state.selectedId = item.getAttribute("data-thread-id");
      renderAll();
    });

    document.getElementById("btn-accept-request").addEventListener("click", function () {
      moveSelectedThread("messages");
    });

    document.getElementById("btn-block-from-request").addEventListener("click", function () {
      moveSelectedThread("blocked");
    });

    document.getElementById("btn-unblock").addEventListener("click", function () {
      moveSelectedThread("messages");
    });

    document.getElementById("chat-composer").addEventListener("submit", function (event) {
      event.preventDefault();
      var thread = state.selectedId ? findThread(state.selectedId) : null;
      if (!thread || thread.folder !== "messages") return;
      var input = document.getElementById("chat-input");
      var text = input.value.trim();
      if (!text) return;
      var now = new Date();
      var hh = String(now.getHours()).padStart(2, "0");
      var mm = String(now.getMinutes()).padStart(2, "0");
      thread.messages.push({
        sender: "me",
        time: "Just now, " + hh + ":" + mm,
        text: text
      });
      input.value = "";
      saveStore();
      renderThreadList();
      renderChatPane();
    });
  }

  // Only signed-in accounts can view their messages; everyone else sees a sign-in prompt
  // instead of the inbox (mirrors creators.js's checkAuthAndLoad). The ?role= query param
  // can still pick which inbox to show, but only once a session is confirmed.
  async function checkAuthAndInit() {
    var authRequired = document.getElementById("auth-required");
    var content = document.getElementById("messages-content");
    var user;
    try {
      var res = await fetch("/api/auth/me", { credentials: "include" });
      if (!res.ok) {
        authRequired.hidden = false;
        return;
      }
      user = await res.json();
    } catch (e) {
      authRequired.hidden = false;
      return;
    }

    var params = new URLSearchParams(window.location.search);
    var urlRole = params.get("role");
    var urlFolder = params.get("folder");
    if (urlFolder && FOLDER_META[urlFolder]) {
      state.folder = urlFolder;
    }
    if (urlRole === "brand" || urlRole === "creator") {
      state.role = urlRole;
    } else if (user && (user.role === "brand" || user.role === "creator")) {
      state.role = user.role;
    }

    content.hidden = false;
    setupEvents();
    renderAll();
  }

  checkAuthAndInit();
})();
