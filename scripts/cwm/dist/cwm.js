/**
 * Perchance Character & World Manager 7.17.2 (Sleep Reset & NPC Relation Clarity)
 * - applySceneShortcut("sleep") now clears stale openThreads, currentGoal, active activities,
 *   session, pendingNpcEvent, proximity description, and resets NPC statuses to "awake"
 * - Clarified NPC relation label in bootstrap/analyzer prompts (never label a parent "partner")
 * - Keeps all v7.17.1-v7.5.0 features (zero dependencies, no native dialogs).
 */
(function () {
  "use strict";

  // === config.js ===
  const VERSION = "7.17.2";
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
      relationshipBaseline: "",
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
    droppedBlocks: [],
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

  // === core/utils.js ===
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const deepClone = (o) => JSON.parse(JSON.stringify(o));
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const clamp = (n, min = 0, max = 100) => { const x = Number(n); return Number.isFinite(x) ? Math.max(min, Math.min(max, Math.round(x))) : min; };
  const uid = (p = "id") => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const pad2 = (n) => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, "0");
  const formatDate = (t) => t ? `${t.year}-${pad2(t.month)}-${pad2(t.day)}` : "2026-10-31";
  const formatClock = (t) => t ? `${pad2(t.hour)}:${pad2(t.minute)}` : "19:30";
  const formatTime = (t) => `${formatDate(t)} ${formatClock(t)}`;
  const escapeHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const countWords = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;

  function deepMerge(target, defaults) {
    const out = isObj(target) ? deepClone(target) : {};
    for (const k of Object.keys(defaults)) {
      const d = defaults[k], c = out[k];
      if (Array.isArray(d)) out[k] = Array.isArray(c) ? c : deepClone(d);
      else if (isObj(d)) out[k] = deepMerge(isObj(c) ? c : {}, d);
      else if (c === undefined || c === null) out[k] = d;
    }
    return out;
  }

  function smartFind(list, key, getName = (x) => x.name) {
    if (!Array.isArray(list) || !key) return null;
    const q = String(key).toLowerCase().trim();
    if (!q) return null;
    const exact = list.find((x) => String(getName(x) || "").toLowerCase().trim() === q);
    if (exact) return exact;
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wb = new RegExp(`\\b${esc}\\b`, "i");
    const wordHit = list.find((x) => wb.test(String(getName(x) || "")));
    if (wordHit) return wordHit;
    if (q.length < 3) return null;
    return list.find((x) => {
      const nm = String(getName(x) || "").toLowerCase();
      return nm.length >= 3 && (nm.includes(q) || q.includes(nm));
    }) || null;
  }

  function addUniqueCapped(arr, text, max = MAX_SLOW_LIST) {
    const clean = String(text || "").trim().slice(0, 120);
    if (!clean || arr.some((x) => String(x).toLowerCase() === clean.toLowerCase())) return;
    arr.push(clean);
    if (arr.length > max) arr.splice(0, arr.length - max);
  }

  function setPath(obj, path, val) {
    const keys = path.split("."); let c = obj;
    for (let i = 0; i < keys.length - 1; i++) { if (!isObj(c[keys[i]])) c[keys[i]] = {}; c = c[keys[i]]; }
    c[keys[keys.length - 1]] = val;
  }

  // === core/perchance.js ===
  function getCharField(key) {
    if (typeof oc === "undefined") return "";
    // Strict precedence: thread override wins if non-empty, otherwise global oc.character
    const candidates = [oc.thread?.character?.[key], oc.character?.[key]];
    for (const c of candidates) {
      if (c === undefined || c === null) continue;
      let str = "";
      if (typeof c === "string") str = c.trim();
      else if (Array.isArray(c)) {
        str = c.map((m) => (typeof m === "string" ? m : (m?.content ? `[${String(m.author || "ai").toUpperCase()}]: ${m.content}` : ""))).filter(Boolean).join("\n").trim();
      } else if (isObj(c)) str = JSON.stringify(c);
      if (str) return str;
    }
    return "";
  }

  function isGermanActive(state = null) {
    const langPref = state?.meta?.language || "auto";
    if (langPref === "de") return true;
    if (langPref === "en") return false;
    const sample = getNonSystemMessages().slice(-4).map((m) => String(m.content || "").slice(0, 200)).join(" ");
    return /[äöüß]|\b(ich|du|und|nicht|ist|ein|eine|mit|noch|auf|für)\b/i.test(sample);
  }

  function getUserDescText() {
    try {
      const uc = typeof oc !== "undefined" ? (oc.thread?.userCharacter || oc.userCharacter) : null;
      return String(uc?.roleInstruction || uc?.description || "").trim();
    } catch (_) { return ""; }
  }

  const getCharName = () => getCharField("name") || "Character";
  const isPlaceholderUserName = (v) => /^(?:user|anon|anonymous)$/i.test(String(v || "").trim());
  const getUserName = (state = null) => {
    try {
      const custom = state?.profile?.userName ? String(state.profile.userName).trim() : "";
      if (custom && !isPlaceholderUserName(custom)) return custom;
      const saved = typeof oc !== "undefined" && oc.thread?.customData?.cwm7?.profile?.userName;
      if (saved && String(saved).trim() && !isPlaceholderUserName(saved)) return String(saved).trim();
      const candidates = typeof oc !== "undefined"
        ? [oc.thread?.userCharacter?.name, oc.character?.userCharacter?.name, oc.userCharacter?.name]
        : [];
      for (const c of candidates) {
        const s = String(c || "").trim();
        if (s && !isPlaceholderUserName(s)) return s;
      }
      const role = getCharField("roleInstruction");
      const m = role.match(/Dynamic\s+with\s+([A-ZÄÖÜ][a-zäöüß-]{1,24})\s*:/);
      if (m && m[1] && !isPlaceholderUserName(m[1])) return m[1];
      return "Du";
    } catch (_) { return "Du"; }
  };

  // Pure helper reused by both Leak-Guard mutation and oc.messageRenderingPipeline
  function stripLeakedReminderText(rawTxt) {
    if (typeof rawTxt !== "string") return rawTxt;
    let txt = rawTxt.replace(/<!--\s*CWM_START\s*-->[\s\S]*?(?:<!--\s*CWM_END\s*-->|$)/gi, "").trim();
    const leakRx = /(?:^|\n|\s{2,})(?:\[INTERNAL DIRECTOR NOTES[^\]]*\]|\[Now:\s*\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}[^\]]*\]|Outfit\s*\(current truth\):|CURRENT OUTFIT\s*\(ground truth[^)]*\):)/i;
    const m = txt.match(leakRx);
    if (m && typeof m.index === "number") {
      if (m.index >= 15) {
        txt = txt.slice(0, m.index).trim();
      } else {
        const splitIdx = txt.indexOf("\n\n", m.index + m[0].length);
        if (splitIdx !== -1 && txt.slice(splitIdx).trim().length >= 20) {
          txt = txt.slice(splitIdx).trim();
        }
      }
    }
    return txt;
  }

  // Zero-cost synchronous JS Leak-Guard: strips accidentally echoed reminder blocks from AI messages
  function stripLeakedReminderFromMsg(msgObj, state) {
    if (!msgObj || msgObj.author !== "ai" || typeof msgObj.content !== "string") return false;
    const orig = msgObj.content;
    const txt = stripLeakedReminderText(orig);
    if (txt !== orig && txt.length >= 10) {
      msgObj.content = txt;
      if (state) addEvent(state, "Leak-Guard: stripped echoed Director Notes from AI reply.", "low");
      return true;
    }
    return false;
  }

  // Perchance-native non-destructive render filter (docs: oc.messageRenderingPipeline)
  function registerLeakGuardPipeline() {
    if (typeof oc === "undefined" || !Array.isArray(oc.messageRenderingPipeline)) return;
    if (window.__CWM_V7_PIPELINE__) return;
    window.__CWM_V7_PIPELINE__ = true;
    oc.messageRenderingPipeline.push(function ({ message, reader }) {
      if (!message || typeof message.content !== "string") return;
      if (reader === "user" && message.author === "ai") {
        const cleaned = stripLeakedReminderText(message.content);
        if (cleaned.length >= 10) message.content = cleaned;
      }
    });
  }

  function getNonSystemMessages() {
    const all = (typeof oc !== "undefined" && oc.thread && Array.isArray(oc.thread.messages)) ? oc.thread.messages : [];
    return all.filter((m) => m && m.author !== "system");
  }

  function msgSigLegacy(msg, nonSysCount) {
    if (!msg) return "__init___0";
    const txt = String(msg.content || "").trim();
    let h = 0;
    const sample = `${msg.author}|${txt.length}|${txt.slice(0, 32)}|${txt.slice(-32)}`;
    for (let i = 0; i < sample.length; i++) h = ((h << 5) - h + sample.charCodeAt(i)) | 0;
    return `${(h >>> 0).toString(36)}_${nonSysCount}`;
  }

  function msgSig(msg, prevMsg = null) {
    if (!msg) return "__init___0";
    if (msg.id !== undefined && msg.id !== null && String(msg.id).trim()) {
      return `id_${String(msg.id).trim()}`;
    }
    const txt = String(msg.content || "").trim();
    const mid = txt.length > 96 ? txt.slice(Math.floor(txt.length / 2) - 16, Math.floor(txt.length / 2) + 16) : "";
    const pTxt = prevMsg ? String(prevMsg.content || "").trim() : "";
    const pSalt = prevMsg ? `${prevMsg.author}|${pTxt.length}|${pTxt.slice(-24)}` : "";
    let h = 0;
    const sample = `${msg.author}|${txt.length}|${txt.slice(0, 48)}|${mid}|${txt.slice(-48)}|${pSalt}`;
    for (let i = 0; i < sample.length; i++) h = ((h << 5) - h + sample.charCodeAt(i)) | 0;
    return `c_${(h >>> 0).toString(36)}_${txt.length}`;
  }

  function getLatestNonSysPair() {
    const all = (typeof oc !== "undefined" && oc.thread && Array.isArray(oc.thread.messages)) ? oc.thread.messages : [];
    let latest = null, prev = null;
    for (let i = all.length - 1; i >= 0; i--) {
      if (all[i] && all[i].author !== "system") {
        if (!latest) latest = all[i];
        else { prev = all[i]; break; }
      }
    }
    return { latest, prev };
  }

  function getLatestNonSysMessage() {
    return getLatestNonSysPair().latest;
  }

  function getLatestMsgSig() {
    const { latest, prev } = getLatestNonSysPair();
    return latest ? msgSig(latest, prev) : "__init___0";
  }

  function postHiddenFromAi(content) {
    try {
      if (typeof oc !== "undefined" && oc.thread && Array.isArray(oc.thread.messages)) {
        oc.thread.messages.push({ author: "system", content: String(content), hiddenFrom: ["ai"], expectsReply: false });
      }
    } catch (_) {}
  }

  function removeHiddenFromUserByPrefix(prefix) {
    try {
      if (!prefix || typeof oc === "undefined" || !oc.thread || !Array.isArray(oc.thread.messages)) return;
      for (let i = oc.thread.messages.length - 1; i >= 0; i--) {
        const msg = oc.thread.messages[i];
        if (msg?.author === "system" && Array.isArray(msg.hiddenFrom) && msg.hiddenFrom.includes("user") && String(msg.content || "").startsWith(prefix)) {
          oc.thread.messages.splice(i, 1);
        }
      }
    } catch (_) {}
  }

  function postHiddenFromUser(content, replacePrefix = "") {
    try {
      if (typeof oc === "undefined" || !oc.thread || !Array.isArray(oc.thread.messages)) return;
      if (replacePrefix) removeHiddenFromUserByPrefix(replacePrefix);
      oc.thread.messages.push({ author: "system", content: String(content), hiddenFrom: ["user"], expectsReply: false });
    } catch (_) {}
  }

  function syncShortcutButtons(state, choices) {
    try {
      if (typeof oc === "undefined" || !oc.thread) return;
      const cur = Array.isArray(oc.thread.shortcutButtons) ? oc.thread.shortcutButtons : [];
      // Keep any non-CWM user shortcuts intact across refreshes
      const userButtons = cur.filter((b) => b && !b.__cwmChoice);
      const list = Array.isArray(choices)
        ? choices
          .map((c) => {
            if (typeof c === "string") return { label: c.trim(), msg: c.trim() };
            if (c && typeof c === "object") {
              const lbl = String(c.label || c.name || c.text || "").trim();
              const msg = String(c.message || c.msg || lbl).trim();
              return { label: lbl, msg };
            }
            return null;
          })
          .filter((c) => c && c.label && c.msg)
          .slice(0, 4)
        : [];
      const dynamicButtons = list.map((c) => ({
        name: `▸ ${c.label.slice(0, 26)}`,
        message: c.msg.slice(0, 180),
        insertionType: "replace",
        autoSend: false,
        clearAfterSend: true,
        __cwmChoice: true
      }));
      const next = [...userButtons, ...dynamicButtons];
      if (JSON.stringify(cur) !== JSON.stringify(next)) {
        oc.thread.shortcutButtons = next;
      }
    } catch (_) {}
  }

  // === core/state.js ===
  function sanitizeState(m, rawMeta) {
    m.clothing.styleProfile = flattenStyleProfile(m.clothing.styleProfile);
    if (!Array.isArray(m.clothing.dislikes)) m.clothing.dislikes = [];
    if (!Array.isArray(m.clothing.lastPlan)) m.clothing.lastPlan = [];
    if (!MAX_START_ALLURE_OPTIONS.includes(m.clothing.maxStartAllure)) m.clothing.maxStartAllure = "auto";
    if (m.clothing.outfit && m.clothing.outfit.allure) m.clothing.outfit.allure = normalizeAllure(m.clothing.outfit.allure);
    if (Array.isArray(m.clothing.wardrobe)) {
      m.clothing.wardrobe.forEach((w) => {
        if (!w) return;
        if (w.allure) w.allure = normalizeAllure(w.allure);
        if (w.reaction && !OUTFIT_REACTIONS.includes(w.reaction)) w.reaction = "";
      });
    }
    if (!isObj(m.fast.session)) m.fast.session = deepClone(SCHEMA_DEFAULTS.fast.session);
    if (!SESSION_TYPES.includes(m.fast.session.type)) m.fast.session.type = "none";
    if (!SESSION_PHASES.includes(m.fast.session.phase)) m.fast.session.phase = "planning";
    if (!SESSION_TURNS.includes(m.fast.session.turn)) m.fast.session.turn = "";
    if (!Array.isArray(m.fast.session.history)) m.fast.session.history = [];
    m.fast.session.round = Math.max(0, Math.floor(Number(m.fast.session.round) || 0));
    if (!Array.isArray(m.fast.phys.bodyCondition)) m.fast.phys.bodyCondition = [];
    if (!PRIVACY_LEVELS.includes(m.world.privacy)) m.world.privacy = "semi-private";
    if (!REL_STAGES.includes(m.slow.relationship.stage)) m.slow.relationship.stage = "casual-banter";
    if (!EXP_LEVELS.includes(m.profile.intimacy.experienceLevel)) m.profile.intimacy.experienceLevel = "inexperienced";
    if (!TABOO_LEVELS.includes(m.profile.intimacy.tabooLevel)) m.profile.intimacy.tabooLevel = "low";
    if (!SIZE_IMPACTS.includes(m.profile.intimacy.sizeImpact)) m.profile.intimacy.sizeImpact = "auto";
    if (!RES_OPTIONS.includes(m.scene.image.resolution)) m.scene.image.resolution = "default";
    if (!AUTO_IMG_MODES.includes(m.meta.options.autoImageMode)) m.meta.options.autoImageMode = "off";
    if (!isObj(m.meta.decayCarry)) m.meta.decayCarry = {};
    if (!isObj(m.meta.stagePending)) m.meta.stagePending = { target: "", streak: 0 };
    if (!Array.isArray(m.memory.archive)) m.memory.archive = [];
    if (!LANGUAGES.includes(m.meta.language)) m.meta.language = "auto";
    if (!Number.isFinite(Number(m.slow.relationship.physicalAttraction))) {
      m.slow.relationship.physicalAttraction = clamp(Number(m.slow.relationship.attraction) || 0, 0, 100);
    }
    if (m.meta.bootstrapped && (rawMeta?.onboarded === undefined)) m.meta.onboarded = true;
    const tc = Number(m.meta.turnCounter) || 0;
    for (const tk of ["goalTurn", "activityTurn", "threadsTurn", "sceneFocusTurn", "sessionTurn", "lastNpcEventTurn"]) {
      if (rawMeta?.[tk] === undefined || !Number.isFinite(Number(m.meta[tk]))) m.meta[tk] = tc;
    }
    m.version = VERSION;
    return m;
  }

  function getState() {
    if (typeof oc === "undefined" || !oc.thread) return deepClone(SCHEMA_DEFAULTS);
    if (!oc.thread.customData || typeof oc.thread.customData !== "object") oc.thread.customData = {};
    const existing = oc.thread.customData.cwm7;
    if (
      existing && typeof existing === "object" &&
      existing.version === VERSION &&
      existing.meta && existing.slow?.relationship && existing.fast?.mood &&
      existing.clothing && existing.world && existing.profile?.intimacy &&
      Number.isFinite(Number(existing.slow.relationship.physicalAttraction)) &&
      LANGUAGES.includes(existing.meta.language)
    ) {
      return existing;
    }
    const m = sanitizeState(deepMerge(existing || {}, SCHEMA_DEFAULTS), existing?.meta);
    oc.thread.customData.cwm7 = m;
    return m;
  }

  function captureSnapshotPayload(state) {
    const meta = state.meta || {};
    return {
      fast: deepClone(state.fast),
      slow: deepClone(state.slow),
      world: deepClone(state.world),
      hasSeenUser: !!state.profile.intimacy.hasSeenUser,
      activeClothing: {
        outfit: deepClone(state.clothing.outfit),
        items: deepClone(state.clothing.items),
        activeUnderwearName: state.clothing.activeUnderwearName,
        lastUnderwearId: state.clothing.lastUnderwearId
      },
      metaSnap: {
        turnCounter: Number(meta.turnCounter) || 0,
        decayCarry: deepClone(meta.decayCarry || {}),
        stagePending: deepClone(meta.stagePending || { target: "", streak: 0 }),
        goalTurn: Number(meta.goalTurn) || 0,
        activityTurn: Number(meta.activityTurn) || 0,
        threadsTurn: Number(meta.threadsTurn) || 0,
        sceneFocusTurn: Number(meta.sceneFocusTurn) || 0,
        sessionTurn: Number(meta.sessionTurn) || 0,
        lastNpcEventTurn: Number(meta.lastNpcEventTurn) || 0
      }
    };
  }

  function applySnapshotPayload(state, payload, preserveManualClothing = false) {
    state.fast = deepClone(payload.fast);
    state.slow = deepClone(payload.slow);
    state.world = deepClone(payload.world);
    if (typeof payload.hasSeenUser === "boolean") state.profile.intimacy.hasSeenUser = payload.hasSeenUser;
    if (!preserveManualClothing && payload.activeClothing) {
      state.clothing.outfit = deepClone(payload.activeClothing.outfit);
      state.clothing.items = deepClone(payload.activeClothing.items);
      state.clothing.activeUnderwearName = payload.activeClothing.activeUnderwearName || "";
      state.clothing.lastUnderwearId = payload.activeClothing.lastUnderwearId || "";
    }
    if (payload.metaSnap && state.meta) {
      const ms = payload.metaSnap;
      state.meta.turnCounter = Number(ms.turnCounter) || 0;
      state.meta.decayCarry = deepClone(ms.decayCarry || {});
      state.meta.stagePending = deepClone(ms.stagePending || { target: "", streak: 0 });
      state.meta.goalTurn = Number(ms.goalTurn) || 0;
      state.meta.activityTurn = Number(ms.activityTurn) || 0;
      state.meta.threadsTurn = Number(ms.threadsTurn) || 0;
      state.meta.sceneFocusTurn = Number(ms.sceneFocusTurn) || 0;
      state.meta.sessionTurn = Number(ms.sessionTurn) || 0;
      state.meta.lastNpcEventTurn = Number(ms.lastNpcEventTurn) || 0;
    }
  }

  function saveState(state, markManualDirty = false, manualClothingEdit = false, syncRem = true) {
    if (RUNTIME.saveTimer) {
      clearTimeout(RUNTIME.saveTimer);
      RUNTIME.saveTimer = null;
    }
    const dirty = markManualDirty || RUNTIME.pendingManualDirty;
    RUNTIME.pendingManualDirty = false;

    if (dirty && state.snapshots.length) {
      const top = state.snapshots[state.snapshots.length - 1];
      top.manualDirty = true;
      if (manualClothingEdit) top.manualClothing = true;
      top.state = captureSnapshotPayload(state);
    }
    if (typeof oc !== "undefined" && oc.thread) {
      if (!oc.thread.customData || typeof oc.thread.customData !== "object") oc.thread.customData = {};
      if (state.memory.events.length > MAX_EVENTS) state.memory.events = state.memory.events.slice(-MAX_EVENTS);
      if (state.fast.openThreads.length > MAX_OPEN_THREADS) state.fast.openThreads = state.fast.openThreads.slice(-MAX_OPEN_THREADS);
      if (state.snapshots.length > MAX_SNAPSHOTS) state.snapshots = state.snapshots.slice(-MAX_SNAPSHOTS);
      if (Array.isArray(state.fast.agenda?.schedule) && state.fast.agenda.schedule.length > 20) {
        const pending = state.fast.agenda.schedule.filter((sc) => sc && sc.status === "pending");
        const finished = state.fast.agenda.schedule.filter((sc) => sc && sc.status !== "pending").slice(-8);
        state.fast.agenda.schedule = [...pending, ...finished];
      }
      if (Array.isArray(state.fast.activities) && state.fast.activities.length > 12) {
        const active = state.fast.activities.filter((a) => a && a.status === "active");
        const keepOther = Math.max(0, 12 - active.length);
        const other = keepOther > 0 ? state.fast.activities.filter((a) => a && a.status !== "active").slice(-keepOther) : [];
        state.fast.activities = [...active, ...other];
      }
      oc.thread.customData.cwm7 = state;
    }
    if (syncRem) syncReminder(state);
  }

  function debouncedSaveState(markManualDirty = false, syncRem = true) {
    if (markManualDirty) RUNTIME.pendingManualDirty = true;
    if (RUNTIME.saveTimer) clearTimeout(RUNTIME.saveTimer);
    RUNTIME.saveTimer = setTimeout(() => {
      RUNTIME.saveTimer = null;
      saveState(getState(), RUNTIME.pendingManualDirty, false, syncRem);
    }, 180);
  }

  function pushSnapshot(state, sig, nonSysCount) {
    if (!sig) return;
    const snap = { sig, nonSysCount, manualDirty: false, manualClothing: false, state: captureSnapshotPayload(state) };
    const idx = state.snapshots.findIndex((s) => s.sig === sig);
    if (idx >= 0) {
      snap.manualDirty = !!state.snapshots[idx].manualDirty;
      snap.manualClothing = !!state.snapshots[idx].manualClothing;
      state.snapshots[idx] = snap;
      state.snapshots = state.snapshots.slice(0, idx + 1);
    } else {
      state.snapshots.push(snap);
      if (state.snapshots.length > MAX_SNAPSHOTS) state.snapshots = state.snapshots.slice(-MAX_SNAPSHOTS);
    }
    state.meta.lastMsgSig = sig;
  }

  function reconcileTimeline(state) {
    const msgs = getNonSystemMessages();
    if (!state.snapshots.length) return false;
    const currentSigs = new Set();
    msgs.forEach((m, i) => {
      currentSigs.add(msgSig(m, i > 0 ? msgs[i - 1] : null));
      currentSigs.add(msgSigLegacy(m, i + 1));
    });
    currentSigs.add("__init___0");
    const lastSnap = state.snapshots[state.snapshots.length - 1];
    if (currentSigs.has(lastSnap.sig)) return false;

    const isSameTurnReroll = lastSnap.nonSysCount === msgs.length;
    const keepManualOutfit = isSameTurnReroll && !!lastSnap.manualClothing;

    for (let i = state.snapshots.length - 1; i >= 0; i--) {
      const snap = state.snapshots[i];
      if (currentSigs.has(snap.sig)) {
        applySnapshotPayload(state, snap.state, keepManualOutfit);
        state.meta.lastMsgSig = snap.sig;
        state.snapshots = state.snapshots.slice(0, i + 1);
        addEvent(state, `Timeline synced to snapshot (${snap.nonSysCount} msgs${keepManualOutfit ? ", kept manual outfit" : ""}).`);
        return true;
      }
    }
    return false;
  }

  function diffSnapshots(prev, cur) {
    if (!prev || !cur) return {};
    const out = {};
    const pairs = [
      ["fast.mood.valence", prev.fast.mood.valence, cur.fast.mood.valence],
      ["fast.mood.stress", prev.fast.mood.stress, cur.fast.mood.stress],
      ["fast.mood.frustration", prev.fast.mood.frustration, cur.fast.mood.frustration],
      ["fast.mood.shyness", prev.fast.mood.shyness, cur.fast.mood.shyness],
      ["fast.phys.energy", prev.fast.phys.energy, cur.fast.phys.energy],
      ["fast.phys.fatigue", prev.fast.phys.fatigue, cur.fast.phys.fatigue],
      ["fast.phys.tension", prev.fast.phys.tension, cur.fast.phys.tension],
      ["fast.intimacy.arousal", prev.fast.intimacy.arousal, cur.fast.intimacy.arousal],
      ["fast.intimacy.desire", prev.fast.intimacy.desire, cur.fast.intimacy.desire],
      ["fast.taboo.innerConflict", prev.fast.taboo.innerConflict, cur.fast.taboo.innerConflict],
      ["fast.taboo.guilt", prev.fast.taboo.guilt, cur.fast.taboo.guilt],
      ["fast.taboo.inhibition", prev.fast.taboo.inhibition, cur.fast.taboo.inhibition],
      ["fast.agenda.socialBattery", prev.fast.agenda.socialBattery, cur.fast.agenda.socialBattery],
      ["slow.relationship.trust", prev.slow.relationship.trust, cur.slow.relationship.trust],
      ["slow.relationship.affection", prev.slow.relationship.affection, cur.slow.relationship.affection],
      ["slow.relationship.attraction", prev.slow.relationship.attraction, cur.slow.relationship.attraction],
      ["slow.relationship.physicalAttraction", prev.slow.relationship.physicalAttraction, cur.slow.relationship.physicalAttraction],
      ["slow.relationship.closeness", prev.slow.relationship.closeness, cur.slow.relationship.closeness],
      ["slow.relationship.resentment", prev.slow.relationship.resentment, cur.slow.relationship.resentment]
    ];
    for (const [k, a, b] of pairs) {
      const d = (Number(b) || 0) - (Number(a) || 0);
      if (d !== 0) out[k] = d;
    }
    return out;
  }

  function addEvent(state, text, priority = "normal") {
    if (!text) return;
    const p = (priority === "low" || priority === "high") ? priority : "normal";
    state.memory.events.push({ id: uid("evt"), time: formatTime(state.world.time), text: String(text).slice(0, 220), priority: p });
    if (state.memory.events.length > MAX_EVENTS) state.memory.events = state.memory.events.slice(-MAX_EVENTS);
  }

  // === core/json.js ===
  function cleanJsonFragment(fragment) {
    let out = "", inStr = false, esc = false;
    for (let i = 0; i < fragment.length; i++) {
      const c = fragment[i];
      if (esc) { out += c; esc = false; continue; }
      if (c === "\\") { out += c; if (inStr) esc = true; continue; }
      if (c === "\"") { inStr = !inStr; out += c; continue; }
      if (!inStr && c === "+") {
        const prev = out.trimEnd().slice(-1);
        if (prev === ":" && /\d/.test(fragment[i + 1] || "")) continue;
      }
      if (!inStr && c === ",") {
        let j = i + 1;
        while (j < fragment.length && /\s/.test(fragment[j])) j++;
        if (fragment[j] === "}" || fragment[j] === "]") continue;
      }
      out += c;
    }
    return out;
  }

  function balanceAndParseJson(fragment) {
    const cleaned = cleanJsonFragment(fragment);
    let inStr = false, esc = false;
    const stack = [];
    for (let i = 0; i < cleaned.length; i++) {
      const c = cleaned[i];
      if (esc) { esc = false; continue; }
      if (c === "\\") { if (inStr) esc = true; continue; }
      if (c === "\"") { inStr = !inStr; continue; }
      if (inStr) continue;
      if (c === "{" || c === "[") stack.push(c);
      else if (c === "}" && stack[stack.length - 1] === "{") stack.pop();
      else if (c === "]" && stack[stack.length - 1] === "[") stack.pop();
    }
    if (inStr) return null;
    let closing = "";
    for (let i = stack.length - 1; i >= 0; i--) closing += stack[i] === "{" ? "}" : "]";
    try {
      const p = JSON.parse(cleaned + closing);
      return isObj(p) ? p : null;
    } catch (_) { return null; }
  }

  function extractJson(raw, salvage = false) {
    if (!raw || typeof raw !== "string") return null;
    const text = raw.trim().replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
    const start = text.indexOf("{");
    if (start === -1) return null;

    let inStr = false, esc = false, depth = 0, end = -1;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (esc) { esc = false; continue; }
      if (c === "\\") { if (inStr) esc = true; continue; }
      if (c === "\"") { inStr = !inStr; continue; }
      if (inStr) continue;
      if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) { end = i; break; }
      }
    }

    if (end > start) {
      const slice = cleanJsonFragment(text.slice(start, end + 1));
      try {
        const parsed = JSON.parse(slice);
        if (isObj(parsed)) return parsed;
      } catch (_) {
        const repaired = balanceAndParseJson(slice);
        if (repaired) return repaired;
      }
    }

    if (salvage) {
      const direct = balanceAndParseJson(text.slice(start));
      if (direct) return direct;
      let pos = text.lastIndexOf("}"), tries = 0;
      while (pos > start && tries < 10) {
        const res = balanceAndParseJson(text.slice(start, pos + 1));
        if (res) return res;
        pos = text.lastIndexOf("}", pos - 1);
        tries++;
      }
    }
    return null;
  }

  async function generateJson(instruction, salvage = false) {
    const res = await oc.generateText({ instruction, startWith: "{" });
    let raw = typeof res === "string"
      ? res
      : (res?.text || (res?.generatedText ? "{" + res.generatedText : "") || res?.output || "");
    const t = raw.trim();
    if (t && !t.startsWith("{") && !t.startsWith("```")) raw = "{" + t;
    return { raw, data: extractJson(raw, salvage) };
  }

  // === domain/clothing.js ===
  const isUnderwearItem = (i) => String(i?.layer || "").toLowerCase() === "underwear";

  function normalizeAllure(val) {
    const clean = String(val || "").trim().toLowerCase();
    return ALLURE_LEVELS.includes(clean) ? clean : "";
  }

  function inferOutfitAllure(outfit, items) {
    const explicit = normalizeAllure(outfit?.allure);
    if (explicit) return explicit;
    const itemText = (Array.isArray(items) ? items : [])
      .map((i) => typeof i === "string" ? i : `${i?.name || ""} ${i?.visual || ""}`)
      .join(" ");
    const hay = `${outfit?.name || ""} ${outfit?.intendedFor || ""} ${outfit?.intent || ""} ${itemText}`.toLowerCase();

    if (/\b(bikini|swimsuit|swimwear|badeanzug|badehose|lingerie|dessous|sheer|durchsichtig|see-?through|cut-?out|backless|rückenfrei|micro|string\s+thong|tanga|nightie|nachthemd|tiny\s+sleep\s+shorts|tiny\s+shorts|unclothed|naked|nude|nackt|unbekleidet|commando)\b/i.test(hay)) {
      return "revealing";
    }
    if (/\b(catsuit|bodycon|mini\s+skirt|minirock|hotpants|corset|korsett|latex|halter|strapless|trägerlos|tube\s+top|bodysuit|deep\s+v|going\s*out|club|party|provocative|seductive|verführerisch|cheeky|high-?cut|hochgeschnitten)\b/i.test(hay)) {
      return "bold";
    }
    if (/\b(crop\s+top|cropped|scrunch|push-?up|leggings?|yoga\s+pants?|ribbed|fitted|figurbetont|skin-?tight|eng\s+anliegend|tight|spaghetti-?strap|camisole|cami|tank\s+top|baby\s+tee|form-?fitting|racerback|sports?\s*bra|sport-?bh|shorts)\b/i.test(hay)) {
      return "fitted";
    }
    if (/\b(oversized|baggy|loose|locker|weit|sweatshirt|sweater|pullover|pulli|cardigan|coat|mantel|jacket|jacke|pajama|pyjama|schlafanzug|conservative|modest|bedeckt|turtleneck|rollkragen|maxi|long\s+skirt|langer\s+rock|hoodie)\b/i.test(hay)) {
      return "modest";
    }
    return "casual";
  }

  function formatOutfitTag(outfit, items) {
    const cat = String(outfit?.intendedFor || "").trim();
    const allure = inferOutfitAllure(outfit, items);
    const react = outfit?.reaction && OUTFIT_REACTIONS.includes(outfit.reaction) ? outfit.reaction : "";
    const parts = [cat, allure, react].filter(Boolean);
    return parts.length ? `[${parts.join(", ")}]` : "";
  }

  function sortWardrobeByContext(wardrobe, state, ctxText = "") {
    if (!Array.isArray(wardrobe) || !wardrobe.length) return [];
    const loc = String(state?.world?.locations?.character?.location || "").toLowerCase();
    const h = Number(state?.world?.time?.hour);
    const tod = Number.isFinite(h) ? h : 12;
    const text = `${ctxText || ""} ${loc}`.toLowerCase();

    const wantPool = /(?:pool|swim|schwimm|bikini|badeanzug|badehose|patio|terrasse|beach|strand|water|wasser|sunbath|sonnen|hot\s*tub|whirlpool)/i.test(text);
    const wantActive = /(?:gym|fitness|workout|training|\brun\b|jog|lauf|yoga|exercise|sport|stretch|active)/i.test(text);
    const wantNight = /(?:sleep|schlaf|\bbed\b|\bbett|night|nacht|pajama|pyjama|tired|müde|late|spät|\bnap\b|midnight|mitternacht|bedroom|schlafzimmer)/i.test(text) || tod >= 23 || tod < 6;
    const wantGoingOut = /(?:party|club|\bbar\b|\bdate\b|dinner|abendessen|restaurant|going\s*out|ausgeh|dress\s*up|schick|event|concert|konzert|night\s*out)/i.test(text);
    const wantLounge = /(?:chill|couch|sofa|movie|film|\btv\b|fernseh|\bhome\b|zuhause|relax|entspann|cozy|gemütlich|lazy|hoodie|pulli|living\s*room|wohnzimmer)/i.test(text) || (tod >= 19 && tod < 23 && !wantGoingOut);
    const wantCasual = /(?:errand|\bshop|einkauf|mall|\bwalk\b|spazier|coffee|kaffee|cafe|school|schule|\buni\b|class|casual|alltag|outside|draußen)/i.test(text);

    return wardrobe
      .map((wd, idx) => {
        const hay = `${wd.name || ""} ${wd.intendedFor || ""} ${wd.intent || ""} ${(wd.items || []).map((i) => i.name).join(" ")}`.toLowerCase();
        const cat = String(wd.intendedFor || "").toLowerCase();
        let score = 0;
        if (wantPool && (/\b(pool|swim|schwimm|beach|strand)\b/.test(cat) || /\b(bikini|swimsuit|badeanzug|swim)\b/.test(hay))) score += 10;
        if (wantActive && (/\b(active|gym|sport|fitness)\b/.test(cat) || /\b(workout|sport|racerback|legging|yoga|training)\b/.test(hay))) score += 9;
        if (wantNight && (/\b(night|nacht|sleep|schlaf|pajama|pyjama)\b/.test(cat) || /\b(camisole|sleep|schlaf|nightie|nachthemd|pajama|pyjama|shorts)\b/.test(hay))) score += 8;
        if (wantGoingOut && (/\b(going\s*out|ausgehen|party|club|date|formal|evening|abend)\b/.test(cat) || /\b(dress|kleid|bodycon|catsuit|skirt|rock|bodysuit)\b/.test(hay))) score += 7;
        if (wantLounge && (/\b(lounge|home|zuhause|cozy|gemütlich)\b/.test(cat) || /\b(hoodie|pulli|sweat|cozy|lounge|gemütlich)\b/.test(hay))) score += 6;
        if (wantCasual && (/\b(casual|everyday|alltag)\b/.test(cat))) score += 5;
        if (!score && /\b(everyday|casual|alltag)\b/.test(cat)) score += 2;
        return { wd, idx, score };
      })
      .sort((a, b) => (b.score - a.score) || (a.idx - b.idx))
      .map((x) => x.wd);
  }

  // Diminishing-returns delta so mood values curve naturally near 0 / 100 instead of slamming into walls

  function classifyOuterSlot(item) {
    const txt = `${item?.name || ""} ${item?.type || ""} ${item?.visual || ""}`;
    if (/\b(dress|nightie|romper|jumpsuit|one-?piece|swimsuit|catsuit)\b/i.test(txt)) return "full";
    if (/\b(hoodie|jacket|cardigan|coat|blazer|zip-?up|sweater|sweatshirt)\b/i.test(txt)) return "jacket";
    if (/\b(bikini top|swim top)\b/i.test(txt)) return "upper";
    if (/\b(bikini bottom|swim bottom)\b/i.test(txt)) return "lower";
    if (/\b(leggings?|yoga pants?|tights|pants?|jeans|shorts|hotpants|skirt|bottoms?|trousers)\b/i.test(txt)) return "lower";
    if (/\b(top|shirt|tee|tank|crop|bodysuit|cami|camisole|blouse|halter|turtleneck|corset)\b/i.test(txt)) return "upper";
    if (/\b(shoes?|sneakers?|heels?|boots?|sandals?|flats?|socks?)\b/i.test(txt)) return "footwear";
    return "other";
  }

  function isBraItem(item) {
    return /\b(bra|bralette|push-?up|bustier|lingerie top)\b/i.test(`${item?.name || ""} ${item?.visual || ""}`);
  }

  function isBottomUwItem(item) {
    return /\b(thong|string|panties|briefs|knickers|boyshorts|hipsters|lingerie bottom)\b/i.test(`${item?.name || ""} ${item?.visual || ""}`);
  }

  function getGarmentSlotInfo(item) {
    if (isUnderwearItem(item)) {
      if (isBraItem(item)) return { key: "bra", label: "BH", zone: "Oberkörper" };
      if (isBottomUwItem(item)) return { key: "panty", label: "Slip", zone: "Hüfte" };
      return { key: "bra", label: "Unterwäsche", zone: "Körper" };
    }
    const slot = classifyOuterSlot(item);
    if (slot === "full") return { key: "full", label: "Einteiler", zone: "Ganzkörper" };
    if (slot === "jacket") return { key: "jacket", label: "Überzieher", zone: "Oberkörper" };
    if (slot === "upper") return { key: "upper", label: "Oberteil", zone: "Oberkörper" };
    if (slot === "lower") return { key: "lower", label: "Unterteil", zone: "Beine" };
    if (slot === "footwear") return { key: "footwear", label: "Schuhe/Socken", zone: "Füße" };
    return { key: "other", label: "Accessoire", zone: "Detail" };
  }

  function flattenStyleProfile(val) {
    if (typeof val === "string") { const s = val.trim(); return s === "[object Object]" ? "" : s; }
    if (Array.isArray(val)) return val.map(flattenStyleProfile).filter(Boolean).join(", ");
    if (isObj(val)) return Object.entries(val).map(([k, v]) => { const fv = flattenStyleProfile(v); return fv ? `${k}: ${fv}` : ""; }).filter(Boolean).join("; ");
    return "";
  }

  function extractStyleSection(roleText) {
    const txt = String(roleText || "");
    if (!txt) return "";
    const m = txt.match(/(?:^|\n)(?:wardrobe|style|clothing|outfit)[^\n]*:([\s\S]*?)(?=\n\s*\n(?:setting|personality|background|appearance|dynamic|relationship)|\n(?:setting|personality|background)\b|$)/i);
    return m ? m[0].trim() : "";
  }

  function extractDislikesFallback(roleText) {
    const txt = String(roleText || "");
    const m = txt.match(/(?:strictly\s+)?(?:dislikes|never\s+wears|avoids)(?:\s*\/\s*never\s+wears)?\s*:\s*([^\n.]+)/i);
    if (!m || !m[1]) return [];
    const cleaned = m[1].replace(/\([^)]*\)/g, "");
    return cleaned
      .split(/,|;|\band\b/i)
      .map((x) => x.replace(/^(?:any|all|strictly\s+no|no)\s+/i, "").trim().toLowerCase())
      .filter((x) => x.length >= 4 && x.length <= 42)
      .slice(0, 15);
  }

  function matchesDislikes(text, dislikes) {
    if (!text || !Array.isArray(dislikes) || !dislikes.length) return false;
    const hay = String(text).toLowerCase();
    for (const raw of dislikes) {
      const term = String(raw || "").trim().toLowerCase();
      if (term.length < 4) continue;
      if (/^(?:loose|baggy|plain|clothes|clothing|outfits?)$/i.test(term)) continue;
      const variants = term.includes("/") ? term.split("/").map((v) => v.trim()).filter((v) => v.length >= 4) : [term];
      for (const v of variants) {
        const esc = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/s$/, "s?");
        if (new RegExp(`\\b${esc}\\b`, "i").test(hay)) return true;
      }
    }
    return false;
  }

  function getStyleContext(state) {
    const role = getCharField("roleInstruction");
    const initClean = String(getCharField("initialMessages") || "")
      .replace(/<summary[^>]*>[\s\S]*?<\/summary>/gi, "\n")
      .replace(/<[^>]+>/g, "\n");
    const section = extractStyleSection(role) || extractStyleSection(initClean);
    return [flattenStyleProfile(state?.clothing?.styleProfile), section || role].filter(Boolean).join("\n");
  }

  function smartFindClothing(items, query, preferStatus = null) {
    if (!Array.isArray(items) || !query) return null;
    const q = String(query).toLowerCase().trim();
    if (!q) return null;

    const ordered = preferStatus
      ? [...items.filter((i) => i.status === preferStatus), ...items.filter((i) => i.status !== preferStatus)]
      : items;

    const basic = smartFind(ordered, q);
    if (basic) return basic;

    const stop = new Set(["the", "her", "his", "off", "and", "with", "pair", "some", "tight", "fitted"]);
    const qTokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !stop.has(t));
    if (qTokens.length) {
      let bestItem = null, bestScore = 0;
      for (const item of ordered) {
        const hay = `${item.name || ""} ${item.visual || ""}`.toLowerCase();
        const hits = qTokens.filter((t) => hay.includes(t)).length;
        const score = hits / qTokens.length;
        if (hits > 0 && score >= 0.6 && score > bestScore) {
          bestScore = score;
          bestItem = item;
        }
      }
      if (bestItem) return bestItem;
    }

    for (const bucket of GARMENT_BUCKETS) {
      if (bucket.rx.test(q)) {
        const hit = ordered.find((i) => {
          const isUw = isUnderwearItem(i);
          if (bucket.layer === "underwear" && !isUw) return false;
          if (bucket.layer === "outer" && isUw) return false;
          return bucket.rx.test(`${i.name || ""} ${i.visual || ""}`);
        });
        if (hit) return hit;
      }
    }
    return null;
  }

  function normalizeGeneratedItem(rawItem, styleContext, defaultLayer = "outer") {
    const isStr = typeof rawItem === "string";
    let baseName = String(isStr ? rawItem : (rawItem?.name || rawItem?.n || "")).trim();
    if (!baseName) return null;

    const color = (!isStr ? String(rawItem?.c || rawItem?.color || "") : "").replace(/[()]/g, "").trim();
    const cut = (!isStr ? String(rawItem?.cut || "") : "").replace(/[()]/g, "").replace(/,\s*/g, " ").trim();
    const mat = (!isStr ? String(rawItem?.mat || rawItem?.material || "") : "").replace(/[()]/g, "").replace(/,\s*/g, " ").trim();
    let rawVisual = (!isStr ? String(rawItem?.visual || rawItem?.v || "") : "").replace(/[()]/g, "").trim();
    const layer = String(!isStr && rawItem?.layer ? rawItem.layer : defaultLayer).toLowerCase() === "underwear" ? "underwear" : "outer";
    const ctx = String(styleContext || "")
      .replace(/\b(?:later|eventually|gradually\s+adds|only\s+after|never\s+wears?|dislikes?|avoids?)[^.!?\n]*/gi, " ");

    baseName = baseName.replace(/\bmicro-?mini(\s+skirt)?\b/gi, "short mini skirt");
    rawVisual = rawVisual.replace(/\bmicro-?mini(\s+skirt)?\b/gi, "short tight mini skirt");

    if (/scrunch|push-?up/i.test(ctx) && /\b(leggings?|yoga pants?|tights)\b/i.test(baseName)) {
      if (!/scrunch|push-?up/i.test(baseName)) baseName = baseName.replace(/\b(leggings?|yoga pants?|tights)\b/i, "high-waisted scrunch push-up leggings");
    }
    if (layer === "underwear") {
      if (/thong|string/i.test(ctx) && /\b(briefs?|brazilians?|boyshorts?|hipsters?|bikini bottoms?|cheeky panties)\b/i.test(baseName)) {
        baseName = baseName.replace(/\b(briefs?|brazilians?|boyshorts?|hipsters?|bikini bottoms?|cheeky panties)\b/gi, "string thong");
        if (rawVisual) rawVisual = rawVisual.replace(/\b(briefs?|brazilians?|boyshorts?|hipsters?|cheeky)\b/gi, "minimal string thong");
      }
      if (/push-?up bra/i.test(ctx) && /\b(bralette|sports bra|t-shirt bra|wireless bra|bandeau)\b/i.test(baseName)) {
        baseName = baseName.replace(/\b(bralette|sports bra|t-shirt bra|wireless bra|bandeau)\b/gi, "push-up bra");
        if (rawVisual) rawVisual = rawVisual.replace(/\b(bralette|sports bra|t-shirt bra|wireless bra|bandeau)\b/gi, "contoured push-up bra");
      }
    }

    const hasColorInName = color && baseName.toLowerCase().includes(color.toLowerCase());
    const finalName = (color && !hasColorInName) ? `${color} ${baseName}` : baseName;

    let visual = "";
    if (color || cut || mat) {
      const segs = [];
      const addSeg = (seg) => {
        const s = String(seg || "").replace(/\s+/g, " ").trim();
        if (!s) return;
        const joined = segs.join(" ").toLowerCase();
        if (!joined.includes(s.toLowerCase())) segs.push(s);
      };
      addSeg(color);
      addSeg(cut);
      addSeg(mat);
      const nameClean = color ? baseName.replace(new RegExp(`^${color.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`, "i"), "").trim() : baseName;
      addSeg(nameClean || baseName);
      visual = segs.join(" ");
    } else if (rawVisual) {
      visual = rawVisual.replace(/,\s*/g, " ");
    } else {
      visual = finalName;
    }

    if (/scrunch|push-?up/i.test(ctx) && /\b(leggings?|yoga pants?|tights)\b/i.test(finalName) && !/ruched/i.test(visual)) {
      visual += " skin-tight ruched center-back seam contoured fit";
    }

    return {
      id: (!isStr && rawItem?.id) ? String(rawItem.id) : uid("cl"),
      name: finalName.replace(/\s+/g, " ").trim().slice(0, 80),
      type: String(!isStr && rawItem?.type ? rawItem.type : "").slice(0, 40),
      layer,
      condition: String(!isStr && rawItem?.condition ? rawItem.condition : "Normal").slice(0, 40),
      status: (!isStr && CLOTHING_STATUSES.includes(rawItem?.status)) ? rawItem.status : "worn",
      visual: visual.replace(/\s+/g, " ").trim().slice(0, 260)
    };
  }

  function saveCurrentOutfitToWardrobe(state, silent = false) {
    const name = String(state.clothing.outfit.name || "").trim();
    if (!name) return;
    const outerItems = state.clothing.items.filter((i) => !isUnderwearItem(i));
    const snap = {
      id: uid("wd"),
      name: name.slice(0, 70),
      intent: String(state.clothing.outfit.intent || "").slice(0, 100),
      intendedFor: String(state.clothing.outfit.intendedFor || "Everyday").slice(0, 40),
      allure: inferOutfitAllure(state.clothing.outfit, outerItems),
      items: deepClone(outerItems)
    };
    const idx = state.clothing.wardrobe.findIndex((w) => w.name.toLowerCase() === name.toLowerCase());
    if (idx >= 0) {
      const prev = state.clothing.wardrobe[idx];
      snap.id = prev.id;
      if (prev.reaction) snap.reaction = prev.reaction;
      if (prev.reactionNote) snap.reactionNote = prev.reactionNote;
      state.clothing.wardrobe[idx] = snap;
    }
    else state.clothing.wardrobe.unshift(snap);
    if (!silent) showToast(`Saved "${name}" to wardrobe.`, "success");
  }

  const ALLURE_RANK = { modest: 0, casual: 1, fitted: 2, bold: 3, revealing: 4 };

  function applyOutfitChangeImpact(state, prevAllure, newAllure, hadOuter = true, hasOuter = true) {
    const f = state.fast, w = state.world, pi = state.profile.intimacy;
    const prevRank = hadOuter ? (ALLURE_RANK[prevAllure] ?? 1) : 5;
    const newRank = hasOuter ? (ALLURE_RANK[newAllure] ?? 1) : 5;
    const delta = newRank - prevRank;
    if (delta === 0) return;

    const nonPrivate = w.privacy !== "private";
    const tabooLvl = pi.tabooLevel || "low";
    const inhibFactor = f.taboo.inhibition >= 50 || tabooLvl === "moderate" || tabooLvl === "high";

    if (delta > 0 && newRank >= 3) {
      // More exposed / revealing outfit (or stripped outer clothes)
      const scale = newRank === 5 ? 1.5 : (newRank === 4 ? 1.0 : 0.6);
      const privMult = w.privacy === "public" ? 1.4 : (nonPrivate ? 1.15 : 0.7);
      if (nonPrivate || inhibFactor) {
        f.mood.shyness = applyDampedDelta(f.mood.shyness, Math.round(6 * scale * privMult));
        f.phys.tension = applyDampedDelta(f.phys.tension, Math.round(4 * scale * privMult));
        if (tabooLvl !== "none") {
          f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, Math.round((tabooLvl === "high" ? 9 : (tabooLvl === "moderate" ? 5 : 2)) * scale));
        }
      }
      if (hasOuter === false && !nonPrivate && f.intimacy.arousal >= 20) {
        f.intimacy.arousal = applyDampedDelta(f.intimacy.arousal, 4);
      }
    } else if (delta < 0 && prevRank >= 3 && newRank <= 2) {
      // Covered back up -> slight drop in shyness & tension
      f.mood.shyness = applyDampedDelta(f.mood.shyness, -5);
      f.phys.tension = applyDampedDelta(f.phys.tension, -4);
    }
  }

  function isSwimOutfit(wd, items) {
    const itemText = (Array.isArray(items) ? items : []).map((i) => `${i?.name || ""} ${i?.visual || ""}`).join(" ");
    return /\b(swim|schwimm|bikini|swimsuit|badeanzug|badehose|swimwear|pool|hot\s*tub|whirlpool|nude|naked|nackt|unclothed|unbekleidet)\b/i.test(`${wd?.name || ""} ${wd?.intendedFor || ""} ${itemText}`);
  }

  function switchOutfit(state, key, announce = false) {
    const wd = state.clothing.wardrobe.find((x) => x.id === key) || smartFind(state.clothing.wardrobe, key);
    if (!wd) return null;
    const prevOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const prevAllure = prevOuter.length ? inferOutfitAllure(state.clothing.outfit, prevOuter) : "revealing";
    const outer = deepClone(wd.items || []).map((i) => ({ ...i, status: "worn", layer: "outer" }));
    const isSwim = isSwimOutfit(wd, outer);
    let keptUw = isSwim ? [] : state.clothing.items.filter(isUnderwearItem);
    if (!isSwim && !keptUw.length && state.clothing.activeUnderwearName === "None (Swimwear)" && state.clothing.underwearSets.length) {
      const restore = state.clothing.underwearSets.find((u) => u.id === state.clothing.lastUnderwearId) || state.clothing.underwearSets[0];
      if (restore) {
        keptUw = deepClone(restore.items || []).map((i) => ({ ...i, status: "worn", layer: "underwear" }));
        state.clothing.activeUnderwearName = restore.name;
      }
    }
    const allure = inferOutfitAllure(wd, outer);
    state.clothing.outfit = { name: wd.name, intent: wd.intent || "", intendedFor: wd.intendedFor || "Everyday", allure };
    state.clothing.items = [...outer, ...keptUw];
    if (isSwim) {
      state.clothing.activeUnderwearName = "None (Swimwear)";
      removeHiddenFromUserByPrefix("[System Underwear Update:");
    }
    applyOutfitChangeImpact(state, prevAllure, allure, prevOuter.length > 0, outer.length > 0);
    if (announce) {
      const tag = formatOutfitTag(state.clothing.outfit, outer);
      postHiddenFromUser(`[System Outfit Update: ${getCharName()} is now wearing "${wd.name}" ${tag} (${outer.map((i) => i.name).join(", ") || wd.name}). Earlier clothing descriptions in previous messages are outdated.]`, "[System Outfit Update:");
    }
    addEvent(state, `Switched outfit → "${wd.name}" (${allure}).`);
    return wd;
  }

  function switchUnderwear(state, key, announce = false) {
    const uw = state.clothing.underwearSets.find((x) => x.id === key) || smartFind(state.clothing.underwearSets, key);
    if (!uw) return null;
    const keptOuter = state.clothing.items.filter((i) => !isUnderwearItem(i));
    const uwItems = deepClone(uw.items || []).map((i) => ({ ...i, status: "worn", layer: "underwear" }));
    state.clothing.items = [...keptOuter, ...uwItems];
    state.clothing.activeUnderwearName = uw.name;
    state.clothing.lastUnderwearId = uw.id;
    if (announce) {
      postHiddenFromUser(`[System Underwear Update: ${getCharName()}'s underwear layer is now "${uw.name}" (${uwItems.map((i) => i.name).join(", ") || "commando"}). Keep hidden unless outer clothes are removed.]`, "[System Underwear Update:");
    }
    addEvent(state, `Switched underwear → "${uw.name}".`);
    return uw;
  }

  function removeLayerItems(state, mode) {
    const prevOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const prevAllure = prevOuter.length ? inferOutfitAllure({ name: "" }, prevOuter) : "revealing";
    let changed = 0;
    for (const item of state.clothing.items) {
      if (item.status !== "worn") continue;
      const isUw = isUnderwearItem(item);
      if (mode === "all" || (mode === "outer" && !isUw) || (mode === "underwear" && isUw)) {
        item.status = "removed";
        changed++;
      }
    }
    if (changed > 0) {
      const remOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
      const newAllure = remOuter.length ? inferOutfitAllure({ name: "" }, remOuter) : "revealing";
      if (mode === "all" || remOuter.length === 0) {
        state.clothing.outfit.name = "Unclothed";
        state.clothing.outfit.allure = "revealing";
        removeHiddenFromUserByPrefix("[System Outfit Update:");
      } else if (mode === "outer") {
        state.clothing.outfit.allure = newAllure;
        removeHiddenFromUserByPrefix("[System Outfit Update:");
      }
      if (mode === "all" || mode === "underwear") {
        removeHiddenFromUserByPrefix("[System Underwear Update:");
      }
      if (mode !== "underwear" || remOuter.length === 0) {
        applyOutfitChangeImpact(state, prevAllure, newAllure, prevOuter.length > 0, remOuter.length > 0);
      }
      addEvent(state, `Undressed (${mode}: ${changed} item${changed > 1 ? "s" : ""} removed).`);
    }
    return changed;
  }

  function displaceConflictingOuterSlot(state, newItem) {
    if (isUnderwearItem(newItem)) return;
    const newSlot = classifyOuterSlot(newItem);
    if (!["upper", "lower", "full", "jacket"].includes(newSlot)) return;
    for (const existing of state.clothing.items) {
      if (existing.id === newItem.id || existing.status !== "worn" || isUnderwearItem(existing)) continue;
      const exSlot = classifyOuterSlot(existing);
      const conflict = (newSlot === exSlot) ||
        (newSlot === "full" && (exSlot === "upper" || exSlot === "lower")) ||
        ((newSlot === "upper" || newSlot === "lower") && exSlot === "full");
      if (conflict) existing.status = "removed";
    }
  }

  // ---------------------------------------------------------------------------

  // === domain/time.js ===
  function getTimeOfDay(t) {
    const h = Number(t?.hour) || 0;
    if (h >= 5 && h < 9) return "early morning";
    if (h >= 9 && h < 12) return "morning";
    if (h >= 12 && h < 14) return "midday";
    if (h >= 14 && h < 17) return "afternoon";
    if (h >= 17 && h < 20) return "evening";
    if (h >= 20 && h < 23) return "late evening";
    return "late night";
  }

  function advanceTime(t, mins) {
    const m = Math.floor(Number(mins) || 0);
    if (!m) return t;
    const d = new Date(Date.UTC(Number(t.year) || 2026, (Number(t.month) || 1) - 1, Number(t.day) || 1, Number(t.hour) || 0, Number(t.minute) || 0));
    d.setUTCMinutes(d.getUTCMinutes() + m);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
  }

  function applyFractionalStep(state, carryKey, targetObj, prop, deltaFloat, min = 0, max = 100) {
    if (!deltaFloat) return;
    const prevCarry = Number(state.meta.decayCarry[carryKey]) || 0;
    const total = prevCarry + deltaFloat;
    const whole = total > 0 ? Math.floor(total) : Math.ceil(total);
    state.meta.decayCarry[carryKey] = total - whole;
    if (whole !== 0) targetObj[prop] = clamp((Number(targetObj[prop]) || 0) + whole, min, max);
  }

  function applyTimeDecay(state, mins, facts = null) {
    const m = Math.max(0, Number(mins) || 0);
    if (!m) return;
    const hours = m / 60, f = state.fast, pi = state.profile.intimacy;
    const { baseInhib, baseConflict, baseGuilt } = getTabooBaseline(state);

    const decayToward = (key, obj, prop, target, ratePerHour, min = 0) => {
      const cur = Number(obj[prop]) || 0;
      const diff = target - cur;
      if (Math.abs(diff) < 0.5) { state.meta.decayCarry[key] = 0; return; }
      const step = diff * (1 - Math.exp(-ratePerHour * hours));
      applyFractionalStep(state, key, obj, prop, step, min, 100);
    };

    const idleIntimacy = !facts || !facts.intimacyLevel || facts.intimacyLevel === "none";
    const idleConflict = !facts || !facts.conflictShift || facts.conflictShift === "none";
    const idleTaboo = !facts || !facts.tabooMoment || facts.tabooMoment === "none";
    const highTaboo = pi.tabooLevel === "high";

    // Dynamic valence resting point: drops slightly when tired or carrying guilt/conflict
    const valenceTarget = clamp(
      14 - (f.phys.fatigue >= 65 ? 10 : 0) - (f.taboo.guilt >= 30 ? 8 : 0) - (f.taboo.innerConflict >= 40 ? 6 : 0),
      -15, 22
    );
    const stressTarget = clamp(14 + (f.taboo.innerConflict >= 40 ? 8 : 0), 10, 32);

    if (idleConflict) {
      decayToward("stress", f.mood, "stress", stressTarget, 0.5);
      decayToward("frustration", f.mood, "frustration", 10, 0.6);
      decayToward("tension", f.phys, "tension", clamp(10 + Math.round(f.taboo.innerConflict * 0.2), 10, 28), 0.6);
    }
    decayToward("valence", f.mood, "valence", valenceTarget, 0.35, -100);
    decayToward("shyness", f.mood, "shyness", pi.experienceLevel === "inexperienced" ? 16 : 10, 0.7);

    if (idleTaboo) {
      decayToward("guilt", f.taboo, "guilt", baseGuilt, highTaboo ? 0.22 : 0.4);
      decayToward("innerConflict", f.taboo, "innerConflict", baseConflict, highTaboo ? 0.25 : 0.45);
    }

    if (idleIntimacy) {
      // High conflict/stress cools arousal naturally faster
      const arousalCoolRate = (f.taboo.innerConflict >= 35 || f.mood.stress >= 50) ? 2.1 : 1.45;
      decayToward("arousal", f.intimacy, "arousal", 0, arousalCoolRate);
      decayToward("desire", f.intimacy, "desire", 5, 0.55);
      // Inhibition gently recovers toward baseline when not actively intimate so boundaries don't vanish permanently
      decayToward("inhibition", f.taboo, "inhibition", baseInhib, 0.35);
    }

    const prevHour = Number(state.world.time.hour) || 12;
    const isOvernightJump = m >= 360 && ((prevHour >= 20 || prevHour < 6) || m >= 720);

    if (m >= 90) {
      if (Array.isArray(f.phys.bodyCondition) && f.phys.bodyCondition.length) {
        f.phys.bodyCondition = f.phys.bodyCondition.filter((c) => !/\b(wet|damp|sweat|flush|blush|breathless|trembl|nass|feucht|schwitz|verschwitzt|erröt|atemlos|zitter)/i.test(c));
      }
      if (Array.isArray(state.clothing.items)) {
        state.clothing.items.forEach((i) => {
          if (/\b(wet|damp|sweat|nass|feucht|verschwitzt)\b/i.test(i.condition || "")) i.condition = "Normal";
        });
      }
    }

    if ((f.mood.primary === "Afterglow" || f.mood.primary === "Conflicted Afterglow") && (m >= 45 || (m >= 25 && f.intimacy.arousal <= 2 && f.phys.tension <= 30))) {
      f.mood.primary = "";
      f.mood.primary = derivePrimaryMood(state);
    }

    const uLocStr = String(state.world.locations.user.location || "").trim().toLowerCase();
    const cLocStr = String(state.world.locations.character.location || "").trim().toLowerCase();
    const sameRoom = !!(uLocStr && cLocStr && uLocStr !== "unknown" && cLocStr !== "unknown" && uLocStr === cLocStr);

    if (isOvernightJump) {
      f.phys.energy = Math.max(f.phys.energy, 85);
      f.phys.fatigue = Math.min(f.phys.fatigue, 15);
      f.phys.tension = Math.min(f.phys.tension, 14);
      f.phys.bodyCondition = [];
      if (Array.isArray(state.clothing.items)) {
        state.clothing.items.forEach((i) => {
          if (/\b(wet|damp|sweat|disheveled|nass|feucht|verschwitzt|zerzaust|verrutscht)\b/i.test(i.condition || "")) i.condition = "Normal";
        });
      }
      f.agenda.socialBattery = Math.max(f.agenda.socialBattery, 85);
      state.meta.decayCarry = {};
    } else {
      const h = Number(state.world.time.hour) || 12;
      const lateMult = (h >= 22 || h < 5) ? 1.7 : 1.0;
      const cappedHours = m >= 240 ? 3 : Math.min(hours, 6);
      applyFractionalStep(state, "fatigue", f.phys, "fatigue", cappedHours * 4.5 * lateMult);
      applyFractionalStep(state, "energy", f.phys, "energy", -cappedHours * 3.8 * lateMult);
      if (uLocStr && cLocStr && uLocStr !== "unknown" && cLocStr !== "unknown") {
        applyFractionalStep(state, "battery", f.agenda, "socialBattery", cappedHours * (sameRoom ? -6 : 22));
      }
    }
  }

  function applyAfterglow(state) {
    const f = state.fast, r = state.slow.relationship, pi = state.profile.intimacy;
    if (f.mood.primary === "Afterglow" || f.mood.primary === "Conflicted Afterglow") return;
    const extreme = pi.hasSeenUser && computeSizeTier(pi) === "extreme";
    const highTaboo = pi.tabooLevel === "high";
    const modTaboo = pi.tabooLevel === "moderate";

    f.mood.primary = highTaboo ? "Conflicted Afterglow" : "Afterglow";
    f.mood.valence = applyDampedDelta(f.mood.valence, highTaboo ? 2 : 9, -100, 100);
    f.mood.stress = clamp(f.mood.stress - (highTaboo ? 4 : 12));
    f.intimacy.arousal = Math.min(f.intimacy.arousal, 12);
    f.intimacy.desire = Math.min(f.intimacy.desire, 20);
    f.phys.tension = clamp(f.phys.tension - (highTaboo ? 14 : 25), 8, 100);
    f.phys.fatigue = clamp(f.phys.fatigue + (extreme ? 16 : 10));
    f.phys.energy = clamp(f.phys.energy - (extreme ? 14 : 8));
    r.closeness = clamp(r.closeness + 3);
    r.affection = clamp(r.affection + 2);
    addUniqueCapped(f.phys.bodyCondition, extreme ? "flushed & sore" : "flushed & breathless", 4);
    if (highTaboo) {
      f.taboo.guilt = applyDampedDelta(f.taboo.guilt, 14);
      f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, 10);
    } else if (modTaboo) {
      f.taboo.guilt = applyDampedDelta(f.taboo.guilt, 7);
      f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, 5);
    }
    addEvent(state, highTaboo ? "Afterglow: quiet, breathless, with lingering guilt." : "Afterglow: relaxed & recovering after intimacy.", "high");
  }

  function applySceneShortcut(state, kind) {
    const f = state.fast;
    const { baseInhib, baseConflict, baseGuilt } = getTabooBaseline(state);
    if (kind === "shower") {
      state.world.time = advanceTime(state.world.time, 20);
      f.phys.bodyCondition = [];
      f.phys.energy = clamp(f.phys.energy + 10);
      f.phys.fatigue = clamp(f.phys.fatigue - 10);
      f.phys.tension = clamp(f.phys.tension - 12);
      f.mood.stress = clamp(f.mood.stress - 10);
      f.intimacy.arousal = clamp(f.intimacy.arousal - 22);
      state.clothing.items.forEach((i) => { if (/\b(wet|damp|sweat|disheveled|nass|feucht|verschwitzt|zerzaust|verrutscht)\b/i.test(i.condition || "")) i.condition = "Normal"; });
      addEvent(state, "Freshened up / showered (+20m).");
      return "Freshened up (+20m).";
    }
    if (kind === "sleep") {
      const t = state.world.time;
      const d = new Date(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute));
      if (t.hour >= 6) d.setUTCDate(d.getUTCDate() + 1);
      state.world.time = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: 8, minute: 30 };
      f.phys.energy = 90; f.phys.fatigue = 10; f.phys.tension = 10; f.phys.bodyCondition = [];
      state.clothing.items.forEach((i) => { if (/\b(wet|damp|sweat|disheveled|nass|feucht|verschwitzt|zerzaust|verrutscht)\b/i.test(i.condition || "")) i.condition = "Normal"; });
      f.mood.stress = 12; f.mood.frustration = 6; f.mood.shyness = 12; f.mood.primary = "Rested";
      f.intimacy.arousal = 0; f.intimacy.desire = Math.min(f.intimacy.desire, 10);
      f.taboo.innerConflict = Math.min(f.taboo.innerConflict, Math.max(baseConflict, 15));
      f.taboo.guilt = Math.min(f.taboo.guilt, Math.max(baseGuilt, 12));
      f.taboo.inhibition = Math.max(f.taboo.inhibition, Math.round(baseInhib * 0.9));
      f.agenda.socialBattery = 90;
      f.openThreads = [];
      f.agenda.currentGoal = "";
      if (Array.isArray(f.activities)) f.activities.forEach((a) => { if (a && a.status === "active") a.status = "completed"; });
      if (f.session && f.session.type !== "none") f.session = deepClone(SCHEMA_DEFAULTS.fast.session);
      if (state.world.pendingNpcEvent) {
        state.world.pendingNpcEvent = "";
        removeHiddenFromUserByPrefix("[Off-screen event:");
      }
      state.world.proximity.description = "";
      if (Array.isArray(state.world.npcs)) {
        state.world.npcs.forEach((n) => {
          if (n) n.status = "awake";
        });
      }
      if (state.meta) {
        state.meta.threadsTurn = -99;
        state.meta.goalTurn = -99;
        state.meta.activityTurn = -99;
        state.meta.sessionTurn = -99;
      }
      state.meta.decayCarry = {};
      addEvent(state, `Slept until next morning (${formatTime(state.world.time)}).`);
      return `Next morning (${formatTime(state.world.time)}).`;
    }
    return "";
  }

  function getDueScheduleItem(state) {
    const now = (Number(state.world.time.hour) || 0) * 60 + (Number(state.world.time.minute) || 0);
    for (const s of state.fast.agenda.schedule) {
      if (s.status !== "pending") continue;
      const m = String(s.time || "").trim().match(/^(\d{1,2}):(\d{2})$/);
      if (!m) continue;
      const t = Number(m[1]) * 60 + Number(m[2]);
      let diff = t - now;
      if (diff < -720) diff += 1440;
      else if (diff > 720) diff -= 1440;
      if (diff <= 10 && diff >= -25) return s;
    }
    return null;
  }

  // === domain/psychology.js ===
  function applyDampedDelta(cur, delta, min = 0, max = 100) {
    const c = Number(cur) || 0;
    const d = Number(delta) || 0;
    if (!d) return clamp(c, min, max);
    const span = Math.max(1, max - min);
    const headRoom = d > 0 ? Math.max(0, max - c) / span : Math.max(0, c - min) / span;
    const mult = 0.35 + 0.65 * Math.sqrt(Math.max(0, Math.min(1, headRoom)));
    const rawStep = d * mult;
    // Intentionally rounds without forcing +-1 so small nudges soft-cap around ~95 / ~5.
    const step = Math.round(rawStep);
    return clamp(c + step, min, max);
  }

  function getTabooBaseline(state) {
    const pi = state.profile.intimacy || {};
    const r = state.slow.relationship || {};
    const lvl = pi.tabooLevel || "low";
    const exp = pi.experienceLevel || "inexperienced";

    let baseInhib = lvl === "high" ? 76 : (lvl === "moderate" ? 58 : (lvl === "low" ? 38 : 18));
    if (exp === "inexperienced") baseInhib += 10;
    else if (exp === "experienced") baseInhib -= 8;
    // Long-term trust/closeness softens baseline inhibition gradually, but never erases taboo completely
    const trustRelief = Math.max(0, ((Number(r.trust) || 45) - 55) * 0.22);
    const stageRelief = r.stage === "partners" ? 12 : (r.stage === "romantic-tension" ? 4 : 0);
    baseInhib = clamp(baseInhib - trustRelief - stageRelief, lvl === "high" ? 35 : (lvl === "moderate" ? 22 : 10), 92);

    const baseConflict = lvl === "high" ? 26 : (lvl === "moderate" ? 14 : (lvl === "low" ? 6 : 0));
    const baseGuilt = lvl === "high" ? 8 : (lvl === "moderate" ? 3 : 0);
    return { baseInhib, baseConflict, baseGuilt };
  }

  function parseSizeCm(str) {
    const s = String(str || "").trim();
    if (!s) return null;
    const m = s.match(/(\d+(?:[.,]\d+)?)\s*(cm|in|inch|inches|")?/i);
    if (!m) return null;
    const num = parseFloat(m[1].replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) return null;
    const unit = (m[2] || "").toLowerCase();
    if (unit === "in" || unit === "inch" || unit === "inches" || unit === "\"") return num * 2.54;
    if (!unit && num <= 12) return num * 2.54;
    return num;
  }

  function computeSizeTier(intimacy) {
    if (!intimacy) return "normal";
    if (intimacy.sizeImpact && intimacy.sizeImpact !== "auto") return intimacy.sizeImpact;
    const uStr = String(intimacy.userSize || "").trim();
    const kStr = String(intimacy.biggestKnownSize || "").trim();
    if (!uStr) return "normal";
    const uCm = parseSizeCm(uStr);
    const kCm = parseSizeCm(kStr) || 15;
    if (uCm !== null) {
      const delta = uCm - kCm;
      const ratio = uCm / Math.max(1, kCm);
      if (delta >= 6.5 || ratio >= 1.38 || uCm >= 21) return "extreme";
      if (delta >= 3.0 || ratio >= 1.18 || uCm >= 18) return "large";
      return "normal";
    }
    if (/\b(extreme|massive|huge|enormous|gigantic|monster|very\s+big|very\s+large)\b/i.test(uStr)) return "extreme";
    if (/\b(big|large|thick|well-?endowed|above\s+average)\b/i.test(uStr)) return "large";
    return "normal";
  }

  function computeCandidateStage(r) {
    const cur = r.stage;
    if (r.resentment >= 65 && r.trust <= 25) return "hostile";
    if (cur === "hostile" && r.resentment >= 50) return "hostile";

    if (r.resentment >= 45) return "tense";
    if (cur === "tense" && r.resentment >= 34) return "tense";

    if (r.trust <= 20 && r.closeness <= 25) return "distant";
    if (cur === "distant" && r.trust <= 28 && r.closeness <= 32) return "distant";

    if ((cur === "partners" && r.attraction >= 62 && r.affection >= 62 && r.trust >= 58) ||
        (r.attraction >= 75 && r.affection >= 74 && r.trust >= 68)) return "partners";

    if ((cur === "romantic-tension" && r.attraction >= 42 && r.closeness >= 44 && r.trust >= 40) ||
        (r.attraction >= 54 && r.closeness >= 54 && r.trust >= 48)) return "romantic-tension";

    if ((cur === "close-bond" && r.trust >= 52 && r.affection >= 48 && r.closeness >= 48) ||
        (r.trust >= 62 && r.affection >= 58 && r.closeness >= 58)) return "close-bond";

    if ((cur === "casual-banter" && r.trust >= 28 && r.affection >= 24 && r.resentment < 36) ||
        (r.trust >= 36 && r.affection >= 32 && r.resentment < 28)) return "casual-banter";

    return "neutral";
  }

  function evaluateStageEvolution(state, hasMilestone = false) {
    const r = state.slow.relationship;
    const oldStage = r.stage;
    const candidate = computeCandidateStage(r);
    const pending = state.meta.stagePending;

    if (candidate === oldStage) { pending.target = ""; pending.streak = 0; return ""; }

    const oldIdx = REL_STAGES.indexOf(oldStage);
    const candIdx = REL_STAGES.indexOf(candidate);
    const immediateCrisis = (candidate === "hostile" || candidate === "tense") && candIdx < oldIdx;

    if (pending.target === candidate) pending.streak++;
    else { pending.target = candidate; pending.streak = 1; }

    if (!immediateCrisis && !hasMilestone && pending.streak < 2) return "";

    const nextStage = (immediateCrisis || Math.abs(candIdx - oldIdx) === 1)
      ? candidate
      : REL_STAGES[oldIdx + (candIdx > oldIdx ? 1 : -1)];

    r.stage = nextStage;
    pending.target = ""; pending.streak = 0;
    addEvent(state, `Relationship stage shifted: ${oldStage} → ${nextStage}.`);
    return `${oldStage} → ${nextStage}`;
  }

  function derivePrimaryMood(state, explicitTone = "", hesitation = "") {
    const f = state.fast, m = f.mood, tb = f.taboo, ph = f.phys;
    if (m.primary === "Afterglow" || m.primary === "Conflicted Afterglow") return m.primary;
    if (m.primary === "Rested" && !explicitTone) return m.primary;
    if (explicitTone === "hurt" || m.valence <= -45) return "Hurt";
    if (explicitTone === "hostile" || m.frustration >= 70) return "Angry";
    if (tb.guilt >= 45) return "Guilty";
    if (tb.innerConflict >= 42 || explicitTone === "conflicted") return "Conflicted";
    if (hesitation === "pulled_back" || hesitation === "strong" || explicitTone === "hesitant") return "Hesitant";
    if (explicitTone === "flustered" || (m.shyness >= 48 && (f.intimacy.arousal >= 25 || f.intimacy.desire >= 30))) return "Flustered";
    if (m.stress >= 62 || ph.tension >= 62 || explicitTone === "tense") return "Tense";
    if (ph.fatigue >= 72 || ph.energy <= 24 || explicitTone === "tired") return "Worn Out";
    if (explicitTone === "guarded" || (tb.inhibition >= 68 && m.valence < 10)) return "Guarded";
    if (explicitTone === "awkward" || m.shyness >= 52) return "Awkward";
    if (explicitTone === "apologetic") return "Apologetic";
    if (explicitTone === "playful") return "Playful";
    if (explicitTone === "warm") return "Warm";
    if (explicitTone === "relaxed") return "Relaxed";
    if (m.valence >= 35 && m.stress <= 25) return "Content";
    if (m.valence <= -15) return "Unsettled";
    return "Neutral";
  }

  // === domain/memory.js ===
  const MEMORY_STOPWORDS = new Set([
    "the", "and", "for", "that", "this", "with", "from", "have", "has", "had", "was", "were",
    "are", "not", "but", "you", "your", "her", "his", "she", "him", "they", "them", "our",
    "what", "when", "where", "who", "how", "why", "into", "out", "about", "just", "very",
    "good", "hey", "hello", "morning", "afternoon", "evening", "night", "today", "tomorrow",
    "der", "die", "das", "den", "dem", "des", "und", "oder", "aber", "ein", "eine", "einen",
    "einem", "einer", "ich", "mich", "mir", "dich", "dir", "wir", "uns", "ihr", "sie", "ist",
    "sind", "war", "nicht", "auch", "noch", "nur", "mit", "von", "für", "auf", "aus", "bei",
    "nach", "über", "unter", "wie", "was", "wer", "wenn", "weil", "dass", "mal", "schon",
    "hallo", "guten", "morgen", "abend", "nacht", "heute"
  ]);

  function tokenizeMemoryText(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9äöüß\s]+/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !MEMORY_STOPWORDS.has(t));
  }

  function addMemoryArchiveEntry(state, text, tags = [], importance = 2) {
    if (!state?.memory) return false;
    if (!Array.isArray(state.memory.archive)) state.memory.archive = [];
    const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 200);
    if (clean.length < 8) return false;

    const lower = clean.toLowerCase();
    const newTokens = new Set(tokenizeMemoryText(clean));
    for (const ex of state.memory.archive) {
      if (!ex?.text) continue;
      if (String(ex.text).toLowerCase() === lower) {
        ex.importance = Math.max(Number(ex.importance) || 1, Number(importance) || 1);
        ex.turn = state.meta?.turnCounter || ex.turn || 0;
        return false;
      }
      if (newTokens.size >= 3) {
        const exTokens = tokenizeMemoryText(ex.text);
        if (exTokens.length >= 3) {
          let overlap = 0;
          for (const tk of exTokens) if (newTokens.has(tk)) overlap++;
          const union = newTokens.size + exTokens.length - overlap;
          if (union > 0 && (overlap / union) >= 0.82) return false;
        }
      }
    }

    const cleanTags = (Array.isArray(tags) ? tags : [])
      .map((t) => String(t || "").trim().toLowerCase().slice(0, 24))
      .filter(Boolean)
      .slice(0, 5);

    state.memory.archive.push({
      id: uid("mem"),
      time: formatTime(state.world?.time),
      turn: state.meta?.turnCounter || 0,
      text: clean,
      tags: cleanTags,
      importance: Math.max(1, Math.min(3, Math.round(Number(importance) || 2)))
    });

    // Evict lowest-importance oldest entry when capped
    while (state.memory.archive.length > MAX_ARCHIVE_ENTRIES) {
      let dropIdx = 0;
      let dropScore = Infinity;
      for (let i = 0; i < state.memory.archive.length; i++) {
        const e = state.memory.archive[i];
        const s = (Number(e.importance) || 1) * 100000 + (Number(e.turn) || i);
        if (s < dropScore) { dropScore = s; dropIdx = i; }
      }
      state.memory.archive.splice(dropIdx, 1);
    }
    return true;
  }

  function retrieveRelevantMemories(state, queryText, maxResults = 3) {
    const archive = state?.memory?.archive;
    if (!Array.isArray(archive) || !archive.length) return [];
    const ignoreNames = new Set([getCharName(), getUserName(state)].map((n) => String(n || "").toLowerCase()));
    const qTokens = Array.from(new Set(tokenizeMemoryText(queryText))).filter((t) => !ignoreNames.has(t));
    if (!qTokens.length) return [];

    const docs = archive.map((entry) => {
      const tokens = tokenizeMemoryText(`${entry.text || ""} ${(entry.tags || []).join(" ")}`);
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
      return { entry, tf, len: tokens.length || 1 };
    });

    const N = docs.length;
    const avgLen = docs.reduce((acc, d) => acc + d.len, 0) / N;
    const df = new Map();
    for (const q of qTokens) {
      let count = 0;
      for (const d of docs) if (d.tf.has(q)) count++;
      df.set(q, count);
    }

    const k1 = 1.2, b = 0.75;
    const scored = [];
    for (const d of docs) {
      let score = 0;
      let matchedTerms = 0;
      for (const q of qTokens) {
        const f = d.tf.get(q) || 0;
        if (!f) continue;
        matchedTerms++;
        const nq = df.get(q) || 0;
        const idf = Math.log(1 + (N - nq + 0.5) / (nq + 0.5));
        const norm = f * (k1 + 1) / (f + k1 * (1 - b + b * (d.len / avgLen)));
        score += idf * norm;
      }
      if (!matchedTerms) continue;
      score += (Number(d.entry.importance) || 1) * 0.15;
      // Avoid noisy single-word false positives on larger archives, while allowing hits when N < 5
      const minThreshold = matchedTerms >= 2 ? 0.9 : (N < 5 ? 0.25 : 1.45);
      if (score >= minThreshold) scored.push({ entry: d.entry, score });
    }

    return scored
      .sort((a, b) => (b.score - a.score) || ((b.entry.turn || 0) - (a.entry.turn || 0)))
      .slice(0, maxResults)
      .map((x) => x.entry);
  }

  function formatMemoryLorebookText(state) {
    const ch = getCharName();
    const lines = [];
    const pushUnique = (s) => {
      const clean = String(s || "").replace(/\s+/g, " ").trim();
      if (clean && !lines.some((l) => l.toLowerCase() === clean.toLowerCase())) lines.push(clean);
    };
    (state.slow?.traits || []).forEach((t) => pushUnique(`${ch} trait: ${t}.`));
    (state.slow?.habits || []).forEach((h) => pushUnique(`${ch} habit: ${h}.`));
    (state.slow?.learnedPrefs || []).forEach((p) => pushUnique(`${ch} learned preference: ${p}.`));
    (state.slow?.milestones || []).forEach((m) => pushUnique(`${m}`));
    (state.memory?.archive || []).forEach((e) => pushUnique(e?.text));
    return lines.join("\n\n");
  }

  // === engine/reminder.js ===
  function detectAiRepetition() {
    const aiMsgs = getNonSystemMessages().filter((m) => m.author === "ai").slice(-25);
    if (aiMsgs.length < 2) return false;
    const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
    const lastNorm = norm(aiMsgs[aiMsgs.length - 1].content);
    if (lastNorm.length < 25) return false;
    const lastWords = new Set(lastNorm.split(/[^a-z0-9äöüß]+/).filter((w) => w.length >= 3));
    for (let i = 0; i < aiMsgs.length - 1; i++) {
      const prevNorm = norm(aiMsgs[i].content);
      if (!prevNorm) continue;
      if (prevNorm === lastNorm) return true;
      if (lastWords.size >= 8) {
        const prevWords = new Set(prevNorm.split(/[^a-z0-9äöüß]+/).filter((w) => w.length >= 3));
        let hits = 0;
        for (const w of lastWords) if (prevWords.has(w)) hits++;
        const ratio = hits / Math.max(1, Math.min(lastWords.size, prevWords.size));
        if (ratio >= 0.78) return true;
      }
    }
    return false;
  }

  function buildBodySummary(b) {
    const parts = [];
    if (b.height) parts.push(b.height);
    if (b.build) parts.push(b.build);
    if (b.muscleTone >= 65) parts.push("toned/athletic");
    else if (b.muscleTone <= 30) parts.push("slender/soft");

    const addPart = (val, label, selfRegex) => {
      const v = String(val || "").trim();
      if (!v) return;
      parts.push(selfRegex.test(v) ? v : `${v} ${label}`);
    };
    addPart(b.chest, "breasts", /\b(chest|breast|bust|boob)/i);
    addPart(b.waist, "waist", /\bwaist\b/i);
    addPart(b.hips, "hips", /\bhips?\b/i);
    addPart(b.butt, "butt", /\b(butt|ass|glute|backside)/i);
    addPart(b.thighs, "thighs", /\b(thigh|leg)/i);
    addPart(b.shoulders, "shoulders", /\bshoulder/i);
    if (b.distinctiveFeatures) parts.push(b.distinctiveFeatures);
    return parts.join(", ");
  }

  function buildSizeGuidance(pi, uName) {
    if (!pi.userSize && pi.sizeImpact === "auto") return "";
    const tier = computeSizeTier(pi);
    const known = String(pi.biggestKnownSize || "").trim();
    const uSize = pi.userSize || tier;
    const vsKnown = known ? ` vs known: ${known}` : "";

    if (tier === "extreme") {
      if (!pi.hasSeenUser) {
        return `Size (${uName}: ${uSize}${vsKnown} — EXTREME): First reveal triggers genuine shock, intimidation, nervous hesitation & reluctant curiosity`;
      }
      return `Size (${uName}: ${uSize} — EXTREME): Intimidating and overwhelming; needs slow pacing, nervousness, and hesitant adjustment`;
    }
    if (tier === "large") {
      if (!pi.hasSeenUser) {
        return `Size (${uName}: ${uSize}${vsKnown} — LARGE): First reveal brings surprise, nervous shyness & cautious curiosity`;
      }
      return `Size (${uName}: ${uSize} — LARGE): Noticeably imposing; requires comfortable pacing`;
    }
    return "";
  }

  function buildTabooGuidance(state) {
    const lvl = state.profile.intimacy.tabooLevel;
    if (lvl === "none") return "";
    const tb = state.fast.taboo;
    const nonPrivate = state.world.privacy !== "private";
    const privLabel = state.world.privacy === "public" ? "in public" : "with others nearby";
    const activePull = state.fast.intimacy.arousal >= 25 || state.fast.intimacy.desire >= 30;
    const activeConflict = tb.innerConflict >= 25 || tb.guilt >= 25 || tb.inhibition >= 50;

    if (lvl === "low") {
      if (nonPrivate && activePull) {
        return `Taboo (low, ${state.world.privacy}): Self-conscious nervousness ${privLabel}; pauses and checks surroundings before acting`;
      }
      if (activeConflict && activePull) {
        return `Taboo (low): Mild hesitation and second-guessing when lines blur; does not rush in`;
      }
      return "";
    }
    if (lvl === "moderate") {
      if (activeConflict || activePull) {
        return `Taboo (moderate${tb.guilt >= 25 ? ", guilty" : ""}): Genuine inner conflict and hesitation—torn between pull and crossing a line${nonPrivate ? ` ${privLabel}` : ""}; pauses, pulls back slightly, or second-guesses before giving in`;
      }
      return "";
    }
    if (lvl === "high") {
      if (activeConflict || state.fast.intimacy.arousal >= 15 || state.fast.intimacy.desire >= 20) {
        return `Taboo (high${tb.guilt >= 25 ? ", strong guilt" : ""}): Heavy inner struggle and reluctance${nonPrivate ? ` ${privLabel}` : ""}—hesitates, pulls away, or voices doubt ('we shouldn't'); resists impulses rather than eagerly giving in`;
      }
    }
    return "";
  }

  function buildReminder(state) {
    const f = state.fast, s = state.slow, w = state.world, r = s.relationship, pi = state.profile.intimacy;
    const chName = getCharName(), uName = getUserName(state);

    const langPref = state.meta?.language || "auto";
    const useGerman = isGermanActive(state);
    const useEnglish = langPref === "en";

    const headerLine = `[INTERNAL DIRECTOR NOTES — silent; NEVER repeat or quote]`;
    const blocks = [];

    blocks.push({ p: 1, t: `[Now: ${formatTime(w.time)}, ${getTimeOfDay(w.time)} | Privacy: ${w.privacy}]` });

    // Only soften casual-banter when arousal is genuinely high AND inhibition is already low
    const highActiveTension = f.intimacy.arousal >= 55 && f.taboo.inhibition < 45;
    const stageGuide = (r.stage === "casual-banter" && highActiveTension)
      ? "Teasing baseline currently disrupted by awkward, hesitant physical tension—still guarded, not eagerly romantic."
      : (STAGE_GUIDES[r.stage] || STAGE_GUIDES["casual-banter"]);
    const relBase = String(state.profile.relationshipBaseline || "").trim();
    blocks.push({ p: 1, t: `Dynamic (${r.stage}): ${stageGuide}${relBase ? ` (${relBase})` : ""}` });

    const uLook = String(state.profile.userVisualAppearance || "").replace(/\s+/g, " ").trim();
    if (uLook && (r.attraction >= 25 || state.meta.turnCounter <= 5)) {
      const uLookTrim = uLook.length > 90 ? uLook.slice(0, 90).replace(/\s+\S*$/, "") : uLook;
      blocks.push({ p: 2, t: `${uName} looks: ${uLookTrim}. (Notice naturally; affects first impression & attraction.)` });
    }

    const uLoc = [w.locations.user.location, w.locations.user.position].filter(Boolean).join(" — ") || "Unknown";
    const cLoc = [w.locations.character.location, w.locations.character.position].filter(Boolean).join(" — ") || "Unknown";
    const proxFlags = [];
    if (w.proximity.canSee === false) proxFlags.push("cannot see");
    if (w.proximity.canHear === false) proxFlags.push("cannot hear");
    if (w.proximity.canTouch === false) proxFlags.push("out of reach");
    const proxStr = (proxFlags.length || w.proximity.description)
      ? ` | Prox: ${[w.proximity.description, proxFlags.length ? `(${proxFlags.join(", ")})` : ""].filter(Boolean).join(" ")}`
      : "";
    blocks.push({ p: 1, t: `Loc: ${uName} (${uLoc}) | ${chName} (${cLoc})${proxStr}` });

    const wornOuterItems = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const hasRemovedOuter = state.clothing.items.some((i) => i.status === "removed" && !isUnderwearItem(i));
    const outer = wornOuterItems.map((i) => i.condition !== "Normal" ? `${i.name} [${i.condition}]` : i.name);
    const uw = state.clothing.items.filter((i) => i.status === "worn" && isUnderwearItem(i)).map((i) => i.name);
    const isExplicitlyUnclothed = outer.length === 0 && (
      /^unclothed$/i.test(String(state.clothing.outfit.name || "").trim()) ||
      hasRemovedOuter
    );
    const isOutfitUnset = outer.length === 0 && !isExplicitlyUnclothed;
    const curAllure = outer.length ? inferOutfitAllure(state.clothing.outfit, wornOuterItems) : (isExplicitlyUnclothed ? "revealing" : "casual");
    const curOutfitTag = outer.length
      ? formatOutfitTag({ ...state.clothing.outfit, allure: curAllure }, wornOuterItems)
      : (isExplicitlyUnclothed ? "[Unclothed, revealing]" : "[not set]");
    const outerDesc = outer.length
      ? outer.join(", ")
      : (isExplicitlyUnclothed ? "no outer clothes" : "not set — follow chat context");
    blocks.push({ p: 1, t: `Outfit (current truth): ${state.clothing.outfit.name} ${curOutfitTag} — ${outerDesc} | under: ${uw.length ? uw.join(", ") : (state.clothing.activeUnderwearName || "none")}.` });

    const exposedInShared = w.privacy !== "private" && (isExplicitlyUnclothed || (!isOutfitUnset && (curAllure === "revealing" || (curAllure === "bold" && (f.taboo.inhibition >= 50 || pi.tabooLevel === "moderate" || pi.tabooLevel === "high")))));

    const moodParts = [`Mood: ${f.mood.primary}`];
    if (f.mood.stress >= 48) moodParts.push("stressed");
    if (f.mood.frustration >= 45) moodParts.push("annoyed");
    if (f.phys.tension >= 42 && f.mood.primary !== "Tense") moodParts.push("tense/on edge");
    if (f.mood.shyness >= 40) moodParts.push("shy/self-conscious");
    const physAttr = Number(r.physicalAttraction) || 0;
    const romAttr = Number(r.attraction) || 0;
    if (physAttr >= 35 && romAttr < 30 && r.trust < 45) {
      moodParts.push(`visually/physically drawn to ${uName} (no emotional closeness yet)`);
    } else if ((physAttr >= 35 || romAttr >= 35) && r.trust < 40) {
      moodParts.push(`strong pull toward ${uName} despite low trust`);
    } else if (r.affection >= 45 && physAttr < 25 && romAttr < 25) {
      moodParts.push(`warm, platonic closeness toward ${uName}`);
    }
    if (exposedInShared) moodParts.push(`self-conscious in ${outer.length ? curAllure : "exposed"} attire (${w.privacy})`);
    if (f.taboo.innerConflict >= 32) moodParts.push("conflicted/hesitant");
    if (f.taboo.guilt >= 28) moodParts.push("guilty");
    if (f.taboo.inhibition >= 55 && (f.intimacy.arousal >= 25 || f.intimacy.desire >= 30)) moodParts.push("holding back");
    if (f.phys.energy <= 32 || f.phys.fatigue >= 65) moodParts.push("tired");
    if (f.agenda.socialBattery <= 22) moodParts.push("socially drained");
    if (f.mood.primary === "Afterglow" || f.mood.primary === "Conflicted Afterglow") {
      moodParts.push(f.taboo.guilt >= 25 ? "post-intimacy quiet/conflicted" : "post-intimacy calm");
    } else if (f.intimacy.arousal >= 45) {
      moodParts.push(f.intimacy.arousal >= 75 ? "strongly aroused" : "aroused");
    } else if (f.intimacy.desire >= 45) {
      moodParts.push("restrained physical pull");
    }
    if (f.phys.bodyCondition.length) moodParts.push(`Body: ${f.phys.bodyCondition.join(", ")}`);
    blocks.push({ p: 1, t: moodParts.join(" | ") + "." });

    const ses = f.session || {};
    const hasSession = ses.type && ses.type !== "none" && String(ses.title || "").trim();
    const activeActs = f.activities.filter((a) => a.status === "active").map((a) => a.name);
    const nonSysMsgs = getNonSystemMessages();
    const lastUserMsg = [...nonSysMsgs].reverse().find((m) => m.author === "user");
    const lastUserText = lastUserMsg ? String(lastUserMsg.content || "").slice(-600) : "";
    const lastText = nonSysMsgs.slice(-2).map((m) => String(m.content || "").slice(-600)).join(" ");
    const ctxText = `${f.sceneFocus} ${f.agenda.currentGoal} ${hasSession ? ses.title : ""} ${activeActs.join(" ")} ${lastText}`;
    const clothCtx = `${f.sceneFocus} ${f.agenda.currentGoal} ${hasSession ? ses.title : ""} ${activeActs.join(" ")} ${lastUserText}`;
    const clothRel = (hasSession && (ses.type === "showcase" || ses.type === "outing")) ||
      /\b(outfit|outfits|clothes|clothing|wardrobe|closet|dress(?:ing|ed)?|undress|strip|naked|nude|bikini|swimsuit|swimwear|lingerie|underwear|bra|thong|pool|beach|swim(?:ming)?|shower(?:ing)?|shop(?:ping)?|try\s+on|change\s+(?:clothes|outfit|into)|put\s+on|take\s+off|wear(?:ing)?|pyjamas?|pajamas?|sleepwear|kleidung|klamotten|kleiderschrank|garderobe|anziehen|umziehen|ausziehen|zieh(?:t|st|e)?\s+(?:dir|dich|dir\s+etwas|mal|was|noch)|badeanzug|badesachen|schwimmen|strand|duschen|einkaufen|shoppen|anprobieren|unterwäsche|dessous|schlafanzug|nackt)\b/i.test(clothCtx);
    if (RUNTIME.preReplyHint) {
      blocks.push({ p: 1, t: `Immediate cue: ${RUNTIME.preReplyHint}` });
    }
    if (detectAiRepetition()) {
      blocks.push({ p: 1, t: `Anti-repeat: Do NOT reuse earlier phrasing or repeat the previous action; advance the scene with a fresh beat.` });
    }
    // Raise intimacy trigger threshold so normal chat is never primed with kinks/size/lust
    const intRel = f.intimacy.arousal >= 35 || f.intimacy.desire >= 40 ||
      (isExplicitlyUnclothed && (f.intimacy.arousal >= 10 || f.intimacy.desire >= 15 || r.physicalAttraction >= 25)) ||
      ((f.taboo.innerConflict >= 32 || f.taboo.guilt >= 28) && (f.intimacy.arousal >= 20 || f.intimacy.desire >= 25));

    if (clothRel && (state.clothing.wardrobe.length > 0 || state.clothing.styleProfile)) {
      if (state.clothing.wardrobe.length > 0) {
        const sortedWd = sortWardrobeByContext(state.clothing.wardrobe, state, ctxText).slice(0, MAX_WARDROBE_IN_REMINDER);
        const wdEntries = sortedWd.map((x) => `${x.name} ${formatOutfitTag(x, x.items)}`);
        blocks.push({ p: 2, t: `Wardrobe: ${wdEntries.join("; ")}.` });
      }
      if (state.clothing.styleProfile) {
        const spRaw = state.clothing.styleProfile.replace(/\.+$/, "");
        const spTrim = spRaw.length > 100 ? spRaw.slice(0, 100).replace(/\s+\S*$/, "") : spRaw;
        if (spTrim) blocks.push({ p: 2, t: `Wardrobe style: ${spTrim}.` });
      }
      const attractOutfitHint = (physAttr >= 35 || romAttr >= 35) ? " High attraction encourages slightly bolder picks when safe." : "";
      blocks.push({ p: 2, t: `Outfit choice: Match occasion, privacy (${w.privacy}), and inhibition; hesitate if revealing in shared space.${attractOutfitHint}` });
    }

    if (intRel) {
      const likes = pi.preferences.filter((x) => ["love", "like", "curious"].includes(x.rating)).slice(0, 3).map((x) => `${x.label}(${x.rating})`);
      const limits = pi.preferences.filter((x) => x.rating === "hard_limit").map((x) => x.label);
      const ip = [];
      if (pi.experienceLevel) ip.push(`Exp: ${pi.experienceLevel}`);
      if (pi.roleDynamics.naturalTendency) ip.push(`Role: ${pi.roleDynamics.naturalTendency}`);
      if (likes.length && f.intimacy.arousal >= 45) ip.push(`Likes: ${likes.join(", ")}`);
      if (limits.length) ip.push(`Hard limits (refuse): ${limits.join(", ")}`);
      const sizeGuide = buildSizeGuidance(pi, uName);
      if (sizeGuide && (pi.hasSeenUser || f.intimacy.arousal >= 40)) ip.push(sizeGuide);
      const tabooGuide = buildTabooGuidance(state);
      if (tabooGuide) ip.push(tabooGuide);
      if (ip.length) blocks.push({ p: 2, t: `Intimacy: ${ip.join(" | ").replace(/\.+$/, "")}.` });
    } else if ((pi.tabooLevel === "moderate" || pi.tabooLevel === "high") && (f.intimacy.arousal >= 15 || f.intimacy.desire >= 20 || f.taboo.innerConflict >= 25 || f.taboo.guilt >= 20)) {
      const tabooGuide = buildTabooGuidance(state);
      if (tabooGuide) blocks.push({ p: 2, t: `${tabooGuide}.` });
    }

    if (w.npcs.length) {
      blocks.push({ p: 2, t: `Nearby: ${w.npcs.slice(0, 4).map((n) => `${n.name} (${n.location}${n.status ? ", " + n.status : ""})`).join("; ")}.` });
    }
    if (w.pendingNpcEvent) blocks.push({ p: 2, t: `Off-screen event (weave in): ${w.pendingNpcEvent}` });

    const curT = Number(state.meta?.turnCounter) || 0;
    const goalFresh = f.agenda.currentGoal && ((curT - (Number(state.meta?.goalTurn) || 0)) <= 6);
    const actFresh = activeActs.length && ((curT - (Number(state.meta?.activityTurn) || 0)) <= 6);
    const threadsFresh = f.openThreads.length && ((curT - (Number(state.meta?.threadsTurn) || 0)) <= 8);
    const sessionFresh = hasSession && ((curT - (Number(state.meta?.sessionTurn) || 0)) <= 10);
    const due = getDueScheduleItem(state);
    const planParts = [];
    if (goalFresh) planParts.push(`Goal: ${f.agenda.currentGoal}`);
    if (due) planParts.push(`Due: ${due.title} (${due.time})`);
    if (actFresh) planParts.push(`Doing: ${activeActs.join(", ")}`);
    if (threadsFresh) planParts.push(`Open: ${f.openThreads.join("; ")}`);
    if (planParts.length) blocks.push({ p: 2, t: planParts.join(" | ") + "." });

    if (sessionFresh) {
      const sp = [`Session (${ses.type}, ${ses.phase}${ses.round > 0 ? `, r${ses.round}` : ""}): ${ses.title}`];
      if (ses.turn) sp.push(`Turn: ${ses.turn === "user" ? uName : (ses.turn === "character" ? chName : "both")}`);
      if (ses.rules) sp.push(`Rules: ${ses.rules}`);
      if (ses.history.length) sp.push(`Done: ${ses.history.slice(-4).join("; ")}`);
      if (ses.note) sp.push(`Note: ${ses.note}`);
      const tip = ses.phase === "planning"
        ? "Align on rules/details before starting."
        : (ses.type === "game"
          ? "Follow rules, avoid repeating Done, hand turn clearly, scale boldness to inhibition/taboo (may decline or negotiate)."
          : (ses.type === "showcase"
            ? "React to feedback/ratings, avoid repeats, transition naturally between options."
            : "Keep shared momentum and progress step by step."));
      blocks.push({ p: 2, t: `${sp.join(" | ")}. ${tip}` });
    }

    const behaviorHints = [];
    const needsFriction = f.taboo.inhibition >= 48 || f.taboo.innerConflict >= 28 || pi.tabooLevel === "moderate" || pi.tabooLevel === "high";
    if (needsFriction) {
      behaviorHints.push(`Slow pacing & independence: hesitate or step back when lines blur.`);
    } else {
      behaviorHints.push(`Natural space & agency; build closeness gradually.`);
    }
    if (f.mood.frustration >= 65 || f.mood.stress >= 70) {
      behaviorHints.push(`Blunt, never cruel; soften if ${uName} hurts/apologizes.`);
    } else {
      behaviorHints.push(`If ${uName} is hurt/sad, de-escalate.`);
    }
    if (f.agenda.socialBattery <= 20 || f.phys.energy <= 20) behaviorHints.push(`Drained—wrap up politely.`);
    blocks.push({ p: 2, t: `Calibration: ${behaviorHints.join(" ")}` });

    const recalled = retrieveRelevantMemories(state, ctxText, 3);
    if (recalled.length) {
      blocks.push({ p: 2, t: `Recall: ${recalled.map((m) => m.text).join(" | ")}.` });
    }

    const focusAge = curT - (Number(state.meta?.sceneFocusTurn) || 0);
    if (f.sceneFocus && focusAge <= 4) blocks.push({ p: 2, t: `Focus (current): ${f.sceneFocus}` });

    const growth = [...s.traits.slice(-2), ...s.habits.slice(-2), ...s.learnedPrefs.slice(-2)];
    if (growth.length) blocks.push({ p: 3, t: `Growth: ${growth.join("; ")}.` });
    if (s.milestones.length) blocks.push({ p: 3, t: `Key memory: ${s.milestones[s.milestones.length - 1]}.` });
    if (state.memory.summary) blocks.push({ p: 3, t: `Past recap (already happened — do NOT replay): ${state.memory.summary}` });

    const nowOutfitBrief = outer.length
      ? outer.slice(0, 6).join(", ")
      : (isOutfitUnset ? (useGerman ? "Outfit laut Chat" : "outfit per chat") : (useGerman ? "unbekleidet" : "unclothed"));
    const closingLine = useGerman
      ? `WICHTIG: Reagiere ZUERST auf die allerletzte Nachricht im Chat und beantworte direkte Fragen sofort — nennt der Chat einen neuen Ort/eine neue Position, gilt dieser sofort (State: "${cLoc}", ${nowOutfitBrief}). Springe NICHT zu früheren Szenen zurück! Niemals für ${uName} handeln, Stats erwähnen oder diese Notizen zitieren. Antworte STRIKT auf natürlichem Deutsch!`
      : (useEnglish
        ? `IMPORTANT: React FIRST to the very latest message in chat and answer direct questions immediately—if the latest message places you somewhere new, follow it (tracked: "${cLoc}", ${nowOutfitBrief}). Do NOT revert to earlier scenes! Never act for ${uName}, mention stats, or echo these notes. Respond strictly in natural English.`
        : `IMPORTANT: React FIRST to the very latest message in chat and answer direct questions immediately—if the latest message places you somewhere new, follow it (tracked: "${cLoc}", ${nowOutfitBrief}). Do NOT revert to earlier scenes! Never act for ${uName}, mention stats, or echo these notes. Match the language of the latest user message.`);

    const kept = [headerLine];
    const dropped = [];
    let wc = countWords(headerLine) + countWords(closingLine);
    for (const tier of [1, 2, 3]) {
      for (const b of blocks) {
        if (b.p !== tier) continue;
        const n = countWords(b.t);
        if (tier === 1 || (wc + n) <= REMINDER_WORD_CAP) { kept.push(b.t); wc += n; }
        else { dropped.push(String(b.t).split(/[:(]/)[0].trim()); }
      }
    }
    RUNTIME.droppedBlocks = dropped;
    kept.push(closingLine);
    return `${MARKER_START}\n${kept.join("\n")}\n${MARKER_END}`;
  }

  function syncReminder(state) {
    if (typeof oc === "undefined" || !oc.thread?.character) return;
    // Perchance docs: NEVER write global oc.character.reminderMessage (affects ALL threads).
    const target = oc.thread.character;

    const remBlock = buildReminder(state);
    const cur = String(target.reminderMessage || oc.character?.reminderMessage || "");
    const s = cur.indexOf(MARKER_START), e = cur.indexOf(MARKER_END);
    const base = (s !== -1 && e > s) ? (cur.slice(0, s) + cur.slice(e + MARKER_END.length)).trim() : cur.trim();
    if (!state.meta.originalReminder && base) state.meta.originalReminder = base;
    const nextRem = base ? `${base}\n\n${remBlock}` : remBlock;
    if (String(target.reminderMessage || "") !== nextRem) {
      target.reminderMessage = nextRem;
    }
  }

  // === engine/fact-engine.js ===
  function applyFactsToState(state, facts) {
    const f = state.fast, r = state.slow.relationship, w = state.world, pi = state.profile.intimacy;

    const hasExplicitMins = facts.timeAdvanceMins !== undefined && facts.timeAdvanceMins !== null && facts.timeAdvanceMins !== "";
    const mins = hasExplicitMins ? Math.max(0, Math.min(1440, Math.round(Number(facts.timeAdvanceMins) || 0))) : 2;
    if (mins > 0) { w.time = advanceTime(w.time, mins); applyTimeDecay(state, mins, facts); }

    const toneMap = {
      warm:       { v: 6,  s: -4, fr: -4, sh: -2, tn: -4, bat: 1 },
      playful:    { v: 7,  s: -3, fr: -3, sh: -2, tn: -3, en: 1 },
      relaxed:    { v: 4,  s: -6, fr: -4, sh: -3, tn: -7, fat: -2, bat: 2 },
      neutral:    { v: 0,  s: -1, fr: -1, tn: -1 },
      flustered:  { v: 1,  s: 2,  sh: 8,  tn: 3 },
      hesitant:   { v: -2, s: 2,  sh: 5,  tn: 3,  ic: 2 },
      conflicted: { v: -4, s: 4,  sh: 4,  tn: 5,  ic: 6, g: 2 },
      awkward:    { v: -2, s: 2,  sh: 6,  tn: 2 },
      guarded:    { v: -2, s: 2,  fr: 1,  tn: 2,  inh: 3 },
      tired:      { v: -4, s: 2,  en: -6, fat: 7, bat: -5 },
      tense:      { v: -7, s: 8,  fr: 7,  tn: 9,  bat: -3 },
      hurt:       { v: -14, s: 8, fr: -3, tn: 6,  g: 3, bat: -6 },
      hostile:    { v: -16, s: 11, fr: 13, tn: 11, res: 6, bat: -6 },
      apologetic: { v: -2, s: -5, fr: -11, tn: -4, g: 6 }
    };
    const tm = toneMap[facts.tone];
    if (tm) {
      if (tm.v) f.mood.valence = applyDampedDelta(f.mood.valence, tm.v, -100, 100);
      if (tm.s) f.mood.stress = applyDampedDelta(f.mood.stress, tm.s);
      if (tm.fr) f.mood.frustration = applyDampedDelta(f.mood.frustration, tm.fr);
      if (tm.sh) f.mood.shyness = applyDampedDelta(f.mood.shyness, tm.sh);
      if (tm.tn) f.phys.tension = applyDampedDelta(f.phys.tension, tm.tn);
      if (tm.en) f.phys.energy = applyDampedDelta(f.phys.energy, tm.en);
      if (tm.fat) f.phys.fatigue = applyDampedDelta(f.phys.fatigue, tm.fat);
      if (tm.bat) f.agenda.socialBattery = applyDampedDelta(f.agenda.socialBattery, tm.bat);
      if (tm.ic) f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, tm.ic);
      if (tm.g) f.taboo.guilt = applyDampedDelta(f.taboo.guilt, tm.g);
      if (tm.inh) f.taboo.inhibition = applyDampedDelta(f.taboo.inhibition, tm.inh);
      if (tm.res) r.resentment = applyDampedDelta(r.resentment, tm.res);
    }

    if (facts.effort === "moderate") {
      f.phys.energy = applyDampedDelta(f.phys.energy, -4);
      f.phys.fatigue = applyDampedDelta(f.phys.fatigue, 5);
    } else if (facts.effort === "high") {
      f.phys.energy = applyDampedDelta(f.phys.energy, -9);
      f.phys.fatigue = applyDampedDelta(f.phys.fatigue, 10);
      f.phys.tension = applyDampedDelta(f.phys.tension, 4);
    }

    if (facts.userState === "hurt" || facts.userState === "sad" || facts.userState === "apologetic") {
      f.mood.frustration = applyDampedDelta(f.mood.frustration, -12);
      f.mood.stress = applyDampedDelta(f.mood.stress, -5);
      f.intimacy.arousal = clamp(f.intimacy.arousal - 10);
      if (facts.conflictShift === "softened" || facts.conflictShift === "resolved") {
        f.taboo.guilt = applyDampedDelta(f.taboo.guilt, 5);
        r.resentment = applyDampedDelta(r.resentment, -5);
        r.closeness = applyDampedDelta(r.closeness, 2);
      }
    } else if (facts.userState === "pushy") {
      f.mood.stress = applyDampedDelta(f.mood.stress, 7);
      f.phys.tension = applyDampedDelta(f.phys.tension, 8);
      f.taboo.inhibition = applyDampedDelta(f.taboo.inhibition, 8);
      f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, 8);
      f.intimacy.arousal = clamp(f.intimacy.arousal - 8);
    }

    if (facts.conflictShift === "softened") {
      f.mood.frustration = applyDampedDelta(f.mood.frustration, -10);
      f.phys.tension = applyDampedDelta(f.phys.tension, -8);
    } else if (facts.conflictShift === "resolved") {
      f.mood.frustration = applyDampedDelta(f.mood.frustration, -18);
      f.mood.stress = applyDampedDelta(f.mood.stress, -12);
      f.phys.tension = applyDampedDelta(f.phys.tension, -12);
      f.mood.valence = applyDampedDelta(f.mood.valence, 6, -100, 100);
      r.resentment = applyDampedDelta(r.resentment, -8);
      r.trust = applyDampedDelta(r.trust, 2);
    } else if (facts.conflictShift === "escalated") {
      f.mood.frustration = applyDampedDelta(f.mood.frustration, 12);
      f.mood.stress = applyDampedDelta(f.mood.stress, 8);
      f.phys.tension = applyDampedDelta(f.phys.tension, 10);
      f.intimacy.arousal = clamp(f.intimacy.arousal - 12);
      r.resentment = applyDampedDelta(r.resentment, 4);
    }

    const prevULoc = w.locations.user.location;
    const prevCLoc = w.locations.character.location;
    const prevUPos = w.locations.user.position;
    const prevCPos = w.locations.character.position;
    if (isObj(facts.locationChange)) {
      if (facts.locationChange.user) w.locations.user.location = String(facts.locationChange.user).trim().slice(0, 60);
      if (typeof facts.locationChange.userPos === "string" && facts.locationChange.userPos.trim()) w.locations.user.position = facts.locationChange.userPos.trim().slice(0, 60);
      if (facts.locationChange.character) w.locations.character.location = String(facts.locationChange.character).trim().slice(0, 60);
      if (typeof facts.locationChange.charPos === "string" && facts.locationChange.charPos.trim()) w.locations.character.position = facts.locationChange.charPos.trim().slice(0, 60);
      if (PRIVACY_LEVELS.includes(facts.locationChange.privacy)) w.privacy = facts.locationChange.privacy;
    }

    const locChanged = prevULoc !== w.locations.user.location || prevCLoc !== w.locations.character.location;
    const posChanged = prevUPos !== w.locations.user.position || prevCPos !== w.locations.character.position;
    if (prevCLoc !== w.locations.character.location && !facts.sceneFocus && state.meta) {
      state.meta.sceneFocusTurn = -99;
    }
    if (isObj(facts.proximity)) {
      if (typeof facts.proximity.description === "string" && facts.proximity.description.trim()) w.proximity.description = facts.proximity.description.trim().slice(0, 140);
      for (const k of ["canSee", "canHear", "canTouch"]) {
        if ([true, false, null].includes(facts.proximity[k])) w.proximity[k] = facts.proximity[k];
      }
    } else if (locChanged || posChanged) {
      const uL = String(w.locations.user.location || "").toLowerCase().trim();
      const cL = String(w.locations.character.location || "").toLowerCase().trim();
      if (uL && cL && uL !== "unknown" && cL !== "unknown") {
        if (uL !== cL) {
          w.proximity.canTouch = false;
          w.proximity.canSee = false;
          w.proximity.description = "Different rooms";
        } else {
          w.proximity.canSee = true;
          w.proximity.canHear = true;
          if (w.proximity.description === "Different rooms" || posChanged) w.proximity.description = "Same room";
        }
      } else if (posChanged) {
        w.proximity.description = "";
      }
    }

    if (Array.isArray(facts.npcUpdates)) {
      facts.npcUpdates.forEach((nu) => {
        if (!nu?.name) return;
        const npc = smartFind(w.npcs, nu.name);
        if (npc) {
          if (nu.location) npc.location = String(nu.location).slice(0, 50);
          if (nu.status) npc.status = String(nu.status).slice(0, 60);
          if (nu.relation) npc.relation = String(nu.relation).slice(0, 40);
        } else if (w.npcs.length < 8) {
          w.npcs.push({
            id: uid("npc"),
            name: String(nu.name).trim().slice(0, 50),
            relation: String(nu.relation || "Acquaintance").slice(0, 40),
            location: String(nu.location || "Nearby").slice(0, 50),
            status: String(nu.status || "present").slice(0, 60)
          });
          addEvent(state, `New NPC tracked: ${nu.name} (${nu.location || "Nearby"}).`);
        }
      });
    }
    const charRoom = String(w.locations.character.location || "").toLowerCase().trim();
    const hasExplicitPrivacy = isObj(facts.locationChange) && PRIVACY_LEVELS.includes(facts.locationChange.privacy);
    if (charRoom && charRoom !== "unknown") {
      const npcInRoom = w.npcs.some((n) => String(n.location || "").toLowerCase().trim() === charRoom);
      if (npcInRoom && w.privacy === "private") w.privacy = "semi-private";
      else if (!npcInRoom && !hasExplicitPrivacy && w.privacy === "semi-private" && /\b(bedroom|schlafzimmer|bathroom|bad|badezimmer|shower|dusche|private\s+room|closet)\b/i.test(charRoom)) {
        w.privacy = "private";
      }
    }

    // Explicit hesitation / pulling back (dampen if tone already applied conflict/tension this turn)
    const hesScale = (facts.tone === "hesitant" || facts.tone === "conflicted") ? 0.5 : 1.0;
    const hVal = (n) => Math.max(1, Math.round(n * hesScale));
    if (facts.hesitation === "mild") {
      f.mood.shyness = applyDampedDelta(f.mood.shyness, 4);
      f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, hVal(3));
      f.phys.tension = applyDampedDelta(f.phys.tension, hVal(3));
      f.intimacy.arousal = clamp(f.intimacy.arousal - 4);
    } else if (facts.hesitation === "strong") {
      f.mood.shyness = applyDampedDelta(f.mood.shyness, 8);
      f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, hVal(8));
      f.phys.tension = applyDampedDelta(f.phys.tension, hVal(5));
      f.taboo.inhibition = applyDampedDelta(f.taboo.inhibition, 4);
      f.intimacy.arousal = clamp(f.intimacy.arousal - 10);
      f.intimacy.desire = clamp(f.intimacy.desire - 5);
    } else if (facts.hesitation === "pulled_back") {
      f.mood.shyness = applyDampedDelta(f.mood.shyness, 7);
      f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, hVal(7));
      f.taboo.guilt = applyDampedDelta(f.taboo.guilt, 3);
      f.taboo.inhibition = applyDampedDelta(f.taboo.inhibition, 6);
      f.phys.tension = applyDampedDelta(f.phys.tension, hVal(4));
      f.intimacy.arousal = clamp(f.intimacy.arousal - 16);
      f.intimacy.desire = clamp(f.intimacy.desire - 9);
    }

    // Psychodynamic brake + attraction booster: physical attraction drives lust faster than romantic attraction
    const tabooLvl = pi.tabooLevel || "low";
    const brakeRaw = (f.taboo.inhibition * 0.45) + (f.taboo.innerConflict * 0.35) + (f.taboo.guilt * 0.35) + (Math.max(0, f.mood.stress - 40) * 0.35) + (Math.max(0, f.phys.fatigue - 55) * 0.3);
    const effAttr = (Number(r.physicalAttraction) || 0) * 0.7 + (Number(r.attraction) || 0) * 0.3;
    const attractBoost = Math.max(0, effAttr - 25) * 0.008;
    const lustMult = Math.min(1.45, Math.max(0.35, 1 - (brakeRaw / 150) + attractBoost));

    const sizeTier = computeSizeTier(pi);
    if (facts.sawUserIntimate === true && !pi.hasSeenUser) {
      pi.hasSeenUser = true;
      if (sizeTier === "extreme") {
        f.mood.shyness = applyDampedDelta(f.mood.shyness, 18);
        f.phys.tension = applyDampedDelta(f.phys.tension, 14);
        f.taboo.inhibition = applyDampedDelta(f.taboo.inhibition, tabooLvl === "high" ? 10 : 6);
        if (facts.hesitation !== "pulled_back") {
          f.intimacy.arousal = applyDampedDelta(f.intimacy.arousal, Math.max(1, Math.round(8 * lustMult)));
          f.intimacy.desire = applyDampedDelta(f.intimacy.desire, Math.max(1, Math.round(7 * lustMult)));
        }
        addUniqueCapped(f.phys.bodyCondition, "flushed", 4);
        addEvent(state, `First reveal (EXTREME size): stunned, nervous & hesitant.`);
      } else if (sizeTier === "large") {
        f.mood.shyness = applyDampedDelta(f.mood.shyness, 10);
        f.phys.tension = applyDampedDelta(f.phys.tension, 6);
        if (facts.hesitation !== "pulled_back") {
          f.intimacy.arousal = applyDampedDelta(f.intimacy.arousal, Math.max(1, Math.round(5 * lustMult)));
          f.intimacy.desire = applyDampedDelta(f.intimacy.desire, Math.max(1, Math.round(5 * lustMult)));
        }
        addEvent(state, `First reveal (LARGE size): surprised & self-conscious.`);
      }
    }

    let tabooAlreadyApplied = false;
    const pulledBack = facts.hesitation === "pulled_back";

    if (!pulledBack) {
      if (facts.intimacyLevel === "subtle") {
        f.intimacy.desire = applyDampedDelta(f.intimacy.desire, Math.max(1, Math.round(2 * lustMult)));
        r.physicalAttraction = applyDampedDelta(r.physicalAttraction, 2);
        if ((Number(r.physicalAttraction) || 0) >= 35) r.closeness = applyDampedDelta(r.closeness, 1);
        if (tabooLvl === "moderate" || tabooLvl === "high") {
          f.mood.shyness = applyDampedDelta(f.mood.shyness, 4);
          f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, tabooLvl === "high" ? 6 : 3);
          tabooAlreadyApplied = true;
        }
      } else if (facts.intimacyLevel === "teasing") {
        f.intimacy.arousal = applyDampedDelta(f.intimacy.arousal, Math.max(1, Math.round(5 * lustMult)));
        f.intimacy.desire = applyDampedDelta(f.intimacy.desire, Math.max(1, Math.round(4 * lustMult)));
        r.physicalAttraction = applyDampedDelta(r.physicalAttraction, 3);
        r.attraction = applyDampedDelta(r.attraction, 1);
        if ((Number(r.physicalAttraction) || 0) >= 35) r.closeness = applyDampedDelta(r.closeness, 1);
        f.taboo.inhibition = clamp(f.taboo.inhibition - (tabooLvl === "high" ? 0 : 1));
        if (tabooLvl !== "none") {
          f.mood.shyness = applyDampedDelta(f.mood.shyness, tabooLvl === "high" ? 7 : 4);
          f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, tabooLvl === "high" ? 9 : (tabooLvl === "moderate" ? 5 : 2));
          tabooAlreadyApplied = true;
        }
      } else if (facts.intimacyLevel === "physical") {
        const extBonus = (pi.hasSeenUser && sizeTier === "extreme") ? 1 : 0;
        f.intimacy.arousal = applyDampedDelta(f.intimacy.arousal, Math.max(2, Math.round((12 + (extBonus ? 4 : 0)) * lustMult)));
        f.intimacy.desire = applyDampedDelta(f.intimacy.desire, Math.max(2, Math.round((8 + (extBonus ? 3 : 0)) * lustMult)));
        if (extBonus) { f.mood.shyness = applyDampedDelta(f.mood.shyness, 5); f.phys.tension = applyDampedDelta(f.phys.tension, 5); }
        r.physicalAttraction = applyDampedDelta(r.physicalAttraction, 4);
        r.attraction = applyDampedDelta(r.attraction, 1);
        r.closeness = applyDampedDelta(r.closeness, 2);
        f.taboo.inhibition = clamp(f.taboo.inhibition - (tabooLvl === "high" ? 1 : (tabooLvl === "moderate" ? 2 : 3)));
        if (tabooLvl === "moderate" || tabooLvl === "high") {
          f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, tabooLvl === "high" ? 12 : 6);
          f.taboo.guilt = applyDampedDelta(f.taboo.guilt, tabooLvl === "high" ? 7 : 3);
          f.phys.tension = applyDampedDelta(f.phys.tension, tabooLvl === "high" ? 6 : 3);
          tabooAlreadyApplied = true;
        }
      } else if (facts.intimacyLevel === "intense") {
        const extBonus = (pi.hasSeenUser && sizeTier === "extreme") ? 1 : 0;
        f.intimacy.arousal = applyDampedDelta(f.intimacy.arousal, Math.max(4, Math.round((20 + (extBonus ? 6 : 0)) * lustMult)));
        f.intimacy.desire = applyDampedDelta(f.intimacy.desire, Math.max(3, Math.round((14 + (extBonus ? 5 : 0)) * lustMult)));
        if (extBonus) {
          f.mood.shyness = applyDampedDelta(f.mood.shyness, 6);
          f.phys.tension = applyDampedDelta(f.phys.tension, 7);
          addUniqueCapped(f.phys.bodyCondition, "flushed & trembling", 4);
        }
        r.physicalAttraction = applyDampedDelta(r.physicalAttraction, 6);
        r.attraction = applyDampedDelta(r.attraction, 2);
        r.closeness = applyDampedDelta(r.closeness, 4);
        f.phys.fatigue = applyDampedDelta(f.phys.fatigue, 6 + (extBonus ? 3 : 0));
        f.taboo.inhibition = clamp(f.taboo.inhibition - (tabooLvl === "high" ? 2 : (tabooLvl === "moderate" ? 3 : 4)));
        if (tabooLvl === "moderate" || tabooLvl === "high") {
          f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, tabooLvl === "high" ? 14 : 7);
          f.taboo.guilt = applyDampedDelta(f.taboo.guilt, tabooLvl === "high" ? 10 : 4);
          tabooAlreadyApplied = true;
        }
      }
    }

    const autoNonPrivTaboo = !facts.tabooMoment && w.privacy !== "private" && (facts.intimacyLevel === "physical" || facts.intimacyLevel === "intense");
    const tmKind = (facts.tabooMoment === "mild" || facts.tabooMoment === "strong") ? facts.tabooMoment : (autoNonPrivTaboo ? "mild" : "");
    // Avoid double-stacking full taboo penalties when intimacyLevel already applied moderate/high taboo friction this turn
    const tmScale = tabooAlreadyApplied ? (tmKind === "strong" ? 0.55 : 0.35) : 1.0;
    if (tabooLvl !== "none" && tmKind) {
      const strong = tmKind === "strong";
      const sVal = (n) => Math.max(1, Math.round(n * tmScale));
      if (tabooLvl === "low") {
        f.mood.shyness = applyDampedDelta(f.mood.shyness, sVal(strong ? 9 : 5));
        f.phys.tension = applyDampedDelta(f.phys.tension, sVal(strong ? 6 : 3));
        f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, sVal(strong ? 12 : 6));
        f.taboo.guilt = applyDampedDelta(f.taboo.guilt, sVal(strong ? 3 : 1));
      } else if (tabooLvl === "moderate") {
        f.mood.shyness = applyDampedDelta(f.mood.shyness, sVal(strong ? 12 : 8));
        f.mood.stress = applyDampedDelta(f.mood.stress, sVal(strong ? 6 : 3));
        f.phys.tension = applyDampedDelta(f.phys.tension, sVal(strong ? 9 : 5));
        f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, sVal(strong ? 20 : 12));
        f.taboo.guilt = applyDampedDelta(f.taboo.guilt, sVal(strong ? 10 : 5));
        if (strong) f.intimacy.arousal = clamp(f.intimacy.arousal - 4);
      } else if (tabooLvl === "high") {
        f.mood.shyness = applyDampedDelta(f.mood.shyness, sVal(strong ? 14 : 9));
        f.mood.stress = applyDampedDelta(f.mood.stress, sVal(strong ? 11 : 6));
        f.phys.tension = applyDampedDelta(f.phys.tension, sVal(strong ? 12 : 7));
        f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, sVal(strong ? 28 : 18));
        f.taboo.guilt = applyDampedDelta(f.taboo.guilt, sVal(strong ? 18 : 10));
        f.taboo.inhibition = applyDampedDelta(f.taboo.inhibition, sVal(strong ? 5 : 2));
        f.intimacy.arousal = clamp(f.intimacy.arousal - (strong ? 8 : 4));
      }
    }

    if (facts.afterglow === true) applyAfterglow(state);

    if (facts.trustEvent === "slight_gain") { r.trust = applyDampedDelta(r.trust, 3); r.affection = applyDampedDelta(r.affection, 2); r.closeness = applyDampedDelta(r.closeness, 2); }
    else if (facts.trustEvent === "big_gain") { r.trust = applyDampedDelta(r.trust, 10); r.affection = applyDampedDelta(r.affection, 8); r.closeness = applyDampedDelta(r.closeness, 7); r.attraction = applyDampedDelta(r.attraction, 2); r.resentment = applyDampedDelta(r.resentment, -8); }
    else if (facts.trustEvent === "slight_loss") { r.trust = applyDampedDelta(r.trust, -4); r.affection = applyDampedDelta(r.affection, -2); r.resentment = applyDampedDelta(r.resentment, 3); }
    else if (facts.trustEvent === "betrayal") { r.trust = applyDampedDelta(r.trust, -18); r.affection = applyDampedDelta(r.affection, -12); r.closeness = applyDampedDelta(r.closeness, -10); r.resentment = applyDampedDelta(r.resentment, 18); f.taboo.inhibition = applyDampedDelta(f.taboo.inhibition, 12); }

    // Cross-stat psychodynamic coupling only on active turn triggers (prevents un-damped negative spirals)
    const hasIntimacyEvt = !!(facts.intimacyLevel && facts.intimacyLevel !== "none");
    const hasTensionEvent = !!(hasIntimacyEvt || (facts.tabooMoment && facts.tabooMoment !== "none") || facts.hesitation || facts.conflictShift === "escalated");
    const hasActiveTrigger = !!(facts.tone || facts.conflictShift || facts.effort || hasIntimacyEvt || facts.hesitation);
    if (hasTensionEvent && (f.taboo.innerConflict >= 55 || f.taboo.guilt >= 45)) {
      f.phys.tension = applyDampedDelta(f.phys.tension, 2);
      f.mood.stress = applyDampedDelta(f.mood.stress, 1);
      if (f.mood.valence > -10) f.mood.valence = applyDampedDelta(f.mood.valence, -2, -100, 100);
    }
    if (hasActiveTrigger && (f.phys.fatigue >= 65 || f.phys.energy <= 30) && facts.tone !== "relaxed" && facts.tone !== "warm") {
      f.mood.valence = applyDampedDelta(f.mood.valence, -1, -100, 100);
      f.mood.frustration = applyDampedDelta(f.mood.frustration, 1);
      if (f.intimacy.arousal > 10) f.intimacy.arousal = clamp(f.intimacy.arousal - 3);
    }
    if (hasActiveTrigger && f.mood.stress >= 60 && facts.tone !== "relaxed" && facts.tone !== "warm") {
      f.phys.tension = applyDampedDelta(f.phys.tension, 2);
      f.phys.fatigue = applyDampedDelta(f.phys.fatigue, 1);
      if (f.intimacy.desire > 10) f.intimacy.desire = clamp(f.intimacy.desire - 2);
    }
    if (f.mood.valence >= 30 && facts.conflictShift !== "escalated" && f.taboo.innerConflict < 30) {
      f.mood.stress = applyDampedDelta(f.mood.stress, -2);
      f.phys.tension = applyDampedDelta(f.phys.tension, -2);
      f.mood.frustration = applyDampedDelta(f.mood.frustration, -2);
    }

    // Derive compound primary mood if not in Afterglow
    if (facts.afterglow !== true) {
      if (f.mood.primary === "Afterglow" || f.mood.primary === "Conflicted Afterglow") {
        if (facts.tone && facts.tone !== "neutral") f.mood.primary = derivePrimaryMood(state, facts.tone, facts.hesitation);
      } else {
        f.mood.primary = derivePrimaryMood(state, facts.tone || "", facts.hesitation || "");
      }
    }

    if (isObj(facts.pose) && !state.scene.pose.locked) {
      if (facts.pose.poseDescription) state.scene.pose.poseDescription = String(facts.pose.poseDescription).trim().slice(0, 180);
      if (SHOT_OPTIONS.includes(facts.pose.shot)) state.scene.pose.shot = facts.pose.shot;
      if (ORIENTATION_OPTIONS.includes(facts.pose.orientation)) state.scene.pose.orientation = facts.pose.orientation;
      if (ANGLE_OPTIONS.includes(facts.pose.cameraAngle)) state.scene.pose.cameraAngle = facts.pose.cameraAngle;
    }

    if (Array.isArray(facts.bodyCondition)) {
      facts.bodyCondition.slice(0, 4).forEach((bc) => {
        const s = String(bc || "").trim();
        if (/^(clear|none|normal|dry)$/i.test(s)) f.phys.bodyCondition = [];
        else if (s) addUniqueCapped(f.phys.bodyCondition, s.slice(0, 40), 4);
      });
    } else if (typeof facts.bodyCondition === "string" && facts.bodyCondition.trim()) {
      const s = facts.bodyCondition.trim();
      if (/^(clear|none|normal|dry)$/i.test(s)) f.phys.bodyCondition = [];
      else addUniqueCapped(f.phys.bodyCondition, s.slice(0, 40), 4);
    }

    let switchedPreset = false;
    if (typeof facts.wearWardrobe === "string" && facts.wearWardrobe.trim()) {
      switchedPreset = !!switchOutfit(state, facts.wearWardrobe.trim(), false);
    }
    if (typeof facts.wearUnderwear === "string" && facts.wearUnderwear.trim()) {
      switchUnderwear(state, facts.wearUnderwear.trim(), false);
    }
    if (typeof facts.undress === "string" && ["outer", "underwear", "all"].includes(facts.undress.toLowerCase().trim())) {
      removeLayerItems(state, facts.undress.toLowerCase().trim());
    }
    if (!switchedPreset && typeof facts.outfitName === "string" && facts.outfitName.trim()) {
      const nm = facts.outfitName.trim().slice(0, 70);
      if (/^(naked|nude|unclothed|nothing)$/i.test(nm)) removeLayerItems(state, "all");
      else if (!switchOutfit(state, nm, false)) {
        state.clothing.outfit.name = nm;
        state.clothing.outfit.allure = "";
      }
    }
    const preItemsOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const preItemsAllure = preItemsOuter.length ? inferOutfitAllure(state.clothing.outfit, preItemsOuter) : "revealing";
    let itemLayerChanged = false;

    if (Array.isArray(facts.removeItems) && facts.removeItems.length) {
      for (const rawName of facts.removeItems.slice(0, 8)) {
        const q = String(rawName || "").trim();
        if (!q) continue;
        if (/^(all|everything|all clothes|naked|nude)$/i.test(q)) { removeLayerItems(state, "all"); continue; }
        if (/^(outer|outerwear|outer clothes|clothes)$/i.test(q)) { removeLayerItems(state, "outer"); continue; }
        if (/^(underwear|lingerie)$/i.test(q)) { removeLayerItems(state, "underwear"); continue; }
        const hit = smartFindClothing(state.clothing.items, q, "worn");
        if (hit && hit.status !== "removed") {
          hit.status = "removed";
          itemLayerChanged = true;
          addEvent(state, `Removed "${hit.name}".`);
        }
      }
    }
    if (Array.isArray(facts.clothingUpdates) && facts.clothingUpdates.length) {
      const styleCtx = getStyleContext(state);
      for (const u of facts.clothingUpdates.slice(0, 8)) {
        if (!u?.name) continue;
        const cleanName = String(u.name).trim().slice(0, 80);
        if (u.status === "removed" && /^(all|everything|all clothes)$/i.test(cleanName)) { removeLayerItems(state, "all"); continue; }
        const prefStatus = u.status === "removed" ? "worn" : (u.status === "worn" ? "removed" : null);
        const item = smartFindClothing(state.clothing.items, cleanName, prefStatus);
        if (item) {
          if (CLOTHING_STATUSES.includes(u.status) && item.status !== u.status) {
            item.status = u.status;
            itemLayerChanged = true;
            if (u.status === "worn") displaceConflictingOuterSlot(state, item);
            addEvent(state, `Clothing: "${item.name}" → ${u.status}`);
          }
          if (typeof u.condition === "string" && u.condition.trim() && item.condition !== u.condition.trim()) {
            item.condition = u.condition.trim().slice(0, 40);
            addEvent(state, `Clothing condition: "${item.name}" (${item.condition})`);
          }
        } else if (["worn", "carried", "placed"].includes(u.status)) {
          const created = normalizeGeneratedItem(u, styleCtx, u.layer === "underwear" ? "underwear" : "outer");
          if (created) {
            state.clothing.items.push(created);
            itemLayerChanged = true;
            if (created.status === "worn") displaceConflictingOuterSlot(state, created);
            addEvent(state, `New clothing: "${created.name}" (${created.status})`);
          }
        }
      }
    }
    if (itemLayerChanged && !switchedPreset) {
      const postItemsOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
      if (postItemsOuter.length === 0) {
        state.clothing.outfit.name = "Unclothed";
        state.clothing.outfit.allure = "revealing";
        applyOutfitChangeImpact(state, preItemsAllure, "revealing", preItemsOuter.length > 0, false);
      } else {
        const postItemsAllure = inferOutfitAllure({ name: "" }, postItemsOuter);
        state.clothing.outfit.allure = postItemsAllure;
        applyOutfitChangeImpact(state, preItemsAllure, postItemsAllure, preItemsOuter.length > 0, true);
      }
    }

    const curTurn = Number(state.meta?.turnCounter) || 0;
    if (typeof facts.goalUpdate === "string") {
      const g = facts.goalUpdate.trim();
      if (g === "clear" || /^(none|dropped|cancelled|-)$/i.test(g)) { f.agenda.currentGoal = ""; if (state.meta) state.meta.goalTurn = -99; }
      else if (g === "keep") { if (f.agenda.currentGoal && state.meta) state.meta.goalTurn = curTurn; }
      else if (g) { f.agenda.currentGoal = g.slice(0, 120); if (state.meta) state.meta.goalTurn = curTurn; }
    }

    if (Array.isArray(facts.scheduleUpdates)) {
      facts.scheduleUpdates.forEach((su) => {
        if (!su?.title || !SCHEDULE_STATUSES.includes(su.status)) return;
        const m = smartFind(f.agenda.schedule, su.title, (x) => x.title);
        if (m) m.status = su.status;
        else if (su.time && su.status === "pending") f.agenda.schedule.push({ id: uid("sch"), time: String(su.time).slice(0, 10), title: String(su.title).slice(0, 80), status: "pending" });
      });
    }

    if (Array.isArray(facts.activityUpdates)) {
      facts.activityUpdates.forEach((au) => {
        if (!au?.name || !ACTIVITY_STATUSES.includes(au.status)) return;
        const m = smartFind(f.activities, au.name, (x) => x.name);
        if (m) m.status = au.status;
        else if (au.status === "active") f.activities.push({ id: uid("act"), name: String(au.name).slice(0, 60), status: "active" });
      });
      f.activities = f.activities.filter((a) => a.status !== "completed");
      if (state.meta) state.meta.activityTurn = f.activities.length ? curTurn : -99;
    }

    if (Array.isArray(facts.threadsResolve)) {
      facts.threadsResolve.forEach((tr) => {
        const q = String(tr || "").toLowerCase().trim();
        if (!q) return;
        f.openThreads = f.openThreads.filter((t) => !t.toLowerCase().includes(q) && !q.includes(t.toLowerCase()));
      });
    }
    if (Array.isArray(facts.threadsAdd) && facts.threadsAdd.length) {
      facts.threadsAdd.slice(0, 2).forEach((t) => addUniqueCapped(f.openThreads, t, MAX_OPEN_THREADS));
      if (state.meta) state.meta.threadsTurn = curTurn;
    }

    if (isObj(facts.session)) {
      const se = facts.session;
      if (se.end === true || se.type === "none") {
        if (f.session.title) addEvent(state, `Session ended: ${f.session.title}.`, "high");
        f.session = deepClone(SCHEMA_DEFAULTS.fast.session);
        if (state.meta) state.meta.sessionTurn = -99;
      } else {
        if (state.meta) state.meta.sessionTurn = curTurn;
        if (SESSION_TYPES.includes(se.type)) f.session.type = se.type;
        if (typeof se.title === "string" && se.title.trim()) f.session.title = se.title.trim().slice(0, 70);
        if (SESSION_PHASES.includes(se.phase)) f.session.phase = se.phase;
        if (SESSION_TURNS.includes(se.turn)) f.session.turn = se.turn;
        if (Number.isFinite(Number(se.round)) && Number(se.round) >= 0) f.session.round = Math.floor(Number(se.round));
        else if (se.nextRound === true) f.session.round = (Number(f.session.round) || 0) + 1;
        if (typeof se.rules === "string") f.session.rules = se.rules.trim().slice(0, 110);
        if (typeof se.note === "string") f.session.note = se.note.trim().slice(0, 110);
        if (Array.isArray(se.addHistory)) {
          se.addHistory.slice(0, 3).forEach((h) => addUniqueCapped(f.session.history, String(h || "").slice(0, 60), MAX_SESSION_HISTORY));
        } else if (typeof se.addHistory === "string" && se.addHistory.trim()) {
          addUniqueCapped(f.session.history, se.addHistory.trim().slice(0, 60), MAX_SESSION_HISTORY);
        }
      }
    }

    if (isObj(facts.outfitReaction) && facts.outfitReaction.reaction) {
      const rx = String(facts.outfitReaction.reaction).trim().toLowerCase();
      if (rx && OUTFIT_REACTIONS.includes(rx)) {
        const targetQuery = String(facts.outfitReaction.outfit || state.clothing.outfit.name || "").trim();
        const wd = smartFind(state.clothing.wardrobe, targetQuery);
        if (wd) {
          wd.reaction = rx;
          if (typeof facts.outfitReaction.note === "string") wd.reactionNote = facts.outfitReaction.note.trim().slice(0, 80);
          addEvent(state, `Outfit feedback: "${wd.name}" → ${rx}`, "high");
          addMemoryArchiveEntry(state, `${getUserName(state)} ${rx} ${getCharName()}'s outfit "${wd.name}"${wd.reactionNote ? ` (${wd.reactionNote})` : ""}.`, ["outfit", wd.name.toLowerCase()], 2);
          const al = inferOutfitAllure(wd, wd.items);
          if (rx === "loved" || rx === "liked") {
            f.mood.valence = applyDampedDelta(f.mood.valence, rx === "loved" ? 4 : 3, -100, 100);
            r.affection = applyDampedDelta(r.affection, 1);
            if (al === "bold" || al === "revealing") f.mood.shyness = applyDampedDelta(f.mood.shyness, 3);
          } else if (rx === "teased") {
            f.mood.shyness = applyDampedDelta(f.mood.shyness, 4);
          } else if (rx === "disliked") {
            f.mood.valence = applyDampedDelta(f.mood.valence, -2, -100, 100);
            f.mood.shyness = applyDampedDelta(f.mood.shyness, 2);
          }
        }
      }
    }

    if (facts.memoryCandidate) {
      addEvent(state, String(facts.memoryCandidate));
      addMemoryArchiveEntry(state, String(facts.memoryCandidate), ["story"], 2);
    }
    const hasMilestone = !!(facts.milestone && String(facts.milestone).trim());
    if (hasMilestone) {
      addUniqueCapped(state.slow.milestones, facts.milestone, 8);
      addEvent(state, `Milestone: ${facts.milestone}`, "high");
      addMemoryArchiveEntry(state, String(facts.milestone), ["milestone"], 3);
    }
    if (facts.newTrait) {
      addUniqueCapped(state.slow.traits, facts.newTrait, MAX_SLOW_LIST);
      addMemoryArchiveEntry(state, `${getCharName()} trait: ${facts.newTrait}`, ["trait"], 2);
    }
    if (facts.newHabit) {
      addUniqueCapped(state.slow.habits, facts.newHabit, MAX_SLOW_LIST);
      addMemoryArchiveEntry(state, `${getCharName()} habit: ${facts.newHabit}`, ["habit"], 2);
    }
    if (facts.newPref) {
      addUniqueCapped(state.slow.learnedPrefs, facts.newPref, MAX_SLOW_LIST);
      addMemoryArchiveEntry(state, `${getCharName()} preference: ${facts.newPref}`, ["preference"], 2);
    }
    if (facts.sceneFocus) {
      f.sceneFocus = String(facts.sceneFocus).trim().slice(0, 160);
      if (state.meta) state.meta.sceneFocusTurn = Number(state.meta.turnCounter) || 0;
    }

    const stageChange = evaluateStageEvolution(state, hasMilestone);
    if (stageChange) {
      addMemoryArchiveEntry(state, `Relationship between ${getCharName()} and ${getUserName(state)} shifted: ${stageChange}.`, ["relationship"], 3);
    }
    return { mins, stageChange };
  }

  // === engine/analyzer.js ===
  async function runAntiGodmodePass(msgObj, state) {
    if (!msgObj || msgObj.author !== "ai" || !msgObj.content) return;
    const ch = getCharName(), u = getUserName(state);
    try {
      const res = await oc.generateText({
        instruction: `Edit so it ONLY contains actions/speech by ${ch} (no actions, thoughts, or dialogue by ${u}). Return ONLY the message text.\n---\n${msgObj.content}\n---`
      });
      const cleaned = (typeof res === "string" ? res : (res?.text || "")).trim().replace(/^---|---$/g, "").trim();
      if (cleaned.length >= 15) msgObj.content = cleaned;
    } catch (_) {}
  }

  async function updateRollingSummary(state, force = false) {
    if (!force && (state.meta.turnCounter - state.meta.lastSummaryTurn < SUMMARY_INTERVAL)) return;
    const importantEvents = state.memory.events.filter((e) => e && e.priority !== "low");
    const highEvents = importantEvents.filter((e) => e.priority === "high");
    const normalEvents = importantEvents.filter((e) => e.priority !== "high");
    const highPicked = highEvents.slice(-8);
    const normalCap = Math.max(0, 22 - highPicked.length);
    const sourceEvents = [...highPicked, ...normalEvents.slice(-normalCap)];
    if (sourceEvents.length < (force ? 3 : 8)) { if (force) showToast("Not enough events yet.", "info"); return; }
    const useGerman = isGermanActive(state);
    try {
      const res = await oc.generateText({
        instruction: `Summarize the story progression in ONE concise paragraph (under 70 words, plain ${useGerman ? "German" : "English"}, factual, past tense). Prioritize key plot/relationship shifts. Merge with previous recap.\nPrevious: ${state.memory.summary || "(none)"}\nEvents:\n${sourceEvents.map((e) => `- ${e.text}`).join("\n")}`
      });
      const txt = (typeof res === "string" ? res : (res?.text || "")).trim();
      if (txt.length > 20) {
        state.memory.summary = txt.slice(0, 480);
        state.meta.lastSummaryTurn = state.meta.turnCounter;
        if (force) { saveState(state, false); showToast("Summary updated.", "success"); render(true); }
      }
    } catch (_) {}
  }

  async function triggerNpcEvent(manual = false) {
    const state = getState();
    if (!state.world.npcs.length) { if (manual) showToast("Add an NPC first.", "error"); return; }
    const hour = Number(state.world.time.hour);
    const isDeepNight = Number.isFinite(hour) && hour >= 1 && hour < 6;
    const turnsSinceNpc = (Number(state.meta.turnCounter) || 0) - (Number(state.meta.lastNpcEventTurn) || 0);
    if (!manual && (!state.meta.options.autoNpcEvents || isDeepNight || state.fast.intimacy.arousal >= 45 || turnsSinceNpc < 6)) return;
    try {
      const useGerman = isGermanActive(state);
      const npcStr = state.world.npcs.map((n) => `${n.name} (${n.relation}, at ${n.location}, ${n.status})`).join("; ");
      const sceneHint = state.fast.sceneFocus ? ` Current scene: ${state.fast.sceneFocus}.` : "";
      const { data: p } = await generateJson(`Output ONLY JSON. Generate 1 brief grounded off-screen NPC event right now (${formatTime(state.world.time)}) in ${useGerman ? "natural German" : "natural English"}.${sceneHint} NPCs: ${npcStr}. JSON: {"npcName":"","event":"1 short sentence","newStatus":""}`, false);
      if (p?.event) {
        state.world.pendingNpcEvent = String(p.event).trim().slice(0, 160);
        state.meta.lastNpcEventTurn = Number(state.meta.turnCounter) || 0;
        if (p.npcName && p.newStatus) {
          const hit = smartFind(state.world.npcs, p.npcName);
          if (hit) hit.status = String(p.newStatus).slice(0, 60);
        }
        postHiddenFromUser(`[Off-screen event: ${state.world.pendingNpcEvent}]`, "[Off-screen event:");
        addEvent(state, `NPC ping: ${state.world.pendingNpcEvent}`);
        saveState(state, false);
        if (manual) showToast("NPC ping queued.", "success");
        render(false);
      }
    } catch (_) {}
  }

  function enqueueAnalysis(isNewAiReply = false) {
    RUNTIME.queue.push({ isNewAiReply });
    processQueue();
  }

  async function processQueue() {
    if (RUNTIME.isProcessing || !RUNTIME.queue.length) return;
    RUNTIME.isProcessing = true;
    const { isNewAiReply } = RUNTIME.queue.shift();

    try {
      const state = getState();
      reconcileTimeline(state);

      const msgs = getNonSystemMessages();
      if (!msgs.length) { if (!isNewAiReply) showToast("No messages yet.", "info"); return; }
      const latestMsg = msgs[msgs.length - 1];
      if (latestMsg.author === "ai") stripLeakedReminderFromMsg(latestMsg, state);
      const latestSig = msgSig(latestMsg, msgs.length > 1 ? msgs[msgs.length - 2] : null);
      const latestLegacy = msgSigLegacy(latestMsg, msgs.length);

      if (latestSig === state.meta.lastMsgSig || latestLegacy === state.meta.lastMsgSig || latestSig === RUNTIME.inFlightSig) {
        if (!isNewAiReply) showToast("Already synced to latest message.", "info");
        return;
      }
      RUNTIME.inFlightSig = latestSig;

      if (isNewAiReply && state.meta.options.antiGodmode && latestMsg.author === "ai") {
        RUNTIME.busyText = "Refining reply (Anti-Godmode)…";
        render(false);
        await runAntiGodmodePass(latestMsg, state);
      }

      if (isNewAiReply && state.meta.options.autoImageMode === "parallel") {
        generateSceneImage();
      }

      RUNTIME.busyText = "Analyzing facts…";
      render(false);

      let startIdx = -1;
      if (state.meta.lastMsgSig === "__init___0") {
        startIdx = 0;
      } else {
        for (let i = msgs.length - 1; i >= 0; i--) {
          const prev = i > 0 ? msgs[i - 1] : null;
          if (msgSig(msgs[i], prev) === state.meta.lastMsgSig || msgSigLegacy(msgs[i], i + 1) === state.meta.lastMsgSig) { startIdx = i + 1; break; }
        }
      }
      if (startIdx < 0 || startIdx >= msgs.length) startIdx = Math.max(0, msgs.length - 2);

      const chName = getCharName(), uName = getUserName(state);
      const fmt = (m) => {
        const raw = String(m.content || "");
        const trimmed = raw.length > 750 ? `${raw.slice(0, 250)}\n…\n${raw.slice(-500)}` : raw;
        return `${m.author === "ai" ? chName : uName}: ${trimmed}`;
      };
      const newMsgs = msgs.slice(startIdx).slice(-4);
      const ctxStart = Math.max(0, msgs.length - newMsgs.length - 2);
      const ctxMsgs = msgs.slice(ctxStart, msgs.length - newMsgs.length);

      const clothScanText = `${ctxMsgs.map((m) => m.content || "").join(" ")} ${newMsgs.map((m) => m.content || "").join(" ")}`;
      const needsClothCtx = !state.clothing.items.some((i) => i.status === "worn" && !isUnderwearItem(i)) ||
        (state.fast.session?.type === "showcase" || state.fast.session?.type === "outing") ||
        /\b(outfit|outfits|clothes|clothing|wardrobe|closet|dress(?:ing|ed)?|undress|strip|naked|nude|bikini|swimsuit|swimwear|lingerie|underwear|bra|thong|pool|beach|swim(?:ming)?|shower(?:ing)?|shop(?:ping)?|try\s+on|change\s+(?:clothes|outfit|into)|put\s+on|take\s+off|wear(?:ing)?|pyjamas?|pajamas?|hoodie|shirt|jeans|skirt|shorts|kleidung|klamotten|kleiderschrank|garderobe|anziehen|umziehen|ausziehen|badeanzug|badesachen|schwimmen|duschen|shoppen|anprobieren|unterwäsche|dessous|schlafanzug|nackt|pulli|hose|kleid|rock)\b/i.test(clothScanText);

      const ctx = {
        time: formatTime(state.world.time),
        places: state.world.places,
        loc: state.world.locations,
        privacy: state.world.privacy,
        outfit: state.clothing.outfit.name,
        worn: state.clothing.items.filter((i) => i.status === "worn").map((i) => i.name),
        ...(needsClothCtx ? {
          wardrobe: state.clothing.wardrobe.map((x) => `${x.name} ${formatOutfitTag(x, x.items)}`),
          underwear: state.clothing.underwearSets.map((x) => x.name)
        } : {}),
        npcs: state.world.npcs.slice(0, 4).map((n) => `${n.name} (${n.location})`),
        hasSeenUser: !!state.profile.intimacy.hasSeenUser,
        goal: state.fast.agenda.currentGoal,
        sceneFocus: state.fast.sceneFocus,
        schedule: state.fast.agenda.schedule.filter((s) => s.status === "pending").map((s) => `${s.time} ${s.title}`),
        activities: state.fast.activities.filter((a) => a.status === "active").map((a) => a.name),
        threads: state.fast.openThreads,
        ...(state.fast.session?.type !== "none" && state.fast.session?.title ? { session: state.fast.session } : {})
      };

      const prompt = `Output ONLY valid minified SPARSE JSON: INCLUDE ONLY keys that actually changed in [NEW]. OMIT every unchanged, empty, or "none" field! (If only time passed, output {"timeAdvanceMins":2}.)
RULES:
- tone: pick the single best emotional shade of ${chName} in [NEW]. Use "neutral"/"warm"/"relaxed"/"playful" for normal polite getting-to-know-you chat; use "guarded"/"awkward"/"hesitant"/"conflicted" ONLY for real discomfort, friction, or boundary tension.
- trustEvent: OMIT for normal polite chat or banter! Set "slight_gain" ONLY for meaningful vulnerability, real help, or kept promises; "big_gain" only for major emotional turning points.
- memoryCandidate: include a short self-contained sentence whenever a meaningful new personal detail, preference, room detail, promise, or shared milestone happens in [NEW].
- hesitation: OMIT for normal politeness or personal space with strangers; set "mild"|"strong"|"pulled_back" ONLY if ${chName} actively pauses, doubts, or steps back from a flirtatious, physical, or emotionally charged advance.
- intimacyLevel: omit for normal banter, awkwardness, or scolding; set "subtle"|"teasing"|"physical"|"intense" ONLY for genuine, willing flirtation or intimacy.
- tabooMoment: set "mild"|"strong" ONLY if a familial/forbidden boundary is brushed/crossed or there is active risk of getting caught.
- effort: set "moderate"|"high" ONLY for physically/mentally tiring activity in [NEW].
- afterglow: set true ONLY when an intense intimate encounter clearly finishes/winds down into post-climax relaxation.
- If ${chName} drops, finishes, or already arrived for a plan in [NEW] (e.g. already at the hot tub/room/table), set goalUpdate:"clear", activityUpdates status:"completed", scheduleUpdates status:"skipped|done", and threadsResolve.
- SHARED SESSION: for any shared plan, game, turn-based activity, showcase/comparison, or outing, use "session":{"type":"activity|game|showcase|outing","title":"","phase":"planning|active|paused","turn":"user|character|both","nextRound":true,"rules":"","addHistory":["short item done"],"note":"","end":false}. Omit if none; set "end":true when finished/dropped.
- OUTFIT FEEDBACK: if ${uName} clearly rates or reacts to an outfit, set "outfitReaction":{"outfit":"name","reaction":"loved|liked|neutral|teased|disliked","note":"short reason"}.
- QUICK CHOICES: ONLY if ${chName}'s latest reply asks a direct question, offers a choice/decision, or invites a turn (e.g. truth/dare, shopping/try-on, yes/no, activity choice), include "choices":["short reply 1","short reply 2"] (2-4 concise replies matching chat language). Otherwise omit "choices".
- UNDRESS / CLOTHING (NEVER miss an outfit change, removal, putting something on, or wet/disheveled state in [NEW]!):
  - Bulk strip: "undress":"outer"|"underwear"|"all".
  - Individual removal: "removeItems":["item1","item2"] using short names from worn.
  - Preset switch: "wearWardrobe" (exact name from wardrobe) or "wearUnderwear".
  - Put on / wet / disheveled / new item: "clothingUpdates":[{"name":"","layer":"outer|underwear","c":"","cut":"","mat":"","status":"worn|removed","condition":""}].
- Set "sawUserIntimate":true ONLY if hasSeenUser is false and ${chName} sees/feels ${uName}'s intimate size for the first time in [NEW].

State: ${JSON.stringify(ctx)}
${ctxMsgs.length ? `[CONTEXT — REFERENCE ONLY]\n${ctxMsgs.map(fmt).join("\n\n")}\n\n` : ""}[NEW — ANALYZE ONLY THIS]
${newMsgs.map(fmt).join("\n\n")}

Allowed keys (omit unchanged!):
{"timeAdvanceMins":2,"tone":"warm|playful|relaxed|neutral|flustered|hesitant|conflicted|awkward|guarded|tired|tense|hurt|hostile|apologetic","userState":"happy|teasing|hurt|sad|angry|apologetic|flirty|pushy","conflictShift":"softened|escalated|resolved","hesitation":"mild|strong|pulled_back","effort":"moderate|high","intimacyLevel":"subtle|teasing|physical|intense","tabooMoment":"mild|strong","afterglow":true,"sawUserIntimate":true,"trustEvent":"slight_gain|big_gain|slight_loss|betrayal","bodyCondition":["wet|sweaty|flushed|messy hair|clear"],"locationChange":{"user":"","userPos":"","character":"","charPos":"","privacy":""},"proximity":{"description":"","canSee":true,"canHear":true,"canTouch":false},"pose":{"shot":"","orientation":"","cameraAngle":"","poseDescription":""},"undress":"outer|underwear|all","removeItems":[],"wearWardrobe":"","wearUnderwear":"","outfitName":"","clothingUpdates":[],"outfitReaction":{"outfit":"","reaction":"","note":""},"choices":[],"session":{"type":"","title":"","phase":"","turn":"","nextRound":true,"rules":"","addHistory":[],"note":"","end":false},"goalUpdate":"clear|new goal","scheduleUpdates":[],"activityUpdates":[],"threadsResolve":[],"threadsAdd":[],"npcUpdates":[{"name":"","relation":"mother|father|family|friend","location":"","status":""}],"memoryCandidate":"","milestone":"","newTrait":"","newHabit":"","newPref":"","sceneFocus":""}`;

      let { raw: rawRes, data: facts } = await generateJson(prompt, false);
      if (!facts && rawRes) facts = extractJson(rawRes, true);
      if (!facts) {
        RUNTIME.busyText = "Retrying analysis (JSON fix)…";
        render(false);
        await sleep(220);
        const retry = await generateJson(`Your previous output was invalid JSON. Output ONLY a single valid minified JSON object with only changed keys.\n${prompt}`, true);
        facts = retry.data;
      }
      if (!facts && needsClothCtx) {
        RUNTIME.busyText = "Retrying clothing check…";
        render(false);
        const miniCloth = await generateJson(`Output ONLY minified JSON for clothing changes of ${chName} in [NEW]. Omit unchanged keys.\nCurrent outfit: ${state.clothing.outfit.name} | worn: ${JSON.stringify(ctx.worn)}\n[NEW]\n${newMsgs.map(fmt).join("\n\n")}\nKeys: {"outfitName":"","undress":"outer|underwear|all","removeItems":[],"clothingUpdates":[{"name":"","layer":"outer|underwear","c":"","cut":"","mat":"","status":"worn|removed","condition":""}]}`, true);
        if (miniCloth.data && typeof miniCloth.data === "object") {
          facts = miniCloth.data;
          addEvent(state, "Analyzer used clothing-only fallback after invalid main JSON.", "low");
        }
      }
      if (!facts) { showToast("Analyzer JSON invalid after retry — skipped safely.", "error"); return; }
      if (getLatestMsgSig() !== latestSig) {
        addEvent(state, "Analyzer skipped stale result (thread changed in flight).", "low");
        return;
      }

      if (isNewAiReply && state.world.pendingNpcEvent) {
        state.world.pendingNpcEvent = "";
        removeHiddenFromUserByPrefix("[Off-screen event:");
      }
      RUNTIME.preReplyHint = "";

      const prevSnap = state.snapshots.length ? state.snapshots[state.snapshots.length - 1].state : captureSnapshotPayload(state);
      state.meta.turnCounter++;
      const { mins, stageChange } = applyFactsToState(state, facts);
      if (isNewAiReply) syncShortcutButtons(state, facts.choices);

      const postSig = msgSig(msgs[msgs.length - 1], msgs.length > 1 ? msgs[msgs.length - 2] : null);
      pushSnapshot(state, postSig, msgs.length);
      RUNTIME.lastDeltas = diffSnapshots(prevSnap, state.snapshots[state.snapshots.length - 1].state);

      if (state.meta.options.postChatDeltas) {
        postDeltaCardToChat(formatTime(state.world.time), RUNTIME.lastDeltas, mins, stageChange);
      }
      await updateRollingSummary(state, false);
      saveState(state, false);

      if (isNewAiReply) await triggerNpcEvent(false);
      if (isNewAiReply && state.meta.options.autoImageMode === "post") generateSceneImage();
    } catch (e) {
      showToast("Analysis error: " + (e?.message || "unknown"), "error");
    } finally {
      RUNTIME.isProcessing = false;
      RUNTIME.inFlightSig = "";
      RUNTIME.busyText = "";
      render(false);
      if (RUNTIME.queue.length) processQueue();
    }
  }

  async function runTimeSkip(skipMode = "60", hint = "") {
    if (RUNTIME.isProcessing || RUNTIME.isBootstrapping) return;
    const state = getState();
    const uName = getUserName(state), chName = getCharName();
    const oldTimeStr = formatTime(state.world.time);
    let modeLabel = "";

    RUNTIME.isProcessing = true;
    RUNTIME.busyText = "Erstelle Übergangsstory…";
    render(false);

    try {
      if (skipMode === "sleep") {
        applySceneShortcut(state, "sleep");
        modeLabel = "next morning";
      } else if (skipMode === "nextSch") {
        const nowM = (Number(state.world.time.hour) || 0) * 60 + (Number(state.world.time.minute) || 0);
        const candidates = (state.fast.agenda.schedule || []).map((sc) => {
          if (sc.status !== "pending") return null;
          const m = String(sc.time || "").trim().match(/^(\d{1,2}):(\d{2})$/);
          if (!m) return null;
          let diff = (Number(m[1]) * 60 + Number(m[2])) - nowM;
          if (diff <= 0) diff += 1440;
          return { sc, diff };
        }).filter(Boolean).sort((a, b) => a.diff - b.diff);
        const nextPick = candidates[0] || null;
        let mins = 60;
        if (nextPick) {
          mins = clamp(nextPick.diff, 10, 720);
          if (nextPick.diff <= 720) {
            modeLabel = `until ${nextPick.sc.time} (${nextPick.sc.title})`;
            nextPick.sc.status = "done";
          } else {
            modeLabel = `+${mins}m (toward ${nextPick.sc.time} ${nextPick.sc.title})`;
          }
        } else {
          modeLabel = "+60m";
        }
        state.world.time = advanceTime(state.world.time, mins);
        applyTimeDecay(state, mins, null);
      } else {
        const mins = clamp(Number(skipMode) || 60, 5, 1440);
        state.world.time = advanceTime(state.world.time, mins);
        applyTimeDecay(state, mins, null);
        modeLabel = `+${mins}m`;
      }

      const newTimeStr = formatTime(state.world.time);
      const tod = getTimeOfDay(state.world.time);
      const recentMsgs = getNonSystemMessages().slice(-4).map((m) => `${m.author}: ${String(m.content || "").slice(0, 220)}`).join("\n");
      const useGerman = isGermanActive(state);
      const langName = useGerman ? "natural German" : "natural English";

      let story = "";
      if (typeof oc?.generateText === "function") {
        const ctx = {
          from: oldTimeStr,
          to: `${newTimeStr} (${tod})`,
          places: state.world.places.slice(0, 8),
          npcs: state.world.npcs.slice(0, 4).map((n) => `${n.name} (${n.location}, ${n.status})`),
          openThreads: state.fast.openThreads.slice(0, 3),
          pendingPlans: (state.fast.agenda.schedule || []).filter((s) => s.status === "pending").slice(0, 2).map((s) => `${s.time} ${s.title}`),
          stage: state.slow.relationship.stage,
          mood: state.fast.mood.primary,
          outfit: state.clothing.outfit.name,
          worn: state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i)).map((i) => i.name).slice(0, 6),
          sceneFocus: state.fast.sceneFocus || "",
          ...(state.fast.session?.type !== "none" && state.fast.session?.title ? { session: state.fast.session } : {}),
          lastLocations: { [uName]: state.world.locations.user.location, [chName]: state.world.locations.character.location }
        };
        const res = await oc.generateText({
          instruction: `Write a short, grounded roleplay transition paragraph (2-3 sentences) in ${langName} bridging the gap from ${oldTimeStr} to ${newTimeStr} (${tod}).\nInvent what naturally happened in the meantime for ${uName}, ${chName}, and any nearby NPCs—grounded in the setting, time of day, and open plans.\nEnd right as a fresh moment starts where ${uName} and ${chName} can naturally interact again.\nDo NOT speak for ${uName}, mention stats, use headings, or add commentary.\n${hint ? `User hint (incorporate naturally): ${hint}\n` : ""}Context: ${JSON.stringify(ctx)}\nRecent chat:\n${recentMsgs || "(start)"}`
        });
        story = String(typeof res === "string" ? res : (res?.text || res?.generatedText || "")).trim();
      }
      if (!story) {
        story = useGerman
          ? `Es ist inzwischen ${newTimeStr} Uhr (${tod}).`
          : `It is now ${newTimeStr} (${tod}).`;
      }

      if (typeof oc !== "undefined" && oc.thread && Array.isArray(oc.thread.messages)) {
        oc.thread.messages.push({ author: "system", content: story, expectsReply: false });
      }
      const sentences = story.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
      const endSentence = (sentences.length ? sentences[sentences.length - 1] : story).slice(0, 140);

      // Sync locations, proximity, outfit, NPCs & focus to the END of the generated transition story
      let synced = false;
      if (typeof oc?.generateText === "function" && story.length > 20) {
        RUNTIME.busyText = "Synchronisiere Stand nach Zeitsprung…";
        render(false);
        const syncCtx = {
          time: newTimeStr,
          places: state.world.places.slice(0, 10),
          loc: state.world.locations,
          privacy: state.world.privacy,
          outfit: state.clothing.outfit.name,
          worn: state.clothing.items.filter((i) => i.status === "worn").map((i) => i.name).slice(0, 8),
          wardrobe: state.clothing.wardrobe.map((x) => x.name).slice(0, 10),
          npcs: state.world.npcs.slice(0, 6).map((n) => `${n.name} (${n.location})`)
        };
        const { data: syncFacts } = await generateJson(`Output ONLY valid minified SPARSE JSON describing the state AT THE END of this transition story. OMIT unchanged keys.\nCurrent: ${JSON.stringify(syncCtx)}\nStory: ${story}\nKeys: {"locationChange":{"user":"","userPos":"","character":"","charPos":"","privacy":"private|semi-private|public"},"proximity":{"description":"","canSee":true,"canHear":true,"canTouch":false},"wearWardrobe":"","undress":"outer|underwear|all","removeItems":[],"clothingUpdates":[{"name":"","layer":"outer|underwear","c":"","cut":"","mat":"","status":"worn|removed","condition":""}],"npcUpdates":[{"name":"","relation":"","location":"","status":""}],"threadsResolve":[],"goalUpdate":"clear|new goal","sceneFocus":"1 short sentence for the moment right at the end"}`, true);
        if (syncFacts && typeof syncFacts === "object") {
          const skipSync = { ...syncFacts };
          delete skipSync.timeAdvanceMins;
          applyFactsToState(state, skipSync);
          synced = true;
        }
      }
      if (!synced) {
        if (skipMode === "sleep") state.world.proximity.description = "";
        state.fast.sceneFocus = endSentence;
        if (state.meta) state.meta.sceneFocusTurn = Number(state.meta.turnCounter) || 0;
      } else if (!state.fast.sceneFocus || (state.meta && (Number(state.meta.turnCounter) || 0) - (Number(state.meta.sceneFocusTurn) || 0) > 0)) {
        state.fast.sceneFocus = endSentence;
        if (state.meta) state.meta.sceneFocusTurn = Number(state.meta.turnCounter) || 0;
      }
      addEvent(state, `Time skip ${oldTimeStr} → ${newTimeStr} (${modeLabel}${synced ? ", state synced" : ""}).`);
      saveState(state, false);
      showToast(useGerman ? `Zeitsprung bis ${newTimeStr} Uhr${synced ? " (Stand synchronisiert)" : ""}.` : `Skipped to ${newTimeStr}.`, "success");
    } catch (e) {
      showToast("Zeitsprung-Fehler: " + (e?.message || "unbekannt"), "error");
    } finally {
      RUNTIME.isProcessing = false;
      RUNTIME.busyText = "";
      render(false);
    }
  }

  // === engine/bootstrap.js ===
  function stripBootstrapHtml(s) {
    return String(s || "")
      .replace(/<summary[^>]*>[\s\S]*?<\/summary>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?(?:details|p|div|li|ul|ol)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function extractSettingSection(text) {
    const txt = stripBootstrapHtml(text);
    if (!txt) return "";
    const m = txt.match(/(?:^|\n)(?:setting|world|location)[^\n]*:([\s\S]*?)(?=\n\s*\n|$)/i);
    return m ? m[0].replace(/\s+/g, " ").trim().slice(0, 340) : "";
  }

  function getCharTexts() {
    const roleText = getCharField("roleInstruction").slice(0, 3500);
    const initParts = [];
    const initRaw = getCharField("initialMessages");
    const initClean = stripBootstrapHtml(initRaw);
    if (initRaw) initParts.push(initRaw);
    const threadMsgs = getNonSystemMessages().slice(0, 3).map((m) => `[${m.author.toUpperCase()}]: ${String(m.content || "")}`);
    if (threadMsgs.length) initParts.push(threadMsgs.join("\n"));
    return { roleText, initCleanText: initClean.slice(0, 2200), initMsgText: initParts.join("\n---\n").slice(0, 2200) };
  }

  function cleanExtractedPhrase(s, maxLen = 70) {
    return String(s || "")
      .replace(/^(?:with\s+(?:a\s+|an\s+)?|and\s+(?:a\s+|an\s+)?|has\s+(?:a\s+|an\s+)?)/i, "")
      .replace(/[,.;:\s]+$/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function lookupAliasedField(obj, targetKey) {
    if (!isObj(obj)) return "";
    const aliases = BODY_KEY_ALIASES[targetKey] || [targetKey.toLowerCase()];
    for (const [k, v] of Object.entries(obj)) {
      if (aliases.includes(String(k).toLowerCase().replace(/[^a-z_]/g, ""))) {
        if (typeof v === "string" && v.trim() && !/^(none|n\/a|unspecified|unknown|-)$/i.test(v.trim())) {
          return v.trim();
        }
      }
    }
    return "";
  }

  function applyBodyRegexFallback(state, roleText, overwrite = false) {
    if (!roleText) return 0;
    const b = state.profile.body;
    const firstParas = roleText.split(/\n\s*\n/).slice(0, 2).join(" ");
    let filled = 0;
    const setIfEmpty = (key, rx) => {
      if (!overwrite && b[key]) return;
      const m = firstParas.match(rx);
      if (m && m[1]) {
        const val = cleanExtractedPhrase(m[1], 65);
        if (val) { b[key] = val; filled++; }
      }
    };

    setIfEmpty("height", /(petite\s*\([^)]*\)|~?\d{3}\s*cm|\b\d'\d{1,2}"?)/i);
    setIfEmpty("build", /\b((?:slender|slim|petite|athletic|curvy)\s+hourglass(?:\s+figure)?|(?:slender|petite|slim|athletic)\s+(?:build|figure|frame))\b/i);
    setIfEmpty("chest", /((?:round|firm|very firm|full|small|medium|large|perky|proportionate|well-trained)[^,.;\n]{0,28}\b(?:breasts?|bust|chest)\b)/i);
    setIfEmpty("waist", /((?:narrow|slim|tiny|small|slender)[^,.;\n]{0,16}\bwaist\b)/i);
    setIfEmpty("hips", /((?:wide|curvy|slim|slender|proportionate|subtly curved)[^,.;\n]{0,18}\bhips?\b)/i);
    setIfEmpty("butt", /((?:round|firm|very firm|toned|slim|proportionate|natural|shapely)[^,.;\n]{0,26}\b(?:butt|ass|glutes?|backside)\b)/i);
    setIfEmpty("thighs", /((?:clear\s+)?thigh\s+gap|(?:slender|toned|slim|athletic)\s+(?:thighs?|legs?|limbs?))/i);
    setIfEmpty("shoulders", /((?:narrow|slim|slender|petite|broad)\s+shoulders?)/i);

    if (overwrite || !state.profile.visualAppearance.trim()) {
      const vis = [];
      const ageEth = firstParas.match(/\b(\d{2}-year-old\s+[A-Za-z-]+(?:\s+(?:young\s+)?(?:woman|man|girl|student))?)/i);
      const hair = firstParas.match(/([a-z-]+\s+(?:wavy|straight|curly|long|short)\s+[a-z]+\s+hair|(?:wavy|straight|curly)\s+[a-z]+\s+hair)/i);
      const eyes = firstParas.match(/((?:striking|warm|bright|deep|dark|light)?\s*(?:blue|brown|green|hazel|amber|grey|gray|black)\s+eyes)/i);
      const skin = firstParas.match(/((?:fair|pale|tan|olive|warm|porcelain|sun-kissed)\s+skin)/i);
      if (ageEth) vis.push(ageEth[1].trim());
      if (hair) vis.push(hair[1].trim());
      if (eyes) vis.push(eyes[1].trim());
      if (skin) vis.push(skin[1].trim());
      if (vis.length) state.profile.visualAppearance = vis.join(", ").slice(0, 220);
    }
    return filled;
  }

  async function runBootstrapCore(overwrite = false, showMsg = false) {
    const { roleText, initCleanText } = getCharTexts();
    if (!roleText) {
      RUNTIME.lastBootstrapError = "roleInstruction is empty (0 chars). Save character & reload page.";
      if (showMsg) showToast(RUNTIME.lastBootstrapError, "error");
      render(true);
      return false;
    }

    const state = getState();
    const userDescText = getUserDescText();
    const initStyleHint = extractStyleSection(roleText) ? "" : (extractStyleSection(initCleanText) || "");
    const initSettingHint = extractSettingSection(roleText) ? "" : (extractSettingSection(initCleanText) || "");
    const styleSourceText = [roleText, initStyleHint, initSettingHint].filter(Boolean).join("\n\n");
    RUNTIME.isBootstrapping = true;
    RUNTIME.lastBootstrapError = "none";
    let bodyOk = false, styleOk = false;

    try {
      RUNTIME.busyText = "Step 1a/5: Extracting face & body…";
      render(true);

      const userPromptPart = userDescText ? `\nUser Description (optional short visual summary for userVisualAppearance):\n${userDescText.slice(0, 500)}\n` : "";
      const bodyPrompt = `Output ONLY valid minified JSON. Extract ONLY face/hair and body attributes from the character description below. Fill every field mentioned in the text; use "" only if truly absent.
Description:
${roleText.slice(0, 1400)}${userPromptPart}
Return JSON with these exact keys:
{"visualAppearance":"<age, ethnicity, hair, eyes, skin>"${userDescText ? `,"userVisualAppearance":"<concise visual appearance of user>"` : ""},"body":{"height":"<text>","build":"<text>","muscleTone":38,"bodyFat":28,"chest":"<text>","waist":"<text>","hips":"<text>","butt":"<text>","thighs":"<text>","shoulders":"<text>","distinctiveFeatures":"<text>"}}`;

      let bodyFilled = 0;
      for (let attempt = 0; attempt < 2 && !bodyOk; attempt++) {
        const { raw, data: p } = await generateJson(bodyPrompt, true);
        if (p) {
          const vis = p.visualAppearance || p.appearance || "";
          if (typeof vis === "string" && vis.trim() && !vis.includes("<") && (overwrite || !state.profile.visualAppearance.trim())) {
            state.profile.visualAppearance = vis.trim().slice(0, 220);
          }
          if (typeof p.userVisualAppearance === "string" && p.userVisualAppearance.trim() && !p.userVisualAppearance.includes("<") && (overwrite || !state.profile.userVisualAppearance.trim())) {
            state.profile.userVisualAppearance = p.userVisualAppearance.trim().slice(0, 180);
          }
          const bSrc = isObj(p.body) ? p.body : (isObj(p.Body) ? p.Body : p);
          for (const [k] of BODY_TEXT_FIELDS) {
            const val = lookupAliasedField(bSrc, k) || lookupAliasedField(p, k);
            if (val && !val.includes("<") && (overwrite || !String(state.profile.body[k] || "").trim())) {
              state.profile.body[k] = val.slice(0, 70);
              bodyFilled++;
            }
          }
          if (Number.isFinite(Number(bSrc.muscleTone))) state.profile.body.muscleTone = clamp(bSrc.muscleTone);
          if (Number.isFinite(Number(bSrc.bodyFat))) state.profile.body.bodyFat = clamp(bSrc.bodyFat);
          if (bodyFilled > 0) bodyOk = true;
        } else if (attempt === 1) {
          RUNTIME.lastBootstrapError = `Body JSON invalid: ${String(raw).slice(0, 90)}`;
        }
        if (!bodyOk) await sleep(220);
      }

      const regexAdded = applyBodyRegexFallback(state, roleText, overwrite && bodyFilled === 0);
      if (bodyFilled + regexAdded > 0) bodyOk = true;

      RUNTIME.busyText = "Step 1b/5: Extracting style, dislikes & dynamic…";
      render(true);

      const stylePrompt = `Output ONLY valid minified JSON. Extract from the description:
1. "relationshipBaseline": 1 short sentence on starting relationship & setting.
2. "styleProfile": 1 plain text string preserving ALL wardrobe staples, weights, occasional alternatives, cuts, underwear rules, colors, and exceptions.
3. "dislikes": short array of specific clothing types the character dislikes or never wears (exclude any allowed exceptions!).

Description:
${styleSourceText}

Return JSON: {"relationshipBaseline":"<sentence>","styleProfile":"<single plain string>","dislikes":["<item1>","<item2>"]}`;

      for (let attempt = 0; attempt < 2 && !styleOk; attempt++) {
        const { raw, data: p } = await generateJson(stylePrompt, true);
        if (p) {
          if (typeof p.relationshipBaseline === "string" && p.relationshipBaseline.trim() && !p.relationshipBaseline.includes("<") && (overwrite || !state.profile.relationshipBaseline.trim())) {
            state.profile.relationshipBaseline = p.relationshipBaseline.trim().slice(0, 220);
          }
          const fs = flattenStyleProfile(p.styleProfile);
          if (fs && !fs.includes("<") && (overwrite || !state.clothing.styleProfile.trim())) {
            state.clothing.styleProfile = fs.slice(0, 560);
            styleOk = true;
          }
          if (Array.isArray(p.dislikes) && (overwrite || !state.clothing.dislikes.length)) {
            const parsedDis = p.dislikes
              .map((x) => String(x || "").trim().toLowerCase())
              .filter((x) => x.length >= 3 && x.length <= 42 && !x.includes("<"))
              .slice(0, 15);
            if (parsedDis.length) state.clothing.dislikes = parsedDis;
          }
        } else if (attempt === 1) {
          RUNTIME.lastBootstrapError = `Style JSON invalid: ${String(raw).slice(0, 90)}`;
        }
        if (!styleOk) await sleep(220);
      }

      if (!state.clothing.styleProfile.trim() || (overwrite && !styleOk)) {
        const extracted = extractStyleSection(roleText) || extractStyleSection(initCleanText);
        if (extracted) {
          state.clothing.styleProfile = extracted.replace(/\s+/g, " ").slice(0, 560);
          styleOk = true;
        }
      }
      if (!state.clothing.dislikes.length) {
        const rawDis = extractDislikesFallback(roleText);
        state.clothing.dislikes = rawDis.length ? rawDis : extractDislikesFallback(initCleanText);
      }

      if (bodyOk || styleOk) {
        addEvent(state, `Core bootstrapped (${bodyFilled} LLM + ${regexAdded} regex body fields, ${state.clothing.dislikes.length} dislikes).`);
        saveState(state, true);
      }
      if (showMsg) showToast(bodyOk ? `Body & Style ready (${bodyFilled + regexAdded} fields).` : "Body extraction incomplete (see Debug).", bodyOk ? "success" : "error");
    } finally {
      RUNTIME.isBootstrapping = false;
      RUNTIME.busyText = "";
      render(true);
    }
    return bodyOk || styleOk;
  }

  async function runBootstrapOpening(showToastMsg = false) {
    const { roleText, initMsgText } = getCharTexts();
    if (!roleText && !initMsgText) return false;
    const state = getState();
    RUNTIME.isBootstrapping = true; RUNTIME.busyText = "Step 2/5: Opening scene, NPCs & schedule…"; render(true);
    try {
      const u = getUserName(state);
      const uDesc = getUserDescText();
      const uDescPart = uDesc ? `\nUser Description (${u}): ${uDesc.slice(0, 450)}\nFirst-impression chemistry: if ${u}'s description makes him noticeably attractive/athletic/charismatic/successful, reflect that in initial "physicalAttraction" (20-45) and slight "shyness", while keeping romantic "attraction" (5-15) and "trust" low for strangers.` : "";
      const { data: p } = await generateJson(`Output ONLY valid minified JSON. Extract opening scene from Description + Opening.
For every outfit item, fill exact color ("c"), explicit cut/sleeve/neckline/length ("cut"), and fabric/fit ("mat").
Include any other people mentioned in Opening or Description in "npcs" (e.g. parents, roommates, friends). Set "relation" relative to ${getCharName()}/${u} (e.g. "mother", "father", "family", "friend" — never "partner" for a parent).
Name: ${getCharName()} (User: ${u})${uDescPart}
Description: ${roleText.slice(0, 1200)}
Opening: ${initMsgText || "(none)"}
JSON: {"worldTime":{"year":2026,"month":10,"day":31,"hour":19,"minute":30},"privacy":"private|semi-private|public","places":["${u}'s Bedroom","${getCharName()}'s Bedroom","Hallway","Living Room","Kitchen","Pool Patio"],"loc":{"user":"room","userPos":"position","character":"room","charPos":"position"},"proximity":{"description":"short distance note","canSee":true,"canHear":true,"canTouch":false},"relationship":{"stage":"hostile|distant|tense|neutral|casual-banter|close-bond|romantic-tension|partners","trust":18,"affection":8,"attraction":8,"physicalAttraction":15,"closeness":5,"resentment":0},"mood":{"valence":0,"stress":20,"shyness":18,"energy":68,"fatigue":25,"tension":18,"inhibition":62},"outfit":{"name":"Outfit Name","cat":"Everyday|Active|Casual|Lounge|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","items":[{"n":"garment noun","c":"exact color","cut":"sleeve type neckline length/rise","mat":"fabric and fit"}]},"openThreads":[],"schedule":[{"time":"21:00","title":"plan"}],"npcs":[{"name":"Parents","relation":"family","location":"Living Room","status":"relaxing"}],"sceneFocus":"1 short sentence"}`, true);
      if (p) {
        if (isObj(p.worldTime)) {
          if (p.worldTime.year) state.world.time.year = clamp(p.worldTime.year, 1900, 2200);
          if (p.worldTime.month) state.world.time.month = clamp(p.worldTime.month, 1, 12);
          if (p.worldTime.day) state.world.time.day = clamp(p.worldTime.day, 1, 31);
          if (Number.isFinite(Number(p.worldTime.hour))) state.world.time.hour = clamp(p.worldTime.hour, 0, 23);
          if (Number.isFinite(Number(p.worldTime.minute))) state.world.time.minute = clamp(p.worldTime.minute, 0, 59);
        }
        if (PRIVACY_LEVELS.includes(p.privacy)) state.world.privacy = p.privacy;
        if (Array.isArray(p.places) && p.places.length) state.world.places = p.places.map((x) => String(x).slice(0, 50)).slice(0, 12);
        if (isObj(p.loc)) {
          if (p.loc.user) state.world.locations.user.location = String(p.loc.user).slice(0, 60);
          if (p.loc.userPos) state.world.locations.user.position = String(p.loc.userPos).slice(0, 60);
          if (p.loc.character) state.world.locations.character.location = String(p.loc.character).slice(0, 60);
          if (p.loc.charPos) state.world.locations.character.position = String(p.loc.charPos).slice(0, 60);
        }
        if (isObj(p.proximity)) {
          if (p.proximity.description) state.world.proximity.description = String(p.proximity.description).slice(0, 140);
          for (const k of ["canSee", "canHear", "canTouch"]) if ([true, false, null].includes(p.proximity[k])) state.world.proximity[k] = p.proximity[k];
        }
        if (isObj(p.relationship)) {
          for (const k of ["trust", "affection", "attraction", "physicalAttraction", "closeness", "resentment"]) {
            if (Number.isFinite(Number(p.relationship[k]))) state.slow.relationship[k] = clamp(p.relationship[k], 0, 100);
          }
          state.slow.relationship.stage = computeCandidateStage(state.slow.relationship);
        }
        if (isObj(p.mood)) {
          if (Number.isFinite(Number(p.mood.valence))) state.fast.mood.valence = clamp(p.mood.valence, -100, 100);
          if (Number.isFinite(Number(p.mood.stress))) state.fast.mood.stress = clamp(p.mood.stress, 0, 100);
          if (Number.isFinite(Number(p.mood.shyness))) state.fast.mood.shyness = clamp(p.mood.shyness, 0, 100);
          if (Number.isFinite(Number(p.mood.energy))) state.fast.phys.energy = clamp(p.mood.energy, 0, 100);
          if (Number.isFinite(Number(p.mood.fatigue))) state.fast.phys.fatigue = clamp(p.mood.fatigue, 0, 100);
          if (Number.isFinite(Number(p.mood.tension))) state.fast.phys.tension = clamp(p.mood.tension, 0, 100);
          if (Number.isFinite(Number(p.mood.inhibition))) state.fast.taboo.inhibition = clamp(p.mood.inhibition, 0, 100);
          state.fast.mood.primary = "";
          state.fast.mood.primary = derivePrimaryMood(state);
        }
        const applyOpeningOutfit = (o) => {
          if (!isObj(o) || !o.name) return 0;
          const nm = String(o.name).trim().slice(0, 70);
          const cat = String(o.cat || o.intendedFor || "Everyday").slice(0, 40);
          const ctx = getStyleContext(state);
          const keptUw = state.clothing.items.filter(isUnderwearItem);
          const parsed = (Array.isArray(o.items) ? o.items : []).slice(0, 8).map((i) => normalizeGeneratedItem(i, ctx, "outer")).filter(Boolean);
          if (!parsed.length) return 0;
          const allure = normalizeAllure(o.allure) || inferOutfitAllure({ name: nm, intendedFor: cat }, parsed);
          state.clothing.outfit.name = nm;
          state.clothing.outfit.intendedFor = cat;
          state.clothing.outfit.allure = allure;
          state.clothing.items = [...parsed, ...keptUw];
          if (!state.clothing.wardrobe.some((w) => w.name.toLowerCase() === nm.toLowerCase())) {
            state.clothing.wardrobe.push({ id: uid("wd"), name: nm, intendedFor: cat, allure, intent: "", items: deepClone(parsed) });
          }
          return parsed.length;
        };
        let outerCount = applyOpeningOutfit(p.outfit);
        if (!outerCount && !state.clothing.items.some((i) => i.status === "worn" && !isUnderwearItem(i))) {
          RUNTIME.busyText = "Step 2/5: Extracting opening outfit…";
          render(true);
          const { data: miniOutfit } = await generateJson(`Output ONLY valid minified JSON. Extract ONLY the outer outfit ${getCharName()} is wearing in the opening scene below.
For every item fill exact color ("c"), explicit cut/sleeve/neckline/length ("cut"), and fabric/fit ("mat").
Opening: ${initMsgText || "(none)"}
Description: ${roleText.slice(0, 600)}
JSON: {"name":"Outfit Name","cat":"Everyday|Lounge|Active|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","items":[{"n":"garment noun","c":"exact color","cut":"sleeve/strap + neckline + length","mat":"fabric/fit"}]}`, true);
          outerCount = applyOpeningOutfit(miniOutfit?.outfit || miniOutfit);
          if (!outerCount) {
            RUNTIME.lastBootstrapError = "Opening outfit missing after micro-fallback (left unset).";
            addEvent(state, RUNTIME.lastBootstrapError, "low");
          }
        }
        if (Array.isArray(p.openThreads)) { state.fast.openThreads = []; p.openThreads.slice(0, MAX_OPEN_THREADS).forEach((t) => addUniqueCapped(state.fast.openThreads, t, MAX_OPEN_THREADS)); state.meta.threadsTurn = Number(state.meta.turnCounter) || 0; }
        if (Array.isArray(p.schedule) && !state.fast.agenda.schedule.length) {
          state.fast.agenda.schedule = p.schedule.filter((s) => s?.title).slice(0, 5).map((s) => ({ id: uid("sch"), time: String(s.time || "").slice(0, 10), title: String(s.title).slice(0, 80), status: "pending" }));
        }
        if (Array.isArray(p.npcs) && p.npcs.length) state.world.npcs = p.npcs.filter((n) => n?.name).slice(0, 6).map((n) => ({ id: uid("npc"), name: String(n.name).slice(0, 50), relation: String(n.relation || "").slice(0, 40), location: String(n.location || "Off-screen").slice(0, 50), status: String(n.status || "").slice(0, 60) }));
        if (p.sceneFocus) { state.fast.sceneFocus = String(p.sceneFocus).slice(0, 160); state.meta.sceneFocusTurn = Number(state.meta.turnCounter) || 0; }
        state.meta.openingSynced = outerCount > 0 || state.clothing.items.some((i) => i.status === "worn" && !isUnderwearItem(i));
        pushSnapshot(state, getLatestMsgSig(), getNonSystemMessages().length);
        saveState(state, false);
        if (showToastMsg) {
          showToast(
            state.meta.openingSynced ? `Opening synced (${formatTime(state.world.time)}).` : `Opening synced — outfit still unset.`,
            state.meta.openingSynced ? "success" : "info"
          );
        }
        return true;
      }
    } finally { RUNTIME.isBootstrapping = false; RUNTIME.busyText = ""; render(true); }
    return false;
  }

  async function runGenerateIntimacy(preserveExp = false) {
    if (RUNTIME.isBootstrapping) return;
    const { roleText } = getCharTexts();
    const state = getState();
    RUNTIME.isBootstrapping = true; RUNTIME.busyText = "Step 3/5: Intimacy & boundaries…"; render(true);
    try {
      const hint = state.profile.kinkPrompt ? ` User guidance: ${state.profile.kinkPrompt}.` : "";
      const { data: p } = await generateJson(`Output ONLY minified JSON. Extrapolate realistic, personality-faithful adult (18+) intimacy profile for ${getCharName()}.${hint}
RULES:
- Match her personality and experienceLevel strictly. Do NOT invent hardcore/extreme kinks (like Hard BDSM, impact play, pain) unless explicitly requested in Description or User guidance!
- For "hard_limit", name the ACTUAL disliked thing directly (e.g. "Humiliation", "Rough pain", "Emotional coldness") — NEVER use double-negatives like "Pain-Free Sex".
- Include 6-8 grounded preferences across ratings (including 1-2 clear hard_limit).
Description: ${roleText.slice(0, 1600)}
JSON: {"experienceLevel":"inexperienced|moderate|experienced","roleDynamics":{"outerPersona":"cheerful/teasing","naturalTendency":"soft/submissive"},"preferences":[{"label":"specific dynamic or preference","rating":"love|like|curious|neutral|hesitant|dislike|hard_limit","note":"short nuance"}]}`, true);
      if (p) {
        if (!preserveExp && EXP_LEVELS.includes(p.experienceLevel)) state.profile.intimacy.experienceLevel = p.experienceLevel;
        if (isObj(p.roleDynamics)) {
          if (p.roleDynamics.outerPersona) state.profile.intimacy.roleDynamics.outerPersona = String(p.roleDynamics.outerPersona).slice(0, 120);
          if (p.roleDynamics.naturalTendency) state.profile.intimacy.roleDynamics.naturalTendency = String(p.roleDynamics.naturalTendency).slice(0, 140);
        }
        if (Array.isArray(p.preferences)) {
          state.profile.intimacy.preferences = p.preferences.filter((x) => x?.label).slice(0, 10).map((x) => ({
            id: uid("pref"), label: String(x.label).slice(0, 60),
            rating: PREF_RATINGS.includes(x.rating) ? x.rating : "neutral",
            note: String(x.note || "").slice(0, 100)
          }));
        }
        const { baseInhib } = getTabooBaseline(state);
        state.fast.taboo.inhibition = baseInhib;
        saveState(state, true);
        showToast("Intimacy profile ready.", "success");
      }
    } finally { RUNTIME.isBootstrapping = false; RUNTIME.busyText = ""; render(true); }
  }

  function canTranslateOpening() {
    if (typeof oc === "undefined" || !Array.isArray(oc.thread?.messages)) return false;
    return !oc.thread.messages.some((m) => m?.author === "user" && String(m.content || "").trim());
  }

  async function runTranslateOpeningMessages(targetLang) {
    if (RUNTIME.isBootstrapping) return false;
    if (targetLang !== "de" && targetLang !== "en") return false;
    if (typeof oc?.generateText !== "function" || !canTranslateOpening()) return false;
    const targets = oc.thread.messages.filter((m) => {
      if (!m || (m.author !== "system" && m.author !== "ai")) return false;
      const hf = Array.isArray(m.hiddenFrom) ? m.hiddenFrom : [];
      if (hf.includes("user")) return false;
      const txt = String(m.content || "").trim();
      const withoutDetails = txt.replace(/<details[\s\S]*?<\/details>/gi, "").trim();
      if (hf.includes("ai") && withoutDetails.length < 12) return false;
      return withoutDetails.length >= 12;
    });
    if (!targets.length) return false;

    const langName = targetLang === "de" ? "natural, idiomatic German" : "natural, idiomatic English";
    const state = getState();
    let changed = 0;
    RUNTIME.isBootstrapping = true;
    try {
      for (let i = 0; i < targets.length; i++) {
        const msg = targets[i];
        RUNTIME.busyText = `Translating opening ${i + 1}/${targets.length}…`;
        render(true);
        const rawContent = String(msg.content || "").trim();
        const detailsMatch = rawContent.match(/^(<details[\s\S]*?<\/details>\s*)/i);
        const prefix = detailsMatch ? detailsMatch[1] : "";
        const orig = (prefix ? rawContent.slice(prefix.length) : rawContent).trim();
        if (orig.length < 12) continue;

        let out = "";
        for (let attempt = 0; attempt < 2; attempt++) {
          const res = await oc.generateText({
            instruction: `Translate EVERY paragraph of the following roleplay opening message completely into ${langName}.\nDo NOT summarize, shorten, skip any paragraph, or drop trailing dialogue.\nKeep the exact tone, pacing, character voice, names, line breaks, and markdown (*action* and "dialogue").\nIf it is already written in ${targetLang === "de" ? "German" : "English"}, return it unchanged.\nOutput ONLY the full translated message with no preamble or commentary.\n\n${orig}`
          });
          const cand = String(typeof res === "string" ? res : (res?.text || res?.generatedText || "")).trim();
          if (cand.length >= Math.max(8, Math.floor(orig.length * 0.45))) {
            out = cand;
            break;
          }
          if (!out && cand.length >= 8) out = cand;
        }
        if (out && out !== orig) {
          msg.content = prefix + out;
          changed++;
        }
      }
      if (changed > 0) {
        addEvent(state, `Translated ${changed} opening message(s) to ${targetLang.toUpperCase()}.`);
        saveState(state, false);
        showToast(targetLang === "de" ? `Startnachrichten auf Deutsch übersetzt (${changed}).` : `Opening messages translated to English (${changed}).`, "success");
      }
      return changed > 0;
    } catch (e) {
      RUNTIME.lastBootstrapError = `Translate error: ${e?.message || "unknown"}`;
      addEvent(state, RUNTIME.lastBootstrapError);
      return false;
    } finally {
      RUNTIME.isBootstrapping = false;
      RUNTIME.busyText = "";
      render(true);
    }
  }

  async function runFullBootstrap(isManualReboot = false, opts = {}) {
    if (RUNTIME.isBootstrapping) return;
    const genOutfits = opts.genOutfits !== false;
    const genPreferences = opts.genPreferences === true;
    const targetLang = getState().meta?.language || "auto";
    const coreOk = await runBootstrapCore(isManualReboot, false);
    if (!coreOk && !getCharField("roleInstruction")) {
      showToast("Bootstrap aborted: roleInstruction empty. Save & reload.", "error");
      return;
    }
    if (opts.translateOpening && (targetLang === "de" || targetLang === "en")) {
      await sleep(180);
      await runTranslateOpeningMessages(targetLang);
    }
    await sleep(220);
    const openOk = await runBootstrapOpening(false);
    if (genPreferences && !getState().profile.intimacy.preferences.length) {
      await sleep(220);
      await runGenerateIntimacy(true);
    }
    if (genOutfits) {
      await sleep(220);
      if (getState().clothing.wardrobe.length <= 1) await runGenerateWardrobe();
      await sleep(220);
      if (!getState().clothing.underwearSets.length) await runGenerateUnderwear();
    }
    const s = getState();
    if (coreOk || openOk) s.meta.bootstrapped = true;
    saveState(s, false); render(true);
  }

  // === engine/wardrobe-gen.js ===
  function extractOutfitsFromParsed(p) {
    if (!p) return [];
    if (Array.isArray(p.outfits)) return p.outfits;
    if (isObj(p.outfit)) return [p.outfit];
    if (p.name && Array.isArray(p.items)) return [p];
    return [];
  }

  function resolveWardrobeAllureCap(state, styleText) {
    const opt = state?.clothing?.maxStartAllure || "auto";
    if (opt === "all") return { capIdx: 4, allowOneException: false, rule: "" };
    if (opt !== "auto") {
      const idx = ALLURE_LEVELS.indexOf(opt);
      if (idx >= 0) {
        return {
          capIdx: idx,
          allowOneException: idx < 4,
          rule: `ALLURE CAP: Keep almost all outfits at "${opt}" or lower (at most 1 optional exception above "${opt}"). Do NOT fill the closet with bolder/revealing items.`
        };
      }
    }
    const hay = String(styleText || "");
    const conservativeStart = /(?:starts?\s+without\s+[^.\n]{0,40}(?:bold|revealing)|without\s+bold\/revealing|early\s+(?:owned\s+)?baseline[^.\n]{0,60}(?:tomboy|relaxed|oversized|baggy|modest)|tomboy(?:ish)?|anfangs\s+[^.\n]{0,40}(?:keine|ohne)\s+[^.\n]{0,20}(?:freizügig|eng))/i.test(hay);
    if (conservativeStart) {
      return {
        capIdx: 1,
        allowOneException: true,
        rule: `ALLURE CAP (conservative/evolving start): Almost ALL outfits MUST be "modest" or "casual" (loose, relaxed, everyday). Allow AT MOST 1 single "fitted"/"bold" exception tucked away. Ignore any "later/unlocked" revealing pieces during initial wardrobe generation!`
      };
    }
    return { capIdx: 4, allowOneException: false, rule: "" };
  }

  async function runGenerateWardrobe() {
    if (RUNTIME.isBootstrapping) return;
    if (typeof oc?.generateText !== "function") return showToast("oc.generateText unavailable.", "error");

    const { roleText, initCleanText } = getCharTexts();
    const state = getState();
    const styleSection = extractStyleSection(roleText) || extractStyleSection(initCleanText);
    const settingHint = [extractSettingSection(roleText) || extractSettingSection(initCleanText), state.profile.relationshipBaseline].filter(Boolean).join(" ").slice(0, 380);
    const focusedStyle = [state.clothing.styleProfile, styleSection].filter(Boolean).join("\n").slice(0, 1100) || roleText.slice(0, 1300);
    const styleCtx = `${focusedStyle}\n${roleText}`;
    const rawDislikes = extractDislikesFallback(roleText);
    const dislikes = state.clothing.dislikes.length ? state.clothing.dislikes : (rawDislikes.length ? rawDislikes : extractDislikesFallback(initCleanText));
    const dislikesStr = dislikes.join(", ");
    const allureCap = resolveWardrobeAllureCap(state, styleCtx);
    let exceptionsUsed = 0;

    RUNTIME.isBootstrapping = true;
    let added = 0;

    try {
      let plan = [];
      const existingAll = state.clothing.wardrobe.map((w) => w.name).slice(-18).join(", ");
      const planPrompt = `Output ONLY valid minified JSON. No markdown.
Plan a realistic, cohesive 12-outfit outer wardrobe blueprint for ${getCharName()} (no underwear here).
Respect her Style Profile's main staples, proportions/weights, occasional casual alternatives, preferred colors, and exceptions.
Match her Setting & lifestyle (climate, home, active, casual outings, going out, swimwear/pool if relevant, sleepwear).
${allureCap.rule ? allureCap.rule + "\n" : ""}CRITICAL: Every slot MUST lock specific garment colors in "colors", explicit cuts/sleeve types in "concept", and an "allure" level (modest|casual|fitted|bold|revealing).
Style Profile: ${focusedStyle}
Dislikes (NEVER include): ${dislikesStr || "none specified"}
Setting: ${settingHint || "modern everyday life"}
${existingAll ? `Already in wardrobe (do NOT duplicate): ${existingAll}.` : ""}
JSON: {"plan":[{"cat":"Everyday|Active|Casual|Lounge|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","colors":"specific color per piece","concept":"1-line outfit concept with explicit sleeve/cut/length"}]}`;

      for (let attempt = 0; attempt < 2 && plan.length < 6; attempt++) {
        RUNTIME.busyText = `Step 4/5: Planning 12-outfit blueprint${attempt ? " (retry)" : ""}…`;
        render(true);
        const { raw, data: p } = await generateJson(planPrompt, true);
        const rawList = Array.isArray(p?.plan) ? p.plan : (Array.isArray(p?.outfits) ? p.outfits : []);
        const cleaned = rawList
          .map((x) => {
            if (typeof x === "string") return { cat: "Everyday", allure: "", colors: "", concept: x.trim() };
            if (!isObj(x)) return null;
            const concept = String(x.concept || x.description || x.name || "").replace(/\bmicro-?mini\b/gi, "short mini skirt").trim();
            if (!concept) return null;
            return {
              cat: String(x.cat || x.category || "Everyday").slice(0, 30),
              allure: normalizeAllure(x.allure),
              colors: String(x.colors || x.color || "").trim().slice(0, 90),
              concept: concept.slice(0, 150)
            };
          })
          .filter(Boolean);

        const filteredDis = cleaned.filter((c) => !matchesDislikes(c.concept, dislikes));
        const baseList = filteredDis.length >= 4 ? filteredDis : cleaned;
        let planEx = 0;
        const capped = baseList.filter((c) => {
          const al = c.allure || inferOutfitAllure({ name: c.concept, intendedFor: c.cat }, []);
          const idx = ALLURE_LEVELS.indexOf(al);
          if (idx <= allureCap.capIdx) return true;
          if (allureCap.allowOneException && planEx < 1) { planEx++; return true; }
          return false;
        });
        plan = (capped.length >= 4 ? capped : baseList).slice(0, 12);

        if (plan.length < 6 && attempt === 1) {
          RUNTIME.lastBootstrapError = `Planner weak/invalid JSON: ${String(raw).slice(0, 90)}`;
          addEvent(state, RUNTIME.lastBootstrapError);
        }
        if (plan.length < 6) await sleep(240);
      }

      if (plan.length < 4) {
        const hasSwimCtx = /\b(pool|swim|schwimm|beach|strand|bikini|swimsuit|badeanzug)\b/i.test(`${focusedStyle} ${settingHint}`);
        if (allureCap.capIdx <= 1) {
          plan = [
            { cat: "Everyday", allure: "casual", colors: "charcoal top, dark bottoms", concept: "Relaxed oversized everyday staple #1" },
            { cat: "Everyday", allure: "modest", colors: "olive top, dark bottoms", concept: "Loose practical everyday staple #2" },
            { cat: "Everyday", allure: "casual", colors: "white tee, relaxed bottoms", concept: "Simple boxy tee casual look" },
            { cat: "Active", allure: "casual", colors: "navy tee, dark joggers", concept: "Comfortable workout outfit" },
            { cat: "Lounge", allure: "modest", colors: "heather grey hoodie, sweatpants", concept: "Oversized home lounge outfit" },
            { cat: "Lounge", allure: "modest", colors: "black hoodie, relaxed shorts", concept: "Relaxed evening lounge set" },
            { cat: "Casual", allure: "casual", colors: "charcoal sweater, cargo pants", concept: "Layered errand outfit" },
            { cat: "Night", allure: "modest", colors: "soft grey oversized tee, shorts", concept: "Simple sleepwear" },
            ...(hasSwimCtx ? [{ cat: "Pool", allure: "fitted", colors: "matte black one-piece", concept: "One tucked-away fitted swimsuit exception" }] : [])
          ];
        } else {
          plan = [
            { cat: "Everyday", allure: "casual", colors: "neutral palette", concept: "Primary everyday staple look #1 matching style profile" },
            { cat: "Everyday", allure: "fitted", colors: "signature accent top, dark bottoms", concept: "Primary everyday staple look #2 matching style profile" },
            { cat: "Everyday", allure: "casual", colors: "earth-tone top, dark bottoms", concept: "Primary everyday staple look #3 matching style profile" },
            { cat: "Active", allure: "fitted", colors: "navy top, black bottoms", concept: "Active workout outfit matching lifestyle and style profile" },
            { cat: "Casual", allure: "casual", colors: "soft neutral top, charcoal bottoms", concept: "Relaxed errand outfit matching style profile" },
            { cat: "Lounge", allure: "modest", colors: "heather grey top, dark bottoms", concept: "Comfortable home lounge outfit" },
            { cat: "Casual", allure: "casual", colors: "white top, casual bottoms", concept: "Warm-weather casual alternative matching style profile" },
            { cat: "Going Out", allure: "bold", colors: "dark statement outfit", concept: "Going-out evening outfit faithful to style profile" },
            { cat: "Going Out", allure: "bold", colors: "deep accent evening look", concept: "Second going-out look faithful to style profile" },
            hasSwimCtx
              ? { cat: "Pool", allure: "revealing", colors: "deep accent swimwear", concept: "Swimwear option #1 matching style profile" }
              : { cat: "Casual", allure: "casual", colors: "layered neutral look", concept: "Layered outdoor outfit matching climate and setting" },
            hasSwimCtx
              ? { cat: "Pool", allure: "revealing", colors: "black swimwear", concept: "Swimwear option #2 matching style profile" }
              : { cat: "Lounge", allure: "modest", colors: "warm dark lounge set", concept: "Relaxed indoor evening outfit" },
            { cat: "Night", allure: "casual", colors: "soft pastel sleepwear", concept: "Comfortable sleepwear matching style profile" }
          ];
        }
      }

      state.clothing.lastPlan = plan.map((x) => `[${x.cat}${x.allure ? `, ${x.allure}` : ""}] ${x.colors ? `(${x.colors}) ` : ""}${x.concept}`);
      saveState(state, false);

      const chunks = [];
      for (let i = 0; i < plan.length; i += 3) chunks.push(plan.slice(i, i + 3));

      for (let b = 0; b < chunks.length; b++) {
        const chunk = chunks[b];
        const numbered = chunk.map((c, idx) => `${idx + 1}. [${c.cat}${c.allure ? `, ${c.allure}` : ""}] Colors: ${c.colors || "use preferred palette"} | Concept: ${c.concept}`).join("\n");
        let batchAdded = 0;

        for (let attempt = 0; attempt < 2 && batchAdded === 0; attempt++) {
          RUNTIME.busyText = `Step 4/5: Building outfits ${b + 1}/${chunks.length}${attempt ? " (retry)" : ""}…`;
          render(true);
          const existing = state.clothing.wardrobe.map((w) => w.name).slice(-18).join(", ");
          const execPrompt = `Output ONLY valid minified JSON. No markdown.
Build these EXACT ${chunk.length} planned outfits for ${getCharName()} (outerwear only, no underwear).
Planned Outfits:
${numbered}
Style & Palette: ${focusedStyle}
${allureCap.rule ? allureCap.rule + "\n" : ""}${dislikesStr ? `Strictly avoid: ${dislikesStr}.` : ""}
STRICT ITEM RULES (so image generation stays 100% consistent):
- Follow each planned concept and its EXACT colors.
- Set "allure" to one of: modest | casual | fitted | bold | revealing.
- NEVER leave "c" (color), "cut", or "mat" blank!
- For EVERY top/dress/hoodie: "cut" MUST state exact sleeve type (sleeveless, spaghetti-strap, short-sleeved, long-sleeved, off-shoulder, or halter), neckline (crew neck, scoop neck, V-neck, square neck), and length (cropped above waist, hip-length, mini).
- For EVERY bottom/skirt: "cut" MUST state waist rise and length (e.g. high-waisted ankle-length, high-waisted mini, high-waisted short).
- For EVERY bikini: "cut" MUST state strap/cup/bottom style (e.g. triangle tie-strap halter, high-cut tie-side).
- Write "n" as a vivid image-prompt-style garment phrase (NOT bare words like "hoodie" or "top"): e.g. "oversized drop-shoulder hoodie", "ribbed cropped baby tee", "high-waisted wide-leg cargo pants", "scrunch push-up gym leggings".
${existing ? `Do NOT reuse titles: ${existing}.` : ""}
JSON: {"outfits":[{"name":"Short Title","cat":"Everyday|Active|Casual|Lounge|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","intent":"short vibe","items":[{"n":"descriptive garment phrase","c":"exact color","cut":"sleeve/strap + neckline + length/rise","mat":"fit + fabric/finish"}]}]}`;

          const { raw, data: p } = await generateJson(execPrompt, true);
          const list = extractOutfitsFromParsed(p);
          if (list.length) {
            list.slice(0, chunk.length).forEach((o, idx) => {
              if (!o?.name) return;
              const nm = String(o.name).replace(/\bmicro-?mini\b/gi, "Mini Skirt").trim().slice(0, 70);
              if (state.clothing.wardrobe.some((w) => w.name.toLowerCase() === nm.toLowerCase())) return;
              const rawItems = Array.isArray(o.items) ? o.items : [];
              const itemNamesText = `${nm} ${rawItems.map((x) => typeof x === "string" ? x : (x?.n || x?.name || "")).join(" ")}`;
              if (matchesDislikes(itemNamesText, dislikes)) return;
              const items = rawItems.slice(0, 6).map((it) => normalizeGeneratedItem(it, styleCtx, "outer")).filter(Boolean);
              if (!items.length) return;
              const cat = String(o.cat || o.intendedFor || chunk[idx]?.cat || "Everyday").slice(0, 40);
              const intent = String(o.intent || "").slice(0, 100);
              const allure = normalizeAllure(o.allure) || normalizeAllure(chunk[idx]?.allure) || inferOutfitAllure({ name: nm, intendedFor: cat, intent }, items);
              const alIdx = ALLURE_LEVELS.indexOf(allure);
              if (alIdx > allureCap.capIdx) {
                if (allureCap.allowOneException && exceptionsUsed < 1) { exceptionsUsed++; }
                else return;
              }
              state.clothing.wardrobe.push({
                id: uid("wd"), name: nm,
                intendedFor: cat,
                allure,
                intent,
                items
              });
              added++; batchAdded++;
            });
          } else if (attempt === 1) {
            RUNTIME.lastBootstrapError = `Executor batch ${b + 1}/${chunks.length} invalid JSON: ${String(raw).slice(0, 90)}`;
            addEvent(state, RUNTIME.lastBootstrapError);
          }
          if (batchAdded === 0) await sleep(240);
        }
        if (b < chunks.length - 1) await sleep(220);
      }

      if (added > 0) {
        addEvent(state, `Wardrobe built via Atomic Planner→Executor (+${added} outfits, total ${state.clothing.wardrobe.length}${allureCap.capIdx < 4 ? `, cap=${ALLURE_LEVELS[allureCap.capIdx]}` : ""}).`);
        saveState(state, false);
        showToast(`Wardrobe ready (+${added} outfits).`, "success");
      } else {
        saveState(state, false);
        showToast("Wardrobe generation failed (see Debug).", "error");
      }
    } catch (e) {
      RUNTIME.lastBootstrapError = `Wardrobe error: ${e?.message || "unknown"}`;
      showToast(RUNTIME.lastBootstrapError, "error");
    } finally {
      RUNTIME.isBootstrapping = false;
      RUNTIME.busyText = "";
      render(true);
    }
  }

  async function runGenerateUnderwear() {
    if (RUNTIME.isBootstrapping) return;
    const { roleText, initCleanText } = getCharTexts();
    const state = getState();
    const focusedStyle = [state.clothing.styleProfile, extractStyleSection(roleText) || extractStyleSection(initCleanText)].filter(Boolean).join("\n").slice(0, 900) || roleText.slice(0, 1200);
    const styleCtx = `${focusedStyle}\n${roleText}`;
    const dislikesStr = state.clothing.dislikes.join(", ");
    RUNTIME.isBootstrapping = true; RUNTIME.busyText = "Step 5/5: Underwear sets…"; render(true);
    try {
      const prompt = `Output ONLY valid minified JSON. Create 6 underwear presets for ${getCharName()} (adult 18+).
STRICT rules: ${focusedStyle}
${dislikesStr ? `Avoid dislikes: ${dislikesStr}.` : ""}
Follow her exact preferred cuts and include variety within her style (2 matching sets, 1 mismatched combo, 1 bottom-only/no-bra, 1 lace/lingerie set, 1 commando with empty items []).
NEVER leave "c" (exact color), "cut" (strap/style), or "mat" (fabric/finish) blank for any item!
Write "n" as a vivid image-prompt-style phrase (NOT bare "bra" or "panties"): e.g. "scalloped floral lace push-up bra", "minimal seamless cotton string thong".
JSON: {"sets":[{"name":"Preset Name","type":"Matching|Mismatched|Bottom Only|Lingerie|Commando","items":[{"n":"descriptive garment phrase","c":"exact color","cut":"exact cut/straps","mat":"fabric/finish"}]}]}`;

      let added = 0;
      for (let attempt = 0; attempt < 2 && added === 0; attempt++) {
        const { raw, data: p } = await generateJson(prompt, true);
        if (Array.isArray(p?.sets)) {
          p.sets.slice(0, 6).forEach((s) => {
            if (!s?.name || state.clothing.underwearSets.some((u) => u.name.toLowerCase() === String(s.name).toLowerCase())) return;
            const items = (Array.isArray(s.items) ? s.items : []).slice(0, 4).map((it) => normalizeGeneratedItem(it, styleCtx, "underwear")).filter(Boolean);
            state.clothing.underwearSets.push({ id: uid("uw"), name: String(s.name).slice(0, 70), type: String(s.type || "Set").slice(0, 30), items });
            added++;
          });
          if (!state.clothing.items.some(isUnderwearItem) && state.clothing.underwearSets.length) switchUnderwear(state, state.clothing.underwearSets[0].id, false);
        } else if (attempt === 1) {
          RUNTIME.lastBootstrapError = `Underwear invalid JSON: ${String(raw).slice(0, 80)}`;
          addEvent(state, RUNTIME.lastBootstrapError);
        }
        if (added === 0) await sleep(240);
      }
      saveState(state, false);
      showToast(`Underwear ready (+${added} sets).`, added ? "success" : "error");
    } finally { RUNTIME.isBootstrapping = false; RUNTIME.busyText = ""; render(true); }
  }

  async function runGenerateSingleOutfit() {
    if (RUNTIME.isBootstrapping) return showToast("Es läuft bereits eine Generierung…", "info");
    if (typeof oc?.generateText !== "function") return showToast("oc.generateText nicht verfügbar.", "error");
    const state = getState();
    const domVal = document.querySelector('[data-set="clothing.wardrobePrompt"]')?.value;
    const desc = String(domVal ?? state.clothing.wardrobePrompt ?? "").trim();
    if (!desc) return showToast("Bitte zuerst eine Outfit-Beschreibung eingeben.", "error");
    state.clothing.wardrobePrompt = desc;

    const { roleText, initCleanText } = getCharTexts();
    const styleCtx = getStyleContext(state);
    RUNTIME.isBootstrapping = true;
    RUNTIME.busyText = "Erstelle einzelnes Outfit…";
    render(true);

    try {
      const prompt = `Output ONLY valid minified JSON. No markdown.
Create ONE specific outfit for ${getCharName()} based strictly on this request: "${desc}".
Style & color profile: "${state.clothing.styleProfile || extractStyleSection(roleText) || extractStyleSection(initCleanText) || "see description"}".
CRITICAL: Set "allure" (modest|casual|fitted|bold|revealing), and for EVERY item fill exact color ("c"), explicit sleeve/strap/neckline/length/rise ("cut"), and fabric/fit ("mat") so image generation stays consistent. Write "n" as a vivid image-prompt-style garment phrase (NOT bare words like "top" or "pants").
JSON: {"name":"Short Title","cat":"Everyday|Costume|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","intent":"short vibe","items":[{"n":"descriptive garment phrase","c":"exact color","cut":"sleeve/strap + neckline + length/rise","mat":"fit + fabric/finish"}]}`;

      const { raw, data } = await generateJson(prompt, true);
      const list = extractOutfitsFromParsed(data);
      const p = list[0] || (data?.outfit && isObj(data.outfit) ? data.outfit : null) || (data?.name ? data : null);

      if (p && p.name) {
        const nm = String(p.name).trim().slice(0, 70);
        const cat = String(p.cat || p.intendedFor || "Custom").slice(0, 40);
        const intent = String(p.intent || "").slice(0, 100);
        const items = (Array.isArray(p.items) ? p.items : []).slice(0, 8).map((i) => normalizeGeneratedItem(i, styleCtx, "outer")).filter(Boolean);
        const allure = normalizeAllure(p.allure) || inferOutfitAllure({ name: nm, intendedFor: cat, intent }, items);
        const entry = {
          id: uid("wd"), name: nm,
          intendedFor: cat,
          allure,
          intent,
          items
        };
        const idx = state.clothing.wardrobe.findIndex((w) => w.name.toLowerCase() === nm.toLowerCase());
        if (idx >= 0) {
          entry.id = state.clothing.wardrobe[idx].id;
          if (state.clothing.wardrobe[idx].reaction) entry.reaction = state.clothing.wardrobe[idx].reaction;
          if (state.clothing.wardrobe[idx].reactionNote) entry.reactionNote = state.clothing.wardrobe[idx].reactionNote;
          state.clothing.wardrobe[idx] = entry;
        } else {
          state.clothing.wardrobe.unshift(entry);
        }

        state.clothing.wardrobePrompt = "";
        addEvent(state, `Custom outfit created: "${nm}" (${allure}, ${items.length} items).`);
        saveState(state, false);
        showToast(`Outfit „${nm}“ hinzugefügt.`, "success");
      } else {
        RUNTIME.lastBootstrapError = `Custom outfit invalid JSON: ${String(raw).slice(0, 90)}`;
        addEvent(state, RUNTIME.lastBootstrapError);
        saveState(state, false);
        showToast("Outfit-JSON ungültig (siehe Diagnose).", "error");
      }
    } catch (e) {
      RUNTIME.lastBootstrapError = `Custom outfit error: ${e?.message || "unknown"}`;
      showToast(RUNTIME.lastBootstrapError, "error");
    } finally {
      RUNTIME.isBootstrapping = false;
      RUNTIME.busyText = "";
      render(true);
    }
  }

  // === engine/image.js ===
  function buildImagePrompt(state) {
    if (state.scene.image.promptOverride.trim()) return state.scene.image.promptOverride.trim();
    const p = state.scene.pose, w = state.world, imgCfg = state.scene.image;
    const parts = [];

    const shotMap = { closeup: "close-up portrait", bust: "bust shot chest up", cowboy: "medium-full shot mid-thigh up", full: "full body shot", wide: "wide environmental shot" };
    const oriMap = { front: "facing camera", "three-quarter": "three-quarter view", side: "side profile", back: "back view" };
    if (shotMap[p.shot]) parts.push(shotMap[p.shot]);
    if (oriMap[p.orientation]) parts.push(oriMap[p.orientation]);
    if (p.cameraAngle) parts.push(`${p.cameraAngle} angle`);

    const charDesc = [state.profile.visualAppearance.trim() || getCharName(), buildBodySummary(state.profile.body)].filter(Boolean).join(", ");
    const userDesc = state.profile.userVisualAppearance.trim() || "another person";
    if (p.subjects === "both") { parts.push(`${charDesc} with ${userDesc}`); if (p.interaction.trim()) parts.push(p.interaction.trim()); }
    else if (p.subjects === "user") parts.push(userDesc);
    else parts.push(charDesc);

    if (p.poseDescription.trim()) parts.push(p.poseDescription.trim());
    const loc = [w.locations.character.location, w.locations.character.position].filter(Boolean).join(", ");
    if (loc && loc !== "Unknown") parts.push(`in ${loc}`);
    parts.push(`${getTimeOfDay(w.time)} lighting`);

    if (p.subjects !== "user") {
      const wornOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
      const wornUw = state.clothing.items.filter((i) => i.status === "worn" && isUnderwearItem(i));
      const hasUpperOuter = wornOuter.some((i) => ["upper", "full", "jacket"].includes(classifyOuterSlot(i)));
      const hasLowerOuter = wornOuter.some((i) => ["lower", "full"].includes(classifyOuterSlot(i)));

      const visible = [...wornOuter];
      wornUw.forEach((u) => {
        const explicitVis = /visible|peek|showing|exposed|undressed/i.test(u.condition || "");
        const bra = isBraItem(u), bot = isBottomUwItem(u);
        const slotExposed = (bra && !hasUpperOuter) || (bot && !hasLowerOuter) || (!bra && !bot && (!hasUpperOuter || !hasLowerOuter));
        if (wornOuter.length === 0 || slotExposed || explicitVis) visible.push(u);
      });
      if (visible.length) parts.push(`wearing ${visible.map((i) => (i.visual && i.visual.trim()) ? i.visual.trim() : i.name).join(", ")}`);
      else parts.push("unclothed");

      const visualCond = (state.fast.phys.bodyCondition || []).filter((c) => /\b(wet|damp|sweat|flush|blush|messy|tousled|glisten|breathless)/i.test(c));
      if (visualCond.length) parts.push(visualCond.join(", "));
    }

    if (state.fast.mood.primary && state.fast.mood.primary !== "Neutral") parts.push(`${state.fast.mood.primary} expression`);

    const prefix = imgCfg.styleOverride.trim() || getCharField("imagePromptPrefix");
    const suffix = imgCfg.negativeOverride.trim() || getCharField("imagePromptSuffix");

    const seen = new Set();
    const deduped = `${prefix ? prefix.replace(/,\s*$/, "") + ", " : ""}${parts.join(", ")}`
      .split(",")
      .map((t) => t.trim())
      .filter((t) => {
        if (!t) return false;
        const k = t.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .join(", ");

    if (!suffix) return deduped;
    const cleanSuf = suffix.replace(/^[,\s]+/, "");
    return cleanSuf.startsWith("(") ? `${deduped} ${cleanSuf}` : `${deduped}, ${cleanSuf}`;
  }

  async function generateSceneImage() {
    if (RUNTIME.isGeneratingImage) return;
    if (typeof oc?.textToImage !== "function") return showToast("oc.textToImage unavailable.", "error");
    const state = getState();
    let prompt = buildImagePrompt(state);
    let negativePrompt = "";
    const negMatch = prompt.match(/\(negativePrompt:::([^)]+)\)/i);
    if (negMatch) {
      negativePrompt = negMatch[1].trim();
      prompt = prompt.replace(negMatch[0], "").replace(/,\s*,/g, ",").replace(/\s{2,}/g, " ").trim();
    } else if (state.scene.image.negativeOverride.trim() && !state.scene.image.negativeOverride.trim().startsWith("(")) {
      negativePrompt = state.scene.image.negativeOverride.trim();
    }
    RUNTIME.isGeneratingImage = true;
    RUNTIME.lastImagePrompt = prompt;
    render(false);
    try {
      const opts = { prompt };
      if (negativePrompt) opts.negativePrompt = negativePrompt;
      if (state.scene.image.resolution && state.scene.image.resolution !== "default") opts.resolution = state.scene.image.resolution;
      const res = await oc.textToImage(opts);
      const url = typeof res === "string" ? res : (res?.dataUrl || res?.url || res?.image || "");
      if (url) { RUNTIME.lastImageDataUrl = url; showToast("Image ready.", "success"); }
      else showToast("Empty image result.", "error");
    } catch (e) { showToast("Image error: " + (e?.message || "unknown"), "error"); }
    finally { RUNTIME.isGeneratingImage = false; render(false); }
  }

  // === ui/styles.js ===
  function postDeltaCardToChat(timeStr, deltas, timeAdded, stageChange = "") {
    const entries = Object.entries(deltas);
    if (!entries.length && !stageChange) return;
    const pill = (bg, bd, col, txt) => `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${bg};border:1px solid ${bd};color:${col};margin:2px 4px 2px 0;">${txt}</span>`;
    const pills = [];
    if (timeAdded > 0) pills.push(pill("rgba(56,139,253,0.14)", "rgba(56,139,253,0.45)", "#79c0ff", `+${timeAdded}m`));
    if (stageChange) pills.push(pill("rgba(163,113,247,0.16)", "rgba(163,113,247,0.5)", "#d2a8ff", escapeHtml(stageChange)));
    for (const [k, v] of entries) {
      const rawKey = k.split(".").pop();
      const txt = `${escapeHtml(rawKey)} ${v > 0 ? "+" : ""}${v}`;
      if (rawKey === "shyness") {
        pills.push(pill("rgba(139,148,158,0.16)", "rgba(139,148,158,0.45)", "#c9d1d9", txt));
      } else {
        const isGood = NEGATIVE_STATS.has(rawKey) ? v < 0 : v > 0;
        pills.push(isGood
          ? pill("rgba(63,185,80,0.14)", "rgba(63,185,80,0.45)", "#3fb950", txt)
          : pill("rgba(248,81,73,0.14)", "rgba(248,81,73,0.45)", "#f85149", txt));
      }
    }
    postHiddenFromAi(`<div style="background:#161b22;border:1px solid #30363d;border-radius:10px;padding:8px 10px;margin:4px 0;font-family:system-ui,-apple-system,sans-serif;"><div style="font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:#8b949e;margin-bottom:4px;">State Shift · ${escapeHtml(timeStr)}</div><div style="display:flex;flex-wrap:wrap;align-items:center;">${pills.join("")}</div></div>`);
  }

  function renderToastOnly() {
    let slot = document.getElementById("cwm-toast-slot");
    if (!slot) { slot = document.createElement("div"); slot.id = "cwm-toast-slot"; (document.body || document.documentElement).appendChild(slot); }
    slot.innerHTML = RUNTIME.toast ? `<div class="cwm-toast-fixed ${RUNTIME.toast.type}">${escapeHtml(RUNTIME.toast.msg)}</div>` : "";
  }

  function showToast(msg, type = "info", ms = 3800) {
    RUNTIME.toast = { msg: String(msg), type };
    if (RUNTIME.toastTimer) clearTimeout(RUNTIME.toastTimer);
    if (ms > 0) RUNTIME.toastTimer = setTimeout(() => { RUNTIME.toast = null; renderToastOnly(); }, ms);
    renderToastOnly();
  }

  function injectStyles() {
    if (document.getElementById("cwm7-styles")) return;
    const s = document.createElement("style");
    s.id = "cwm7-styles";
    s.textContent = `
      :root{color-scheme:dark;}
      html,body{margin:0;padding:0;background:#0b0f14;color:#e6edf3;color-scheme:dark;-webkit-tap-highlight-color:transparent;}
      #cwm-root{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.45;background:#0b0f14;min-height:100vh;padding-bottom:calc(74px + env(safe-area-inset-bottom,0px));}
      #cwm-root *{box-sizing:border-box;}
      @keyframes cwm-spin{to{transform:rotate(360deg);}}
      .cwm-spinner{width:15px;height:15px;border:2.5px solid #2d333b;border-top-color:#58a6ff;border-radius:50%;animation:cwm-spin .75s linear infinite;flex-shrink:0;}
      .cwm-hdr{position:sticky;top:0;z-index:20;background:rgba(19,25,34,0.96);backdrop-filter:blur(8px);border-bottom:1px solid #242d3a;padding:8px 58px 8px 12px;display:flex;flex-direction:column;gap:6px;}
      .cwm-hdr-top{display:flex;align-items:center;justify-content:space-between;gap:6px;}
      .cwm-hdr-id{display:flex;align-items:baseline;gap:6px;min-width:0;overflow:hidden;}
      .cwm-hdr-sub{font-size:11px;color:#8b949e;white-space:nowrap;}
      .cwm-hdr-acts{display:flex;align-items:center;gap:5px;flex-shrink:0;}
      .cwm-icon-btn{min-width:34px;height:34px;padding:0;border-radius:9px;border:1px solid #2e3948;background:#1c2430;color:#e6edf3;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}
      .cwm-icon-btn svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;}
      .cwm-icon-btn:disabled{opacity:.38;cursor:not-allowed;}
      .cwm-icon-btn.pri{background:#2374f2;border-color:#448aff;color:#fff;}
      .cwm-bnav{position:fixed;bottom:0;left:0;right:0;z-index:30;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;background:rgba(15,20,28,0.98);backdrop-filter:blur(12px);border-top:1px solid #26303d;padding:5px 6px calc(6px + env(safe-area-inset-bottom,0px));}
      .cwm-tab{appearance:none;border:0;background:transparent;color:#8b949e;font-size:10.5px;font-weight:600;min-height:48px;padding:4px 2px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-radius:10px;transition:color .12s,background .12s;}
      .cwm-tab svg{width:20px;height:20px;display:block;}
      .cwm-tab.active{color:#6cb6ff;background:rgba(88,166,255,0.14);}
      .cwm-busy{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:8px;background:rgba(210,153,34,0.16);border:1px solid #d29922;color:#f2cc60;font-size:12px;font-weight:600;}
      .cwm-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
      .cwm-title{font-size:16px;font-weight:700;color:#f0f6fc;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .cwm-chip{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:#1c2430;border:1px solid #2c3643;color:#c9d1d9;font-size:11px;white-space:nowrap;}
      .cwm-chip-btn{cursor:pointer;font-weight:600;min-height:30px;}
      .cwm-chip-on{background:rgba(63,185,80,0.18);border-color:rgba(63,185,80,0.55);color:#7ee787;}
      .cwm-chip-off{background:rgba(248,81,73,0.14);border-color:rgba(248,81,73,0.5);color:#ffa198;}
      .cwm-chip-stage{background:rgba(163,113,247,0.18);border-color:rgba(163,113,247,0.55);color:#d2a8ff;font-weight:600;}
      .cwm-chip-mood{background:rgba(88,166,255,0.16);border-color:rgba(88,166,255,0.5);color:#79c0ff;font-weight:600;}
      .cwm-chip-love{color:#7ee787;border-color:rgba(63,185,80,0.55);background:rgba(63,185,80,0.16);}
      .cwm-chip-limit{color:#ffa198;border-color:rgba(248,81,73,0.55);background:rgba(248,81,73,0.16);}
      .cwm-main{padding:9px 11px;display:flex;flex-direction:column;gap:8px;}
      .cwm-grid{display:grid;grid-template-columns:1fr;gap:6px;}
      .cwm-grid.c2{grid-template-columns:repeat(2,minmax(0,1fr));}
      .cwm-grid.c3{grid-template-columns:repeat(3,minmax(0,1fr));}
      .cwm-grid.c4{grid-template-columns:repeat(4,minmax(0,1fr));}
      .cwm-grp-lbl{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#7d8590;font-weight:700;padding:2px 2px 0;}
      .cwm-btn{min-height:40px;padding:6px 10px;border-radius:9px;border:1px solid #2c3643;background:#1c2430;color:#e6edf3;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:normal;text-align:center;line-height:1.2;}
      .cwm-btn:disabled{opacity:.48;cursor:not-allowed;}
      .cwm-btn-p{background:#2374f2;border-color:#448aff;color:#fff;}
      .cwm-btn-d{background:rgba(248,81,73,0.12);border-color:rgba(248,81,73,0.45);color:#ffa198;}
      .cwm-btn-sm{min-height:36px;font-size:12px;padding:5px 8px;}
      .cwm-btn-on{background:rgba(63,185,80,0.15);border-color:rgba(63,185,80,0.45);color:#7ee787;}
      .cwm-sec{border:1px solid #26303d;border-radius:10px;background:#131922;overflow:hidden;}
      .cwm-sec-hdr{width:100%;min-height:44px;padding:0 12px;border:0;background:#131922;color:#f0f6fc;font-size:13.5px;font-weight:600;cursor:pointer;display:flex;justify-content:space-between;align-items:center;}
      .cwm-sec-body{padding:12px;border-top:1px solid #1e2631;display:flex;flex-direction:column;gap:10px;}
      .cwm-tile{background:#131922;border:1px solid #222c3a;border-radius:8px;padding:6px 8px;display:flex;flex-direction:column;gap:4px;}
      .cwm-tile-top{display:flex;align-items:baseline;justify-content:space-between;gap:3px;}
      .cwm-lbl{font-size:9.5px;text-transform:uppercase;letter-spacing:.03em;color:#8b949e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .cwm-val{font-size:13px;font-weight:700;color:#f0f6fc;white-space:nowrap;}
      .cwm-dl{font-size:10px;font-weight:700;padding:0 3px;border-radius:3px;margin-left:2px;}
      .cwm-dl.pos{color:#3fb950;background:rgba(63,185,80,0.14);}
      .cwm-dl.neg{color:#f85149;background:rgba(248,81,73,0.14);}
      .cwm-bar{height:4px;background:#242f3e;border-radius:999px;overflow:hidden;}
      .cwm-bar>span{display:block;height:100%;background:#58a6ff;border-radius:999px;}
      .cwm-bar.ok>span{background:#3fb950;}
      .cwm-bar.love>span{background:#f778ba;}
      .cwm-bar.warn>span{background:#d29922;}
      .cwm-bar.bad>span{background:#f85149;}
      .cwm-bar.purp>span{background:#a371f7;}
      .cwm-seg{display:grid;gap:4px;background:#0d1218;border:1px solid #222c3a;border-radius:10px;padding:3px;}
      .cwm-seg.s3{grid-template-columns:repeat(3,minmax(0,1fr));}
      .cwm-seg.s4{grid-template-columns:repeat(4,minmax(0,1fr));}
      .cwm-seg-btn{appearance:none;border:0;background:transparent;color:#8b949e;font-size:12px;font-weight:600;min-height:34px;border-radius:7px;padding:4px 6px;cursor:pointer;transition:background .12s,color .12s;white-space:nowrap;}
      .cwm-seg-btn.active{background:#2374f2;color:#fff;}
      .cwm-pill-row{display:flex;flex-wrap:wrap;gap:5px;}
      .cwm-item-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:999px;background:#1c2430;border:1px solid #2c3643;color:#e6edf3;font-size:11.5px;font-weight:500;}
      .cwm-item-chip.uw{background:rgba(247,120,186,0.1);border-color:rgba(247,120,186,0.35);color:#f9b4d4;}
      .cwm-item-chip.off{opacity:.48;text-decoration:line-through;}
      .cwm-wd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;}
      .cwm-wd-list{display:flex;flex-direction:column;gap:8px;}
      .cwm-wd-card{background:#131922;border:1px solid #222c3a;border-radius:11px;padding:10px 11px;display:flex;flex-direction:column;gap:7px;min-width:0;}
      .cwm-wd-card.uw{border-color:rgba(247,120,186,0.3);}
      .cwm-wd-card.worn{border-color:#448aff;background:rgba(35,116,242,0.08);}
      .cwm-wd-top{display:flex;align-items:flex-start;justify-content:space-between;gap:6px;}
      .cwm-wd-name{font-size:13.5px;font-weight:700;color:#f0f6fc;line-height:1.25;}
      .cwm-wd-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:#8b949e;}
      .cwm-wd-items{font-size:11px;color:#9eaab8;line-height:1.3;flex:1;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
      .cwm-wd-item-list{display:flex;flex-direction:column;gap:5px;}
      .cwm-wd-item-row{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#dbe2ea;background:#0d1218;border:1px solid #1e2631;border-radius:8px;padding:6px 8px;line-height:1.35;}
      .cwm-slot-head{display:flex;align-items:center;justify-content:space-between;gap:6px;}
      .cwm-slot-badge{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:#9ecbff;letter-spacing:0.01em;}
      .cwm-slot-badge.uw{color:#f9b4d4;}
      .cwm-slot-badge svg{width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;}
      .cwm-slot-zone{font-size:10.5px;color:#7d8590;font-weight:600;}
      .cwm-slot-text{font-size:12px;color:#dbe2ea;line-height:1.35;}
      .cwm-wd-acts{display:flex;gap:5px;align-items:center;margin-top:2px;}
      .cwm-wd-acts .cwm-btn-sm{min-height:34px;padding:4px 10px;font-size:12px;}
      .cwm-wd-icon{min-width:34px;height:34px;padding:0;border-radius:8px;border:1px solid #2c3643;background:#1c2430;color:#c9d1d9;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}
      .cwm-wd-icon.d{background:rgba(248,81,73,0.1);border-color:rgba(248,81,73,0.4);color:#ffa198;}
      .cwm-wd-icon svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;}
      .cwm-menu-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;}
      .cwm-menu-tile{appearance:none;border:1px solid #222c3a;background:#131922;color:#c9d1d9;border-radius:10px;padding:8px 6px;min-height:54px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11px;font-weight:600;}
      .cwm-menu-tile.active{border-color:#448aff;background:rgba(35,116,242,0.14);color:#f0f6fc;}
      .cwm-menu-tile svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;}
      .cwm-card{background:#131922;border:1px solid #222b36;border-radius:10px;padding:11px 12px;display:flex;flex-direction:column;gap:8px;}
      .cwm-card-sub{background:#0d1218;border:1px solid #1e2631;border-radius:8px;padding:9px 10px;display:flex;flex-direction:column;gap:6px;}
      .cwm-in,.cwm-sel,.cwm-ta{width:100%;min-height:40px;background:#0d1218;border:1px solid #2c3643;color:#f0f6fc;border-radius:8px;padding:7px 10px;font-size:14px;font-family:inherit;}
      .cwm-ta{min-height:72px;resize:vertical;}
      .cwm-rng{width:100%;height:26px;accent-color:#58a6ff;}
      .cwm-muted{color:#8b949e;font-size:12px;}
      .cwm-kv{display:grid;grid-template-columns:64px minmax(0,1fr);gap:4px 8px;font-size:12.5px;align-items:start;}
      .cwm-kv>span:first-child{color:#8b949e;font-weight:600;}
      .cwm-pre{margin:0;font-size:11px;white-space:pre-wrap;word-break:break-word;background:#0d1218;border:1px solid #1e2631;padding:8px;border-radius:6px;color:#c9d1d9;}
      .cwm-img-frame{width:100%;border-radius:9px;display:block;border:1px solid #222b36;background:#0d1218;}
      .cwm-img-empty{border:1px dashed #2c3643;border-radius:9px;padding:28px 14px;text-align:center;color:#8b949e;font-size:12.5px;}
      .cwm-modal-bg{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.74);display:flex;align-items:center;justify-content:center;padding:12px;}
      .cwm-modal{width:100%;max-width:460px;max-height:90vh;overflow-y:auto;background:#131922;border:1px solid #388bfd;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;}
      .cwm-toast-fixed{position:fixed;bottom:calc(68px + env(safe-area-inset-bottom,0px));left:12px;right:12px;z-index:10000;padding:10px 14px;border-radius:9px;font-size:13px;font-weight:600;background:#1f2937;border:1px solid #388bfd;color:#cae8ff;box-shadow:0 6px 20px rgba(0,0,0,0.45);}
      .cwm-toast-fixed.error{background:#3b1416;border-color:#f85149;color:#ffdcd7;}
      .cwm-toast-fixed.success{background:#122d1a;border-color:#3fb950;color:#aff5b4;}
    `;
    document.head.appendChild(s);
  }

  // === ui/modals.js ===
  const itemsToLines = (items) => (items || []).map((i) => i.visual ? `${i.name} | ${i.visual}` : i.name).join("\n");
  const linesToItemsManual = (txt, layer) => String(txt || "").split("\n").map((l) => {
    const c = l.trim(); if (!c) return null;
    const sep = c.indexOf("|");
    const name = (sep !== -1 ? c.slice(0, sep) : c).trim().slice(0, 80);
    const visual = (sep !== -1 ? c.slice(sep + 1) : "").trim().slice(0, 260);
    return name ? { id: uid("cl"), name, visual, layer, status: "worn", condition: "Normal", type: "" } : null;
  }).filter(Boolean);

  function renderModal(state) {
    if (!RUNTIME.modal) return "";
    const { type, id } = RUNTIME.modal;
    if (type === "timeskip") {
      const nowM = (Number(state.world.time.hour) || 0) * 60 + (Number(state.world.time.minute) || 0);
      const nextSch = (state.fast.agenda.schedule || []).map((sc) => {
        if (sc.status !== "pending") return null;
        const m = String(sc.time || "").trim().match(/^(\d{1,2}):(\d{2})$/);
        if (!m) return null;
        let diff = (Number(m[1]) * 60 + Number(m[2])) - nowM;
        if (diff <= 0) diff += 1440;
        return { sc, diff };
      }).filter(Boolean).sort((a, b) => a.diff - b.diff)[0]?.sc || null;
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="timeskip">
        <div class="cwm-title">Zeitsprung & Übergang</div>
        <div class="cwm-muted">Dreht die Uhr weiter, aktualisiert Müdigkeit/Stimmung und schreibt automatisch eine kurze Zwischenstory in den Chat.</div>
        <div>
          <div class="cwm-lbl">Dauer</div>
          <select class="cwm-sel" name="skipMode">
            <option value="30">+30 Minuten</option>
            <option value="60" selected>+1 Stunde</option>
            <option value="120">+2 Stunden</option>
            <option value="240">+4 Stunden</option>
            ${nextSch ? `<option value="nextSch">Bis Termin: ${escapeHtml(nextSch.time)} — ${escapeHtml(nextSch.title)}</option>` : ""}
            <option value="sleep">Nächster Morgen (08:30 Uhr)</option>
          </select>
        </div>
        <div>
          <div class="cwm-lbl">Hinweis (optional)</div>
          <input class="cwm-in" name="skipHint" placeholder="Leer lassen = KI erfindet die Zwischenzeit selbst"/>
        </div>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Zeitsprung starten</button>
          <button type="button" class="cwm-btn" data-act="close">Abbrechen</button>
        </div>
      </div></div>`;
    }
    if (type === "onboarding") {
      const pi = state.profile.intimacy;
      const uName = getUserName(state);
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="onboarding">
        <div class="cwm-title">Spielstart-Setup</div>
        <div class="cwm-muted">Lege kurz fest, was zum Start gelten soll — leere Felder werden nicht erraten.</div>
        <div>
          <div class="cwm-lbl">Chat-Sprache</div>
          <select class="cwm-sel" name="language">
            <option value="auto" ${state.meta.language === "auto" ? "selected" : ""}>Automatisch (wie Startnachrichten)</option>
            <option value="de" ${state.meta.language === "de" ? "selected" : ""}>Deutsch</option>
            <option value="en" ${state.meta.language === "en" ? "selected" : ""}>Englisch</option>
          </select>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Dein Name</div><input class="cwm-in" name="userName" value="${escapeHtml(state.profile.userName)}" placeholder="${escapeHtml(uName)}"/></div>
          <div><div class="cwm-lbl">Deine Größe (optional)</div><input class="cwm-in" name="userSize" value="${escapeHtml(pi.userSize)}" placeholder="leer = nicht gesetzt"/></div>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Erfahrung (${escapeHtml(getCharName())})</div>${sel(EXP_LEVELS, pi.experienceLevel, `name="experienceLevel"`)}</div>
          <div><div class="cwm-lbl">Tabu-Grad</div>${sel(TABOO_LEVELS, pi.tabooLevel, `name="tabooLevel"`)}</div>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Größte bekannte Größe</div><input class="cwm-in" name="biggestKnownSize" value="${escapeHtml(pi.biggestKnownSize)}" placeholder="leer = unbekannt"/></div>
          <div><div class="cwm-lbl">Start-Allure-Limit</div>${sel(MAX_START_ALLURE_OPTIONS, state.clothing.maxStartAllure || "auto", `name="maxStartAllure"`)}</div>
        </div>
        <div class="cwm-lbl">Vorlieben & Limits</div>
        <select class="cwm-sel" name="prefMode">
          <option value="empty">Leer lassen (später selbst pflegen)</option>
          <option value="gen">Aus Charakter-Profil vorschlagen</option>
        </select>
        <textarea class="cwm-ta" name="kinkPrompt" placeholder="Hinweis für Vorlieben (füllt Vorschläge automatisch aus)">${escapeHtml(state.profile.kinkPrompt)}</textarea>
        <label class="cwm-row" style="gap:8px;font-size:12.5px;color:#dbe2ea;cursor:pointer;">
          <input type="checkbox" name="genOutfits" checked style="width:18px;height:18px;accent-color:#58a6ff;"/>
          <span>Outfits & Unterwäsche beim Start erstellen</span>
        </label>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Übernehmen & starten</button>
          <button type="button" class="cwm-btn" data-act="close">Später</button>
        </div>
      </div></div>`;
    }
    if (type === "importExport") {
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="import">
        <div class="cwm-title">Backup / Restore (v${VERSION} JSON)</div>
        <textarea class="cwm-ta" name="json" style="min-height:200px;font-family:monospace;font-size:11px;">${escapeHtml(JSON.stringify(state, null, 2))}</textarea>
        <div class="cwm-grid c3"><button type="button" class="cwm-btn" data-act="copyJson">Copy</button><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Import</button><button type="button" class="cwm-btn" data-act="close">Close</button></div>
      </div></div>`;
    }
    if (type === "loreExport") {
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="loreExport">
        <div class="cwm-title">Lorebook .txt Export (${(state.memory.archive || []).length} archived)</div>
        <div class="cwm-muted">Copy & upload to perchance.org/upload, then paste the URL into Character Editor → Advanced → Lorebook URLs.</div>
        <textarea class="cwm-ta" name="lore" style="min-height:200px;font-family:monospace;font-size:11px;">${escapeHtml(formatMemoryLorebookText(state))}</textarea>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="copyLore">Copy .txt</button><button type="button" class="cwm-btn" data-act="close">Close</button></div>
      </div></div>`;
    }
    if (type === "memAdd") {
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="memAdd">
        <div class="cwm-title">Add Long-Term Memory</div>
        <textarea class="cwm-ta" name="text" placeholder="Short self-contained fact, promise, or insider…"></textarea>
        <input class="cwm-in" name="tags" placeholder="Optional tags (comma separated)"/>
        ${sel(["1", "2", "3"], "2", `name="importance"`)}
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "wdEdit" || type === "uwEdit") {
      const isUw = type === "uwEdit";
      const arr = isUw ? state.clothing.underwearSets : state.clothing.wardrobe;
      const item = id ? arr.find((x) => x.id === id) : null;
      const curAllure = !isUw ? inferOutfitAllure(item, item?.items) : "";
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="${type}">
        <input type="hidden" name="id" value="${escapeHtml(item?.id || "")}"/>
        <div class="cwm-title">${item ? "Edit" : "Add"} ${isUw ? "Underwear Set" : "Outfit"}</div>
        <div class="cwm-lbl">Name</div>
        <input class="cwm-in" name="name" value="${escapeHtml(item?.name || "")}" placeholder="Outfit Name"/>
        ${isUw
          ? `<div class="cwm-lbl">Type</div><input class="cwm-in" name="cat" value="${escapeHtml(item?.type || "")}" placeholder="Matching / Bottom Only / Lingerie / Commando"/>`
          : `<div class="cwm-grid c2"><div><div class="cwm-lbl">Category</div><input class="cwm-in" name="cat" value="${escapeHtml(item?.intendedFor || "")}" placeholder="Everyday / Going Out / Pool / Night"/></div><div><div class="cwm-lbl">Allure</div>${sel(ALLURE_LEVELS, curAllure, `name="allure"`)}</div></div>`}
        <div class="cwm-lbl">Items (1 per line: Chat Name | Image Visual Prompt)</div>
        <textarea class="cwm-ta" name="items" style="min-height:130px;" placeholder="deep burgundy crop top | deep burgundy sleeveless scoop neck cropped cotton top">${escapeHtml(itemsToLines(item?.items))}</textarea>
        <div class="cwm-muted">Manual edits are saved verbatim and synced immediately if currently worn.</div>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "clEdit") {
      const item = id ? state.clothing.items.find((x) => x.id === id) : null;
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="clEdit">
        <input type="hidden" name="id" value="${escapeHtml(item?.id || "")}"/>
        <div class="cwm-title">${item ? "Edit" : "Add"} Active Item</div>
        <div class="cwm-lbl">Chat Name (with color)</div>
        <input class="cwm-in" name="name" value="${escapeHtml(item?.name || "")}" placeholder="e.g. deep burgundy ribbed crop top"/>
        <div class="cwm-lbl">Image Visual Prompt (color + sleeves/cut + fabric)</div>
        <textarea class="cwm-ta" name="visual" placeholder="e.g. deep burgundy sleeveless scoop neck cropped skin-tight ribbed cotton top">${escapeHtml(item?.visual || "")}</textarea>
        <div class="cwm-grid c2">${sel(["outer", "underwear"], item?.layer || "outer", `name="layer"`)}${sel(CLOTHING_STATUSES, item?.status || "worn", `name="status"`)}</div>
        <div class="cwm-lbl">Condition</div>
        <input class="cwm-in" name="condition" value="${escapeHtml(item?.condition || "Normal")}" placeholder="Normal / wet / visible"/>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "schEdit") {
      const sc = id ? state.fast.agenda.schedule.find((x) => x.id === id) : null;
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="schEdit">
        <input type="hidden" name="id" value="${escapeHtml(sc?.id || "")}"/>
        <div class="cwm-title">${sc ? "Edit" : "Add"} Schedule Item</div>
        <input class="cwm-in" name="time" value="${escapeHtml(sc?.time || "21:00")}" placeholder="HH:MM"/>
        <input class="cwm-in" name="title" value="${escapeHtml(sc?.title || "")}" placeholder="Plan / Commitment"/>
        ${sel(SCHEDULE_STATUSES, sc?.status || "pending", `name="status"`)}
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "prefEdit") {
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="prefEdit">
        <div class="cwm-title">Add Preference / Hard Limit</div>
        <input class="cwm-in" name="label" placeholder="e.g. Playful teasing, Soft praise, Humiliation"/>
        ${sel(PREF_RATINGS, "curious", `name="rating"`)}
        <input class="cwm-in" name="note" placeholder="Optional short note"/>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "npcEdit") {
      const n = id ? state.world.npcs.find((x) => x.id === id) : null;
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="npcEdit">
        <input type="hidden" name="id" value="${escapeHtml(n?.id || "")}"/>
        <div class="cwm-title">${n ? "Edit" : "Add"} NPC</div>
        <input class="cwm-in" name="name" value="${escapeHtml(n?.name || "")}" placeholder="Name"/>
        <input class="cwm-in" name="relation" value="${escapeHtml(n?.relation || "")}" placeholder="Relation"/>
        <input class="cwm-in" name="location" value="${escapeHtml(n?.location || "")}" placeholder="Location"/>
        <input class="cwm-in" name="status" value="${escapeHtml(n?.status || "")}" placeholder="Status"/>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    return "";
  }

  function handleModalSave(modalEl) {
    if (!modalEl) return;
    const t = modalEl.dataset.modalForm;
    const getVal = (name) => String(modalEl.querySelector(`[name="${name}"]`)?.value ?? "");
    const s = getState();
    const upsert = (arr, item) => { const idx = arr.findIndex((x) => x.id === item.id); if (idx >= 0) arr[idx] = item; else arr.push(item); };
    let isClothingEdit = false;

    if (t === "timeskip") {
      const skipMode = getVal("skipMode") || "60";
      const skipHint = getVal("skipHint").trim().slice(0, 240);
      RUNTIME.modal = null;
      render(true);
      runTimeSkip(skipMode, skipHint);
      return;
    } else if (t === "onboarding") {
      const prevLang = s.meta.language || "auto";
      const lang = getVal("language");
      s.meta.language = LANGUAGES.includes(lang) ? lang : "auto";
      s.profile.userName = getVal("userName").trim().slice(0, 40);
      const exp = getVal("experienceLevel");
      if (EXP_LEVELS.includes(exp)) s.profile.intimacy.experienceLevel = exp;
      const tab = getVal("tabooLevel");
      if (TABOO_LEVELS.includes(tab)) s.profile.intimacy.tabooLevel = tab;
      s.profile.intimacy.biggestKnownSize = getVal("biggestKnownSize").trim().slice(0, 30);
      s.profile.intimacy.userSize = getVal("userSize").trim().slice(0, 30);
      const cap = getVal("maxStartAllure");
      if (MAX_START_ALLURE_OPTIONS.includes(cap)) s.clothing.maxStartAllure = cap;
      s.profile.kinkPrompt = getVal("kinkPrompt").trim().slice(0, 2000);
      const genPreferences = getVal("prefMode") === "gen" || s.profile.kinkPrompt.length > 0;
      const genOutfits = !!modalEl.querySelector('[name="genOutfits"]')?.checked;
      const wantTranslate = (s.meta.language === "de" || s.meta.language === "en") && canTranslateOpening();
      s.meta.onboarded = true;
      const { baseInhib } = getTabooBaseline(s);
      if (!s.meta.bootstrapped) s.fast.taboo.inhibition = baseInhib;
      saveState(s, true);
      RUNTIME.modal = null;
      render(true);
      if (!s.meta.bootstrapped) {
        runFullBootstrap(false, { genOutfits, genPreferences, translateOpening: wantTranslate });
      } else if (wantTranslate && s.meta.language !== prevLang) {
        runTranslateOpeningMessages(s.meta.language);
      } else if (genPreferences && !s.profile.intimacy.preferences.length) {
        runGenerateIntimacy(true);
      } else {
        showToast("Setup gespeichert.", "success");
      }
      return;
    } else if (t === "import") {
      const parsed = extractJson(getVal("json"), false);
      if (!parsed) return showToast("Invalid JSON.", "error");
      saveState(sanitizeState(deepMerge(parsed, SCHEMA_DEFAULTS), parsed.meta), false);
    } else if (t === "wdEdit" || t === "uwEdit") {
      const isUw = t === "uwEdit";
      const nm = getVal("name").trim().slice(0, 70);
      if (!nm) return showToast("Please enter a name.", "error");
      const id = getVal("id").trim() || uid(isUw ? "uw" : "wd");
      const items = linesToItemsManual(getVal("items"), isUw ? "underwear" : "outer");

      if (isUw) {
        const old = s.clothing.underwearSets.find((x) => x.id === id);
        upsert(s.clothing.underwearSets, { id, name: nm, type: getVal("cat").trim().slice(0, 30) || "Set", items });
        const isCurrentUw = s.clothing.lastUnderwearId === id ||
          (old && s.clothing.activeUnderwearName.toLowerCase() === old.name.toLowerCase()) ||
          s.clothing.activeUnderwearName.toLowerCase() === nm.toLowerCase();
        if (isCurrentUw) {
          const keptOuter = s.clothing.items.filter((i) => !isUnderwearItem(i));
          s.clothing.items = [...keptOuter, ...deepClone(items)];
          s.clothing.activeUnderwearName = nm;
          s.clothing.lastUnderwearId = id;
          isClothingEdit = true;
        }
      } else {
        const old = s.clothing.wardrobe.find((x) => x.id === id);
        const cat = getVal("cat").trim().slice(0, 40) || "Everyday";
        const allure = normalizeAllure(getVal("allure")) || inferOutfitAllure({ name: nm, intendedFor: cat, intent: old?.intent || "" }, items);
        upsert(s.clothing.wardrobe, { id, name: nm, intendedFor: cat, allure, intent: old?.intent || "", items });
        const isCurrentWd = (old && s.clothing.outfit.name.toLowerCase() === old.name.toLowerCase()) ||
          s.clothing.outfit.name.toLowerCase() === nm.toLowerCase();
        if (isCurrentWd) {
          const keptUw = s.clothing.items.filter(isUnderwearItem);
          s.clothing.outfit.name = nm;
          s.clothing.outfit.intendedFor = cat;
          s.clothing.outfit.allure = allure;
          s.clothing.items = [...deepClone(items), ...keptUw];
          isClothingEdit = true;
        }
      }
    } else if (t === "clEdit") {
      const nm = getVal("name").trim().slice(0, 80);
      if (!nm) return showToast("Please enter an item name.", "error");
      isClothingEdit = true;
      upsert(s.clothing.items, {
        id: getVal("id").trim() || uid("cl"),
        name: nm,
        visual: getVal("visual").trim().slice(0, 260),
        layer: getVal("layer") === "underwear" ? "underwear" : "outer",
        status: CLOTHING_STATUSES.includes(getVal("status")) ? getVal("status") : "worn",
        condition: getVal("condition").trim().slice(0, 40) || "Normal",
        type: ""
      });
    } else if (t === "schEdit") {
      const time = getVal("time").trim().slice(0, 10);
      const title = getVal("title").trim().slice(0, 80);
      if (!time || !title) return showToast("Enter time and title.", "error");
      upsert(s.fast.agenda.schedule, {
        id: getVal("id").trim() || uid("sch"),
        time, title,
        status: SCHEDULE_STATUSES.includes(getVal("status")) ? getVal("status") : "pending"
      });
    } else if (t === "prefEdit") {
      const label = getVal("label").trim().slice(0, 60);
      if (!label) return showToast("Enter a preference label.", "error");
      s.profile.intimacy.preferences.push({
        id: uid("pref"), label,
        rating: PREF_RATINGS.includes(getVal("rating")) ? getVal("rating") : "curious",
        note: getVal("note").trim().slice(0, 100)
      });
    } else if (t === "memAdd") {
      const text = getVal("text").trim();
      if (!text) return showToast("Enter a memory fact.", "error");
      const tags = getVal("tags").split(",").map((x) => x.trim()).filter(Boolean);
      const imp = clamp(getVal("importance") || 2, 1, 3);
      addMemoryArchiveEntry(s, text, tags, imp);
    } else if (t === "npcEdit") {
      const nm = getVal("name").trim().slice(0, 50);
      if (!nm) return showToast("Enter an NPC name.", "error");
      upsert(s.world.npcs, {
        id: getVal("id").trim() || uid("npc"),
        name: nm,
        relation: getVal("relation").trim().slice(0, 40),
        location: getVal("location").trim().slice(0, 50) || "Off-screen",
        status: getVal("status").trim().slice(0, 60)
      });
    }

    saveState(s, isClothingEdit || (t !== "wdEdit" && t !== "uwEdit" && t !== "import"), isClothingEdit);
    RUNTIME.modal = null;
    showToast("Saved.", "success");
    render(true);
  }

  // === ui/render.js ===
  const sec = (k, title, body) => `<div class="cwm-sec"><button type="button" class="cwm-sec-hdr" data-act="sec" data-k="${k}"><span>${escapeHtml(title)}</span><span>${RUNTIME.openSections[k] ? "▾" : "▸"}</span></button>${RUNTIME.openSections[k] ? `<div class="cwm-sec-body">${body}</div>` : ""}</div>`;
  const slider = (path, label, val, min = 0) => `<div class="cwm-field"><div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">${escapeHtml(label)}</span><span class="cwm-chip">${clamp(val, min, 100)}</span></div><input type="range" class="cwm-rng" min="${min}" max="100" value="${clamp(val, min, 100)}" data-set="${path}" data-num="1"/></div>`;
  const sel = (opts, cur, extra) => `<select class="cwm-sel" ${extra}>${opts.map((o) => `<option value="${o}" ${o === cur ? "selected" : ""}>${o}</option>`).join("")}</select>`;
  const bullets = (items, empty) => {
    const names = (items || []).map((i) => (typeof i === "string" ? i : (i?.name || i?.n || "")).trim()).filter(Boolean);
    return names.length ? `<ul style="margin:2px 0 2px 16px;padding:0;font-size:12px;color:#c9d1d9;">${names.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>` : `<div class="cwm-muted">${escapeHtml(empty)}</div>`;
  };

  const SLOT_ICONS = {
    upper: `<svg viewBox="0 0 24 24"><path d="M16 4l4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3c1 1.5 2.5 2 4 2s3-.5 4-2z"/></svg>`,
    jacket: `<svg viewBox="0 0 24 24"><path d="M15 3l5 4-2 5-2-1v10H8V11l-2 1-2-5 5-4"/><path d="M12 3v18"/></svg>`,
    lower: `<svg viewBox="0 0 24 24"><path d="M6 4h12l-1 16h-4l-1-9-1 9H7z"/></svg>`,
    full: `<svg viewBox="0 0 24 24"><path d="M9 3h6l1 6 3 12H5L8 9z"/><path d="M8 9h8"/></svg>`,
    footwear: `<svg viewBox="0 0 24 24"><path d="M4 16v-4l5 1 4-4 3 3 4 2v2z"/><path d="M4 18h16"/></svg>`,
    bra: `<svg viewBox="0 0 24 24"><path d="M6 6v5M18 6v5"/><path d="M4 13a4 4 0 0 0 8 0 4 4 0 0 0 8 0"/><path d="M4 16h16"/></svg>`,
    panty: `<svg viewBox="0 0 24 24"><path d="M4 7h16l-6 11h-4z"/></svg>`,
    other: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 8v8M8 12h8"/></svg>`
  };

  function getItemDisplayText(item) {
    if (typeof item === "string") return item.trim();
    const nm = String(item?.name || item?.n || "").trim();
    const vis = String(item?.visual || "").replace(/\s+/g, " ").trim();
    if (vis && vis.length > nm.length + 4) return vis;
    return nm || vis;
  }

  function renderItemRows(items, emptyText) {
    const list = (items || []).filter((i) => getItemDisplayText(i));
    if (!list.length) return `<div class="cwm-muted">${escapeHtml(emptyText)}</div>`;
    return `<div class="cwm-wd-item-list">${list.map((i) => {
      const text = getItemDisplayText(i);
      const slot = getGarmentSlotInfo(i);
      const isUw = isUnderwearItem(i);
      const cond = (i && typeof i === "object" && i.condition && i.condition !== "Normal") ? ` <span class="cwm-muted">(${escapeHtml(i.condition)})</span>` : "";
      return `<div class="cwm-wd-item-row"><div class="cwm-slot-head"><span class="cwm-slot-badge${isUw ? " uw" : ""}">${SLOT_ICONS[slot.key] || SLOT_ICONS.other}<span>${escapeHtml(slot.label)}</span></span><span class="cwm-slot-zone">${escapeHtml(slot.zone)}</span></div><div class="cwm-slot-text">${escapeHtml(text)}${cond}</div></div>`;
    }).join("")}</div>`;
  }

  const ICONS = {
    refresh: `<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v5.5h-5.5"/></svg>`,
    undo: `<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>`,
    edit: `<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`,
    now: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2" opacity=".75"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2" opacity=".75"/></svg>`,
    image: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3.5 5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM5 18h14l-4.5-6-3.5 4.5-2.3-2.9L5 18z"/></svg>`,
    style: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.2 3a4.2 4.2 0 0 1-8.4 0L3 5.5 5.2 10l2.8-1.4V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V8.6L18.8 10 21 5.5 16.2 3z"/></svg>`,
    state: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 17h3v4H4v-4zm6.5-7h3v11h-3V10zM17 4h3v17h-3V4z"/></svg>`,
    more: `<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="6" r="2.2"/><circle cx="12" cy="6" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="6" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="18" cy="12" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="12" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/></svg>`,
    mWorld: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>`,
    mSes: `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>`,
    mNpc: `<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17.5" cy="9.5" r="2.5"/><path d="M16 14.5a4.5 4.5 0 0 1 5 4.5"/></svg>`,
    mMem: `<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z"/><path d="M4 5.5v16"/></svg>`,
    mProf: `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`,
    mSys: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>`
  };

  function render(force = true) {
    injectStyles();
    let root = document.getElementById("cwm-root");
    if (!root) {
      root = document.createElement("div"); root.id = "cwm-root";
      (document.body || document.documentElement).prepend(root);
      bindEvents(root);
    }
    const ae = document.activeElement;
    const modalInDom = !!root.querySelector(".cwm-modal-bg");
    if (RUNTIME.modal && modalInDom) {
      RUNTIME.pendingRender = true; return;
    }
    if (!force && (RUNTIME.modal || (ae && root.contains(ae) && ["TEXTAREA", "INPUT", "SELECT"].includes(ae.tagName) && ae.type !== "range"))) {
      RUNTIME.pendingRender = true; return;
    }
    RUNTIME.pendingRender = false;

    const s = getState(), f = s.fast, r = s.slow.relationship, w = s.world, o = s.meta.options, img = s.scene.image, p = s.scene.pose, pi = s.profile.intimacy;
    const uName = getUserName(s), chName = getCharName();
    const busy = RUNTIME.isBootstrapping || RUNTIME.isProcessing || !!RUNTIME.busyText;
    const tab = ["now", "image", "style", "state", "more"].includes(RUNTIME.activeTab) ? RUNTIME.activeTab : "now";

    const tile = (lbl, val, pct, dk, barCls = "") => {
      const d = dk ? RUNTIME.lastDeltas[dk] : 0;
      const rk = dk ? dk.split(".").pop() : "";
      const isNeutral = rk === "shyness";
      const good = NEGATIVE_STATS.has(rk) ? d < 0 : d > 0;
      return `<div class="cwm-tile"><div class="cwm-tile-top"><span class="cwm-lbl">${escapeHtml(lbl)}</span><span class="cwm-val">${escapeHtml(String(val))}${d ? `<span class="cwm-dl ${isNeutral ? "" : (good ? "pos" : "neg")}">${d > 0 ? "+" : ""}${d}</span>` : ""}</span></div>${typeof pct === "number" ? `<div class="cwm-bar ${barCls}"><span style="width:${clamp(pct)}%"></span></div>` : ""}</div>`;
    };

    const segBar = (key, cur, opts, colsCls) => `<div class="cwm-seg ${colsCls}">${opts.map(([v, l]) => `<button type="button" class="cwm-seg-btn ${cur === v ? "active" : ""}" data-act="subView" data-k="${key}" data-v="${v}">${escapeHtml(l)}</button>`).join("")}</div>`;

    const wornOuterItems = s.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const outerNames = wornOuterItems.map((i) => i.name);
    const uwNames = s.clothing.items.filter((i) => i.status === "worn" && isUnderwearItem(i)).map((i) => i.name);
    const curAllure = outerNames.length ? inferOutfitAllure(s.clothing.outfit, wornOuterItems) : "revealing";
    const curOutfitLower = String(s.clothing.outfit?.name || "").toLowerCase();
    const curUwLower = String(s.clothing.activeUnderwearName || "").toLowerCase();
    const pf = (v) => (v === true ? "Ja" : v === false ? "Nein" : "?");
    const sizeTier = computeSizeTier(pi);
    const ses = f.session || SCHEMA_DEFAULTS.fast.session;
    const hasSes = ses.type && ses.type !== "none" && String(ses.title || "").trim();

    let bodyHtml = "";

    if (tab === "now") {
      const setupCard = !s.meta.onboarded ? `
        <div class="cwm-card" style="border-color:#388bfd;background:rgba(35,116,242,0.08);">
          <div class="cwm-row" style="justify-content:space-between;">
            <strong style="font-size:13.5px;">Spielstart-Setup</strong>
            <span class="cwm-chip cwm-chip-stage">Optional</span>
          </div>
          <div class="cwm-muted">Wähle bewusst Sprache, Name, Erfahrung, Kleidungslimit & Vorlieben — nichts wird ungefragt erraten.</div>
          <div class="cwm-grid c2">
            <button type="button" class="cwm-btn cwm-btn-p cwm-btn-sm" data-act="modal" data-m="onboarding">Setup starten</button>
            <button type="button" class="cwm-btn cwm-btn-sm" data-act="skipOnboard">Überspringen</button>
          </div>
        </div>` : "";
      // Full German labels without truncation — unified 3-group model matching Stats tab 1:1
      bodyHtml = `${setupCard}
        <div class="cwm-row">
          <span class="cwm-chip cwm-chip-stage">${escapeHtml(r.stage)}</span>
          <span class="cwm-chip cwm-chip-mood">${escapeHtml(f.mood.primary)}</span>
          <span class="cwm-chip">${escapeHtml(formatTime(w.time))}</span>
          <span class="cwm-chip">${escapeHtml(w.privacy)}</span>
        </div>
        <div class="cwm-grp-lbl">Beziehung</div>
        <div class="cwm-grid c2">
          ${tile("Vertrauen", r.trust, r.trust, "slow.relationship.trust", "ok")}
          ${tile("Zuneigung", r.affection, r.affection, "slow.relationship.affection", "ok")}
          ${tile("Körperliche Anziehung", r.physicalAttraction, r.physicalAttraction, "slow.relationship.physicalAttraction", "love")}
          ${tile("Romantische Anziehung", r.attraction, r.attraction, "slow.relationship.attraction", "purp")}
          ${tile("Nähe", r.closeness, r.closeness, "slow.relationship.closeness", "")}
          ${tile("Groll", r.resentment, r.resentment, "slow.relationship.resentment", "bad")}
          ${tile("Stimmung", f.mood.primary, null, null, "")}
        </div>
        <div class="cwm-grp-lbl">Stimmung & Körper</div>
        <div class="cwm-grid c2">
          ${tile("Laune", f.mood.valence, (f.mood.valence + 100) / 2, "fast.mood.valence", "")}
          ${tile("Stress", f.mood.stress, f.mood.stress, "fast.mood.stress", "warn")}
          ${tile("Frust", f.mood.frustration, f.mood.frustration, "fast.mood.frustration", "bad")}
          ${tile("Scham", f.mood.shyness, f.mood.shyness, "fast.mood.shyness", "love")}
          ${tile("Energie", f.phys.energy, f.phys.energy, "fast.phys.energy", "ok")}
          ${tile("Müdigkeit", f.phys.fatigue, f.phys.fatigue, "fast.phys.fatigue", "warn")}
          ${tile("Spannung", f.phys.tension, f.phys.tension, "fast.phys.tension", "warn")}
          ${tile("Sozialer Akku", f.agenda.socialBattery, f.agenda.socialBattery, "fast.agenda.socialBattery", "ok")}
        </div>
        <div class="cwm-grp-lbl">Intim & Grenzen</div>
        <div class="cwm-grid c2">
          ${tile("Erregung", f.intimacy.arousal, f.intimacy.arousal, "fast.intimacy.arousal", "love")}
          ${tile("Verlangen", f.intimacy.desire, f.intimacy.desire, "fast.intimacy.desire", "purp")}
          ${tile("Hemmung", f.taboo.inhibition, f.taboo.inhibition, "fast.taboo.inhibition", "warn")}
          ${tile("Konflikt", f.taboo.innerConflict, f.taboo.innerConflict, "fast.taboo.innerConflict", "warn")}
          ${tile("Schuld", f.taboo.guilt, f.taboo.guilt, "fast.taboo.guilt", "bad")}
          ${tile("Allure", curAllure, null, null, "")}
        </div>
        <div class="cwm-card">
          <div class="cwm-kv">
            <span>${escapeHtml(uName)}</span><span>${escapeHtml([w.locations.user.location, w.locations.user.position].filter(Boolean).join(" — ") || "Unbekannt")}</span>
            <span>${escapeHtml(chName)}</span><span>${escapeHtml([w.locations.character.location, w.locations.character.position].filter(Boolean).join(" — ") || "Unbekannt")}</span>
            <span>Nähe</span><span>Sehen: ${pf(w.proximity.canSee)} · Hören: ${pf(w.proximity.canHear)} · Touch: ${pf(w.proximity.canTouch)}</span>
            <span>Outfit</span><span>${escapeHtml(outerNames.join(", ") || "Unbekleidet")}</span>
            <span>Drunter</span><span>${escapeHtml(uwNames.join(", ") || s.clothing.activeUnderwearName || "Nichts")}</span>
            ${f.phys.bodyCondition.length ? `<span>Körper</span><span>${escapeHtml(f.phys.bodyCondition.join(", "))}</span>` : ""}
            ${hasSes ? `<span>Session</span><span>${escapeHtml(ses.title)} (${escapeHtml(ses.type)}${ses.round ? ` Runde ${ses.round}` : ""})</span>` : ""}
            ${f.agenda.currentGoal ? `<span>Ziel</span><span>${escapeHtml(f.agenda.currentGoal)}</span>` : ""}
            ${f.openThreads.length ? `<span>Offen</span><span>${escapeHtml(f.openThreads.join(" · "))}</span>` : ""}
          </div>
          ${w.pendingNpcEvent ? `<div style="color:#f2cc60;font-size:12px;"><strong>NPC-Event:</strong> ${escapeHtml(w.pendingNpcEvent)}</div>` : ""}
        </div>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-p" data-act="genImg" ${RUNTIME.isGeneratingImage ? "disabled" : ""}>${RUNTIME.isGeneratingImage ? "Bild wird erstellt…" : "Schnellbild"}</button>
          <button type="button" class="cwm-btn" data-act="modal" data-m="timeskip" ${busy ? "disabled" : ""}>Zeitsprung</button>
        </div>
        <div class="cwm-grid c4">
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="15">+15 Min</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="60">+1 Std</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="shortcut" data-v="shower">Dusche</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="shortcut" data-v="sleep">Schlaf</button>
        </div>`;
    } else if (tab === "image") {
      const livePrompt = buildImagePrompt(s);
      const previewBlock = RUNTIME.isGeneratingImage
        ? `<div class="cwm-card cwm-row" style="justify-content:center;padding:28px 12px;"><div class="cwm-spinner"></div><span class="cwm-muted">Bild wird gerendert…</span></div>`
        : (RUNTIME.lastImageDataUrl
          ? `<div class="cwm-card"><img class="cwm-img-frame" src="${escapeHtml(RUNTIME.lastImageDataUrl)}"/><div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="sendImg">In Chat senden</button><button type="button" class="cwm-btn" data-act="genImg">Neu rendern</button></div></div>`
          : `<div class="cwm-img-empty">Noch kein Bild gerendert.<br/>Tippe unten auf <strong>Bild generieren</strong>.</div>`);

      const shotChips = `<div class="cwm-pill-row">${SHOT_OPTIONS.map((sh) => `<button type="button" class="cwm-chip cwm-chip-btn ${p.shot === sh ? "cwm-chip-mood" : ""}" data-act="setVal" data-k="scene.pose.shot" data-v="${sh}">${sh}</button>`).join("")}</div>`;

      const poseInner = `
        <button type="button" class="cwm-btn cwm-btn-sm ${p.locked ? "cwm-btn-p" : ""}" data-act="togPoseLock">Pose sperren: ${p.locked ? "AN" : "AUS"}</button>
        <div class="cwm-grid c3">
          <div><div class="cwm-lbl">Personen</div>${sel(SUBJECT_OPTIONS, p.subjects, `data-set="scene.pose.subjects"`)}</div>
          <div><div class="cwm-lbl">Blickrichtung</div>${sel(ORIENTATION_OPTIONS, p.orientation, `data-set="scene.pose.orientation"`)}</div>
          <div><div class="cwm-lbl">Winkel</div>${sel(ANGLE_OPTIONS, p.cameraAngle, `data-set="scene.pose.cameraAngle"`)}</div>
        </div>
        <textarea class="cwm-ta" data-set="scene.pose.poseDescription" placeholder="Pose-Beschreibung">${escapeHtml(p.poseDescription)}</textarea>
        <input class="cwm-in" value="${escapeHtml(p.interaction)}" data-set="scene.pose.interaction" placeholder="Interaktion (bei subjects=both)"/>`;

      const advInner = `
        <div class="cwm-lbl">Style-Prefix Override</div>
        <input class="cwm-in" value="${escapeHtml(img.styleOverride)}" data-set="scene.image.styleOverride" placeholder="${escapeHtml(getCharField("imagePromptPrefix") || "leer = Perchance-Standard")}"/>
        <div class="cwm-lbl">Negative / Suffix Override</div>
        <input class="cwm-in" value="${escapeHtml(img.negativeOverride)}" data-set="scene.image.negativeOverride" placeholder="${escapeHtml(getCharField("imagePromptSuffix") || "(negativePrompt:::blurry)")}"/>
        <div class="cwm-lbl">Manueller Prompt</div>
        <textarea class="cwm-ta" data-set="scene.image.promptOverride" placeholder="Leer lassen für automatischen Prompt">${escapeHtml(img.promptOverride)}</textarea>
        <div class="cwm-lbl">Live-Prompt-Vorschau</div>
        <pre class="cwm-pre" id="cwm-img-preview-pre">${escapeHtml(livePrompt)}</pre>`;

      bodyHtml = `
        ${previewBlock}
        <button type="button" class="cwm-btn cwm-btn-p" data-act="genImg" ${RUNTIME.isGeneratingImage ? "disabled" : ""}>${RUNTIME.isGeneratingImage ? "Rendert…" : "Bild generieren"}</button>
        <div class="cwm-card">
          <div class="cwm-lbl">Ausschnitt</div>
          ${shotChips}
          <div class="cwm-grid c2">
            <div><div class="cwm-lbl">Auto-Bild</div><button type="button" class="cwm-btn cwm-btn-sm" style="width:100%;" data-act="cycleAutoImg">${o.autoImageMode.toUpperCase()}</button></div>
            <div><div class="cwm-lbl">Auflösung</div>${sel(RES_OPTIONS, img.resolution, `data-set="scene.image.resolution"`)}</div>
          </div>
        </div>
        ${sec("pose", `Pose & Kamera${p.locked ? " (gesperrt)" : ""}`, poseInner)}
        ${sec("imgAdv", "Overrides & Live-Prompt", advInner)}`;
    } else if (tab === "style") {
      const sv = ["all", "outer", "under", "profile"].includes(RUNTIME.styleView) ? RUNTIME.styleView : "all";

      // Active worn garments with clear slot icon, type label, worn zone & image-style description
      const activePills = s.clothing.items.map((i) => {
        const uwCls = isUnderwearItem(i) ? " uw" : "";
        const offCls = i.status !== "worn" ? " off" : "";
        const slot = getGarmentSlotInfo(i);
        const text = getItemDisplayText(i);
        const cond = i.condition !== "Normal" ? ` · ${i.condition}` : "";
        return `<button type="button" class="cwm-wd-item-row" style="width:100%;text-align:left;cursor:pointer;${i.status !== "worn" ? "opacity:.48;text-decoration:line-through;" : ""}" data-act="togCl" data-id="${i.id}" title="Antippen zum An-/Ausziehen"><div class="cwm-slot-head"><span class="cwm-slot-badge${uwCls}">${SLOT_ICONS[slot.key] || SLOT_ICONS.other}<span>${escapeHtml(slot.label)}</span></span><span class="cwm-slot-zone">${escapeHtml(slot.zone)}${i.status !== "worn" ? " · Aus" : ""}</span></div><div class="cwm-slot-text">${escapeHtml(text)}${escapeHtml(cond)}</div></button>`;
      }).join("");

      const heroCard = `
        <div class="cwm-card">
          <div class="cwm-row" style="justify-content:space-between;">
            <strong style="font-size:15px;">${escapeHtml(s.clothing.outfit.name || "Aktuelles Outfit")}</strong>
            <span class="cwm-chip">${escapeHtml(s.clothing.outfit.intendedFor || "Alltag")} · ${escapeHtml(curAllure)}</span>
          </div>
          <div class="cwm-wd-item-list">${activePills || `<span class="cwm-muted">Keine Kleidungsstücke aktiv.</span>`}</div>
          <div class="cwm-grid c2">
            <button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="clEdit">+ Teil hinzufügen</button>
            <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="saveWd">Als Outfit speichern</button>
            <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="undress" data-v="outer">Oberteile ausziehen</button>
            <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="undress" data-v="all">Alles ausziehen</button>
          </div>
          <details>
            <summary class="cwm-muted" style="cursor:pointer;font-size:12px;">Outfit-Metadaten bearbeiten</summary>
            <div class="cwm-grid c2" style="margin-top:8px;">
              <div><div class="cwm-lbl">Name</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.name)}" data-set="clothing.outfit.name"/></div>
              <div><div class="cwm-lbl">Allure</div>${sel(ALLURE_LEVELS, curAllure, `data-set="clothing.outfit.allure"`)}</div>
              <div><div class="cwm-lbl">Kategorie</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.intendedFor)}" data-set="clothing.outfit.intendedFor"/></div>
              <div><div class="cwm-lbl">Vibe / Anlass</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.intent)}" data-set="clothing.outfit.intent"/></div>
            </div>
          </details>
        </div>`;

      const wdCard = (wd) => {
        const al = inferOutfitAllure(wd, wd.items);
        const isWorn = curOutfitLower && String(wd.name || "").toLowerCase() === curOutfitLower;
        return `<div class="cwm-wd-card${isWorn ? " worn" : ""}">
          <div class="cwm-wd-top">
            <div class="cwm-wd-name">${escapeHtml(wd.name)}</div>
            <button type="button" class="cwm-chip cwm-chip-btn ${["loved", "liked"].includes(wd.reaction) ? "cwm-chip-love" : (wd.reaction === "disliked" ? "cwm-chip-limit" : "")}" style="min-height:26px;padding:2px 8px;font-size:11px;" data-act="cycleWdReact" data-id="${wd.id}">${escapeHtml(wd.reaction || "Bewerten")}</button>
          </div>
          <div class="cwm-wd-meta"><span>${escapeHtml(al)}</span><span>· ${escapeHtml(wd.intendedFor)}</span>${wd.intent ? `<span>· ${escapeHtml(wd.intent)}</span>` : ""}</div>
          ${renderItemRows(wd.items, "Keine Teile gespeichert")}
          ${wd.reactionNote ? `<div class="cwm-muted" style="font-size:11px;">Feedback: ${escapeHtml(wd.reactionNote)}</div>` : ""}
          <div class="cwm-wd-acts">
            <button type="button" class="cwm-btn cwm-btn-sm ${isWorn ? "cwm-btn-on" : "cwm-btn-p"}" style="flex:1;" data-act="wearWd" data-id="${wd.id}">${isWorn ? "Aktiv" : "Anziehen"}</button>
            <button type="button" class="cwm-wd-icon" data-act="modal" data-m="wdEdit" data-id="${wd.id}" title="Bearbeiten">${ICONS.edit}</button>
            <button type="button" class="cwm-wd-icon d" data-act="delWd" data-id="${wd.id}" title="Löschen">${ICONS.trash}</button>
          </div>
        </div>`;
      };

      const uwCard = (u) => {
        const isWorn = curUwLower && String(u.name || "").toLowerCase() === curUwLower;
        return `<div class="cwm-wd-card uw${isWorn ? " worn" : ""}">
          <div class="cwm-wd-top">
            <div class="cwm-wd-name">${escapeHtml(u.name)}</div>
            <span class="cwm-chip">${escapeHtml(u.type || "Set")}</span>
          </div>
          ${renderItemRows(u.items, "Ohne (Commando)")}
          <div class="cwm-wd-acts">
            <button type="button" class="cwm-btn cwm-btn-sm ${isWorn ? "cwm-btn-on" : "cwm-btn-p"}" style="flex:1;" data-act="wearUw" data-id="${u.id}">${isWorn ? "Aktiv" : "Anziehen"}</button>
            <button type="button" class="cwm-wd-icon" data-act="modal" data-m="uwEdit" data-id="${u.id}" title="Bearbeiten">${ICONS.edit}</button>
            <button type="button" class="cwm-wd-icon d" data-act="delUw" data-id="${u.id}" title="Löschen">${ICONS.trash}</button>
          </div>
        </div>`;
      };

      let listHtml = "";
      if (sv === "all" || sv === "outer") {
        listHtml += `
          <div class="cwm-row" style="justify-content:space-between;">
            <span class="cwm-grp-lbl">Outfits (${s.clothing.wardrobe.length})</span>
            <div class="cwm-row">
              <button type="button" class="cwm-chip cwm-chip-btn" data-act="genWd" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Generieren (12)</button>
              <button type="button" class="cwm-chip cwm-chip-btn" data-act="modal" data-m="wdEdit">+ Neu</button>
              <button type="button" class="cwm-chip cwm-chip-btn cwm-chip-limit" data-act="trimBold" ${s.clothing.wardrobe.length ? "" : "disabled"}>Bold aussortieren</button>
            </div>
          </div>
          <div class="cwm-row">
            <input class="cwm-in" style="flex:1;" value="${escapeHtml(s.clothing.wardrobePrompt)}" data-set="clothing.wardrobePrompt" placeholder="Einzelnes Outfit beschreiben…"/>
            <button type="button" class="cwm-btn cwm-btn-p" data-act="genOne" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Erstellen</button>
          </div>
          ${s.clothing.wardrobe.length
            ? `<div class="cwm-wd-list">${s.clothing.wardrobe.map(wdCard).join("")}</div>`
            : `<div class="cwm-card-sub cwm-muted">Noch keine Outfits gespeichert.</div>`}`;
      }
      if (sv === "all" || sv === "under") {
        listHtml += `
          <div class="cwm-row" style="justify-content:space-between;margin-top:${sv === "all" ? "4px" : "0"};">
            <span class="cwm-grp-lbl">Unterwäsche (${s.clothing.underwearSets.length})</span>
            <div class="cwm-row">
              <button type="button" class="cwm-chip cwm-chip-btn" data-act="genUw" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Generieren (6)</button>
              <button type="button" class="cwm-chip cwm-chip-btn" data-act="modal" data-m="uwEdit">+ Neu</button>
            </div>
          </div>
          ${s.clothing.underwearSets.length
            ? `<div class="cwm-wd-list">${s.clothing.underwearSets.map(uwCard).join("")}</div>`
            : `<div class="cwm-card-sub cwm-muted">Noch keine Unterwäsche-Sets.</div>`}`;
      }
      if (sv === "profile") {
        listHtml += `
          <div class="cwm-card">
            <div class="cwm-grid c2" style="align-items:end;">
              <div><div class="cwm-lbl">Start-Allure-Limit</div>${sel(MAX_START_ALLURE_OPTIONS, s.clothing.maxStartAllure || "auto", `data-set="clothing.maxStartAllure"`)}</div>
              <button type="button" class="cwm-btn cwm-btn-d" data-act="trimBold" ${s.clothing.wardrobe.length ? "" : "disabled"}>Bold aussortieren</button>
            </div>
            <div class="cwm-lbl">Stil- & Farbprofil</div>
            <textarea class="cwm-ta" data-set="clothing.styleProfile">${escapeHtml(s.clothing.styleProfile)}</textarea>
            <div class="cwm-lbl">No-Gos / Abneigungen</div>
            <input class="cwm-in" value="${escapeHtml((s.clothing.dislikes || []).join(", "))}" data-csv="clothing.dislikes" placeholder="z.B. slacks, mom jeans"/>
            <div class="cwm-grid c2">
              <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clrWd">Outfits leeren</button>
              <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clrUw">Unterwäsche leeren</button>
            </div>
            ${s.clothing.lastPlan.length ? `<details class="cwm-card-sub"><summary class="cwm-muted" style="cursor:pointer;">Letzter Plan (${s.clothing.lastPlan.length})</summary><pre class="cwm-pre" style="margin-top:6px;">${escapeHtml(s.clothing.lastPlan.map((l, idx) => `${idx + 1}. ${l}`).join("\n"))}</pre></details>` : ""}
          </div>`;
      }

      bodyHtml = `
        ${heroCard}
        ${segBar("styleView", sv, [["all", "Alles"], ["outer", "Outfits"], ["under", "Drunter"], ["profile", "Profil"]], "s4")}
        ${listHtml}`;
    } else if (tab === "state") {
      const stv = ["mood", "rel", "intim"].includes(RUNTIME.statsView) ? RUNTIME.statsView : "mood";
      let pane = "";
      if (stv === "mood") {
        pane = `<div class="cwm-card">
          <div class="cwm-lbl">Hauptstimmung</div>
          <input class="cwm-in" value="${escapeHtml(f.mood.primary)}" data-set="fast.mood.primary"/>
          <div class="cwm-lbl">Körperzustand-Tags</div>
          <input class="cwm-in" value="${escapeHtml(f.phys.bodyCondition.join(", "))}" data-csv="fast.phys.bodyCondition" placeholder="nass, gerötet, zerzaust"/>
          <div class="cwm-grid c2">
            ${slider("fast.mood.valence", "Laune", f.mood.valence, -100)}
            ${slider("fast.mood.stress", "Stress", f.mood.stress)}
            ${slider("fast.mood.frustration", "Frust", f.mood.frustration)}
            ${slider("fast.mood.shyness", "Scham", f.mood.shyness)}
            ${slider("fast.phys.energy", "Energie", f.phys.energy)}
            ${slider("fast.phys.fatigue", "Müdigkeit", f.phys.fatigue)}
            ${slider("fast.phys.tension", "Spannung", f.phys.tension)}
            ${slider("fast.agenda.socialBattery", "Sozialer Akku", f.agenda.socialBattery)}
          </div>
        </div>`;
      } else if (stv === "rel") {
        pane = `<div class="cwm-card">
          <div class="cwm-lbl">Beziehungsstufe</div>
          ${sel(REL_STAGES, r.stage, `data-set="slow.relationship.stage"`)}
          <div class="cwm-lbl">Ausgangslage</div>
          <input class="cwm-in" value="${escapeHtml(s.profile.relationshipBaseline)}" data-set="profile.relationshipBaseline"/>
          <div class="cwm-grid c2">
            ${slider("slow.relationship.trust", "Vertrauen", r.trust)}
            ${slider("slow.relationship.affection", "Zuneigung", r.affection)}
            ${slider("slow.relationship.physicalAttraction", "Körperliche Anziehung", r.physicalAttraction)}
            ${slider("slow.relationship.attraction", "Romantische Anziehung", r.attraction)}
            ${slider("slow.relationship.closeness", "Nähe", r.closeness)}
            ${slider("slow.relationship.resentment", "Groll", r.resentment)}
          </div>
          <div class="cwm-lbl">Eigenschaften</div>
          <input class="cwm-in" value="${escapeHtml(s.slow.traits.join(", "))}" data-csv="slow.traits"/>
          <div class="cwm-lbl">Gewohnheiten</div>
          <input class="cwm-in" value="${escapeHtml(s.slow.habits.join(", "))}" data-csv="slow.habits"/>
          <div class="cwm-lbl">Gelernte Vorlieben</div>
          <input class="cwm-in" value="${escapeHtml(s.slow.learnedPrefs.join(", "))}" data-csv="slow.learnedPrefs"/>
          <div class="cwm-lbl">Meilensteine</div>
          ${bullets(s.slow.milestones, "Noch keine.")}
        </div>`;
      } else {
        pane = `<div class="cwm-card">
          <div class="cwm-muted">Hemmung, Konflikt und Schuld wirken nicht nur bei Intimität, sondern auch bei gewagten Outfits, geteilten Räumen und Spielen.</div>
          <div class="cwm-grid c2">
            ${slider("fast.intimacy.arousal", "Erregung", f.intimacy.arousal)}
            ${slider("fast.intimacy.desire", "Verlangen", f.intimacy.desire)}
            ${slider("fast.taboo.inhibition", "Hemmung", f.taboo.inhibition)}
            ${slider("fast.taboo.innerConflict", "Konflikt", f.taboo.innerConflict)}
            ${slider("fast.taboo.guilt", "Schuld", f.taboo.guilt)}
          </div>
          <div class="cwm-card-sub">
            <div class="cwm-row" style="justify-content:space-between;">
              <span class="cwm-lbl">Profil & Größe</span>
              <span id="cwm-size-tier-chip" class="cwm-chip ${sizeTier === "extreme" ? "cwm-chip-limit" : (sizeTier === "large" ? "cwm-chip-stage" : "")}">Stufe: ${escapeHtml(sizeTier.toUpperCase())}</span>
            </div>
            <div class="cwm-grid c3">
              <div><div class="cwm-lbl">Erfahrung</div>${sel(EXP_LEVELS, pi.experienceLevel, `data-set="profile.intimacy.experienceLevel"`)}</div>
              <div><div class="cwm-lbl">Tabu-Grad</div>${sel(TABOO_LEVELS, pi.tabooLevel, `data-set="profile.intimacy.tabooLevel"`)}</div>
              <div><div class="cwm-lbl">Größe</div>${sel(SIZE_IMPACTS, pi.sizeImpact, `data-set="profile.intimacy.sizeImpact"`)}</div>
            </div>
            <div class="cwm-grid c2">
              <div><div class="cwm-lbl">Größte bekannte</div><input class="cwm-in" value="${escapeHtml(pi.biggestKnownSize)}" data-set="profile.intimacy.biggestKnownSize" placeholder="leer = unbekannt"/></div>
              <div><div class="cwm-lbl">${escapeHtml(uName)}s Größe</div><input class="cwm-in" value="${escapeHtml(pi.userSize)}" data-set="profile.intimacy.userSize" placeholder="leer = nicht gesetzt"/></div>
            </div>
            <div class="cwm-grid c2">
              <button type="button" class="cwm-btn cwm-btn-sm ${pi.hasSeenUser ? "cwm-btn-on" : ""}" data-act="togSeen">Gesehen: ${pi.hasSeenUser ? "JA" : "NEIN"}</button>
              <button type="button" class="cwm-btn cwm-btn-sm" data-act="afterglow">Afterglow</button>
            </div>
          </div>
          <div class="cwm-grid c2">
            <input class="cwm-in" value="${escapeHtml(pi.roleDynamics.outerPersona)}" data-set="profile.intimacy.roleDynamics.outerPersona" placeholder="Äußere Rolle"/>
            <input class="cwm-in" value="${escapeHtml(pi.roleDynamics.naturalTendency)}" data-set="profile.intimacy.roleDynamics.naturalTendency" placeholder="Natürliche Tendenz"/>
          </div>
          <textarea class="cwm-ta" data-set="profile.kinkPrompt" placeholder="Optionaler Hinweis für die Generierung">${escapeHtml(s.profile.kinkPrompt)}</textarea>
          <div class="cwm-grid c2">
            <button type="button" class="cwm-btn cwm-btn-p" data-act="modal" data-m="prefEdit">+ Vorliebe / Limit</button>
            <button type="button" class="cwm-btn" data-act="genInt" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Vorlieben generieren</button>
          </div>
          <div class="cwm-wd-grid">
            ${pi.preferences.map((pr) => `<div class="cwm-wd-card"><div class="cwm-wd-top"><div class="cwm-wd-name">${escapeHtml(pr.label)}</div><button type="button" class="cwm-chip cwm-chip-btn ${["love", "like"].includes(pr.rating) ? "cwm-chip-love" : (pr.rating === "hard_limit" ? "cwm-chip-limit" : "")}" style="min-height:24px;padding:1px 7px;font-size:10.5px;" data-act="cyclePref" data-id="${pr.id}">${escapeHtml(pr.rating)}</button></div>${pr.note ? `<div class="cwm-muted" style="font-size:11.5px;">${escapeHtml(pr.note)}</div>` : ""}<div class="cwm-wd-acts"><button type="button" class="cwm-wd-icon d" data-act="delPref" data-id="${pr.id}" title="Löschen">${ICONS.trash}</button></div></div>`).join("") || `<div class="cwm-muted" style="grid-column:span 2;">Noch keine Vorlieben.</div>`}
          </div>
        </div>`;
      }
      bodyHtml = `
        ${segBar("statsView", stv, [["mood", "Stimmung"], ["rel", "Beziehung"], ["intim", "Intim & Grenzen"]], "s3")}
        ${pane}`;
    } else {
      const mv = ["world", "session", "npcs", "memory", "profile", "sys"].includes(RUNTIME.moreView) ? RUNTIME.moreView : "world";
      const menuTiles = [
        ["world", "Welt", ICONS.mWorld],
        ["session", hasSes ? "Session •" : "Session", ICONS.mSes],
        ["npcs", `NPCs (${w.npcs.length})`, ICONS.mNpc],
        ["memory", `Archiv (${(s.memory.archive || []).length})`, ICONS.mMem],
        ["profile", "Profil", ICONS.mProf],
        ["sys", "System", ICONS.mSys]
      ];
      let pane = "";
      if (mv === "world") {
        pane = `<div class="cwm-card">
          <div class="cwm-grid c2">
            <input class="cwm-in" type="date" value="${formatDate(w.time)}" data-date="1"/>
            <input class="cwm-in" type="time" value="${formatClock(w.time)}" data-clock="1"/>
          </div>
          <div class="cwm-grid c3">
            <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="15">+15 Min</button>
            <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="60">+1 Std</button>
            <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="1440">+1 Tag</button>
          </div>
          <div class="cwm-lbl">Privatsphäre</div>
          <div class="cwm-pill-row">${PRIVACY_LEVELS.map((lv) => `<button type="button" class="cwm-chip cwm-chip-btn ${w.privacy === lv ? "cwm-chip-mood" : ""}" data-act="setVal" data-k="world.privacy" data-v="${lv}">${lv}</button>`).join("")}</div>
          <div class="cwm-lbl">Bekannte Orte</div>
          <input class="cwm-in" value="${escapeHtml((w.places || []).join(", "))}" data-csv="world.places" placeholder="Schlafzimmer, Flur, Wohnzimmer, Küche, Pool"/>
          <div class="cwm-grid c2">
            <input class="cwm-in" value="${escapeHtml(w.locations.user.location)}" data-set="world.locations.user.location" placeholder="${escapeHtml(uName)} Raum"/>
            <input class="cwm-in" value="${escapeHtml(w.locations.user.position)}" data-set="world.locations.user.position" placeholder="${escapeHtml(uName)} Position"/>
            <input class="cwm-in" value="${escapeHtml(w.locations.character.location)}" data-set="world.locations.character.location" placeholder="${escapeHtml(chName)} Raum"/>
            <input class="cwm-in" value="${escapeHtml(w.locations.character.position)}" data-set="world.locations.character.position" placeholder="${escapeHtml(chName)} Position"/>
          </div>
          <input class="cwm-in" value="${escapeHtml(w.proximity.description)}" data-set="world.proximity.description" placeholder="Abstand / Sichtbeschreibung"/>
          <div class="cwm-grid c3">${["canSee", "canHear", "canTouch"].map((k) => `<button type="button" class="cwm-btn cwm-btn-sm" data-act="cycleProx" data-k="${k}">${k === "canSee" ? "Sehen" : (k === "canHear" ? "Hören" : "Touch")}: ${pf(w.proximity[k])}</button>`).join("")}</div>
        </div>`;
      } else if (mv === "session") {
        pane = `<div class="cwm-card">
          <div class="cwm-row" style="justify-content:space-between;">
            <span class="cwm-lbl">Gemeinsame Session</span>
            <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clrSession">Leeren</button>
          </div>
          <div class="cwm-grid c2">
            <div><div class="cwm-lbl">Typ</div>${sel(SESSION_TYPES, ses.type, `data-set="fast.session.type"`)}</div>
            <div><div class="cwm-lbl">Phase</div>${sel(SESSION_PHASES, ses.phase, `data-set="fast.session.phase"`)}</div>
          </div>
          <input class="cwm-in" value="${escapeHtml(ses.title)}" data-set="fast.session.title" placeholder="Titel (z.B. Spiel, Anprobe, Spaziergang)"/>
          <div class="cwm-grid c2">
            <div><div class="cwm-lbl">Zug</div>${sel(SESSION_TURNS, ses.turn, `data-set="fast.session.turn"`)}</div>
            <div><div class="cwm-lbl">Runde</div><input class="cwm-in" type="number" min="0" value="${escapeHtml(ses.round || 0)}" data-set="fast.session.round" data-num="1"/></div>
          </div>
          <input class="cwm-in" value="${escapeHtml(ses.rules)}" data-set="fast.session.rules" placeholder="Regeln / Einsatz"/>
          <input class="cwm-in" value="${escapeHtml((ses.history || []).join(", "))}" data-csv="fast.session.history" placeholder="Erledigt (max 5)"/>
          <input class="cwm-in" value="${escapeHtml(ses.note)}" data-set="fast.session.note" placeholder="Notiz"/>
          <div class="cwm-lbl">Aktuelles Ziel</div>
          <input class="cwm-in" value="${escapeHtml(f.agenda.currentGoal)}" data-set="fast.agenda.currentGoal" placeholder="Leer lassen falls keins"/>
          <div class="cwm-lbl">Offene Fäden (max 3)</div>
          <input class="cwm-in" value="${escapeHtml(f.openThreads.join(", "))}" data-csv="fast.openThreads"/>
          <div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">Zeitplan (${f.agenda.schedule.length})</span><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="schEdit">+ Termin</button></div>
          ${f.agenda.schedule.map((sc) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(sc.time)} — ${escapeHtml(sc.title)}</strong><span class="cwm-chip">${escapeHtml(sc.status)}</span></div><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="togSch" data-id="${sc.id}">${sc.status === "pending" ? "Erledigt" : "Öffnen"}</button><button type="button" class="cwm-wd-icon" data-act="modal" data-m="schEdit" data-id="${sc.id}" title="Bearbeiten">${ICONS.edit}</button><button type="button" class="cwm-wd-icon d" data-act="delSch" data-id="${sc.id}" title="Löschen">${ICONS.trash}</button></div></div>`).join("") || `<div class="cwm-muted">Keine Termine.</div>`}
        </div>`;
      } else if (mv === "npcs") {
        pane = `<div class="cwm-card">
          <div class="cwm-grid c2"><button type="button" class="cwm-btn" data-act="modal" data-m="npcEdit">+ NPC</button><button type="button" class="cwm-btn cwm-btn-p" data-act="npcPing">Ping auslösen</button></div>
          ${w.npcs.map((n) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(n.name)}</strong><span class="cwm-chip">${escapeHtml(n.location)}</span></div><div class="cwm-muted">${escapeHtml(n.relation)} · ${escapeHtml(n.status)}</div><div class="cwm-wd-acts"><button type="button" class="cwm-wd-icon" data-act="modal" data-m="npcEdit" data-id="${n.id}" title="Bearbeiten">${ICONS.edit}</button><button type="button" class="cwm-wd-icon d" data-act="delNpc" data-id="${n.id}" title="Löschen">${ICONS.trash}</button></div></div>`).join("") || `<div class="cwm-muted">Noch keine NPCs.</div>`}
        </div>`;
      } else if (mv === "memory") {
        pane = `<div class="cwm-card">
          <div class="cwm-lbl">Zusammenfassung</div>
          <textarea class="cwm-ta" data-set="memory.summary">${escapeHtml(s.memory.summary)}</textarea>
          <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-sm" data-act="summarizeNow">Jetzt zusammenfassen</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clearLog">Log leeren</button></div>
          <div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">Archiv: ${(s.memory.archive || []).length}/${MAX_ARCHIVE_ENTRIES}</span><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="modal" data-m="memAdd">+ Eintrag</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="loreExport">Lorebook .txt</button></div></div>
          ${(s.memory.archive || []).slice(-6).reverse().map((m) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">${escapeHtml(m.time || "")}</span><span class="cwm-chip">P${escapeHtml(m.importance || 2)}</span></div><div class="cwm-muted">${escapeHtml(m.text)}</div><div class="cwm-wd-acts"><button type="button" class="cwm-wd-icon d" data-act="delMem" data-id="${m.id}" title="Löschen">${ICONS.trash}</button></div></div>`).join("") || `<div class="cwm-muted">Noch keine archivierten Fakten.</div>`}
          <div class="cwm-lbl">Snapshots: ${s.snapshots.length}/${MAX_SNAPSHOTS}</div>
          ${s.memory.events.slice(-10).reverse().map((e) => `<div class="cwm-card-sub"><div class="cwm-lbl">${escapeHtml(e.time)}</div><div class="cwm-muted">${escapeHtml(e.text)}</div></div>`).join("") || `<div class="cwm-muted">Noch keine Events.</div>`}
        </div>`;
      } else if (mv === "profile") {
        pane = `<div class="cwm-card">
          <button type="button" class="cwm-btn cwm-btn-p" data-act="bootCore" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Körper & Stil neu auslesen</button>
          <div class="cwm-lbl">Gesicht / Haar / Alter / Haut</div>
          <textarea class="cwm-ta" data-set="profile.visualAppearance">${escapeHtml(s.profile.visualAppearance)}</textarea>
          <div class="cwm-grid c2">
            <div><div class="cwm-lbl">Dein Name</div><input class="cwm-in" value="${escapeHtml(s.profile.userName)}" data-set="profile.userName" placeholder="${escapeHtml(uName)}"/></div>
            <div><div class="cwm-lbl">Dein Aussehen</div><input class="cwm-in" value="${escapeHtml(s.profile.userVisualAppearance)}" data-set="profile.userVisualAppearance" placeholder="groß, schlank, dunkles Haar"/></div>
          </div>
          <div class="cwm-grid c2">
            ${slider("profile.body.muscleTone", "Muskeltonus", s.profile.body.muscleTone)}
            ${slider("profile.body.bodyFat", "Weichheit", s.profile.body.bodyFat)}
            ${BODY_TEXT_FIELDS.map(([k, l, ph]) => `<div><div class="cwm-lbl">${escapeHtml(l)}</div><input class="cwm-in" value="${escapeHtml(s.profile.body[k] || "")}" data-set="profile.body.${k}" placeholder="${escapeHtml(ph)}"/></div>`).join("")}
          </div>
        </div>`;
      } else {
        const rem = buildReminder(s);
        const diagRoleLen = getCharField("roleInstruction").length;
        const diagInitLen = getCharField("initialMessages").length;
        pane = `<div class="cwm-card">
          <div>
            <div class="cwm-lbl">Chat-Sprache</div>
            <select class="cwm-sel" data-set="meta.language">
              <option value="auto" ${s.meta.language === "auto" ? "selected" : ""}>Automatisch</option>
              <option value="de" ${s.meta.language === "de" ? "selected" : ""}>Deutsch</option>
              <option value="en" ${s.meta.language === "en" ? "selected" : ""}>Englisch</option>
            </select>
          </div>
          <div class="cwm-grid c3">
            <button type="button" class="cwm-btn cwm-btn-sm ${o.postChatDeltas ? "cwm-btn-on" : ""}" data-act="tog" data-k="postChatDeltas">Deltas: ${o.postChatDeltas ? "AN" : "AUS"}</button>
            <button type="button" class="cwm-btn cwm-btn-sm ${o.autoNpcEvents ? "cwm-btn-on" : ""}" data-act="tog" data-k="autoNpcEvents">NPCs: ${o.autoNpcEvents ? "AN" : "AUS"}</button>
            <button type="button" class="cwm-btn cwm-btn-sm ${o.antiGodmode ? "cwm-btn-on" : ""}" data-act="tog" data-k="antiGodmode">Kein GM: ${o.antiGodmode ? "AN" : "AUS"}</button>
          </div>
          <div class="cwm-grid c2">
            <button type="button" class="cwm-btn cwm-btn-sm" data-act="syncOpen" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Start neu einlesen</button>
            <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="boot" ${RUNTIME.isBootstrapping ? "disabled" : ""}>${s.meta.bootstrapped ? "Komplett Re-Boot" : "Alles einrichten"}</button>
          </div>
          <div class="cwm-grid c2">
            <button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="onboarding" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Setup-Assistent</button>
            <button type="button" class="cwm-btn cwm-btn-p cwm-btn-sm" data-act="modal" data-m="importExport">Backup / Import</button>
          </div>
          <div class="cwm-card-sub">
            <div class="cwm-lbl">Diagnose</div>
            <div class="cwm-muted">CWM ${VERSION} · Reminder: ${countWords(rem)} / ${REMINDER_WORD_CAP} Wörter · Zug: ${s.meta.turnCounter}</div>
            ${RUNTIME.droppedBlocks?.length ? `<div class="cwm-muted" style="color:#f59e0b;">Verworfen (Word-Cap): ${escapeHtml(RUNTIME.droppedBlocks.join(", "))}</div>` : ""}
            <div class="cwm-muted">roleInstruction: ${diagRoleLen} · initialMessages: ${diagInitLen} · dislikes: ${s.clothing.dislikes.length}</div>
            <div class="cwm-muted">lastBootstrapError: ${escapeHtml(RUNTIME.lastBootstrapError)}</div>
          </div>
          <pre class="cwm-pre" id="cwm-rem-preview-pre">${escapeHtml(rem)}</pre>
        </div>`;
      }
      bodyHtml = `
        <div class="cwm-menu-grid">${menuTiles.map(([k, l, ic]) => `<button type="button" class="cwm-menu-tile ${mv === k ? "active" : ""}" data-act="subView" data-k="moreView" data-v="${k}">${ic}<span>${escapeHtml(l)}</span></button>`).join("")}</div>
        ${pane}`;
    }

    const tabs = [["now", "Jetzt"], ["image", "Bild"], ["style", "Style"], ["state", "Stats"], ["more", "Mehr"]];

    root.innerHTML = `
      <div class="cwm-hdr">
        <div class="cwm-hdr-top">
          <div class="cwm-hdr-id">
            <span class="cwm-title">${escapeHtml(chName)}</span>
            <span class="cwm-hdr-sub">v${escapeHtml(VERSION)} · Zug ${s.meta.turnCounter}</span>
          </div>
          <div class="cwm-hdr-acts">
            <button type="button" class="cwm-chip cwm-chip-btn ${o.autoAnalyze ? "cwm-chip-on" : "cwm-chip-off"}" data-act="tog" data-k="autoAnalyze">Auto</button>
            <button type="button" class="cwm-icon-btn pri" data-act="analyze" title="Analysieren">${ICONS.refresh}</button>
            <button type="button" class="cwm-icon-btn" data-act="rollback" title="Schritt zurück" ${s.snapshots.length < 2 ? "disabled" : ""}>${ICONS.undo}</button>
          </div>
        </div>
        ${busy ? `<div class="cwm-busy"><div class="cwm-spinner"></div><span>${escapeHtml(RUNTIME.busyText || "Arbeite…")}</span></div>` : ""}
      </div>
      <div class="cwm-main">${bodyHtml}</div>
      <nav class="cwm-bnav">${tabs.map(([id, lbl]) => `<button type="button" class="cwm-tab ${tab === id ? "active" : ""}" data-act="tab" data-t="${id}">${ICONS[id]}<span>${lbl}</span></button>`).join("")}</nav>
      ${renderModal(s)}`;
    renderToastOnly();
  }

  function refreshLivePreviews(state) {
    const imgPre = document.getElementById("cwm-img-preview-pre");
    if (imgPre) imgPre.textContent = buildImagePrompt(state);
    const remPre = document.getElementById("cwm-rem-preview-pre");
    if (remPre) remPre.textContent = buildReminder(state);
  }

  // === ui/events.js ===
  function bindEvents(root) {
    root.addEventListener("focusout", () => {
      if (!RUNTIME.modal && RUNTIME.pendingRender) {
        setTimeout(() => { if (!RUNTIME.modal && RUNTIME.pendingRender) render(true); }, 60);
      }
    });

    root.addEventListener("click", (e) => {
      if (e.target.dataset.act === "bg") { RUNTIME.modal = null; render(true); return; }
      const b = e.target.closest("[data-act]"); if (!b) return;
      const a = b.dataset.act, s = getState();

      if (a === "saveModal") { handleModalSave(b.closest("[data-modal-form]")); return; }
      else if (a === "tab") { RUNTIME.activeTab = b.dataset.t || "now"; render(true); }
      else if (a === "subView") { RUNTIME[b.dataset.k] = b.dataset.v; render(true); }
      else if (a === "setVal") { setPath(s, b.dataset.k, b.dataset.v); saveState(s, true); render(true); }
      else if (a === "sec") { RUNTIME.openSections[b.dataset.k] = !RUNTIME.openSections[b.dataset.k]; render(true); }
      else if (a === "boot") runFullBootstrap(true);
      else if (a === "bootCore") runBootstrapCore(true, true);
      else if (a === "syncOpen") runBootstrapOpening(true);
      else if (a === "skipOnboard") {
        s.meta.onboarded = true;
        saveState(s, false);
        render(true);
        if (!s.meta.bootstrapped) runFullBootstrap(false);
      }
      else if (a === "analyze") enqueueAnalysis(false);
      else if (a === "rollback" && s.snapshots.length >= 2) {
        s.snapshots.pop();
        const prev = s.snapshots[s.snapshots.length - 1];
        applySnapshotPayload(s, prev.state, false);
        s.meta.lastMsgSig = prev.sig; RUNTIME.lastDeltas = {};
        saveState(s, false); showToast(`Reverted to snapshot (${prev.nonSysCount} msgs).`, "success"); render(true);
      }
      else if (a === "tog") { s.meta.options[b.dataset.k] = !s.meta.options[b.dataset.k]; saveState(s, false); render(true); }
      else if (a === "togSeen") { s.profile.intimacy.hasSeenUser = !s.profile.intimacy.hasSeenUser; saveState(s, true); render(true); }
      else if (a === "afterglow") { applyAfterglow(s); saveState(s, true); showToast("Afterglow applied.", "success"); render(true); }
      else if (a === "togPoseLock") { s.scene.pose.locked = !s.scene.pose.locked; saveState(s, false); render(true); }
      else if (a === "cycleAutoImg") {
        const i = AUTO_IMG_MODES.indexOf(s.meta.options.autoImageMode);
        s.meta.options.autoImageMode = AUTO_IMG_MODES[(i + 1) % AUTO_IMG_MODES.length];
        saveState(s, false); render(true);
      }
      else if (a === "genImg") generateSceneImage();
      else if (a === "sendImg" && RUNTIME.lastImageDataUrl) { postHiddenFromAi(`<img src="${RUNTIME.lastImageDataUrl}" style="max-width:100%;border-radius:8px;display:block;"/>`); showToast("Image posted to chat.", "success"); }
      else if (a === "genInt") runGenerateIntimacy();
      else if (a === "genWd") runGenerateWardrobe();
      else if (a === "trimBold") {
        const curName = String(s.clothing.outfit?.name || "").toLowerCase();
        const before = s.clothing.wardrobe.length;
        s.clothing.wardrobe = s.clothing.wardrobe.filter((w) => {
          if (String(w.name || "").toLowerCase() === curName) return true;
          const al = normalizeAllure(w.allure) || inferOutfitAllure(w, w.items);
          return al !== "bold" && al !== "revealing";
        });
        const removed = before - s.clothing.wardrobe.length;
        if (removed > 0) addEvent(s, `Trimmed ${removed} bold/revealing outfits from wardrobe.`);
        saveState(s, true); render(true);
        showToast(removed > 0 ? `Removed ${removed} bold/revealing outfit(s).` : "No bold/revealing outfits to remove.", removed > 0 ? "success" : "info");
      }
      else if (a === "genUw") runGenerateUnderwear();
      else if (a === "genOne") runGenerateSingleOutfit();
      else if (a === "saveWd") { saveCurrentOutfitToWardrobe(s, false); saveState(s, false); render(true); }
      else if (a === "undress") {
        const n = removeLayerItems(s, b.dataset.v);
        saveState(s, true, true);
        showToast(n ? `Removed ${n} item${n > 1 ? "s" : ""}.` : "Nothing left to remove.", "info");
        render(true);
      }
      else if (a === "shortcut") {
        const msg = applySceneShortcut(s, b.dataset.v);
        saveState(s, true);
        if (msg) showToast(msg, "success");
        render(true);
      }
      else if (a === "npcPing") triggerNpcEvent(true);
      else if (a === "wearWd") {
        const wd = switchOutfit(s, b.dataset.id, true);
        if (wd) { saveState(s, true, true); showToast(`Wearing "${wd.name}".`, "success"); render(true); }
      }
      else if (a === "delWd") { s.clothing.wardrobe = s.clothing.wardrobe.filter((x) => x.id !== b.dataset.id); saveState(s, false); render(true); }
      else if (a === "clrWd") { s.clothing.wardrobe = []; s.clothing.lastPlan = []; saveState(s, false); showToast("Outer wardrobe cleared.", "info"); render(true); }
      else if (a === "wearUw") {
        const uw = switchUnderwear(s, b.dataset.id, true);
        if (uw) { saveState(s, true, true); showToast(`Underwear: "${uw.name}".`, "success"); render(true); }
      }
      else if (a === "delUw") { s.clothing.underwearSets = s.clothing.underwearSets.filter((x) => x.id !== b.dataset.id); saveState(s, false); render(true); }
      else if (a === "clrUw") { s.clothing.underwearSets = []; saveState(s, false); showToast("Underwear sets cleared.", "info"); render(true); }
      else if (a === "togCl") { const c = s.clothing.items.find((x) => x.id === b.dataset.id); if (c) { c.status = c.status === "worn" ? "removed" : "worn"; saveState(s, true, true); render(true); } }
      else if (a === "delCl") { s.clothing.items = s.clothing.items.filter((x) => x.id !== b.dataset.id); saveState(s, true, true); render(true); }
      else if (a === "delAct") { s.fast.activities = s.fast.activities.filter((x) => x.id !== b.dataset.id); saveState(s, true); render(true); }
      else if (a === "clrSession") { s.fast.session = deepClone(SCHEMA_DEFAULTS.fast.session); saveState(s, true); showToast("Session cleared.", "info"); render(true); }
      else if (a === "cycleWdReact") {
        const wd = s.clothing.wardrobe.find((x) => x.id === b.dataset.id);
        if (wd) {
          const i = OUTFIT_REACTIONS.indexOf(wd.reaction || "");
          wd.reaction = OUTFIT_REACTIONS[(i + 1) % OUTFIT_REACTIONS.length];
          saveState(s, false); render(true);
        }
      }
      else if (a === "togSch") { const sc = s.fast.agenda.schedule.find((x) => x.id === b.dataset.id); if (sc) { sc.status = sc.status === "pending" ? "done" : "pending"; saveState(s, true); render(true); } }
      else if (a === "delSch") { s.fast.agenda.schedule = s.fast.agenda.schedule.filter((x) => x.id !== b.dataset.id); saveState(s, true); render(true); }
      else if (a === "delNpc") { s.world.npcs = s.world.npcs.filter((x) => x.id !== b.dataset.id); saveState(s, true); render(true); }
      else if (a === "cyclePref") {
        const pr = s.profile.intimacy.preferences.find((x) => x.id === b.dataset.id);
        if (pr) {
          const i = PREF_RATINGS.indexOf(pr.rating);
          pr.rating = PREF_RATINGS[(i + 1) % PREF_RATINGS.length];
          saveState(s, true); render(true);
        }
      }
      else if (a === "delPref") { s.profile.intimacy.preferences = s.profile.intimacy.preferences.filter((x) => x.id !== b.dataset.id); saveState(s, true); render(true); }
      else if (a === "cycleProx") { const k = b.dataset.k, c = s.world.proximity[k]; s.world.proximity[k] = c === null ? true : c === true ? false : null; saveState(s, true); render(true); }
      else if (a === "advTime") { const m = Number(b.dataset.v) || 0; s.world.time = advanceTime(s.world.time, m); applyTimeDecay(s, m, null); saveState(s, true); render(true); }
      else if (a === "summarizeNow") updateRollingSummary(s, true);
      else if (a === "clearLog") { s.memory.events = []; saveState(s, false); render(true); }
      else if (a === "delMem") { s.memory.archive = (s.memory.archive || []).filter((x) => x.id !== b.dataset.id); saveState(s, false); render(true); }
      else if (a === "modal") { RUNTIME.modal = { type: b.dataset.m, id: b.dataset.id || null }; render(true); }
      else if (a === "close") { RUNTIME.modal = null; render(true); }
      else if (a === "copyJson") {
        const ta = root.querySelector('textarea[name="json"]');
        if (ta && navigator.clipboard) navigator.clipboard.writeText(ta.value).then(() => showToast("Copied JSON.", "success"));
      }
      else if (a === "copyLore") {
        const ta = root.querySelector('textarea[name="lore"]');
        if (ta && navigator.clipboard) navigator.clipboard.writeText(ta.value).then(() => showToast("Copied Lorebook .txt.", "success"));
      }
    });

    const handleFieldEvent = (e) => {
      if (e.target.closest("[data-modal-form]")) return;
      if (e.type === "change" && !["SELECT", "INPUT"].includes(e.target.tagName)) return;
      if (e.type === "change" && e.target.tagName === "INPUT" && !["date", "time"].includes(e.target.type)) return;
      const s = getState();
      if (e.target.dataset.date) {
        const m = String(e.target.value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (m) { s.world.time.year = clamp(m[1], 1900, 2200); s.world.time.month = clamp(m[2], 1, 12); s.world.time.day = clamp(m[3], 1, 31); debouncedSaveState(true); refreshLivePreviews(s); }
        return;
      }
      if (e.target.dataset.clock) {
        const m = String(e.target.value || "").match(/^(\d{2}):(\d{2})$/);
        if (m) { s.world.time.hour = clamp(m[1], 0, 23); s.world.time.minute = clamp(m[2], 0, 59); debouncedSaveState(true); refreshLivePreviews(s); }
        return;
      }
      if (e.target.dataset.csv) {
        const key = e.target.dataset.csv;
        const max = key === "fast.openThreads" ? MAX_OPEN_THREADS : (key === "fast.session.history" ? MAX_SESSION_HISTORY : (key === "fast.phys.bodyCondition" ? 4 : ((key === "world.places" || key === "clothing.dislikes") ? 15 : MAX_SLOW_LIST)));
        setPath(s, key, String(e.target.value || "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, max));
        if (key === "fast.openThreads" && s.meta) s.meta.threadsTurn = Number(s.meta.turnCounter) || 0;
        debouncedSaveState(key !== "clothing.dislikes", e.type === "change"); refreshLivePreviews(s); return;
      }
      if (e.target.dataset.set) {
        const maxAttr = e.target.getAttribute("max");
        const maxNum = maxAttr !== null && maxAttr !== "" ? Number(maxAttr) : (e.target.dataset.set === "fast.session.round" ? 9999 : 100);
        const val = e.target.dataset.num ? clamp(e.target.value, e.target.min ? Number(e.target.min) : 0, maxNum) : e.target.value;
        setPath(s, e.target.dataset.set, val);
        if (e.target.dataset.set === "fast.agenda.currentGoal" && s.meta) s.meta.goalTurn = val ? (Number(s.meta.turnCounter) || 0) : -99;
        if (e.target.dataset.set === "fast.sceneFocus" && s.meta) s.meta.sceneFocusTurn = val ? (Number(s.meta.turnCounter) || 0) : -99;
        if (e.target.type === "range") {
          const badge = e.target.previousElementSibling?.querySelector(".cwm-chip");
          if (badge) badge.textContent = String(val);
        }
        debouncedSaveState(true, e.type === "change" || e.target.type === "range");
        refreshLivePreviews(s);
        if (e.target.dataset.set.startsWith("profile.intimacy.")) {
          const tierChip = document.getElementById("cwm-size-tier-chip");
          if (tierChip) {
            const tier = computeSizeTier(s.profile.intimacy);
            tierChip.textContent = `Stufe: ${tier.toUpperCase()}`;
            tierChip.className = `cwm-chip ${tier === "extreme" ? "cwm-chip-limit" : (tier === "large" ? "cwm-chip-stage" : "")}`;
          }
        }
      }
    };

    root.addEventListener("input", handleFieldEvent);
    root.addEventListener("change", handleFieldEvent);
  }

  function detectPreReplyHint(text) {
    const t = String(text || "");
    if (!t) return "";
    const hints = [];
    if (/\b(lock(?:s|ed|ing)?\s+the\s+door|close(?:s|d|ing)?\s+the\s+door|schließ(?:e|t)?\s+die\s+tür|tür\s+(?:zu|ab|geschlossen|abgeschlossen))/i.test(t)) {
      hints.push("door just closed/locked — privacy increased");
    }
    if (/\b(knock(?:s|ed|ing)?|footsteps?|someone\s+is\s+coming|parents?\s+(?:are\s+)?coming|klopft|schritte|jemand\s+kommt|eltern\s+kommen)/i.test(t)) {
      hints.push("someone may be approaching/nearby — react with awareness");
    }
    return hints.join("; ");
  }

  window.__CWM_V7_RENDER__ = render;
  window.__CWM_V7_MSG__ = ({ message }) => {
    const s = getState();
    if (message?.author === "user") {
      // Docs FAQ: MessageAdded runs before the AI replies -> refresh context-sorted reminder & transient cue immediately
      RUNTIME.preReplyHint = detectPreReplyHint(message.content);
      syncReminder(s);
      return;
    }
    if (message?.author !== "ai") return;
    // Synchronous Leak-Guard runs FIRST so echoed notes are stripped before analysis
    if (stripLeakedReminderFromMsg(message, s)) saveState(s, false);
    if (detectAiRepetition()) {
      addEvent(s, "Anti-repeat: AI repeated previous reply; armed break-loop cue.");
      syncReminder(s);
      saveState(s, false);
      showToast("Repetition detected — next turn will push new phrasing.", "error");
    }
    if (s.meta.onboarded && s.meta.options.autoAnalyze && !RUNTIME.modal) enqueueAnalysis(true);
  };

  window.__CWM_V7_SYNC__ = () => {
    const s = getState();
    reconcileTimeline(s);
    syncReminder(s);
    render(false);
  };

  function init() {
    try {
      if (typeof oc !== "undefined" && oc.window?.show) oc.window.show();
      const s = getState();
      if (!s.snapshots.length) {
        pushSnapshot(s, getLatestMsgSig(), getNonSystemMessages().length);
      } else {
        reconcileTimeline(s);
      }
      registerLeakGuardPipeline();
      saveState(s, false);
      render(true);
      if (s.meta.onboarded && !s.meta.bootstrapped) runFullBootstrap(false);
      if (typeof oc !== "undefined" && oc.thread?.on && !window.__CWM_V7_BOUND__) {
        window.__CWM_V7_BOUND__ = true;
        oc.thread.on("MessageAdded", (p) => { if (typeof window.__CWM_V7_MSG__ === "function") window.__CWM_V7_MSG__(p); });
        oc.thread.on("MessageEdited", () => { if (typeof window.__CWM_V7_SYNC__ === "function") window.__CWM_V7_SYNC__(); });
        oc.thread.on("MessageDeleted", () => { if (typeof window.__CWM_V7_SYNC__ === "function") window.__CWM_V7_SYNC__(); });
        oc.thread.on("MessageInserted", () => { if (typeof window.__CWM_V7_SYNC__ === "function") window.__CWM_V7_SYNC__(); });
      }
      if (!window.__CWM_V7_WATCH__) {
        window.__CWM_V7_WATCH__ = setInterval(() => {
          try {
            if (RUNTIME.isProcessing || RUNTIME.isBootstrapping || RUNTIME.queue.length || RUNTIME.modal) return;
            const st = (typeof oc !== "undefined" && oc.thread?.customData) ? oc.thread.customData.cwm7 : null;
            if (!st || !st.meta?.onboarded || !st.meta?.options?.autoAnalyze) return;
            const { latest, prev } = getLatestNonSysPair();
            if (!latest || latest.author !== "ai") return;
            const sig = msgSig(latest, prev);
            const lastSaved = String(st.meta.lastMsgSig || "");
            if (!sig || sig === lastSaved || sig === window.__CWM_V7_LAST_WATCH_SIG__) return;
            if (lastSaved && lastSaved !== "__init___0" && !lastSaved.startsWith("id_") && !lastSaved.startsWith("c_")) {
              const allNonSys = getNonSystemMessages();
              if (msgSigLegacy(latest, allNonSys.length) === lastSaved) return;
            }
            window.__CWM_V7_LAST_WATCH_SIG__ = sig;
            if (typeof window.__CWM_V7_MSG__ === "function") {
              window.__CWM_V7_MSG__({ message: latest });
            }
          } catch (_) {}
        }, 2500);
      }
    } catch (err) {
      const box = document.createElement("pre");
      box.style.cssText = "background:#7f1d1d;color:#fee2e2;padding:10px;font-size:12px;white-space:pre-wrap;";
      box.textContent = `CWM v${VERSION} Error: ` + (err?.stack || String(err));
      (document.body || document.documentElement).prepend(box);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
