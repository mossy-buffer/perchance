  const VERSION = "7.15.0";
  if (window.__CWM_VERSION__ === VERSION) {
    if (typeof window.__CWM_V7_RENDER__ === "function") window.__CWM_V7_RENDER__(true);
    return;
  }
  window.__CWM_VERSION__ = VERSION;

  const staleRoot = document.getElementById("cwm-root");
  if (staleRoot) staleRoot.remove();

  const MARKER_START = "<!-- CWM_START -->";
  const MARKER_END = "<!-- CWM_END -->";
  const MAX_SNAPSHOTS = 8;
  const MAX_EVENTS = 50;
  const MAX_ARCHIVE_ENTRIES = 300;
  const MAX_OPEN_THREADS = 3;
  const MAX_SLOW_LIST = 5;
  const MAX_SESSION_HISTORY = 5;
  const SUMMARY_INTERVAL = 18;
  const REMINDER_WORD_CAP = 300;
  const MAX_WARDROBE_IN_REMINDER = 8;

  const CLOTHING_STATUSES = ["worn", "removed", "placed", "carried", "damaged", "unknown"];
  const ALLURE_LEVELS = ["modest", "casual", "fitted", "bold", "revealing"];
  const MAX_START_ALLURE_OPTIONS = ["auto", "casual", "fitted", "bold", "all"];
  const OUTFIT_REACTIONS = ["", "loved", "liked", "neutral", "teased", "disliked"];
  const SESSION_TYPES = ["none", "activity", "game", "showcase", "outing"];
  const SESSION_PHASES = ["planning", "active", "paused"];
  const SESSION_TURNS = ["", "user", "character", "both"];
  const PRIVACY_LEVELS = ["private", "semi-private", "public"];
  const ACTIVITY_STATUSES = ["active", "paused", "completed"];
  const SCHEDULE_STATUSES = ["pending", "done", "skipped"];
  const PREF_RATINGS = ["love", "like", "curious", "neutral", "hesitant", "dislike", "hard_limit"];
  const EXP_LEVELS = ["inexperienced", "moderate", "experienced"];
  const SIZE_IMPACTS = ["auto", "normal", "large", "extreme"];
  const TABOO_LEVELS = ["none", "low", "moderate", "high"];
  const REL_STAGES = ["hostile", "tense", "distant", "neutral", "casual-banter", "close-bond", "romantic-tension", "partners"];
  const SHOT_OPTIONS = ["closeup", "bust", "cowboy", "full", "wide"];
  const ORIENTATION_OPTIONS = ["front", "three-quarter", "side", "back"];
  const ANGLE_OPTIONS = ["eye-level", "low", "high", "over-shoulder", "pov"];
  const SUBJECT_OPTIONS = ["character", "both", "user"];
  const RES_OPTIONS = ["default", "512x768", "512x512", "768x512"];
  const AUTO_IMG_MODES = ["off", "post", "parallel"];
  const LANGUAGES = ["auto", "de", "en"];

  const NEGATIVE_STATS = new Set([
    "stress", "frustration", "fatigue", "tension",
    "innerConflict", "guilt", "resentment", "inhibition"
  ]);

  const STAGE_GUIDES = {
    "hostile": "Actively resentful and cold; keeps clear distance and resists casual warmth until trust is rebuilt.",
    "distant": "Guarded and emotionally closed off; polite at best, rarely opens up or jokes around.",
    "tense": "Unsettled and easily irritated; lingering friction makes banter sharper, though genuine empathy still softens her.",
    "neutral": "Polite, grounded everyday interaction without special warmth, clinginess, or hostility.",
    "casual-banter": "Relaxed, teasing, slightly bickering baseline; comfortable together with normal personal space, NOT romantic or eager.",
    "close-bond": "Warm, trusting, and genuinely protective; easy banter and emotional closeness while keeping healthy independence and boundaries.",
    "romantic-tension": "Subtle push-pull attraction mixed with real boundary awareness; lingering glances, hesitant pauses, and second-guessing—never rushing.",
    "partners": "Affectionate and romantic together while keeping her independent voice, natural personal space, and realistic pacing."
  };

  const BODY_TEXT_FIELDS = [
    ["height", "Height", "e.g. petite (~158 cm)"],
    ["build", "Build / Frame", "e.g. slender hourglass"],
    ["chest", "Chest / Bust", "e.g. round, very firm breasts"],
    ["waist", "Waist", "e.g. narrow waist"],
    ["hips", "Hips", "e.g. wide hips"],
    ["butt", "Butt", "e.g. round, very firm butt"],
    ["thighs", "Thighs", "e.g. slender with clear thigh gap"],
    ["shoulders", "Shoulders", "e.g. narrow"],
    ["distinctiveFeatures", "Distinctive Features", "e.g. freckles"]
  ];

  const BODY_KEY_ALIASES = {
    height: ["height", "stature"],
    build: ["build", "frame", "figure", "physique", "bodytype", "body_type"],
    chest: ["chest", "bust", "breasts", "boobs"],
    waist: ["waist", "midriff"],
    hips: ["hips", "hip"],
    butt: ["butt", "ass", "glutes", "backside", "rear"],
    thighs: ["thighs", "legs", "thighgap", "thigh_gap"],
    shoulders: ["shoulders", "shoulder"],
    distinctiveFeatures: ["distinctivefeatures", "distinctive_features", "features", "notes"]
  };

  const GARMENT_BUCKETS = [
    { layer: "underwear", rx: /\b(bra|bralette|push-?up)\b/i },
    { layer: "underwear", rx: /\b(thong|string|panties|briefs|knickers|underwear|lingerie bottom)\b/i },
    { layer: "outer", rx: /\b(bikini top|swim top)\b/i },
    { layer: "outer", rx: /\b(bikini bottom|swim bottom)\b/i },
    { layer: "outer", rx: /\b(bikini|swimsuit)\b/i },
    { layer: "outer", rx: /\b(hoodie|jacket|cardigan|sweater|sweatshirt|zip-?up)\b/i },
    { layer: "outer", rx: /\b(top|shirt|tee|tank|crop|bodysuit|cami|camisole|blouse|halter)\b/i },
    { layer: "outer", rx: /\b(leggings?|yoga pants?|tights|pants?|jeans|shorts|hotpants|skirt|bottoms?)\b/i },
    { layer: "outer", rx: /\b(dress|nightie|romper)\b/i },
    { layer: "outer", rx: /\b(shoes?|sneakers?|heels?|boots?|sandals?|socks?)\b/i }
  ];

  const SCHEMA_DEFAULTS = {
    version: VERSION,
    meta: {
      bootstrapped: false,
      onboarded: false,
      language: "auto",
      openingSynced: false,
      turnCounter: 0,
      goalTurn: 0,
      activityTurn: 0,
      threadsTurn: 0,
      sceneFocusTurn: 0,
      sessionTurn: 0,
      lastNpcEventTurn: 0,
      lastMsgSig: "",
      lastSummaryTurn: 0,
      originalReminder: "",
      decayCarry: {},
      stagePending: { target: "", streak: 0 },
      options: {
        autoAnalyze: true,
        autoImageMode: "off",
        postChatDeltas: true,
        autoNpcEvents: true,
        antiGodmode: false
      }
    },
    profile: {
      relationshipBaseline: "Adult stepsiblings living together after their parents married.",
      visualAppearance: "",
      userName: "",
      userVisualAppearance: "",
      kinkPrompt: "",
      body: {
        height: "", build: "", muscleTone: 38, bodyFat: 28,
        chest: "", waist: "", hips: "", butt: "", thighs: "", shoulders: "",
        distinctiveFeatures: ""
      },
      intimacy: {
        experienceLevel: "inexperienced",
        tabooLevel: "low",
        biggestKnownSize: "",
        userSize: "",
        sizeImpact: "auto",
        hasSeenUser: false,
        roleDynamics: { outerPersona: "", naturalTendency: "" },
        preferences: []
      }
    },
    fast: {
      mood: { primary: "Neutral", valence: 12, stress: 15, frustration: 10, shyness: 14 },
      phys: { energy: 75, fatigue: 20, tension: 12, bodyCondition: [] },
      intimacy: { arousal: 0, desire: 5 },
      taboo: { innerConflict: 10, guilt: 0, inhibition: 45 },
      agenda: { currentGoal: "", socialBattery: 80, schedule: [] },
      activities: [],
      openThreads: [],
      session: {
        type: "none",
        title: "",
        phase: "planning",
        turn: "",
        round: 0,
        rules: "",
        history: [],
        note: ""
      },
      sceneFocus: ""
    },
    slow: {
      relationship: {
        stage: "casual-banter",
        trust: 45,
        affection: 40,
        attraction: 15,
        physicalAttraction: 15,
        closeness: 35,
        resentment: 0
      },
      traits: [],
      habits: [],
      learnedPrefs: [],
      milestones: []
    },
    world: {
      time: { year: 2026, month: 10, day: 31, hour: 19, minute: 30 },
      privacy: "semi-private",
      places: [],
      npcs: [],
      pendingNpcEvent: "",
      locations: {
        user: { location: "Unknown", position: "" },
        character: { location: "Unknown", position: "" }
      },
      proximity: { description: "", canSee: null, canHear: null, canTouch: null }
    },
    scene: {
      pose: { locked: false, subjects: "character", shot: "cowboy", orientation: "three-quarter", cameraAngle: "eye-level", poseDescription: "", interaction: "" },
      image: { resolution: "default", styleOverride: "", negativeOverride: "", promptOverride: "" }
    },
    clothing: {
      styleProfile: "",
      dislikes: [],
      lastPlan: [],
      maxStartAllure: "auto",
      wardrobePrompt: "",
      activeUnderwearName: "",
      lastUnderwearId: "",
      outfit: { name: "Default Outfit", intent: "", intendedFor: "Everyday", allure: "" },
      items: [],
      wardrobe: [],
      underwearSets: []
    },
    memory: {
      summary: "",
      events: [],
      archive: []
    },
    snapshots: []
  };

  const RUNTIME = {
    queue: [],
    isProcessing: false,
    inFlightSig: "",
    isBootstrapping: false,
    isGeneratingImage: false,
    busyText: "",
    lastBootstrapError: "none",
    lastImageDataUrl: "",
    lastImagePrompt: "",
    lastDeltas: {},
    preReplyHint: "",
    saveTimer: null,
    pendingManualDirty: false,
    pendingRender: false,
    toast: null,
    toastTimer: null,
    modal: null,
    activeTab: "now",
    styleView: "all",
    statsView: "mood",
    moreView: "world",
    openSections: {
      fast: true, slow: false, intimacy: false,
      styleCfg: false, activeItems: true, underwear: false, wardrobe: true,
      world: true, agenda: false, npcs: false, memory: false,
      imgAdv: false, pose: false, body: false, debug: false
    }
  };
