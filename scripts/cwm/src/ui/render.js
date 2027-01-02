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
      if (sv === "outer" || sv === "all") {
        listHtml += `
          <div class="cwm-row">
            <input class="cwm-in" style="flex:1;" value="${escapeHtml(s.clothing.wardrobePrompt)}" data-set="clothing.wardrobePrompt" placeholder="Neues Outfit beschreiben…"/>
            <button type="button" class="cwm-btn cwm-btn-p" data-act="genOne" ${RUNTIME.isBootstrapping ? "disabled" : ""}>Generieren</button>
          </div>`;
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
