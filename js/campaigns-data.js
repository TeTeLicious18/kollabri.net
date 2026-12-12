(function () {
  "use strict";

  // Shared sample campaigns and browser-local storage helpers used across
  // post-campaign.html, campaigns.html, and campaign.html until the PostgreSQL
  // schema and backend API exist (see "Known gaps" in README).
  var STORAGE_KEY = "kollabri_demo_campaigns_v1";
  var APPLICATIONS_KEY = "kollabri_demo_applications_v1";
  var WORKFLOW_KEY = "kollabri_demo_workflows_v1";
  var DEMO_ID = "demo-coffee-shop-content";
  var TYPES = {
    content: "Content for the brand",
    creator_post: "Creator publishes"
  };
  var RIGHTS = {
    post_only: "Creator post only; no brand reuse",
    organic: "Brand's organic channels only",
    paid: "Brand's organic channels and paid ads"
  };
  var COLLABORATION_STAGES = {
    in_progress: "Waiting for delivery",
    review: "Waiting for brand approval",
    changes: "Changes requested",
    approved: "Approved"
  };
  var moneyFormat = new Intl.NumberFormat("en-RO", {
    style: "currency", currency: "RON", minimumFractionDigits: 0
  });

  var PLATFORM_ICONS = {
    instagram:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg>',
    youtube:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
    tiktok:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>',
    facebook:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/></svg>'
  };

  var PLATFORM_LABELS = {
    instagram: "Instagram",
    youtube: "YouTube",
    tiktok: "TikTok",
    facebook: "Facebook"
  };

  var DEFAULT_CAMPAIGNS = [
    {
      id: DEMO_ID,
      type: "content",
      title: "Two short videos for a coffee shop",
      brandName: "Juniper Coffee (demo)",
      contactEmail: "juniper@example.com",
      summary: "Film a signature drink and a quick look around the café for our own channels.",
      description: "Create two vertical clips of 15–30 seconds, with a warm, behind-the-scenes style. Deliver the edited files to the café; you don't need to post them on your account.",
      deliverables: "Two edited vertical videos",
      budget: "500–800 RON",
      style: "Warm natural light, close-up shots, and simple edits",
      shootLocation: "Bucharest · On-site",
      requestedRights: "organic",
      niches: ["Food & Cooking"],
      platforms: ["instagram", "tiktok"]
    },
    {
      id: "nordglow-winter-hydration",
      title: "Winter Barrier Skincare Routine",
      brandName: "NordGlow Skincare",
      brandWebsite: "https://nordglow.example",
      brandBio: "Clean Nordic skincare formulated for cold-weather hydration and sensitive skin.",
      summary: "Show how our 3-step ceramide routine fits into your real morning or evening skincare ritual.",
      description:
        "We are launching our Winter Barrier Repair set across Europe and looking for skincare and lifestyle creators who share honest, educational routines. Creators receive the full 3-step kit two weeks ahead of filming so they can share genuine texture notes and results.",
      deliverables: "1 Instagram Reel or TikTok video (45–60s) + 3 story frames with product link",
      budget: "€400 – €900 + full product kit",
      deadline: "2027-01-20",
      niches: ["Beauty & Skincare", "Lifestyle & Vlogging"],
      audienceSizes: ["Micro", "Mid-tier"],
      platforms: ["instagram", "tiktok", "facebook"]
    },
    {
      id: "velotech-desk-setup-2027",
      title: "Minimalist Creator Desk & Audio Upgrade",
      brandName: "VeloTech Gear",
      brandWebsite: "https://velotech.example",
      brandBio: "Precision USB-C docks, studio microphones, and desk accessories built for remote creators.",
      summary: "Feature our low-profile studio mic and dock in a desk tour, workflow breakdown, or gaming setup video.",
      description:
        "VeloTech is partnering with tech reviewers, streamers, and productivity creators to showcase our new WaveDock Pro and StudioMic Mini. Integrate the hardware naturally into a setup tour, live sound test, or workflow video — no scripted ad reads required.",
      deliverables: "1 dedicated 60–90s YouTube integration or 2 short-form vertical videos",
      budget: "€750 – €1,800 + hardware bundle",
      deadline: "2027-01-31",
      niches: ["Technology", "Gaming"],
      audienceSizes: ["Mid-tier", "Macro"],
      platforms: ["youtube", "tiktok"]
    },
    {
      id: "terraroast-home-espresso",
      title: "Specialty Coffee at Home Series",
      brandName: "TerraRoast Coffee",
      brandWebsite: "https://terraroast.example",
      brandBio: "Small-batch specialty coffee roaster sourcing single-origin beans directly from family farms.",
      summary: "Create a cozy morning brew recipe or dessert pairing featuring our seasonal single-origin roast.",
      description:
        "We want to inspire people to brew better coffee at home. Whether you film signature iced lattes, weekend brunch recipes, or slow-morning vlogs, show how you dial in our seasonal Ethiopian and Colombian roasts.",
      deliverables: "1 recipe Reel / Facebook Reel + 1 static carousel post",
      budget: "€250 – €600 + 3-month coffee subscription",
      deadline: "2027-01-15",
      niches: ["Food & Cooking", "Lifestyle & Vlogging"],
      audienceSizes: ["Nano", "Micro", "Mid-tier"],
      platforms: ["instagram", "facebook", "tiktok"]
    },
    {
      id: "pulsefit-new-year-move",
      title: "30-Day Strength & Mobility Challenge",
      brandName: "PulseFit Apparel",
      brandWebsite: "https://pulsefit.example",
      brandBio: "Breathable training apparel made from recycled performance fabrics.",
      summary: "Put our seamless training set through a real workout, run club session, or mobility routine.",
      description:
        "Kick off the new year with your community by sharing your favorite accessible workout or recovery session wearing the PulseFit Seamless collection. Each selected creator also receives a 20% community discount code with commission tracking.",
      deliverables: "2 short workout videos + 1 YouTube community or Facebook page post",
      budget: "€500 – €1,200 + 15% affiliate commission",
      deadline: "2027-01-25",
      niches: ["Fitness & Health", "Sports"],
      audienceSizes: ["Micro", "Mid-tier", "Macro"],
      platforms: ["instagram", "youtube", "tiktok", "facebook"]
    },
    {
      id: "lumahome-cozy-corners",
      title: "Warm Ambient Lighting Makeover",
      brandName: "LumaHome Studio",
      brandWebsite: "https://lumahome.example",
      brandBio: "Modular warm-glow lamps and acoustic wall accents for apartments and creative studios.",
      summary: "Transform a reading nook, living room corner, or studio backdrop with modular warm lighting.",
      description:
        "We love before-and-after room refreshes, DIY styling projects, and cozy evening room tours. Pick any two lamps from our winter catalog and show how layered lighting changes the mood of your space.",
      deliverables: "1 before/after video + 3 high-resolution photos shared on Instagram or Facebook",
      budget: "€350 – €850 + selected lighting pieces",
      deadline: "2027-02-05",
      niches: ["Home & Decor", "DIY & Crafts", "Photography"],
      audienceSizes: ["Nano", "Micro", "Mid-tier"],
      platforms: ["instagram", "facebook", "youtube"]
    }
  ];

  function readStoredCampaigns() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeStoredCampaigns(list) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function slugify(text) {
    return String(text || "campaign")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "campaign";
  }

  function getAll() {
    return readStoredCampaigns().concat(DEFAULT_CAMPAIGNS);
  }

  function getById(id) {
    var all = getAll();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) {
        return all[i];
      }
    }
    return null;
  }

  function newId(prefix) {
    return prefix + "-" + window.crypto.getRandomValues(new Uint32Array(2)).join("-");
  }

  function campaignType(campaign) {
    return campaign.type === "content" ? "content" : "creator_post";
  }

  function campaignUrl(id, view) {
    return "campaign.html?" + new URLSearchParams({ id: id, view: view || "creator" });
  }

  function add(input) {
    var stored = readStoredCampaigns();
    var baseSlug = slugify((input.brandName || "") + "-" + (input.title || ""));
    var id = newId(baseSlug);
    var campaign = {
      id: id,
      title: input.title,
      brandName: input.brandName,
      brandWebsite: input.brandWebsite || "",
      contactEmail: input.contactEmail || "",
      brandBio: input.brandBio || "",
      summary: input.summary || input.description.slice(0, 140),
      description: input.description,
      deliverables: input.deliverables || "To be agreed with selected creators",
      budget: input.budget || "Negotiable",
      deadline: input.deadline || "",
      type: input.type,
      style: input.style || "",
      audienceLocation: input.audienceLocation || "",
      shootLocation: input.shootLocation || "",
      requestedRights: input.requestedRights,
      repeatOf: input.repeatOf || "",
      niches: input.niches && input.niches.length ? input.niches : ["Lifestyle & Vlogging"],
      audienceSizes: input.audienceSizes || [],
      platforms: input.platforms || [],
      isCustom: true
    };
    stored.unshift(campaign);
    writeStoredCampaigns(stored);
    return campaign;
  }

  function getLegacyApplication(campaignId) {
    try {
      var applications = JSON.parse(window.localStorage.getItem(APPLICATIONS_KEY));
      return applications && Object.hasOwn(applications, campaignId) ? applications[campaignId] : null;
    } catch (e) {
      return null;
    }
  }

  function exampleOffers() {
    return [
      { id: "sample-mara", sample: true, creatorName: "Mara (sample)", creatorEmail: "mara@example.com", portfolioUrl: "https://example.com/mara", deliverables: "Two edited clips (20 seconds each)", price: 60000, days: 5, revisions: 1, rights: "organic", rightsDays: 30, note: "Warm close-ups of the drinks and a quick café tour." },
      { id: "sample-vlad", sample: true, creatorName: "Vlad (sample)", creatorEmail: "vlad@example.com", portfolioUrl: "https://example.com/vlad", deliverables: "Two edited clips (30 seconds each) with subtitles", price: 75000, days: 7, revisions: 2, rights: "paid", rightsDays: 60, note: "A quick tasting and a behind-the-scenes barista clip." }
    ];
  }

  function readWorkflows() {
    var value = JSON.parse(window.localStorage.getItem(WORKFLOW_KEY));
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function lookupWorkflow(all, campaignId) {
    return Object.hasOwn(all, campaignId) ? all[campaignId] : {
      offers: campaignId === DEMO_ID ? exampleOffers() : [],
      collaboration: null
    };
  }

  function getWorkflow(campaignId) {
    return lookupWorkflow(readWorkflows(), campaignId);
  }

  function changeWorkflow(campaignId, change) {
    var campaign = getById(campaignId);
    if (!campaign) {
      throw new Error("This campaign no longer exists.");
    }
    var all = readWorkflows();
    var workflow = lookupWorkflow(all, campaignId);
    change(workflow, campaign);
    all[campaignId] = workflow;
    window.localStorage.setItem(WORKFLOW_KEY, JSON.stringify(all));
    return workflow;
  }

  function safeWebUrl(value) {
    if (!/^https?:\/\//i.test(value || "")) return "";
    try {
      return new URL(value).href;
    } catch (e) {
      return "";
    }
  }

  function isWholeNumber(value, min, max) {
    return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
  }

  function submitOffer(campaignId, offer) {
    return changeWorkflow(campaignId, function (workflow, campaign) {
      if (workflow.collaboration) throw new Error("This brief already has an accepted offer.");
      if (!offer.creatorName || !offer.creatorEmail || !safeWebUrl(offer.portfolioUrl) ||
          !offer.note || !offer.deliverables || !isWholeNumber(offer.price, 1, 100000000) ||
          !isWholeNumber(offer.days, 1, 365) || !isWholeNumber(offer.revisions, 0, 20) ||
          !Object.hasOwn(RIGHTS, offer.rights) ||
          (offer.rights !== "post_only" && !isWholeNumber(offer.rightsDays, 1, 3650)) ||
          (campaignType(campaign) === "content" && offer.rights === "post_only") ||
          (campaignType(campaign) === "creator_post" && !offer.audienceLocation)) {
        throw new Error("Check your offer details, including the portfolio link, price and usage rights.");
      }
      var email = offer.creatorEmail.toLowerCase();
      if (campaign.repeatOf) {
        var prior = getWorkflow(campaign.repeatOf).collaboration;
        if (!prior || prior.stage !== "approved" || prior.offer.creatorEmail.toLowerCase() !== email) {
          throw new Error("This repeat brief is reserved for the creator from the previous collaboration.");
        }
      }
      var index = workflow.offers.findIndex(function (item) {
        return !item.sample && item.creatorEmail.toLowerCase() === email;
      });
      var record = Object.assign({}, offer, {
        id: index >= 0 ? workflow.offers[index].id : newId("offer"),
        creatorEmail: email,
        submittedAt: new Date().toISOString()
      });
      if (index >= 0) workflow.offers[index] = record;
      else workflow.offers.push(record);
    });
  }

  function acceptOffer(campaignId, offerId) {
    return changeWorkflow(campaignId, function (workflow, campaign) {
      if (workflow.collaboration) throw new Error("An offer has already been accepted.");
      var offer = workflow.offers.find(function (item) { return item.id === offerId; });
      if (!offer) throw new Error("That offer is no longer available.");
      var acceptedAt = new Date();
      var deadline = new Date(acceptedAt);
      deadline.setDate(deadline.getDate() + offer.days);
      workflow.collaboration = {
        offer: Object.assign({}, offer),
        acceptedAt: acceptedAt.toISOString(),
        deliveryDue: deadline.toISOString(),
        shootDate: "",
        shootLocation: campaign.shootLocation || "",
        stage: "in_progress",
        deliveryUrl: "",
        changesRequested: 0,
        reviewNote: ""
      };
    });
  }

  function updateCollaboration(campaignId, action, input) {
    return changeWorkflow(campaignId, function (workflow) {
      var collaboration = workflow.collaboration;
      if (!collaboration) throw new Error("Accept an offer before updating the collaboration.");
      if (action === "schedule" && collaboration.stage !== "approved") {
        collaboration.shootDate = input.date;
        collaboration.shootLocation = input.location;
      } else if (action === "deliver" && (collaboration.stage === "in_progress" || collaboration.stage === "changes")) {
        var url = safeWebUrl(input.url);
        if (!url) throw new Error("Enter a valid http or https link for the delivery.");
        collaboration.deliveryUrl = url;
        collaboration.stage = "review";
      } else if (action === "approve" && collaboration.stage === "review") {
        collaboration.stage = "approved";
        collaboration.reviewNote = "";
      } else if (action === "changes" && collaboration.stage === "review" &&
          collaboration.changesRequested < collaboration.offer.revisions && input.note) {
        collaboration.stage = "changes";
        collaboration.changesRequested++;
        collaboration.reviewNote = input.note;
      } else {
        throw new Error("This action isn't available at the current stage.");
      }
    });
  }

  function formatPrice(bani) {
    return moneyFormat.format(bani / 100);
  }

  function formatRights(offer) {
    var label = RIGHTS[offer.rights];
    if (offer.rights === "post_only") return label;
    return label + " for " + offer.rightsDays + (offer.rightsDays === 1 ? " day" : " days") +
      (offer.rights === "organic" ? "; paid ads not included" : "");
  }

  function escapeHtml(value) {
    var div = document.createElement("div");
    div.textContent = value == null ? "" : String(value);
    return div.innerHTML;
  }

  function renderPlatformBadges(platforms) {
    return (platforms || [])
      .map(function (key) {
        if (!PLATFORM_ICONS[key]) {
          return "";
        }
        var label = PLATFORM_LABELS[key] || key;
        return (
          '<span class="platform-icon ' +
          escapeHtml(key) +
          '" title="' +
          escapeHtml(label) +
          '">' +
          PLATFORM_ICONS[key] +
          "</span>"
        );
      })
      .join("");
  }

  window.KollabriCampaigns = {
    PLATFORM_ICONS: PLATFORM_ICONS,
    PLATFORM_LABELS: PLATFORM_LABELS,
    DEMO_ID: DEMO_ID,
    TYPES: TYPES,
    RIGHTS: RIGHTS,
    COLLABORATION_STAGES: COLLABORATION_STAGES,
    WORKFLOW_KEY: WORKFLOW_KEY,
    campaignType: campaignType,
    campaignUrl: campaignUrl,
    getAll: getAll,
    getById: getById,
    add: add,
    getLegacyApplication: getLegacyApplication,
    getWorkflow: getWorkflow,
    submitOffer: submitOffer,
    acceptOffer: acceptOffer,
    updateCollaboration: updateCollaboration,
    formatPrice: formatPrice,
    formatRights: formatRights,
    safeWebUrl: safeWebUrl,
    escapeHtml: escapeHtml,
    renderPlatformBadges: renderPlatformBadges
  };
})();
