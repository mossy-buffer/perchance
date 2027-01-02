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
