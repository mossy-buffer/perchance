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
