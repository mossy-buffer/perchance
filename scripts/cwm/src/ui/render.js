  const sec = (k, title, body) => `<div class="cwm-sec"><button type="button" class="cwm-sec-hdr" data-act="sec" data-k="${k}"><span>${escapeHtml(title)}</span><span>${RUNTIME.openSections[k] ? "▾" : "▸"}</span></button>${RUNTIME.openSections[k] ? `<div class="cwm-sec-body">${body}</div>` : ""}</div>`;
  const slider = (path, label, val, min = 0) => `<div class="cwm-field"><div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">${escapeHtml(label)}</span><span class="cwm-chip">${clamp(val, min, 100)}</span></div><input type="range" class="cwm-rng" min="${min}" max="100" value="${clamp(val, min, 100)}" data-set="${path}" data-num="1"/></div>`;
  const sel = (opts, cur, extra) => `<select class="cwm-sel" ${extra}>${opts.map((o) => `<option value="${o}" ${o === cur ? "selected" : ""}>${o}</option>`).join("")}</select>`;
  const bullets = (items, empty) => {
    const names = (items || []).map((i) => (typeof i === "string" ? i : (i?.name || i?.n || "")).trim()).filter(Boolean);
    return names.length ? `<ul style="margin:2px 0 2px 16px;padding:0;font-size:12px;color:#c9d1d9;">${names.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>` : `<div class="cwm-muted">${escapeHtml(empty)}</div>`;
  };

  const ICONS = {
    refresh: `<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v5.5h-5.5"/></svg>`,
    undo: `<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>`,
    now: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2" opacity=".75"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2" opacity=".75"/></svg>`,
    image: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3.5 5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM5 18h14l-4.5-6-3.5 4.5-2.3-2.9L5 18z"/></svg>`,
    style: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.2 3a4.2 4.2 0 0 1-8.4 0L3 5.5 5.2 10l2.8-1.4V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V8.6L18.8 10 21 5.5 16.2 3z"/></svg>`,
    state: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 17h3v4H4v-4zm6.5-7h3v11h-3V10zM17 4h3v17h-3V4z"/></svg>`,
    more: `<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="6" r="2.2"/><circle cx="12" cy="6" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="6" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="18" cy="12" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="12" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/></svg>`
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
    const tab = ["now", "image", "style", "state", "more"].includes(RUNTIME.activeTab) ? RUNTIME.activeTab : "now";

    const tile = (lbl, val, pct, dk, barCls = "") => {
      const d = dk ? RUNTIME.lastDeltas[dk] : 0;
      const rk = dk ? dk.split(".").pop() : "";
      const isNeutral = rk === "shyness";
      const good = NEGATIVE_STATS.has(rk) ? d < 0 : d > 0;
      return `<div class="cwm-tile"><div class="cwm-tile-top"><span class="cwm-lbl">${escapeHtml(lbl)}</span><span class="cwm-val">${escapeHtml(String(val))}${d ? `<span class="cwm-dl ${isNeutral ? "" : (good ? "pos" : "neg")}">${d > 0 ? "+" : ""}${d}</span>` : ""}</span></div>${typeof pct === "number" ? `<div class="cwm-bar ${barCls}"><span style="width:${clamp(pct)}%"></span></div>` : ""}</div>`;
    };

    const wornOuterItems = s.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const outerNames = wornOuterItems.map((i) => i.name);
    const uwNames = s.clothing.items.filter((i) => i.status === "worn" && isUnderwearItem(i)).map((i) => i.name);
    const curAllure = outerNames.length ? inferOutfitAllure(s.clothing.outfit, wornOuterItems) : "revealing";
    const pf = (v) => (v === true ? "Ja" : v === false ? "Nein" : "?");
    const sizeTier = computeSizeTier(pi);
    const ses = f.session || SCHEMA_DEFAULTS.fast.session;
    const hasSes = ses.type && ses.type !== "none" && String(ses.title || "").trim();

    let bodyHtml = "";

    if (tab === "now") {
      bodyHtml = `
        <div class="cwm-row">
          <span class="cwm-chip cwm-chip-stage">${escapeHtml(r.stage)}</span>
          <span class="cwm-chip cwm-chip-mood">${escapeHtml(f.mood.primary)}</span>
          <span class="cwm-chip">${escapeHtml(formatTime(w.time))}</span>
          <span class="cwm-chip">${escapeHtml(w.privacy)}</span>
        </div>
        <div class="cwm-grp-lbl">Beziehung</div>
        <div class="cwm-grid c3">
          ${tile("Vertr.", r.trust, r.trust, "slow.relationship.trust", "ok")}
          ${tile("Zuneig.", r.affection, r.affection, "slow.relationship.affection", "ok")}
          ${tile("Anzieh.", r.attraction, r.attraction, "slow.relationship.attraction", "love")}
          ${tile("Nähe", r.closeness, r.closeness, "slow.relationship.closeness", "")}
          ${tile("Groll", r.resentment, r.resentment, "slow.relationship.resentment", "bad")}
          ${tile("Hemm.", f.taboo.inhibition, f.taboo.inhibition, "fast.taboo.inhibition", "warn")}
        </div>
        <div class="cwm-grp-lbl">Stimmung & Körper</div>
        <div class="cwm-grid c3">
          ${tile("Laune", f.mood.valence, (f.mood.valence + 100) / 2, "fast.mood.valence", "")}
          ${tile("Stress", f.mood.stress, f.mood.stress, "fast.mood.stress", "warn")}
          ${tile("Frust", f.mood.frustration, f.mood.frustration, "fast.mood.frustration", "bad")}
          ${tile("Scham", f.mood.shyness, f.mood.shyness, "fast.mood.shyness", "love")}
          ${tile("Energie", f.phys.energy, f.phys.energy, "fast.phys.energy", "ok")}
          ${tile("Müde", f.phys.fatigue, f.phys.fatigue, "fast.phys.fatigue", "warn")}
        </div>
        <div class="cwm-grp-lbl">Dynamik & Intim</div>
        <div class="cwm-grid c3">
          ${tile("Spann.", f.phys.tension, f.phys.tension, "fast.phys.tension", "warn")}
          ${tile("Akku", f.agenda.socialBattery, f.agenda.socialBattery, "fast.agenda.socialBattery", "ok")}
          ${tile("Erreg.", f.intimacy.arousal, f.intimacy.arousal, "fast.intimacy.arousal", "love")}
          ${tile("Verl.", f.intimacy.desire, f.intimacy.desire, "fast.intimacy.desire", "purp")}
          ${tile("Konfl.", f.taboo.innerConflict, f.taboo.innerConflict, "fast.taboo.innerConflict", "warn")}
          ${tile("Schuld", f.taboo.guilt, f.taboo.guilt, "fast.taboo.guilt", "bad")}
        </div>
        <div class="cwm-card">
          <div class="cwm-kv">
            <span>${escapeHtml(uName)}</span><span>${escapeHtml([w.locations.user.location, w.locations.user.position].filter(Boolean).join(" — ") || "Unbekannt")}</span>
            <span>${escapeHtml(chName)}</span><span>${escapeHtml([w.locations.character.location, w.locations.character.position].filter(Boolean).join(" — ") || "Unbekannt")}</span>
            <span>Nähe</span><span>Sehen: ${pf(w.proximity.canSee)} · Hören: ${pf(w.proximity.canHear)} · Touch: ${pf(w.proximity.canTouch)}</span>
            <span>Outfit</span><span>${escapeHtml(outerNames.join(", ") || "Unbekleidet")} <span class="cwm-chip" style="font-size:10px;padding:0 6px;">${escapeHtml(curAllure)}</span></span>
            <span>Darunter</span><span>${escapeHtml(uwNames.join(", ") || s.clothing.activeUnderwearName || "Nichts")}</span>
            ${f.phys.bodyCondition.length ? `<span>Körper</span><span>${escapeHtml(f.phys.bodyCondition.join(", "))}</span>` : ""}
            ${hasSes ? `<span>Session</span><span>${escapeHtml(ses.title)} (${escapeHtml(ses.type)}${ses.round ? ` r${ses.round}` : ""})</span>` : ""}
            ${f.agenda.currentGoal ? `<span>Ziel</span><span>${escapeHtml(f.agenda.currentGoal)}</span>` : ""}
            ${f.openThreads.length ? `<span>Offen</span><span>${escapeHtml(f.openThreads.join(" · "))}</span>` : ""}
          </div>
          ${w.pendingNpcEvent ? `<div style="color:#f2cc60;font-size:12px;"><strong>NPC-Event:</strong> ${escapeHtml(w.pendingNpcEvent)}</div>` : ""}
        </div>
        <button type="button" class="cwm-btn cwm-btn-p" data-act="genImg" ${RUNTIME.isGeneratingImage ? "disabled" : ""}>${RUNTIME.isGeneratingImage ? "Bild wird erstellt…" : "Schnellbild"}</button>
        <div class="cwm-grid c4">
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="15">+15m</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="60">+1h</button>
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

      const poseInner = `
        <button type="button" class="cwm-btn cwm-btn-sm ${p.locked ? "cwm-btn-p" : ""}" data-act="togPoseLock">Pose sperren: ${p.locked ? "AN" : "AUS"}</button>
        <div class="cwm-grid c3">
          <div><div class="cwm-lbl">Personen</div>${sel(SUBJECT_OPTIONS, p.subjects, `data-set="scene.pose.subjects"`)}</div>
          <div><div class="cwm-lbl">Blick</div>${sel(ORIENTATION_OPTIONS, p.orientation, `data-set="scene.pose.orientation"`)}</div>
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
        <div class="cwm-grid c3">
          <div><div class="cwm-lbl">Auto-Bild</div><button type="button" class="cwm-btn cwm-btn-sm" style="width:100%;" data-act="cycleAutoImg">${o.autoImageMode.toUpperCase()}</button></div>
          <div><div class="cwm-lbl">Auflösung</div>${sel(RES_OPTIONS, img.resolution, `data-set="scene.image.resolution"`)}</div>
          <div><div class="cwm-lbl">Ausschnitt</div>${sel(SHOT_OPTIONS, p.shot, `data-set="scene.pose.shot"`)}</div>
        </div>
        ${sec("pose", `Pose & Kamera${p.locked ? " (gesperrt)" : ""}`, poseInner)}
        ${sec("imgAdv", "Overrides & Live-Prompt", advInner)}`;
    } else if (tab === "style") {
      const curCard = `
        <div class="cwm-card">
          <div class="cwm-grid c2">
            <div><div class="cwm-lbl">Aktuelles Outfit</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.name)}" data-set="clothing.outfit.name"/></div>
            <div><div class="cwm-lbl">Allure</div>${sel(ALLURE_LEVELS, curAllure, `data-set="clothing.outfit.allure"`)}</div>
          </div>
          <div class="cwm-grid c2">
            <div><div class="cwm-lbl">Kategorie</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.intendedFor)}" data-set="clothing.outfit.intendedFor"/></div>
            <div><div class="cwm-lbl">Vibe / Anlass</div><input class="cwm-in" value="${escapeHtml(s.clothing.outfit.intent)}" data-set="clothing.outfit.intent"/></div>
          </div>
          <div class="cwm-grid c4">
            <button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="clEdit">+ Teil</button>
            <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="saveWd">Speich.</button>
            <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="undress" data-v="outer">Auszieh.</button>
            <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="undress" data-v="all">Nackt</button>
          </div>
        </div>`;

      const activeItemsInner = s.clothing.items.map((i) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(i.name)}</strong><span class="cwm-chip">${i.layer} · ${i.status}${i.condition !== "Normal" ? " · " + escapeHtml(i.condition) : ""}</span></div>${i.visual ? `<div class="cwm-muted" style="font-size:11px;">${escapeHtml(i.visual)}</div>` : ""}<div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="togCl" data-id="${i.id}">${i.status === "worn" ? "Ausziehen" : "Anziehen"}</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="clEdit" data-id="${i.id}">Bearb.</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delCl" data-id="${i.id}">Lösch.</button></div></div>`).join("") || `<div class="cwm-muted">Keine aktiven Kleidungsstücke.</div>`;

      const wdInner = `
        <div class="cwm-grid c2" style="align-items:end;">
          <div><div class="cwm-lbl">Start-Limit</div>${sel(MAX_START_ALLURE_OPTIONS, s.clothing.maxStartAllure || "auto", `data-set="clothing.maxStartAllure"`)}</div>
          <button type="button" class="cwm-btn cwm-btn-d" data-act="trimBold" ${s.clothing.wardrobe.length ? "" : "disabled"}>Bold aussortieren</button>
        </div>
        <div class="cwm-grid c3">
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="genWd" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Gen (12)</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="wdEdit">+ Neu</button>
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clrWd">Leeren</button>
        </div>
        <div class="cwm-row">
          <input class="cwm-in" style="flex:1;" value="${escapeHtml(s.clothing.wardrobePrompt)}" data-set="clothing.wardrobePrompt" placeholder="Eigenes Outfit beschreiben…"/>
          <button type="button" class="cwm-btn cwm-btn-p" data-act="genOne" ${RUNTIME.isBootstrapping ? "disabled" : ""}>+ Gen</button>
        </div>
        ${s.clothing.lastPlan.length ? `<details class="cwm-card-sub"><summary class="cwm-muted" style="cursor:pointer;">Letzter Plan (${s.clothing.lastPlan.length})</summary><pre class="cwm-pre" style="margin-top:6px;">${escapeHtml(s.clothing.lastPlan.map((l, idx) => `${idx + 1}. ${l}`).join("\n"))}</pre></details>` : ""}
        ${s.clothing.wardrobe.map((wd) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(wd.name)}</strong><div class="cwm-row"><span class="cwm-chip">${escapeHtml(wd.intendedFor)} · ${escapeHtml(inferOutfitAllure(wd, wd.items))}</span><button type="button" class="cwm-chip cwm-chip-btn ${["loved", "liked"].includes(wd.reaction) ? "cwm-chip-love" : (wd.reaction === "disliked" ? "cwm-chip-limit" : "")}" data-act="cycleWdReact" data-id="${wd.id}">${escapeHtml(wd.reaction || "bew.")}</button></div></div>${bullets(wd.items, "Leer")}${wd.intent ? `<div class="cwm-muted">${escapeHtml(wd.intent)}</div>` : ""}${wd.reactionNote ? `<div class="cwm-muted" style="font-size:11px;">Feedback: ${escapeHtml(wd.reactionNote)}</div>` : ""}<div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="wearWd" data-id="${wd.id}">Anziehen</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="wdEdit" data-id="${wd.id}">Bearb.</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delWd" data-id="${wd.id}">Lösch.</button></div></div>`).join("") || `<div class="cwm-muted">Noch keine Outfits gespeichert.</div>`}`;

      const uwInner = `
        <div class="cwm-grid c3">
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="genUw" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Gen (6)</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="uwEdit">+ Neu</button>
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clrUw">Leeren</button>
        </div>
        ${s.clothing.underwearSets.map((u) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(u.name)}</strong><span class="cwm-chip">${escapeHtml(u.type)}</span></div>${bullets(u.items, "Ohne")}<div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="wearUw" data-id="${u.id}">Anziehen</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="uwEdit" data-id="${u.id}">Bearb.</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delUw" data-id="${u.id}">Lösch.</button></div></div>`).join("") || `<div class="cwm-muted">Noch keine Unterwäsche-Sets.</div>`}`;

      const styleCfgInner = `
        <div class="cwm-lbl">Stil- & Farbprofil</div>
        <textarea class="cwm-ta" data-set="clothing.styleProfile">${escapeHtml(s.clothing.styleProfile)}</textarea>
        <div class="cwm-lbl">No-Gos / Abneigungen</div>
        <input class="cwm-in" value="${escapeHtml((s.clothing.dislikes || []).join(", "))}" data-csv="clothing.dislikes" placeholder="z.B. slacks, mom jeans"/>`;

      bodyHtml = `
        ${curCard}
        ${sec("activeItems", `Aktive Teile (${s.clothing.items.length})`, activeItemsInner)}
        ${sec("wardrobe", `Kleiderschrank (${s.clothing.wardrobe.length})`, wdInner)}
        ${sec("underwear", `Unterwäsche-Sets (${s.clothing.underwearSets.length})`, uwInner)}
        ${sec("styleCfg", "Stilprofil & No-Gos", styleCfgInner)}`;
    } else if (tab === "state") {
      const fastInner = `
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
          ${slider("fast.agenda.socialBattery", "Soz. Akku", f.agenda.socialBattery)}
        </div>`;

      const slowInner = `
        <div class="cwm-lbl">Beziehungsstufe</div>
        ${sel(REL_STAGES, r.stage, `data-set="slow.relationship.stage"`)}
        <div class="cwm-lbl">Ausgangslage</div>
        <input class="cwm-in" value="${escapeHtml(s.profile.relationshipBaseline)}" data-set="profile.relationshipBaseline"/>
        <div class="cwm-grid c2">
          ${slider("slow.relationship.trust", "Vertrauen", r.trust)}
          ${slider("slow.relationship.affection", "Zuneigung", r.affection)}
          ${slider("slow.relationship.attraction", "Anziehung", r.attraction)}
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
        ${bullets(s.slow.milestones, "Noch keine.")}`;

      const intInner = `
        <div class="cwm-grid c2">
          ${slider("fast.taboo.inhibition", "Hemmung", f.taboo.inhibition)}
          ${slider("fast.taboo.innerConflict", "Konflikt", f.taboo.innerConflict)}
          ${slider("fast.taboo.guilt", "Schuld", f.taboo.guilt)}
          ${slider("fast.intimacy.arousal", "Erregung", f.intimacy.arousal)}
          ${slider("fast.intimacy.desire", "Verlangen", f.intimacy.desire)}
        </div>
        <div class="cwm-card-sub">
          <div class="cwm-row" style="justify-content:space-between;">
            <span class="cwm-lbl">Profil & Größe</span>
            <span id="cwm-size-tier-chip" class="cwm-chip ${sizeTier === "extreme" ? "cwm-chip-limit" : (sizeTier === "large" ? "cwm-chip-stage" : "")}">Tier: ${escapeHtml(sizeTier.toUpperCase())}</span>
          </div>
          <div class="cwm-grid c3">
            <div><div class="cwm-lbl">Erfahrung</div>${sel(EXP_LEVELS, pi.experienceLevel, `data-set="profile.intimacy.experienceLevel"`)}</div>
            <div><div class="cwm-lbl">Tabu</div>${sel(TABOO_LEVELS, pi.tabooLevel, `data-set="profile.intimacy.tabooLevel"`)}</div>
            <div><div class="cwm-lbl">Größe</div>${sel(SIZE_IMPACTS, pi.sizeImpact, `data-set="profile.intimacy.sizeImpact"`)}</div>
          </div>
          <div class="cwm-grid c2">
            <div><div class="cwm-lbl">Größte bekannte</div><input class="cwm-in" value="${escapeHtml(pi.biggestKnownSize)}" data-set="profile.intimacy.biggestKnownSize" placeholder="15 cm"/></div>
            <div><div class="cwm-lbl">${escapeHtml(uName)}s Größe</div><input class="cwm-in" value="${escapeHtml(pi.userSize)}" data-set="profile.intimacy.userSize" placeholder="22 cm"/></div>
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
        <input class="cwm-in" value="${escapeHtml(s.profile.kinkPrompt)}" data-set="profile.kinkPrompt" placeholder="Optionaler Hinweis für Gen Intimacy"/>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-p" data-act="modal" data-m="prefEdit">+ Vorliebe / Limit</button>
          <button type="button" class="cwm-btn" data-act="genInt" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Gen Intimacy</button>
        </div>
        ${pi.preferences.map((pr) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(pr.label)}</strong><button type="button" class="cwm-chip cwm-chip-btn ${["love", "like"].includes(pr.rating) ? "cwm-chip-love" : (pr.rating === "hard_limit" ? "cwm-chip-limit" : "")}" data-act="cyclePref" data-id="${pr.id}">${escapeHtml(pr.rating)}</button></div>${pr.note ? `<div class="cwm-muted">${escapeHtml(pr.note)}</div>` : ""}<button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delPref" data-id="${pr.id}">Lösch.</button></div>`).join("") || `<div class="cwm-muted">Noch keine Vorlieben.</div>`}`;

      bodyHtml = `
        ${sec("fast", "Stimmung & Energie", fastInner)}
        ${sec("slow", `Beziehung (${r.stage})`, slowInner)}
        ${sec("intimacy", "Intimität, Tabu & Grenzen", intInner)}`;
    } else {
      const worldInner = `
        <div class="cwm-grid c2">
          <input class="cwm-in" type="date" value="${formatDate(w.time)}" data-date="1"/>
          <input class="cwm-in" type="time" value="${formatClock(w.time)}" data-clock="1"/>
        </div>
        <div class="cwm-grid c3">
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="15">+15m</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="60">+1h</button>
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="advTime" data-v="1440">+1d</button>
        </div>
        <div class="cwm-lbl">Privatsphäre</div>
        ${sel(PRIVACY_LEVELS, w.privacy, `data-set="world.privacy"`)}
        <div class="cwm-lbl">Bekannte Orte</div>
        <input class="cwm-in" value="${escapeHtml((w.places || []).join(", "))}" data-csv="world.places" placeholder="Schlafzimmer, Flur, Wohnzimmer, Küche, Pool"/>
        <div class="cwm-grid c2">
          <input class="cwm-in" value="${escapeHtml(w.locations.user.location)}" data-set="world.locations.user.location" placeholder="${escapeHtml(uName)} Raum"/>
          <input class="cwm-in" value="${escapeHtml(w.locations.user.position)}" data-set="world.locations.user.position" placeholder="${escapeHtml(uName)} Position"/>
          <input class="cwm-in" value="${escapeHtml(w.locations.character.location)}" data-set="world.locations.character.location" placeholder="${escapeHtml(chName)} Raum"/>
          <input class="cwm-in" value="${escapeHtml(w.locations.character.position)}" data-set="world.locations.character.position" placeholder="${escapeHtml(chName)} Position"/>
        </div>
        <input class="cwm-in" value="${escapeHtml(w.proximity.description)}" data-set="world.proximity.description" placeholder="Abstand / Sichtbeschreibung"/>
        <div class="cwm-grid c3">${["canSee", "canHear", "canTouch"].map((k) => `<button type="button" class="cwm-btn cwm-btn-sm" data-act="cycleProx" data-k="${k}">${k === "canSee" ? "Sehen" : (k === "canHear" ? "Hören" : "Touch")}: ${pf(w.proximity[k])}</button>`).join("")}</div>`;

      const agendaInner = `
        <div class="cwm-card-sub">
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
        </div>
        <div class="cwm-lbl">Aktuelles Ziel</div>
        <input class="cwm-in" value="${escapeHtml(f.agenda.currentGoal)}" data-set="fast.agenda.currentGoal" placeholder="Leer lassen falls keins"/>
        <div class="cwm-lbl">Offene Fäden (max 3)</div>
        <input class="cwm-in" value="${escapeHtml(f.openThreads.join(", "))}" data-csv="fast.openThreads"/>
        <div class="cwm-lbl">Aktivitäten (${f.activities.length})</div>
        ${f.activities.map((a) => `<div class="cwm-card-sub cwm-row" style="justify-content:space-between;"><span>${escapeHtml(a.name)}</span><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delAct" data-id="${a.id}">Fertig</button></div>`).join("") || `<div class="cwm-muted">Keine aktiven Aktivitäten.</div>`}
        <div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">Zeitplan (${f.agenda.schedule.length})</span><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="schEdit">+ Termin</button></div>
        ${f.agenda.schedule.map((sc) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(sc.time)} — ${escapeHtml(sc.title)}</strong><span class="cwm-chip">${escapeHtml(sc.status)}</span></div><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="togSch" data-id="${sc.id}">${sc.status === "pending" ? "Erledigt" : "Öffnen"}</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="schEdit" data-id="${sc.id}">Bearb.</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delSch" data-id="${sc.id}">Lösch.</button></div></div>`).join("") || `<div class="cwm-muted">Keine Termine.</div>`}`;

      const npcsInner = `
        <div class="cwm-grid c2"><button type="button" class="cwm-btn" data-act="modal" data-m="npcEdit">+ NPC</button><button type="button" class="cwm-btn cwm-btn-p" data-act="npcPing">Ping auslösen</button></div>
        ${w.npcs.map((n) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><strong>${escapeHtml(n.name)}</strong><span class="cwm-chip">${escapeHtml(n.location)}</span></div><div class="cwm-muted">${escapeHtml(n.relation)} · ${escapeHtml(n.status)}</div><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="npcEdit" data-id="${n.id}">Bearb.</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delNpc" data-id="${n.id}">Lösch.</button></div></div>`).join("") || `<div class="cwm-muted">Noch keine NPCs.</div>`}`;

      const memInner = `
        <div class="cwm-lbl">Zusammenfassung</div>
        <textarea class="cwm-ta" data-set="memory.summary">${escapeHtml(s.memory.summary)}</textarea>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-sm" data-act="summarizeNow">Jetzt fassen</button><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="clearLog">Log leeren</button></div>
        <div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">Archiv: ${(s.memory.archive || []).length}/${MAX_ARCHIVE_ENTRIES}</span><div class="cwm-row"><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-p" data-act="modal" data-m="memAdd">+ Eintrag</button><button type="button" class="cwm-btn cwm-btn-sm" data-act="modal" data-m="loreExport">Lorebook .txt</button></div></div>
        ${(s.memory.archive || []).slice(-6).reverse().map((m) => `<div class="cwm-card-sub"><div class="cwm-row" style="justify-content:space-between;"><span class="cwm-lbl">${escapeHtml(m.time || "")}</span><span class="cwm-chip">P${escapeHtml(m.importance || 2)}</span></div><div class="cwm-muted">${escapeHtml(m.text)}</div><button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="delMem" data-id="${m.id}">Lösch.</button></div>`).join("") || `<div class="cwm-muted">Noch keine archivierten Fakten.</div>`}
        <div class="cwm-lbl">Snapshots: ${s.snapshots.length}/${MAX_SNAPSHOTS}</div>
        ${s.memory.events.slice(-12).reverse().map((e) => `<div class="cwm-card-sub"><div class="cwm-lbl">${escapeHtml(e.time)}</div><div class="cwm-muted">${escapeHtml(e.text)}</div></div>`).join("") || `<div class="cwm-muted">Noch keine Events.</div>`}`;

      const bodyInner = `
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
        </div>`;

      const rem = buildReminder(s);
      const diagRoleLen = getCharField("roleInstruction").length;
      const diagInitLen = getCharField("initialMessages").length;
      const debugInner = `
        <div class="cwm-grid c3">
          <button type="button" class="cwm-btn cwm-btn-sm ${o.postChatDeltas ? "cwm-btn-on" : ""}" data-act="tog" data-k="postChatDeltas">Deltas: ${o.postChatDeltas ? "AN" : "AUS"}</button>
          <button type="button" class="cwm-btn cwm-btn-sm ${o.autoNpcEvents ? "cwm-btn-on" : ""}" data-act="tog" data-k="autoNpcEvents">NPCs: ${o.autoNpcEvents ? "AN" : "AUS"}</button>
          <button type="button" class="cwm-btn cwm-btn-sm ${o.antiGodmode ? "cwm-btn-on" : ""}" data-act="tog" data-k="antiGodmode">No-GM: ${o.antiGodmode ? "AN" : "AUS"}</button>
        </div>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-sm" data-act="syncOpen" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Start neu sync.</button>
          <button type="button" class="cwm-btn cwm-btn-sm cwm-btn-d" data-act="boot" ${RUNTIME.isBootstrapping ? "disabled" : ""}>${s.meta.bootstrapped ? "Komplett Re-Boot" : "Bootstrap All"}</button>
        </div>
        <button type="button" class="cwm-btn cwm-btn-p" data-act="modal" data-m="importExport">Backup / Import JSON</button>
        <div class="cwm-card-sub">
          <div class="cwm-lbl">Diagnose</div>
          <div class="cwm-muted">CWM ${VERSION} · Reminder: ${countWords(rem)} / ${REMINDER_WORD_CAP} Wörter · Turn: ${s.meta.turnCounter}</div>
          <div class="cwm-muted">roleInstruction: ${diagRoleLen} · initialMessages: ${diagInitLen} · dislikes: ${s.clothing.dislikes.length}</div>
          <div class="cwm-muted">lastBootstrapError: ${escapeHtml(RUNTIME.lastBootstrapError)}</div>
        </div>
        <pre class="cwm-pre" id="cwm-rem-preview-pre">${escapeHtml(rem)}</pre>`;

      bodyHtml = `
        ${sec("world", "Zeit, Privatsphäre & Orte", worldInner)}
        ${sec("agenda", `Session, Ziele & Plan${hasSes ? " •" : ""}`, agendaInner)}
        ${sec("npcs", `NPCs (${w.npcs.length})`, npcsInner)}
        ${sec("memory", `Gedächtnis & Log (${(s.memory.archive || []).length})`, memInner)}
        ${sec("body", "Charakter- & User-Profil", bodyInner)}
        ${sec("debug", "Optionen, Reminder & Backup", debugInner)}`;
    }

    const tabs = [["now", "Jetzt"], ["image", "Bild"], ["style", "Style"], ["state", "Stats"], ["more", "Mehr"]];

    root.innerHTML = `
      <div class="cwm-hdr">
        <div class="cwm-hdr-top">
          <div class="cwm-hdr-id">
            <span class="cwm-title">${escapeHtml(chName)}</span>
            <span class="cwm-hdr-sub">v${escapeHtml(VERSION)} · T${s.meta.turnCounter}</span>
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
