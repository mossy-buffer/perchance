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
    const sourceEvents = [...highEvents.slice(-8), ...normalEvents.slice(-16)].slice(-22);
    if (sourceEvents.length < (force ? 3 : 8)) { if (force) showToast("Not enough events yet.", "info"); return; }
    try {
      const res = await oc.generateText({
        instruction: `Summarize the story progression in ONE concise paragraph (under 70 words, plain English, factual). Prioritize key plot/relationship shifts. Merge with previous recap.\nPrevious: ${state.memory.summary || "(none)"}\nEvents:\n${sourceEvents.map((e) => `- ${e.text}`).join("\n")}`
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
    if (!manual && (!state.meta.options.autoNpcEvents || isDeepNight || state.fast.intimacy.arousal >= 45 || state.meta.turnCounter % 6 !== 0)) return;
    try {
      const npcStr = state.world.npcs.map((n) => `${n.name} (${n.relation}, at ${n.location}, ${n.status})`).join("; ");
      const sceneHint = state.fast.sceneFocus ? ` Current scene: ${state.fast.sceneFocus}.` : "";
      const { data: p } = await generateJson(`Output ONLY JSON. Generate 1 brief grounded off-screen NPC event right now (${formatTime(state.world.time)}).${sceneHint} NPCs: ${npcStr}. JSON: {"npcName":"","event":"1 short sentence","newStatus":""}`, false);
      if (p?.event) {
        state.world.pendingNpcEvent = String(p.event).trim().slice(0, 160);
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
      const latestSig = msgSig(latestMsg, msgs.length);

      if (latestSig === state.meta.lastMsgSig || latestSig === RUNTIME.inFlightSig) {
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
          if (msgSig(msgs[i], i + 1) === state.meta.lastMsgSig) { startIdx = i + 1; break; }
        }
      }
      if (startIdx < 0 || startIdx >= msgs.length) startIdx = Math.max(0, msgs.length - 2);

      const chName = getCharName(), uName = getUserName(state);
      const fmt = (m) => `${m.author === "ai" ? chName : uName}: ${String(m.content || "").slice(0, 750)}`;
      const newMsgs = msgs.slice(startIdx).slice(-4);
      const ctxStart = Math.max(0, msgs.length - newMsgs.length - 2);
      const ctxMsgs = msgs.slice(ctxStart, msgs.length - newMsgs.length);

      const ctx = {
        time: formatTime(state.world.time),
        places: state.world.places,
        loc: state.world.locations,
        privacy: state.world.privacy,
        outfit: state.clothing.outfit.name,
        worn: state.clothing.items.filter((i) => i.status === "worn").map((i) => i.name),
        wardrobe: state.clothing.wardrobe.map((x) => `${x.name} ${formatOutfitTag(x, x.items)}`),
        underwear: state.clothing.underwearSets.map((x) => x.name),
        hasSeenUser: !!state.profile.intimacy.hasSeenUser,
        goal: state.fast.agenda.currentGoal,
        schedule: state.fast.agenda.schedule.filter((s) => s.status === "pending").map((s) => `${s.time} ${s.title}`),
        activities: state.fast.activities.filter((a) => a.status === "active").map((a) => a.name),
        threads: state.fast.openThreads,
        ...(state.fast.session?.type !== "none" && state.fast.session?.title ? { session: state.fast.session } : {})
      };

      const prompt = `Output ONLY valid minified SPARSE JSON: INCLUDE ONLY keys that actually changed in [NEW]. OMIT every unchanged, empty, or "none" field! (If only time passed, output {"timeAdvanceMins":2}.)
RULES:
- tone: pick the single best emotional shade of ${chName} in [NEW]. Use "neutral"/"warm"/"relaxed"/"playful" for normal polite getting-to-know-you chat; use "guarded"/"awkward"/"hesitant"/"conflicted" ONLY for real discomfort, friction, or boundary tension.
- hesitation: OMIT for normal politeness or personal space with strangers; set "mild"|"strong"|"pulled_back" ONLY if ${chName} actively pauses, doubts, or steps back from a flirtatious, physical, or emotionally charged advance.
- intimacyLevel: omit for normal banter, awkwardness, or scolding; set "subtle"|"teasing"|"physical"|"intense" ONLY for genuine, willing flirtation or intimacy.
- tabooMoment: set "mild"|"strong" ONLY if a familial/forbidden boundary is brushed/crossed or there is active risk of getting caught.
- effort: set "moderate"|"high" ONLY for physically/mentally tiring activity in [NEW].
- afterglow: set true ONLY when an intense intimate encounter clearly finishes/winds down into post-climax relaxation.
- If ${chName} drops/cancels a plan in [NEW], set goalUpdate:"clear", scheduleUpdates status:"skipped", and threadsResolve.
- SHARED SESSION: for any shared plan, game, turn-based activity, showcase/comparison, or outing, use "session":{"type":"activity|game|showcase|outing","title":"","phase":"planning|active|paused","turn":"user|character|both","nextRound":true,"rules":"","addHistory":["short item done"],"note":"","end":false}. Omit if none; set "end":true when finished/dropped.
- OUTFIT FEEDBACK: if ${uName} clearly rates or reacts to an outfit, set "outfitReaction":{"outfit":"name","reaction":"loved|liked|neutral|teased|disliked","note":"short reason"}.
- QUICK CHOICES: ONLY if ${chName}'s latest reply asks a direct question, offers a choice/decision, or invites a turn (e.g. truth/dare, shopping/try-on, yes/no, activity choice), include "choices":["short reply 1","short reply 2"] (2-4 concise replies matching chat language). Otherwise omit "choices".
- UNDRESS / CLOTHING (NEVER miss an outfit change, removal, putting something on, or wet/disheveled state in [NEW]!):
  - Bulk strip: "undress":"outer"|"underwear"|"all".
  - Individual removal: "removeItems":["item1","item2"] using short names from worn.
  - Preset switch: "wearWardrobe" (exact name from wardrobe) or "wearUnderwear".
  - Put on / wet / disheveled / new item: "clothingUpdates":[{"name":"","c":"","cut":"","mat":"","status":"worn|removed","condition":""}].
- Set "sawUserIntimate":true ONLY if hasSeenUser is false and ${chName} sees/feels ${uName}'s intimate size for the first time in [NEW].

State: ${JSON.stringify(ctx)}
${ctxMsgs.length ? `[CONTEXT — REFERENCE ONLY]\n${ctxMsgs.map(fmt).join("\n\n")}\n\n` : ""}[NEW — ANALYZE ONLY THIS]
${newMsgs.map(fmt).join("\n\n")}

Allowed keys (omit unchanged!):
{"timeAdvanceMins":2,"tone":"warm|playful|relaxed|neutral|flustered|hesitant|conflicted|awkward|guarded|tired|tense|hurt|hostile|apologetic","userState":"happy|teasing|hurt|sad|angry|apologetic|flirty|pushy","conflictShift":"softened|escalated|resolved","hesitation":"mild|strong|pulled_back","effort":"moderate|high","intimacyLevel":"subtle|teasing|physical|intense","tabooMoment":"mild|strong","afterglow":true,"sawUserIntimate":true,"trustEvent":"slight_gain|big_gain|slight_loss|betrayal","bodyCondition":["wet|sweaty|flushed|messy hair|clear"],"locationChange":{"user":"","userPos":"","character":"","charPos":"","privacy":""},"proximity":{"description":"","canSee":true,"canHear":true,"canTouch":false},"pose":{"shot":"","orientation":"","cameraAngle":"","poseDescription":""},"undress":"outer|underwear|all","removeItems":[],"wearWardrobe":"","wearUnderwear":"","outfitName":"","clothingUpdates":[],"outfitReaction":{"outfit":"","reaction":"","note":""},"choices":[],"session":{"type":"","title":"","phase":"","turn":"","nextRound":true,"rules":"","addHistory":[],"note":"","end":false},"goalUpdate":"clear|new goal","scheduleUpdates":[],"activityUpdates":[],"threadsResolve":[],"threadsAdd":[],"npcUpdates":[{"name":"","relation":"","location":"","status":""}],"memoryCandidate":"","milestone":"","newTrait":"","newHabit":"","newPref":"","sceneFocus":""}`;

      let { raw: rawRes, data: facts } = await generateJson(prompt, false);
      if (!facts && rawRes) facts = extractJson(rawRes, true);
      if (!facts) {
        RUNTIME.busyText = "Retrying analysis (JSON fix)…";
        render(false);
        await sleep(220);
        const retry = await generateJson(`Your previous output was invalid JSON. Output ONLY a single valid minified JSON object with only changed keys.\n${prompt}`, true);
        facts = retry.data;
      }
      if (!facts) { showToast("Analyzer JSON invalid after retry — skipped safely.", "error"); return; }

      if (isNewAiReply && state.world.pendingNpcEvent) state.world.pendingNpcEvent = "";
      RUNTIME.preReplyHint = "";

      const prevSnap = state.snapshots.length ? state.snapshots[state.snapshots.length - 1].state : captureSnapshotPayload(state);
      state.meta.turnCounter++;
      const { mins, stageChange } = applyFactsToState(state, facts);
      if (isNewAiReply) syncShortcutButtons(state, facts.choices);

      const postSig = msgSig(msgs[msgs.length - 1], msgs.length);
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
