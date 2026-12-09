(function () {
  "use strict";

  // Shared sample creator and brand profiles until the PostgreSQL schema and
  // backend API exist (see "Known gaps" in README).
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

  var CREATORS = [
    {
      id: "maria-popescu",
      name: "Maria Popescu",
      handle: "@mariapopescu.style",
      featured: true,
      c1: "#9b5cf6",
      c2: "#f472b6",
      niche: "Fashion & Style",
      extraNiches: ["Beauty & Skincare", "Lifestyle & Vlogging"],
      audience: "Macro",
      totalFollowers: "610K",
      estimatedReach: "1.4M / mo",
      ageGroups: ["18–24", "25–34"],
      promote: ["Fashion & Apparel", "Beauty & Cosmetics", "Home & Lifestyle"],
      bio: "Capsule wardrobe stylist and fashion storyteller sharing seasonal lookbooks, sustainable outfit formulas, and behind-the-scenes fittings.",
      channels: [
        { platform: "instagram", handle: "@mariapopescu.style", followers: "420K" },
        { platform: "tiktok", handle: "@mariapopescu", followers: "190K" }
      ]
    },
    {
      id: "cristian-vasile",
      name: "Cristian Vasile",
      handle: "@cristivgames",
      featured: true,
      c1: "#6366f1",
      c2: "#22d3ee",
      niche: "Gaming",
      extraNiches: ["Technology", "Comedy & Entertainment"],
      audience: "Mega",
      totalFollowers: "2.4M",
      estimatedReach: "5.8M / mo",
      ageGroups: ["13–17", "18–24", "25–34"],
      promote: ["Gaming & Esports", "Tech & Gadgets", "Entertainment & Media"],
      bio: "Variety gaming creator and PC hardware enthusiast known for high-energy multiplayer streams, peripheral tests, and setup breakdowns.",
      channels: [
        { platform: "youtube", handle: "@CristiVGames", followers: "1.5M" },
        { platform: "tiktok", handle: "@cristivgames", followers: "900K" }
      ]
    },
    {
      id: "elena-constantin",
      name: "Elena Constantin",
      handle: "@elenacooks",
      featured: true,
      c1: "#ec4899",
      c2: "#fb923c",
      niche: "Food & Cooking",
      extraNiches: ["Lifestyle & Vlogging", "Home & Decor"],
      audience: "Mid-tier",
      totalFollowers: "235K",
      estimatedReach: "620K / mo",
      ageGroups: ["25–34", "35–44"],
      promote: ["Food & Beverage", "Home & Lifestyle", "Health & Wellness"],
      bio: "Home chef developing 20-minute weeknight Mediterranean recipes, espresso drinks, and cozy hosting menus for busy households.",
      channels: [
        { platform: "instagram", handle: "@elenacooks", followers: "115K" },
        { platform: "youtube", handle: "@ElenaKitchen", followers: "75K" },
        { platform: "facebook", handle: "@ElenaConstantinRecipes", followers: "45K" }
      ]
    },
    {
      id: "ana-marin",
      name: "Ana Marin",
      handle: "@anamarin.roams",
      featured: true,
      c1: "#8b5cf6",
      c2: "#34d399",
      niche: "Travel",
      extraNiches: ["Photography", "Lifestyle & Vlogging"],
      audience: "Macro",
      totalFollowers: "480K",
      estimatedReach: "1.1M / mo",
      ageGroups: ["25–34", "35–44"],
      promote: ["Travel & Hospitality", "Tech & Gadgets", "Fashion & Apparel"],
      bio: "Slow-travel filmmaker and photographer documenting boutique stays, scenic rail routes, and weekend city guides across Europe.",
      channels: [
        { platform: "instagram", handle: "@anamarin.roams", followers: "290K" },
        { platform: "youtube", handle: "@AnaMarinTravels", followers: "130K" },
        { platform: "facebook", handle: "@AnaMarinTravel", followers: "60K" }
      ]
    },
    {
      id: "mihai-stan",
      name: "Mihai Stan",
      handle: "@mihaistan.comedy",
      featured: true,
      c1: "#7c3aed",
      c2: "#f43f5e",
      niche: "Comedy & Entertainment",
      extraNiches: ["Lifestyle & Vlogging", "Music & Dance"],
      audience: "Mega",
      totalFollowers: "3.1M",
      estimatedReach: "7.5M / mo",
      ageGroups: ["18–24", "25–34"],
      promote: ["Entertainment & Media", "Food & Beverage", "Tech & Gadgets"],
      bio: "Sketch comedian and short-form director turning everyday office and city-life observations into shareable comedic stories.",
      channels: [
        { platform: "tiktok", handle: "@mihaistan", followers: "1.9M" },
        { platform: "youtube", handle: "@MihaiStanSketches", followers: "850K" },
        { platform: "facebook", handle: "@MihaiStanOfficial", followers: "350K" }
      ]
    },
    {
      id: "larisa-nistor",
      name: "Larisa Nistor",
      handle: "@larisaframes",
      featured: true,
      c1: "#a855f7",
      c2: "#38bdf8",
      niche: "Photography",
      extraNiches: ["Art & Design", "Travel"],
      audience: "Macro",
      totalFollowers: "340K",
      estimatedReach: "810K / mo",
      ageGroups: ["18–24", "25–34", "35–44"],
      promote: ["Tech & Gadgets", "Travel & Hospitality", "Home & Lifestyle"],
      bio: "Editorial portrait and street photographer teaching natural-light composition, color grading workflows, and camera gear field tests.",
      channels: [
        { platform: "instagram", handle: "@larisaframes", followers: "340K" }
      ]
    },
    {
      id: "andrei-dumitrescu",
      name: "Andrei Dumitrescu",
      handle: "@andreitechlab",
      featured: true,
      c1: "#3b82f6",
      c2: "#8b5cf6",
      niche: "Technology",
      extraNiches: ["Education", "Finance & Business"],
      audience: "Mid-tier",
      totalFollowers: "142K",
      estimatedReach: "390K / mo",
      ageGroups: ["25–34", "35–44"],
      promote: ["Tech & Gadgets", "Finance & Fintech", "Education"],
      bio: "Software engineer and tech reviewer breaking down laptops, audio gear, and developer desk setups with zero hype.",
      channels: [
        { platform: "youtube", handle: "@AndreiTechLab", followers: "95K" },
        { platform: "facebook", handle: "@AndreiTechLab", followers: "47K" }
      ]
    },
    {
      id: "simona-dinu",
      name: "Simona Dinu",
      handle: "@simonadrives",
      featured: true,
      c1: "#f472b6",
      c2: "#fbbf24",
      niche: "Automotive",
      extraNiches: ["Travel", "Technology"],
      audience: "Mid-tier",
      totalFollowers: "118K",
      estimatedReach: "320K / mo",
      ageGroups: ["25–34", "35–44", "45–54"],
      promote: ["Automotive", "Tech & Gadgets", "Travel & Hospitality"],
      bio: "Automotive journalist testing EVs, road-trip crossovers, and practical car-care accessories on real mountain highways.",
      channels: [
        { platform: "youtube", handle: "@SimonaDrives", followers: "68K" },
        { platform: "instagram", handle: "@simonadrives", followers: "32K" },
        { platform: "facebook", handle: "@SimonaDrivesAuto", followers: "18K" }
      ]
    },
    {
      id: "robert-toma",
      name: "Robert Toma",
      handle: "@robertspaces",
      featured: true,
      c1: "#10b981",
      c2: "#6366f1",
      niche: "Home & Decor",
      extraNiches: ["DIY & Crafts", "Art & Design"],
      audience: "Mid-tier",
      totalFollowers: "76K",
      estimatedReach: "210K / mo",
      ageGroups: ["25–34", "35–44"],
      promote: ["Home & Lifestyle", "Tech & Gadgets"],
      bio: "Interior stylist transforming small urban apartments with warm lighting, modular shelving, and renter-friendly upgrades.",
      channels: [
        { platform: "instagram", handle: "@robertspaces", followers: "42K" },
        { platform: "youtube", handle: "@RobertSpaces", followers: "21K" },
        { platform: "facebook", handle: "@RobertSpacesDecor", followers: "13K" }
      ]
    },
    {
      id: "ioana-radu",
      name: "Ioana Radu",
      handle: "@ioanaskin",
      featured: true,
      c1: "#d946ef",
      c2: "#818cf8",
      niche: "Beauty & Skincare",
      extraNiches: ["Fitness & Health"],
      audience: "Micro",
      totalFollowers: "54K",
      estimatedReach: "145K / mo",
      ageGroups: ["18–24", "25–34"],
      promote: ["Beauty & Cosmetics", "Health & Wellness"],
      bio: "Ingredient-focused skincare enthusiast testing barrier serums, SPF textures, and minimalist routines for sensitive skin.",
      channels: [
        { platform: "instagram", handle: "@ioanaskin", followers: "38K" },
        { platform: "facebook", handle: "@IoanaSkinNotes", followers: "16K" }
      ]
    },
    {
      id: "bogdan-ionescu",
      name: "Bogdan Ionescu",
      handle: "@bogdanmoves",
      featured: false,
      c1: "#14b8a6",
      c2: "#6366f1",
      niche: "Fitness & Health",
      extraNiches: ["Sports"],
      audience: "Micro",
      totalFollowers: "22K",
      estimatedReach: "68K / mo",
      ageGroups: ["18–24", "25–34"],
      promote: ["Fitness & Supplements", "Health & Wellness"],
      bio: "Strength & mobility coach sharing kettlebell routines, posture fixes, and sustainable nutrition habits.",
      channels: [
        { platform: "instagram", handle: "@bogdanmoves", followers: "14K" },
        { platform: "tiktok", handle: "@bogdanmoves", followers: "8K" }
      ]
    },
    {
      id: "diana-popa",
      name: "Diana Popa",
      handle: "@dianapopa.vlog",
      featured: false,
      c1: "#f472b6",
      c2: "#a855f7",
      niche: "Lifestyle & Vlogging",
      extraNiches: ["Books & Literature"],
      audience: "Nano",
      totalFollowers: "7K",
      estimatedReach: "21K / mo",
      ageGroups: ["18–24", "25–34"],
      promote: ["Home & Lifestyle", "Fashion & Apparel"],
      bio: "Cozy city diaries, weekend coffee spots, and honest everyday product favorites.",
      channels: [
        { platform: "instagram", handle: "@dianapopa.vlog", followers: "7K" }
      ]
    },
    {
      id: "vlad-georgescu",
      name: "Vlad Georgescu",
      handle: "@vladfinances",
      featured: false,
      c1: "#3b82f6",
      c2: "#10b981",
      niche: "Finance & Business",
      extraNiches: ["Education"],
      audience: "Mid-tier",
      totalFollowers: "68K",
      estimatedReach: "190K / mo",
      ageGroups: ["25–34", "35–44"],
      promote: ["Finance & Fintech", "Education"],
      bio: "Personal finance educator simplifying ETFs, budgeting systems, and freelance taxes.",
      channels: [
        { platform: "youtube", handle: "@VladFinances", followers: "51K" },
        { platform: "facebook", handle: "@VladFinances", followers: "17K" }
      ]
    },
    {
      id: "raluca-ene",
      name: "Raluca Ene",
      handle: "@ralucafamily",
      featured: false,
      c1: "#ec4899",
      c2: "#8b5cf6",
      niche: "Parenting & Family",
      extraNiches: ["Food & Cooking"],
      audience: "Micro",
      totalFollowers: "29K",
      estimatedReach: "84K / mo",
      ageGroups: ["25–34", "35–44"],
      promote: ["Family & Kids", "Home & Lifestyle", "Food & Beverage"],
      bio: "Mom of two sharing toddler-friendly meal prep, Montessori play ideas, and family weekend trips.",
      channels: [
        { platform: "instagram", handle: "@ralucafamily", followers: "16K" },
        { platform: "tiktok", handle: "@ralucafamily", followers: "8K" },
        { platform: "facebook", handle: "@RalucaFamilyLife", followers: "5K" }
      ]
    },
    {
      id: "alexandru-matei",
      name: "Alexandru Matei",
      handle: "@alexruns",
      featured: false,
      c1: "#06b6d4",
      c2: "#6366f1",
      niche: "Sports",
      extraNiches: ["Fitness & Health"],
      audience: "Nano",
      totalFollowers: "4K",
      estimatedReach: "14K / mo",
      ageGroups: ["18–24", "25–34"],
      promote: ["Fitness & Supplements", "Health & Wellness"],
      bio: "Trail runner documenting marathon prep, shoe rotations, and mountain race recaps.",
      channels: [
        { platform: "instagram", handle: "@alexruns", followers: "2.8K" },
        { platform: "facebook", handle: "@AlexMateiRuns", followers: "1.2K" }
      ]
    },
    {
      id: "tudor-barbu",
      name: "Tudor Barbu",
      handle: "@tudorreads",
      featured: false,
      c1: "#8b5cf6",
      c2: "#f59e0b",
      niche: "Books & Literature",
      extraNiches: ["Education"],
      audience: "Nano",
      totalFollowers: "6K",
      estimatedReach: "19K / mo",
      ageGroups: ["18–24", "25–34", "35–44"],
      promote: ["Education", "Entertainment & Media", "Home & Lifestyle"],
      bio: "Book reviewer curating modern fiction, sci-fi classics, and quiet reading-corner essentials.",
      channels: [
        { platform: "instagram", handle: "@tudorreads", followers: "4.2K" },
        { platform: "facebook", handle: "@TudorReadsBooks", followers: "1.8K" }
      ]
    },
    {
      id: "carmen-iliescu",
      name: "Carmen Iliescu",
      handle: "@carmencrafts",
      featured: false,
      c1: "#f43f5e",
      c2: "#a855f7",
      niche: "DIY & Crafts",
      extraNiches: ["Art & Design", "Home & Decor"],
      audience: "Micro",
      totalFollowers: "31K",
      estimatedReach: "95K / mo",
      ageGroups: ["18–24", "25–34", "35–44"],
      promote: ["Home & Lifestyle", "Education"],
      bio: "Maker and ceramicist sharing step-by-step upcycling projects, handmade gifts, and studio tools.",
      channels: [
        { platform: "instagram", handle: "@carmencrafts", followers: "15K" },
        { platform: "tiktok", handle: "@carmencrafts", followers: "11K" },
        { platform: "facebook", handle: "@CarmenCraftsStudio", followers: "5K" }
      ]
    }
  ];

  var BRANDS = [
    {
      id: "nordglow-skincare",
      name: "NordGlow Skincare",
      mark: "NG",
      c1: "#8b5cf6",
      c2: "#ec4899",
      category: "Beauty & Cosmetics",
      location: "Stockholm · Ships Europe-wide",
      website: "https://nordglow.example",
      typicalBudget: "€400 – €900 + product seeding",
      targetTiers: "Micro & Mid-tier (10K–250K)",
      niches: ["Beauty & Skincare", "Lifestyle & Vlogging"],
      platforms: ["instagram", "tiktok", "facebook"],
      bio: "Clean Nordic skincare formulated with oat ceramides and niacinamide for cold-weather hydration and sensitive skin barriers."
    },
    {
      id: "velotech-gear",
      name: "VeloTech Gear",
      mark: "VT",
      c1: "#3b82f6",
      c2: "#06b6d4",
      category: "Tech & Gadgets",
      location: "Berlin · Global shipping",
      website: "https://velotech.example",
      typicalBudget: "€750 – €1,800 + studio hardware",
      targetTiers: "Mid-tier & Macro (50K–1M)",
      niches: ["Technology", "Gaming", "Photography"],
      platforms: ["youtube", "tiktok"],
      bio: "Precision aluminum USB-C docks, low-profile studio microphones, and modular desk gear engineered for creators and remote teams."
    },
    {
      id: "terraroast-coffee",
      name: "TerraRoast Coffee",
      mark: "TR",
      c1: "#d97706",
      c2: "#f43f5e",
      category: "Food & Beverage",
      location: "Cluj-Napoca · Roastery & subscriptions",
      website: "https://terraroast.example",
      typicalBudget: "€250 – €600 + 3-month subscription",
      targetTiers: "Nano, Micro & Mid-tier (1K–250K)",
      niches: ["Food & Cooking", "Lifestyle & Vlogging", "Home & Decor"],
      platforms: ["instagram", "facebook", "tiktok"],
      bio: "Small-batch specialty coffee roaster sourcing traceable single-origin beans directly from family-run farms."
    },
    {
      id: "pulsefit-apparel",
      name: "PulseFit Apparel",
      mark: "PF",
      c1: "#10b981",
      c2: "#3b82f6",
      category: "Fitness & Apparel",
      location: "Amsterdam · EU & UK",
      website: "https://pulsefit.example",
      typicalBudget: "€500 – €1,200 + 15% affiliate share",
      targetTiers: "Micro, Mid-tier & Macro (10K–1M)",
      niches: ["Fitness & Health", "Sports"],
      platforms: ["instagram", "youtube", "tiktok", "facebook"],
      bio: "Breathable seamless training sets and running essentials crafted from recycled ocean-bound performance fibers."
    },
    {
      id: "lumahome-studio",
      name: "LumaHome Studio",
      mark: "LH",
      c1: "#a855f7",
      c2: "#f59e0b",
      category: "Home & Lifestyle",
      location: "Copenhagen · Europe",
      website: "https://lumahome.example",
      typicalBudget: "€350 – €850 + lighting pieces",
      targetTiers: "Nano, Micro & Mid-tier (1K–250K)",
      niches: ["Home & Decor", "DIY & Crafts", "Photography"],
      platforms: ["instagram", "facebook", "youtube"],
      bio: "Modular warm-glow table lamps and acoustic wall accents designed for apartments, reading nooks, and filming backdrops."
    },
    {
      id: "aether-audio",
      name: "Aether Audio",
      mark: "AA",
      c1: "#6366f1",
      c2: "#a855f7",
      category: "Music & Audio Tech",
      location: "Vienna · Worldwide",
      website: "https://aetheraudio.example",
      typicalBudget: "€600 – €1,500 + headphones",
      targetTiers: "Mid-tier & Macro (50K–1M)",
      niches: ["Music & Dance", "Technology", "Travel"],
      platforms: ["youtube", "instagram", "tiktok"],
      bio: "Studio-grade wireless headphones and pocket DACs tuned for musicians, travelers, and everyday audiophiles."
    },
    {
      id: "solace-botanicals",
      name: "Solace Botanicals",
      mark: "SB",
      c1: "#14b8a6",
      c2: "#8b5cf6",
      category: "Health & Wellness",
      location: "Lyon · EU shipping",
      website: "https://solacebotanicals.example",
      typicalBudget: "€300 – €700 + wellness bundle",
      targetTiers: "Nano & Micro (1K–50K)",
      niches: ["Beauty & Skincare", "Fitness & Health", "Lifestyle & Vlogging"],
      platforms: ["instagram", "facebook"],
      bio: "Botanical bath rituals, herbal sleep mists, and magnesium body balms made with cold-pressed plant oils."
    },
    {
      id: "kinetix-lab",
      name: "Kinetix Lab",
      mark: "KL",
      c1: "#ec4899",
      c2: "#6366f1",
      category: "Fitness & Supplements",
      location: "Munich · Europe",
      website: "https://kinetixlab.example",
      typicalBudget: "€400 – €1,000 + monthly supply",
      targetTiers: "Micro & Mid-tier (10K–250K)",
      niches: ["Fitness & Health", "Sports"],
      platforms: ["instagram", "tiktok", "youtube"],
      bio: "Clean electrolyte mixes and plant recovery proteins third-party tested for endurance athletes and everyday gym-goers."
    },
    {
      id: "verve-drinkware",
      name: "Verve Drinkware",
      mark: "VD",
      c1: "#f43f5e",
      c2: "#fb923c",
      category: "Home & Travel Gear",
      location: "Milan · Europe",
      website: "https://vervedrinkware.example",
      typicalBudget: "€250 – €650 + custom colorways",
      targetTiers: "Nano, Micro & Mid-tier (1K–250K)",
      niches: ["Travel", "Fashion & Style", "Lifestyle & Vlogging"],
      platforms: ["instagram", "tiktok", "facebook"],
      bio: "Insulated ceramic-lined tumblers and leakproof travel flasks that keep specialty coffee tasting clean without metallic aftertaste."
    },
    {
      id: "arcadia-gaming",
      name: "Arcadia Gaming",
      mark: "AG",
      c1: "#7c3aed",
      c2: "#22d3ee",
      category: "Gaming & Esports",
      location: "Warsaw · Global",
      website: "https://arcadiagaming.example",
      typicalBudget: "€800 – €2,200 + custom peripherals",
      targetTiers: "Mid-tier, Macro & Mega (50K–1M+)",
      niches: ["Gaming", "Technology", "Comedy & Entertainment"],
      platforms: ["youtube", "tiktok", "instagram"],
      bio: "Ultralight wireless mice, hall-effect mechanical keyboards, and desk mats built with competitive players."
    }
  ];

  function hashStr(str) {
    var h = 0;
    var s = String(str || "");
    for (var i = 0; i < s.length; i++) {
      h = (h * 31 + s.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  var SKIN_TONES = ["#f6d5c0", "#eec1a3", "#e2a985", "#f3ccb6", "#d4946e"];
  var HAIR_TONES = ["#22172a", "#3b2319", "#5a3525", "#1b1626", "#7a4928"];

  function creatorAvatarSvg(c1, c2, uid) {
    var gradId = "cr-av-" + uid;
    var h = hashStr(uid);
    var skin = SKIN_TONES[h % SKIN_TONES.length];
    var hair = HAIR_TONES[(h >> 3) % HAIR_TONES.length];
    var longHair = h % 2 === 0;

    var hairBack = longHair
      ? '<path d="M16 24c0-11 7-18 16-18s16 7 16 18v15H16z" fill="' + hair + '"/>'
      : "";
    var hairTop = longHair
      ? '<path d="M18 23c1-8 7-13 14-13s13 5 14 13c-4-4-9-5-14-5s-10 1-14 5z" fill="' + hair + '"/>'
      : '<path d="M19 24c0-8 5.5-13.5 13-13.5S45 16 45 24c-2.5-3.5-7-5.5-13-5.5S21.5 20.5 19 24z" fill="' + hair + '"/>';

    return (
      '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      "<defs>" +
      '<linearGradient id="' + gradId + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="' + c1 + '"/>' +
      '<stop offset="100%" stop-color="' + c2 + '"/>' +
      "</linearGradient>" +
      '<clipPath id="clip-' + gradId + '"><circle cx="32" cy="32" r="32"/></clipPath>' +
      "</defs>" +
      '<g clip-path="url(#clip-' + gradId + ')">' +
      '<rect width="64" height="64" fill="url(#' + gradId + ')"/>' +
      '<circle cx="50" cy="14" r="18" fill="rgba(255,255,255,0.16)"/>' +
      hairBack +
      '<path d="M12 64c2.8-11.5 10.5-17 20-17s17.2 5.5 20 17z" fill="rgba(19,15,31,0.78)"/>' +
      '<rect x="28" y="36" width="8" height="10" rx="4" fill="' + skin + '"/>' +
      '<circle cx="32" cy="27" r="11" fill="' + skin + '"/>' +
      hairTop +
      "</g>" +
      "</svg>"
    );
  }

  function brandAvatarSvg(c1, c2, mark, uid) {
    var gradId = "br-av-" + uid;
    return (
      '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      "<defs>" +
      '<linearGradient id="' + gradId + '" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="' + c1 + '"/>' +
      '<stop offset="100%" stop-color="' + c2 + '"/>' +
      "</linearGradient>" +
      "</defs>" +
      '<rect width="64" height="64" rx="18" fill="url(#' + gradId + ')"/>' +
      '<rect x="4" y="4" width="56" height="56" rx="14" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>' +
      '<circle cx="50" cy="14" r="14" fill="rgba(255,255,255,0.12)"/>' +
      '<text x="32" y="38" text-anchor="middle" fill="#ffffff" font-size="19" font-weight="800" letter-spacing="0.5" font-family="Inter Variable, Inter, sans-serif">' +
      mark +
      "</text>" +
      "</svg>"
    );
  }

  function getCreatorById(id) {
    for (var i = 0; i < CREATORS.length; i++) {
      if (CREATORS[i].id === id) {
        return CREATORS[i];
      }
    }
    return null;
  }

  function getBrandById(id) {
    for (var i = 0; i < BRANDS.length; i++) {
      if (BRANDS[i].id === id) {
        return BRANDS[i];
      }
    }
    return null;
  }

  function escapeHtml(value) {
    var div = document.createElement("div");
    div.textContent = value == null ? "" : String(value);
    return div.innerHTML;
  }

  window.KollabriProfiles = {
    PLATFORM_ICONS: PLATFORM_ICONS,
    PLATFORM_LABELS: PLATFORM_LABELS,
    CREATORS: CREATORS,
    BRANDS: BRANDS,
    getFeaturedCreators: function () {
      return CREATORS.filter(function (c) {
        return c.featured;
      });
    },
    getFeaturedBrands: function () {
      return BRANDS;
    },
    getCreatorById: getCreatorById,
    getBrandById: getBrandById,
    creatorAvatarSvg: creatorAvatarSvg,
    brandAvatarSvg: brandAvatarSvg,
    escapeHtml: escapeHtml
  };
})();
