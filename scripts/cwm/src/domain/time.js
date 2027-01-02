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
