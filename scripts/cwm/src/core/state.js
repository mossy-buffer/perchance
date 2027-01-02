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
