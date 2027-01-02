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
