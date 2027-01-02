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
