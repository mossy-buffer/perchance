  const sec = (k, title, body) => `<div class="cwm-sec"><button type="button" class="cwm-sec-hdr" data-act="sec" data-k="${k}"><span>${escapeHtml(title)}</span><span>${RUNTIME.openSections[k] ? "▾" : "▸"}</span></button>${RUNTIME.openSections[k] ? `<div class="cwm-sec-body">${body}</div>` : ""}</div>`;
  const slider = (path, label, val, min = 0) => `<div class="cwm-field"><div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">${escapeHtml(label)}</span><span class="cwm-chip">${clamp(val, min, 100)}</span></div><input type="range" class="cwm-rng" min="${min}" max="100" value="${clamp(val, min, 100)}" data-set="${path}" data-num="1"/></div>`;
  const sel = (opts, cur, extra) => `<select class="cwm-sel" ${extra}>${opts.map((o) => `<option value="${o}" ${o === cur ? "selected" : ""}>${o}</option>`).join("")}</select>`;
  const bullets = (items, empty) => {
    const names = (items || []).map((i) => (typeof i === "string" ? i : (i?.name || i?.n || "")).trim()).filter(Boolean);
    return names.length ? `<ul style="margin:2px 0 2px 16px;padding:0;font-size:12px;color:#c9d1d9;">${names.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>` : `<div class="cwm-muted">${escapeHtml(empty)}</div>`;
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
    if (!force && (RUNTIME.modal || (ae && root.contains(ae) && ["TEXTAREA", "INPUT", "SELECT"].includes(ae.tagName) && ae.type !== "range"))) {
      RUNTIME.pendingRender = true; return;
    }
    RUNTIME.pendingRender = false;

    const s = getState(), f = s.fast, r = s.slow.relationship, w = s.world, o = s.meta.options, img = s.scene.image, p = s.scene.pose, pi = s.profile.intimacy;
    const uName = getUserName(s), chName = getCharName();
    const busy = RUNTIME.isBootstrapping || RUNTIME.isProcessing || !!RUNTIME.busyText;

    const tile = (lbl, val, pct, dk) => {
      const d = dk ? RUNTIME.lastDeltas[dk] : 0;
      const rk = dk ? dk.split(".").pop() : "";
      const good = NEGATIVE_STATS.has(rk) ? d < 0 : d > 0;
      return `<div class="cwm-tile"><div class="cwm-lbl">${escapeHtml(lbl)}</div><div><span class="cwm-val">${escapeHtml(String(val))}</span>${d ? `<span class="cwm-dl ${good ? "pos" : "neg"}">${d > 0 ? "+" : ""}${d}</span>` : ""}</div>${typeof pct === "number" ? `<div class="cwm-bar"><span style="width:${clamp(pct)}%"></span></div>` : ""}</div>`;
    };

    const wornOuterItems = s.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const outerNames = wornOuterItems.map((i) => i.name);
    const uwNames = s.clothing.items.filter((i) => i.status === "worn" && isUnderwearItem(i)).map((i) => i.name);
    const curAllure = outerNames.length ? inferOutfitAllure(s.clothing.outfit, wornOuterItems) : "revealing";
    const pf = (v) => (v === true ? "Yes" : v === false ? "No" : "?");
    const sizeTier = computeSizeTier(pi);
    const livePrompt = buildImagePrompt(s);

    const statusHtml = `
      <div class="cwm-grid c2">
        ${tile("Mood", f.mood.primary, null, null)}
        ${tile("Valence", f.mood.valence, (f.mood.valence + 100) / 2, "fast.mood.valence")}
        ${tile("Stress", f.mood.stress, f.mood.stress, "fast.mood.stress")}
        ${tile("Frustration", f.mood.frustration, f.mood.frustration, "fast.mood.frustration")}
        ${tile("Energy", f.phys.energy, f.phys.energy, "fast.phys.energy")}
        ${tile("Social Battery", f.agenda.socialBattery, f.agenda.socialBattery, "fast.agenda.socialBattery")}
        ${tile("Arousal", f.intimacy.arousal, f.intimacy.arousal, "fast.intimacy.arousal")}
        ${tile("Trust", r.trust, r.trust, "slow.relationship.trust")}
        ${tile("Attraction", r.attraction, r.attraction, "slow.relationship.attraction")}
        ${tile("Closeness", r.closeness, r.closeness, "slow.relationship.closeness")}
      </div>
      <div class="cwm-card">
        <div class="cwm-muted"><strong>${escapeHtml(uName)}:</strong> ${escapeHtml([w.locations.user.location, w.locations.user.position].filter(Boolean).join(" — "))}</div>
        <div class="cwm-muted"><strong>${escapeHtml(chName)}:</strong> ${escapeHtml([w.locations.character.location, w.locations.character.position].filter(Boolean).join(" — "))}</div>
        <div class="cwm-muted"><strong>Prox:</strong> See:${pf(w.proximity.canSee)} · Hear:${pf(w.proximity.canHear)} · Touch:${pf(w.proximity.canTouch)} · ${escapeHtml(w.privacy)}</div>
        <div class="cwm-muted"><strong>Outfit:</strong> ${escapeHtml(outerNames.join(", ") || "Unclothed")} <span class="cwm-chip" style="font-size:10px;padding:0 6px;">${escapeHtml(curAllure)}</span></div>
        <div class="cwm-muted"><strong>Under:</strong> ${escapeHtml(uwNames.join(", ") || s.clothing.activeUnderwearName || "None")}</div>
        ${f.phys.bodyCondition.length ? `<div class="cwm-muted"><strong>Body State:</strong> ${escapeHtml(f.phys.bodyCondition.join(", "))}</div>` : ""}
        ${f.agenda.currentGoal ? `<div class="cwm-muted"><strong>Goal:</strong> ${escapeHtml(f.agenda.currentGoal)}</div>` : ""}
        ${f.openThreads.length ? `<div class="cwm-muted"><strong>Open:</strong> ${escapeHtml(f.openThreads.join(" · "))}</div>` : ""}
        ${w.pendingNpcEvent ? `<div style="color:#f2cc60;font-size:12px;"><strong>NPC Ping:</strong> ${escapeHtml(w.pendingNpcEvent)}</div>` : ""}
      </div>
      <div class="cwm-grid c3">
        <button type="button" class="cwm-btn cwm-btn-sm" data-act="tog" data-k="postChatDeltas">Deltas: ${o.postChatDeltas ? "ON" : "OFF"}</button>
        <button type="button" class="cwm-btn cwm-btn-sm" data-act="tog" data-k="autoNpcEvents">NPCs: ${o.autoNpcEvents ? "ON" : "OFF"}</button>
        <button type="button" class="cwm-btn cwm-btn-sm" data-act="tog" data-k="antiGodmode">No-GM: ${o.antiGodmode ? "ON" : "OFF"}</button>
      </div>`;

    const fastHtml = `
      <div class="cwm-lbl">Primary Mood</div>
      <input class="cwm-in" value="${escapeHtml(f.mood.primary)}" data-set="fast.mood.primary"/>
      <div class="cwm-lbl">Body Condition Tags (comma separated, e.g. wet, flushed, sweaty)</div>
      <input class="cwm-in" value="${escapeHtml(f.phys.bodyCondition.join(", "))}" data-csv="fast.phys.bodyCondition" placeholder="wet from pool, flushed, messy hair"/>
      <div class="cwm-grid c2">
        ${slider("fast.mood.valence", "Valence", f.mood.valence, -100)}
        ${slider("fast.mood.stress", "Stress", f.mood.stress)}
        ${slider("fast.mood.frustration", "Frustration", f.mood.frustration)}
        ${slider("fast.mood.shyness", "Shyness", f.mood.shyness)}
        ${slider("fast.phys.energy", "Energy", f.phys.energy)}
        ${slider("fast.phys.fatigue", "Fatigue", f.phys.fatigue)}
        ${slider("fast.phys.tension", "Tension", f.phys.tension)}
        ${slider("fast.agenda.socialBattery", "Social Battery", f.agenda.socialBattery)}
        ${slider("fast.taboo.innerConflict", "Inner Conflict", f.taboo.innerConflict)}
        ${slider("fast.taboo.guilt", "Guilt", f.taboo.guilt)}
      </div>`;

    const slowHtml = `
      <div class="cwm-lbl">Relationship Stage (Hysteresis Active)</div>
      ${sel(REL_STAGES, r.stage, `data-set="slow.relationship.stage"`)}
      <div class="cwm-lbl">Relationship Baseline Context</div>
      <input class="cwm-in" value="${escapeHtml(s.profile.relationshipBaseline)}" data-set="profile.relationshipBaseline"/>
      <div class="cwm-grid c2">
        ${slider("slow.relationship.trust", "Trust", r.trust)}
        ${slider("slow.relationship.affection", "Affection", r.affection)}
        ${slider("slow.relationship.attraction", "Attraction", r.attraction)}
        ${slider("slow.relationship.closeness", "Closeness", r.closeness)}
        ${slider("slow.relationship.resentment", "Resentment", r.resentment)}
        ${slider("fast.taboo.inhibition", "Inhibition (Fast)", f.taboo.inhibition)}
      </div>
      <div class="cwm-lbl">Traits (comma separated)</div>
      <input class="cwm-in" value="${escapeHtml(s.slow.traits.join(", "))}" data-csv="slow.traits"/>
      <div class="cwm-lbl">Developed Habits (comma separated)</div>
      <input class="cwm-in" value="${escapeHtml(s.slow.habits.join(", "))}" data-csv="slow.habits"/>
      <div class="cwm-lbl">Learned Preferences (comma separated)</div>
      <input class="cwm-in" value="${escapeHtml(s.slow.learnedPrefs.join(", "))}" data-csv="slow.learnedPrefs"/>
      <div class="cwm-lbl">Milestones</div>
      ${bullets(s.slow.milestones, "None yet.")}`;

    const intimacyHtml = `
      <div class="cwm-card">
        <div class="cwm-row" style="justify-content:space-between;">
          <span class="cwm-lbl">Experience, Taboo & Size</span>
          <span id="cwm-size-tier-chip" class="cwm-chip ${sizeTier === "extreme" ? "cwm-chip-limit" : (sizeTier === "large" ? "cwm-chip-stage" : "")}">Tier: ${escapeHtml(sizeTier.toUpperCase())}</span>
        </div>
        <div class="cwm-grid c3">
          <div><div class="cwm-lbl">Experience</div>${sel(EXP_LEVELS, pi.experienceLevel, `data-set="profile.intimacy.experienceLevel"`)}</div>
          <div><div class="cwm-lbl">Taboo Level</div>${sel(TABOO_LEVELS, pi.tabooLevel, `data-set="profile.intimacy.tabooLevel"`)}</div>
          <div><div class="cwm-lbl">Size Impact</div>${sel(SIZE_IMPACTS, pi.sizeImpact, `data-set="profile.intimacy.sizeImpact"`)}</div>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Her Biggest Known</div><input class="cwm-in" value="${escapeHtml(pi.biggestKnownSize)}" data-set="profile.intimacy.biggestKnownSize" placeholder="e.g. 15 cm"/></div>
          <div><div class="cwm-lbl">${escapeHtml(uName)}'s Size</div><input class="cwm-in" value="${escapeHtml(pi.userSize)}" data-set="profile.intimacy.userSize" placeholder="e.g. 22 cm"/></div>
        </div>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="togSeen">Seen ${escapeHtml(uName)}: ${pi.hasSeenUser ? "YES" : "NO"}</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="afterglow">Trigger Afterglow</button>
        </div>
      </div>
      <input class="cwm-in" value="${escapeHtml(s.profile.kinkPrompt)}" data-set="profile.kinkPrompt" placeholder="Optional guidance for Gen Intimacy"/>
      <div class="cwm-grid c2">
        <button type="button" class="cwm-btn cwm-btn-p" data-act="modal" data-m="prefEdit">+ Add Pref / Limit</button>
        <button type="button" class="cwm-btn" data-act="genInt" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Gen Intimacy</button>
      </div>
      <div class="cwm-grid c2">
        ${slider("fast.intimacy.arousal", "Arousal", f.intimacy.arousal)}
        ${slider("fast.intimacy.desire", "Desire", f.intimacy.desire)}
      </div>
      <input class="cwm-in" value="${escapeHtml(pi.roleDynamics.outerPersona)}" data-set="profile.intimacy.roleDynamics.outerPersona" placeholder="Outer persona"/>
      <input class="cwm-in" value="${escapeHtml(pi.roleDynamics.naturalTendency)}" data-set="profile.intimacy.roleDynamics.naturalTendency" placeholder="Natural tendency"/>
      <div class="cwm-muted">Tip: Click any rating badge to cycle it.</div>
      ${pi.preferences.map((pr) => `<div class="cwm-card"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(pr.label)}</strong><button type="button" class="cwm-chip cwm-chip-btn ${["love", "like"].includes(pr.rating) ? "cwm-chip-love" : (pr.rating === "hard_limit" ? "cwm-chip-limit" : "")}" data-act="cyclePref" data-id="${pr.id}">${escapeHtml(pr.rating)}</button></div>${pr.note ? `<div class="cwm-muted">${escapeHtml(pr.note)}</div>` : ""}<button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delPref" data-id="${pr.id}">Del</button></div>`).join("") || `<div class="cwm-muted">No preferences yet.</div>`}`;

    const imageHtml = `
      <div class="cwm-grid c2">
        <button type="button" class="cwm-btn cwm-btn-p" data-act="genImg" ${RUNTIME.isGeneratingImage ? "disabled" : ""}>${RUNTIME.isGeneratingImage ? "Rendering…" : "Generate Image"}</button>
        <button type="button" class="cwm-btn" data-act="cycleAutoImg">Auto-Img: ${o.autoImageMode.toUpperCase()}</button>
      </div>
      <div class="cwm-grid c2">
        <div><div class="cwm-lbl">Resolution (if supported)</div>${sel(RES_OPTIONS, img.resolution, `data-set="scene.image.resolution"`)}</div>
        <div><div class="cwm-lbl">Shot</div>${sel(SHOT_OPTIONS, p.shot, `data-set="scene.pose.shot"`)}</div>
      </div>
      <div class="cwm-lbl">Style Prefix Override (blank = Perchance starter)</div>
      <input class="cwm-in" value="${escapeHtml(img.styleOverride)}" data-set="scene.image.styleOverride" placeholder="${escapeHtml(getCharField("imagePromptPrefix") || "e.g. delicate lineart, Ghibli art style")}"/>
      <div class="cwm-lbl">Negative / Suffix Override (blank = Perchance ending)</div>
      <input class="cwm-in" value="${escapeHtml(img.negativeOverride)}" data-set="scene.image.negativeOverride" placeholder="${escapeHtml(getCharField("imagePromptSuffix") || "(negativePrompt:::blurry, low quality)")}"/>
      <div class="cwm-lbl">Manual Prompt Override</div>
      <textarea class="cwm-ta" data-set="scene.image.promptOverride" placeholder="Leave blank to use auto-built prompt">${escapeHtml(img.promptOverride)}</textarea>
      <div class="cwm-lbl">Live Prompt Preview</div>
      <pre class="cwm-pre" id="cwm-img-preview-pre">${escapeHtml(livePrompt)}</pre>
      ${RUNTIME.isGeneratingImage ? `<div class="cwm-card cwm-row" style="justify-content:center;padding:16px;"><div class="cwm-spinner"></div><span class="cwm-muted">Rendering scene…</span></div>` : (RUNTIME.lastImageDataUrl ? `<div class="cwm-card"><img src="${escapeHtml(RUNTIME.lastImageDataUrl)}" style="width:100%;border-radius:6px;"/><div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="sendImg">Send to Chat</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="genImg">Regenerate</button></div></div>` : "")}`;

    const poseHtml = `
      <button type="button" class="cwm-btn cwm-btn-sm ${p.locked ? "cwm-btn-p" : ""}" data-act="togPoseLock">Lock Pose: ${p.locked ? "LOCKED (Analyzer won't overwrite)" : "UNLOCKED"}</button>
      <div class="cwm-grid c3">
        <div><div class="cwm-lbl">Subjects</div>${sel(SUBJECT_OPTIONS, p.subjects, `data-set="scene.pose.subjects"`)}</div>
        <div><div class="cwm-lbl">Orientation</div>${sel(ORIENTATION_OPTIONS, p.orientation, `data-set="scene.pose.orientation"`)}</div>
        <div><div class="cwm-lbl">Angle</div>${sel(ANGLE_OPTIONS, p.cameraAngle, `data-set="scene.pose.cameraAngle"`)}</div>
      </div>
      <textarea class="cwm-ta" data-set="scene.pose.poseDescription" placeholder="Pose description">${escapeHtml(p.poseDescription)}</textarea>
      <input class="cwm-in" value="${escapeHtml(p.interaction)}" data-set="scene.pose.interaction" placeholder="Interaction (if subjects=both)"/>`;

    const bodyHtml = `
      <button type="button" class="cwm-btn cwm-btn-p" data-act="bootCore" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Re-Extract Body & Style from Description</button>
      <div class="cwm-lbl">Face / Hair / Age / Skin (no body measurements here)</div>
      <textarea class="cwm-ta" data-set="profile.visualAppearance">${escapeHtml(s.profile.visualAppearance)}</textarea>
      <div class="cwm-grid c2">
        <div><div class="cwm-lbl">User Name Override</div><input class="cwm-in" value="${escapeHtml(s.profile.userName)}" data-set="profile.userName" placeholder="${escapeHtml(uName)}"/></div>
        <div><div class="cwm-lbl">${escapeHtml(uName)} Visual Appearance</div><input class="cwm-in" value="${escapeHtml(s.profile.userVisualAppearance)}" data-set="profile.userVisualAppearance" placeholder="e.g. tall slim young man"/></div>
      </div>
      <div class="cwm-grid c2">
        ${slider("profile.body.muscleTone", "Muscle Tone", s.profile.body.muscleTone)}
        ${slider("profile.body.bodyFat", "Softness", s.profile.body.bodyFat)}
        ${BODY_TEXT_FIELDS.map(([k, l, ph]) => `<div><div class="cwm-lbl">${escapeHtml(l)}</div><input class="cwm-in" value="${escapeHtml(s.profile.body[k] || "")}" data-set="profile.body.${k}" placeholder="${escapeHtml(ph)}"/></div>`).join("")}
      </div>`;

    const ses = f.session || SCHEMA_DEFAULTS.fast.session;
    const agendaHtml = `
      <div class="cwm-card">
        <div class="cwm-row" style="justify-content:space-between;">
          <span class="cwm-lbl">Shared Session (optional)</span>
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clrSession">Clear</button>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Type</div>${sel(SESSION_TYPES, ses.type, `data-set="fast.session.type"`)}</div>
          <div><div class="cwm-lbl">Phase</div>${sel(SESSION_PHASES, ses.phase, `data-set="fast.session.phase"`)}</div>
        </div>
        <input class="cwm-in" value="${escapeHtml(ses.title)}" data-set="fast.session.title" placeholder="Short title (e.g. Board Game, Try-On, Walk)"/>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Turn</div>${sel(SESSION_TURNS, ses.turn, `data-set="fast.session.turn"`)}</div>
          <div><div class="cwm-lbl">Round</div><input class="cwm-in" type="number" min="0" value="${escapeHtml(ses.round || 0)}" data-set="fast.session.round" data-num="1"/></div>
        </div>
        <input class="cwm-in" value="${escapeHtml(ses.rules)}" data-set="fast.session.rules" placeholder="Rules / criteria / stakes (short)"/>
        <input class="cwm-in" value="${escapeHtml((ses.history || []).join(", "))}" data-csv="fast.session.history" placeholder="Done items (comma separated, max 5)"/>
        <input class="cwm-in" value="${escapeHtml(ses.note)}" data-set="fast.session.note" placeholder="Current note / next step"/>
      </div>
      <div class="cwm-lbl">Current Goal</div>
      <input class="cwm-in" value="${escapeHtml(f.agenda.currentGoal)}" data-set="fast.agenda.currentGoal" placeholder="Leave blank if none"/>
      <div class="cwm-lbl">Open Threads (comma separated, max 3)</div>
      <input class="cwm-in" value="${escapeHtml(f.openThreads.join(", "))}" data-csv="fast.openThreads"/>
      <div class="cwm-lbl">Active Activities (${f.activities.length})</div>
      ${f.activities.map((a) => `<div class="cwm-card cwm-row" style="justify-content:space-between;"><span>${escapeHtml(a.name)}</span><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delAct" data-id="${a.id}">Done</button></div>`).join("") || `<div class="cwm-muted">No active activities.</div>`}
      <div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">Schedule (${f.agenda.schedule.length})</span><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="schEdit">+ Schedule</button></div>
      ${f.agenda.schedule.map((sc) => `<div class="cwm-card"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(sc.time)} — ${escapeHtml(sc.title)}</strong><span class="cwm-chip">${escapeHtml(sc.status)}</span></div><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="togSch" data-id="${sc.id}">${sc.status === "pending" ? "Mark Done" : "Reopen"}</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="schEdit" data-id="${sc.id}">Edit</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delSch" data-id="${sc.id}">Del</button></div></div>`).join("") || `<div class="cwm-muted">No scheduled items.</div>`}`;

    const clothingHtml = `
      <div class="cwm-lbl">Style & Color Profile</div>
      <textarea class="cwm-ta" data-set="clothing.styleProfile">${escapeHtml(s.clothing.styleProfile)}</textarea>
      <div class="cwm-lbl">Disliked / Forbidden Items (comma separated)</div>
      <input class="cwm-in" value="${escapeHtml((s.clothing.dislikes || []).join(", "))}" data-csv="clothing.dislikes" placeholder="e.g. cigarette pants, trousers, slacks, mom jeans"/>
      <div class="cwm-card">
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Current Outfit Name</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.name)}" data-set="clothing.outfit.name"/></div>
          <div><div class="cwm-lbl">Allure</div>${sel(ALLURE_LEVELS, curAllure, `data-set="clothing.outfit.allure"`)}</div>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Category</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.intendedFor)}" data-set="clothing.outfit.intendedFor"/></div>
          <div><div class="cwm-lbl">Intent</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.intent)}" data-set="clothing.outfit.intent"/></div>
        </div>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="clEdit">+ Active Item</button>
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="saveWd">Save Outfit</button>
        </div>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="undress" data-v="outer">Strip Outer</button>
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="undress" data-v="all">Strip All</button>
        </div>
      </div>
      <div class="cwm-grid c2">
        <button type="button" class="cwm-btn" data-act="genWd" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Gen Wardrobe (12)</button>
        <button type="button" class="cwm-btn" data-act="genUw" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Gen Underwear (6)</button>
      </div>
      <div class="cwm-grid c2" style="align-items:end;">
        <div><div class="cwm-lbl">Start Cap</div>${sel(MAX_START_ALLURE_OPTIONS, s.clothing.maxStartAllure || "auto", `data-set="clothing.maxStartAllure"`)}</div>
        <button type="button" class="cwm-btn cwm-btn-d" data-act="trimBold" ${s.clothing.wardrobe.length ? "" : "disabled"}>Trim Bold</button>
      </div>
      ${s.clothing.lastPlan.length ? `<details class="cwm-card"><summary class="cwm-muted" style="cursor:pointer;">Last Wardrobe Blueprint (${s.clothing.lastPlan.length} slots)</summary><pre class="cwm-pre" style="margin-top:6px;">${escapeHtml(s.clothing.lastPlan.map((l, idx) => `${idx + 1}. ${l}`).join("\n"))}</pre></details>` : ""}
      <div class="cwm-row">
        <input class="cwm-in" style="flex:1;" value="${escapeHtml(s.clothing.wardrobePrompt)}" data-set="clothing.wardrobePrompt" placeholder="Custom outfit description…"/>
        <button type="button" class="cwm-btn cwm-btn-p" data-act="genOne" ${RUNTIME.isBootstrapping ? "disabled" : ""}>+ Gen</button>
      </div>
      <div class="cwm-lbl">Active Items (${s.clothing.items.length})</div>
      ${s.clothing.items.map((i) => `<div class="cwm-card"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(i.name)}</strong><span class="cwm-chip">${i.layer} · ${i.status}${i.condition !== "Normal" ? " · " + escapeHtml(i.condition) : ""}</span></div>${i.visual ? `<div class="cwm-muted" style="font-size:11px;">Visual: ${escapeHtml(i.visual)}</div>` : ""}<div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="togCl" data-id="${i.id}">${i.status === "worn" ? "Remove" : "Wear"}</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="clEdit" data-id="${i.id}">Edit</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delCl" data-id="${i.id}">Del</button></div></div>`).join("") || `<div class="cwm-muted">No active clothing items.</div>`}
      <div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">Underwear Sets (${s.clothing.underwearSets.length})</span><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="uwEdit">+ Add</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clrUw">Clear</button></div></div>
      ${s.clothing.underwearSets.map((u) => `<div class="cwm-card"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(u.name)}</strong><span class="cwm-chip">${escapeHtml(u.type)}</span></div>${bullets(u.items, "Commando")}<div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="wearUw" data-id="${u.id}">Wear Under</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="uwEdit" data-id="${u.id}">Edit</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delUw" data-id="${u.id}">Del</button></div></div>`).join("") || `<div class="cwm-muted">No underwear sets yet.</div>`}
      <div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">Outer Wardrobe (${s.clothing.wardrobe.length})</span><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="wdEdit">+ Add</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clrWd">Clear</button></div></div>
      ${s.clothing.wardrobe.map((wd) => `<div class="cwm-card"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(wd.name)}</strong><div class="cwm-row"><span class="cwm-chip">${escapeHtml(wd.intendedFor)} · ${escapeHtml(inferOutfitAllure(wd, wd.items))} · ${(wd.items || []).length}</span><button type="button" class="cwm-chip cwm-chip-btn ${["loved", "liked"].includes(wd.reaction) ? "cwm-chip-love" : (wd.reaction === "disliked" ? "cwm-chip-limit" : "")}" data-act="cycleWdReact" data-id="${wd.id}">${escapeHtml(wd.reaction || "rate")}</button></div></div>${bullets(wd.items, "Empty")}${wd.intent ? `<div class="cwm-muted">${escapeHtml(wd.intent)}</div>` : ""}${wd.reactionNote ? `<div class="cwm-muted" style="font-size:11px;">Feedback: ${escapeHtml(wd.reactionNote)}</div>` : ""}<div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="wearWd" data-id="${wd.id}">Wear Outfit</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="wdEdit" data-id="${wd.id}">Edit</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delWd" data-id="${wd.id}">Del</button></div></div>`).join("") || `<div class="cwm-muted">No saved outfits yet.</div>`}`;

    const worldHtml = `
      <div class="cwm-grid c2">
        <input class="cwm-in" type="date" value="${formatDate(w.time)}" data-date="1"/>
        <input class="cwm-in" type="time" value="${formatClock(w.time)}" data-clock="1"/>
      </div>
      <div class="cwm-grid c3">
        <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="15">+15m</button>
        <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="60">+1h</button>
        <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="1440">+1d</button>
      </div>
      <div class="cwm-grid c2">
        <button type="button" class="cwm-btn cwm-btn-sm" data-act="shortcut" data-v="shower">Shower / Freshen Up</button>
        <button type="button" class="cwm-btn cwm-btn-sm" data-act="shortcut" data-v="sleep">Sleep → 08:30</button>
      </div>
      <button type="button" class="cwm-btn cwm-btn-sm" data-act="syncOpen" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Re-Sync Opening Scene</button>
      ${sel(PRIVACY_LEVELS, w.privacy, `data-set="world.privacy"`)}
      <div class="cwm-lbl">Known Places (comma separated)</div>
      <input class="cwm-in" value="${escapeHtml((w.places || []).join(", "))}" data-csv="world.places" placeholder="e.g. Bedroom, Hallway, Living Room, Kitchen, Pool Patio"/>
      <div class="cwm-grid c2">
        <input class="cwm-in" value="${escapeHtml(w.locations.user.location)}" data-set="world.locations.user.location" placeholder="${escapeHtml(uName)} room"/>
        <input class="cwm-in" value="${escapeHtml(w.locations.user.position)}" data-set="world.locations.user.position" placeholder="${escapeHtml(uName)} position"/>
        <input class="cwm-in" value="${escapeHtml(w.locations.character.location)}" data-set="world.locations.character.location" placeholder="${escapeHtml(chName)} room"/>
        <input class="cwm-in" value="${escapeHtml(w.locations.character.position)}" data-set="world.locations.character.position" placeholder="${escapeHtml(chName)} position"/>
      </div>
      <input class="cwm-in" value="${escapeHtml(w.proximity.description)}" data-set="world.proximity.description" placeholder="Spatial proximity description"/>
      <div class="cwm-grid c3">${["canSee", "canHear", "canTouch"].map((k) => `<button type="button" class="cwm-btn cwm-btn-sm" data-act="cycleProx" data-k="${k}">${k}: ${pf(w.proximity[k])}</button>`).join("")}</div>`;

    const npcsHtml = `
      <div class="cwm-grid c2"><button type="button" class="cwm-btn" data-act="modal" data-m="npcEdit">+ Add NPC</button><button type="button" class="cwm-btn cwm-btn-p" data-act="npcPing">Trigger Ping</button></div>
      ${w.npcs.map((n) => `<div class="cwm-card"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(n.name)}</strong><span class="cwm-chip">${escapeHtml(n.location)}</span></div><div class="cwm-muted">${escapeHtml(n.relation)} · ${escapeHtml(n.status)}</div><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="npcEdit" data-id="${n.id}">Edit</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delNpc" data-id="${n.id}">Del</button></div></div>`).join("") || `<div class="cwm-muted">No NPCs yet.</div>`}`;

    const memHtml = `
      <div class="cwm-lbl">Rolling Summary</div>
      <textarea class="cwm-ta" data-set="memory.summary">${escapeHtml(s.memory.summary)}</textarea>
      <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-sm" data-act="summarizeNow">Summarize Now</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clearLog">Clear Log</button></div>
      <div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">Long-Term Archive: ${(s.memory.archive || []).length}/${MAX_ARCHIVE_ENTRIES}</span><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="modal" data-m="memAdd">+ Memory</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="loreExport">Lorebook .txt</button></div></div>
      ${(s.memory.archive || []).slice(-6).reverse().map((m) => `<div class="cwm-card"><div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">${escapeHtml(m.time || "")}</span><span class="cwm-chip">P${escapeHtml(m.importance || 2)}</span></div><div class="cwm-muted">${escapeHtml(m.text)}</div><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delMem" data-id="${m.id}">Del</button></div>`).join("") || `<div class="cwm-muted">No archived facts yet (BM25 retrieval activates automatically).</div>`}
      <div class="cwm-lbl">Snapshots Stored: ${s.snapshots.length}/${MAX_SNAPSHOTS}</div>
      ${s.memory.events.slice(-15).reverse().map((e) => `<div class="cwm-card"><div class="cwm-lbl">${escapeHtml(e.time)}</div><div class="cwm-muted">${escapeHtml(e.text)}</div></div>`).join("") || `<div class="cwm-muted">No events yet.</div>`}`;

    const rem = buildReminder(s);
    const diagRoleLen = getCharField("roleInstruction").length;
    const diagInitLen = getCharField("initialMessages").length;
    const debugHtml = `
      <button type="button" class="cwm-btn cwm-btn-p" data-act="modal" data-m="importExport">Export / Import JSON</button>
      <div class="cwm-card">
        <div class="cwm-lbl">Diagnostics</div>
        <div class="cwm-muted">CWM ${VERSION} · Reminder: ${countWords(rem)} / ${REMINDER_WORD_CAP} words · Turn: ${s.meta.turnCounter}</div>
        <div class="cwm-muted">roleInstruction: ${diagRoleLen} chars · initialMessages: ${diagInitLen} chars · dislikes: ${s.clothing.dislikes.length}</div>
        <div class="cwm-muted">lastBootstrapError: ${escapeHtml(RUNTIME.lastBootstrapError)}</div>
      </div>
      <pre class="cwm-pre" id="cwm-rem-preview-pre">${escapeHtml(rem)}</pre>`;

    root.innerHTML = `
      <div class="cwm-hdr">
        <div class="cwm-row" style="justify-content:space-between;">
          <div class="cwm-row">
            <span class="cwm-title">${escapeHtml(chName)}</span>
            <span class="cwm-chip" style="font-size:10px;opacity:0.75;">v${escapeHtml(VERSION)}</span>
            <span class="cwm-chip" style="font-size:10px;">T${s.meta.turnCounter}</span>
          </div>
          <button type="button" class="cwm-chip cwm-chip-btn ${o.autoAnalyze ? "cwm-chip-on" : "cwm-chip-off"}" data-act="tog" data-k="autoAnalyze">Auto: ${o.autoAnalyze ? "ON" : "OFF"}</button>
        </div>
        <div class="cwm-row">
          <span class="cwm-chip cwm-chip-stage">${escapeHtml(r.stage)}</span>
          <span class="cwm-chip">${escapeHtml(formatTime(w.time))}</span>
          <span class="cwm-chip">${escapeHtml(w.privacy)}</span>
        </div>
        ${busy ? `<div class="cwm-busy"><div class="cwm-spinner"></div><span>${escapeHtml(RUNTIME.busyText || "Working…")}</span></div>` : ""}
        <div class="cwm-grid c3">
          <button type="button" class="cwm-btn ${s.meta.bootstrapped ? "cwm-btn-d" : ""}" data-act="boot" ${RUNTIME.isBootstrapping ? "disabled" : ""}>${s.meta.bootstrapped ? "Re-Boot" : "Bootstrap"}</button>
          <button type="button" class="cwm-btn cwm-btn-p" data-act="analyze">Analyze</button>
          <button type="button" class="cwm-btn" data-act="rollback" ${s.snapshots.length < 2 ? "disabled" : ""}>Step Back</button>
        </div>
      </div>
      <div class="cwm-main">
        ${sec("status", "Snapshot", statusHtml)}
        ${sec("fast", "Mood, Energy & Fast State", fastHtml)}
        ${sec("slow", "Relationship & Character Growth (Slow State)", slowHtml)}
        ${sec("intimacy", "Intimacy, Taboo, Size & Boundaries", intimacyHtml)}
        ${sec("image", "Image Studio v2", imageHtml)}
        ${sec("pose", "Pose & Camera", poseHtml)}
        ${sec("body", "Appearance & Body", bodyHtml)}
        ${sec("agenda", "Goals, Threads & Schedule", agendaHtml)}
        ${sec("clothing", "Clothing, Underwear & Wardrobe", clothingHtml)}
        ${sec("world", "Time, Privacy & Spatial Physics", worldHtml)}
        ${sec("npcs", "NPCs", npcsHtml)}
        ${sec("memory", "Memory & Snapshots", memHtml)}
        ${sec("debug", "Reminder & Backup", debugHtml)}
      </div>
      ${renderModal(s)}`;
    renderToastOnly();
  }

  function refreshLivePreviews(state) {
    const imgPre = document.getElementById("cwm-img-preview-pre");
    if (imgPre) imgPre.textContent = buildImagePrompt(state);
    const remPre = document.getElementById("cwm-rem-preview-pre");
    if (remPre) remPre.textContent = buildReminder(state);
  }
