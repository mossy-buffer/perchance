  const itemsToLines = (items) => (items || []).map((i) => i.visual ? `${i.name} | ${i.visual}` : i.name).join("\n");
  const linesToItemsManual = (txt, layer) => String(txt || "").split("\n").map((l) => {
    const c = l.trim(); if (!c) return null;
    const sep = c.indexOf("|");
    const name = (sep !== -1 ? c.slice(0, sep) : c).trim().slice(0, 80);
    const visual = (sep !== -1 ? c.slice(sep + 1) : "").trim().slice(0, 260);
    return name ? { id: uid("cl"), name, visual, layer, status: "worn", condition: "Normal", type: "" } : null;
  }).filter(Boolean);

  function renderModal(state) {
    if (!RUNTIME.modal) return "";
    const { type, id } = RUNTIME.modal;
    if (type === "timeskip") {
      const nowM = (Number(state.world.time.hour) || 0) * 60 + (Number(state.world.time.minute) || 0);
      const nextSch = (state.fast.agenda.schedule || []).map((sc) => {
        if (sc.status !== "pending") return null;
        const m = String(sc.time || "").trim().match(/^(\d{1,2}):(\d{2})$/);
        if (!m) return null;
        let diff = (Number(m[1]) * 60 + Number(m[2])) - nowM;
        if (diff <= 0) diff += 1440;
        return { sc, diff };
      }).filter(Boolean).sort((a, b) => a.diff - b.diff)[0]?.sc || null;
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="timeskip">
        <div class="cwm-title">Zeitsprung & Übergang</div>
        <div class="cwm-muted">Dreht die Uhr weiter, aktualisiert Müdigkeit/Stimmung und schreibt automatisch eine kurze Zwischenstory in den Chat.</div>
        <div>
          <div class="cwm-lbl">Dauer</div>
          <select class="cwm-sel" name="skipMode">
            <option value="30">+30 Minuten</option>
            <option value="60" selected>+1 Stunde</option>
            <option value="120">+2 Stunden</option>
            <option value="240">+4 Stunden</option>
            ${nextSch ? `<option value="nextSch">Bis Termin: ${escapeHtml(nextSch.time)} — ${escapeHtml(nextSch.title)}</option>` : ""}
            <option value="sleep">Nächster Morgen (08:30 Uhr)</option>
          </select>
        </div>
        <div>
          <div class="cwm-lbl">Hinweis (optional)</div>
          <input class="cwm-in" name="skipHint" placeholder="Leer lassen = KI erfindet die Zwischenzeit selbst"/>
        </div>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Zeitsprung starten</button>
          <button type="button" class="cwm-btn" data-act="close">Abbrechen</button>
        </div>
      </div></div>`;
    }
    if (type === "onboarding") {
      const pi = state.profile.intimacy;
      const uName = getUserName(state);
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="onboarding">
        <div class="cwm-title">Spielstart-Setup</div>
        <div class="cwm-muted">Lege kurz fest, was zum Start gelten soll — leere Felder werden nicht erraten.</div>
        <div>
          <div class="cwm-lbl">Chat-Sprache</div>
          <select class="cwm-sel" name="language">
            <option value="auto" ${state.meta.language === "auto" ? "selected" : ""}>Automatisch (wie Startnachrichten)</option>
            <option value="de" ${state.meta.language === "de" ? "selected" : ""}>Deutsch</option>
            <option value="en" ${state.meta.language === "en" ? "selected" : ""}>Englisch</option>
          </select>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Dein Name</div><input class="cwm-in" name="userName" value="${escapeHtml(state.profile.userName)}" placeholder="${escapeHtml(uName)}"/></div>
          <div><div class="cwm-lbl">Deine Größe (optional)</div><input class="cwm-in" name="userSize" value="${escapeHtml(pi.userSize)}" placeholder="leer = nicht gesetzt"/></div>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Erfahrung (${escapeHtml(getCharName())})</div>${sel(EXP_LEVELS, pi.experienceLevel, `name="experienceLevel"`)}</div>
          <div><div class="cwm-lbl">Tabu-Grad</div>${sel(TABOO_LEVELS, pi.tabooLevel, `name="tabooLevel"`)}</div>
        </div>
        <div class="cwm-grid c2">
          <div><div class="cwm-lbl">Größte bekannte Größe</div><input class="cwm-in" name="biggestKnownSize" value="${escapeHtml(pi.biggestKnownSize)}" placeholder="leer = unbekannt"/></div>
          <div><div class="cwm-lbl">Start-Allure-Limit</div>${sel(MAX_START_ALLURE_OPTIONS, state.clothing.maxStartAllure || "auto", `name="maxStartAllure"`)}</div>
        </div>
        <div class="cwm-lbl">Vorlieben & Limits</div>
        <select class="cwm-sel" name="prefMode">
          <option value="empty">Leer lassen (später selbst pflegen)</option>
          <option value="gen">Aus Charakter-Profil vorschlagen</option>
        </select>
        <textarea class="cwm-ta" name="kinkPrompt" placeholder="Hinweis für Vorlieben (füllt Vorschläge automatisch aus)">${escapeHtml(state.profile.kinkPrompt)}</textarea>
        <label class="cwm-row" style="gap:8px;font-size:12.5px;color:#dbe2ea;cursor:pointer;">
          <input type="checkbox" name="genOutfits" checked style="width:18px;height:18px;accent-color:#58a6ff;"/>
          <span>Outfits & Unterwäsche beim Start erstellen</span>
        </label>
        <div class="cwm-grid c2">
          <button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Übernehmen & starten</button>
          <button type="button" class="cwm-btn" data-act="close">Später</button>
        </div>
      </div></div>`;
    }
    if (type === "importExport") {
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="import">
        <div class="cwm-title">Backup / Restore (v${VERSION} JSON)</div>
        <textarea class="cwm-ta" name="json" style="min-height:200px;font-family:monospace;font-size:11px;">${escapeHtml(JSON.stringify(state, null, 2))}</textarea>
        <div class="cwm-grid c3"><button type="button" class="cwm-btn" data-act="copyJson">Copy</button><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Import</button><button type="button" class="cwm-btn" data-act="close">Close</button></div>
      </div></div>`;
    }
    if (type === "loreExport") {
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="loreExport">
        <div class="cwm-title">Lorebook .txt Export (${(state.memory.archive || []).length} archived)</div>
        <div class="cwm-muted">Copy & upload to perchance.org/upload, then paste the URL into Character Editor → Advanced → Lorebook URLs.</div>
        <textarea class="cwm-ta" name="lore" style="min-height:200px;font-family:monospace;font-size:11px;">${escapeHtml(formatMemoryLorebookText(state))}</textarea>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="copyLore">Copy .txt</button><button type="button" class="cwm-btn" data-act="close">Close</button></div>
      </div></div>`;
    }
    if (type === "memAdd") {
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="memAdd">
        <div class="cwm-title">Add Long-Term Memory</div>
        <textarea class="cwm-ta" name="text" placeholder="Short self-contained fact, promise, or insider…"></textarea>
        <input class="cwm-in" name="tags" placeholder="Optional tags (comma separated)"/>
        ${sel(["1", "2", "3"], "2", `name="importance"`)}
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "wdEdit" || type === "uwEdit") {
      const isUw = type === "uwEdit";
      const arr = isUw ? state.clothing.underwearSets : state.clothing.wardrobe;
      const item = id ? arr.find((x) => x.id === id) : null;
      const curAllure = !isUw ? inferOutfitAllure(item, item?.items) : "";
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="${type}">
        <input type="hidden" name="id" value="${escapeHtml(item?.id || "")}"/>
        <div class="cwm-title">${item ? "Edit" : "Add"} ${isUw ? "Underwear Set" : "Outfit"}</div>
        <div class="cwm-lbl">Name</div>
        <input class="cwm-in" name="name" value="${escapeHtml(item?.name || "")}" placeholder="Outfit Name"/>
        ${isUw
          ? `<div class="cwm-lbl">Type</div><input class="cwm-in" name="cat" value="${escapeHtml(item?.type || "")}" placeholder="Matching / Bottom Only / Lingerie / Commando"/>`
          : `<div class="cwm-grid c2"><div><div class="cwm-lbl">Category</div><input class="cwm-in" name="cat" value="${escapeHtml(item?.intendedFor || "")}" placeholder="Everyday / Going Out / Pool / Night"/></div><div><div class="cwm-lbl">Allure</div>${sel(ALLURE_LEVELS, curAllure, `name="allure"`)}</div></div>`}
        <div class="cwm-lbl">Items (1 per line: Chat Name | Image Visual Prompt)</div>
        <textarea class="cwm-ta" name="items" style="min-height:130px;" placeholder="deep burgundy crop top | deep burgundy sleeveless scoop neck cropped cotton top">${escapeHtml(itemsToLines(item?.items))}</textarea>
        <div class="cwm-muted">Manual edits are saved verbatim and synced immediately if currently worn.</div>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "clEdit") {
      const item = id ? state.clothing.items.find((x) => x.id === id) : null;
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="clEdit">
        <input type="hidden" name="id" value="${escapeHtml(item?.id || "")}"/>
        <div class="cwm-title">${item ? "Edit" : "Add"} Active Item</div>
        <div class="cwm-lbl">Chat Name (with color)</div>
        <input class="cwm-in" name="name" value="${escapeHtml(item?.name || "")}" placeholder="e.g. deep burgundy ribbed crop top"/>
        <div class="cwm-lbl">Image Visual Prompt (color + sleeves/cut + fabric)</div>
        <textarea class="cwm-ta" name="visual" placeholder="e.g. deep burgundy sleeveless scoop neck cropped skin-tight ribbed cotton top">${escapeHtml(item?.visual || "")}</textarea>
        <div class="cwm-grid c2">${sel(["outer", "underwear"], item?.layer || "outer", `name="layer"`)}${sel(CLOTHING_STATUSES, item?.status || "worn", `name="status"`)}</div>
        <div class="cwm-lbl">Condition</div>
        <input class="cwm-in" name="condition" value="${escapeHtml(item?.condition || "Normal")}" placeholder="Normal / wet / visible"/>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "schEdit") {
      const sc = id ? state.fast.agenda.schedule.find((x) => x.id === id) : null;
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="schEdit">
        <input type="hidden" name="id" value="${escapeHtml(sc?.id || "")}"/>
        <div class="cwm-title">${sc ? "Edit" : "Add"} Schedule Item</div>
        <input class="cwm-in" name="time" value="${escapeHtml(sc?.time || "21:00")}" placeholder="HH:MM"/>
        <input class="cwm-in" name="title" value="${escapeHtml(sc?.title || "")}" placeholder="Plan / Commitment"/>
        ${sel(SCHEDULE_STATUSES, sc?.status || "pending", `name="status"`)}
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "prefEdit") {
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="prefEdit">
        <div class="cwm-title">Add Preference / Hard Limit</div>
        <input class="cwm-in" name="label" placeholder="e.g. Playful teasing, Soft praise, Humiliation"/>
        ${sel(PREF_RATINGS, "curious", `name="rating"`)}
        <input class="cwm-in" name="note" placeholder="Optional short note"/>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    if (type === "npcEdit") {
      const n = id ? state.world.npcs.find((x) => x.id === id) : null;
      return `<div class="cwm-modal-bg" data-act="bg"><div class="cwm-modal" data-modal-form="npcEdit">
        <input type="hidden" name="id" value="${escapeHtml(n?.id || "")}"/>
        <div class="cwm-title">${n ? "Edit" : "Add"} NPC</div>
        <input class="cwm-in" name="name" value="${escapeHtml(n?.name || "")}" placeholder="Name"/>
        <input class="cwm-in" name="relation" value="${escapeHtml(n?.relation || "")}" placeholder="Relation"/>
        <input class="cwm-in" name="location" value="${escapeHtml(n?.location || "")}" placeholder="Location"/>
        <input class="cwm-in" name="status" value="${escapeHtml(n?.status || "")}" placeholder="Status"/>
        <div class="cwm-grid c2"><button type="button" class="cwm-btn cwm-btn-p" data-act="saveModal">Save</button><button type="button" class="cwm-btn" data-act="close">Cancel</button></div>
      </div></div>`;
    }
    return "";
  }

  function handleModalSave(modalEl) {
    if (!modalEl) return;
    const t = modalEl.dataset.modalForm;
    const getVal = (name) => String(modalEl.querySelector(`[name="${name}"]`)?.value ?? "");
    const s = getState();
    const upsert = (arr, item) => { const idx = arr.findIndex((x) => x.id === item.id); if (idx >= 0) arr[idx] = item; else arr.push(item); };
    let isClothingEdit = false;

    if (t === "timeskip") {
      const skipMode = getVal("skipMode") || "60";
      const skipHint = getVal("skipHint").trim().slice(0, 240);
      RUNTIME.modal = null;
      render(true);
      runTimeSkip(skipMode, skipHint);
      return;
    } else if (t === "onboarding") {
      const prevLang = s.meta.language || "auto";
      const lang = getVal("language");
      s.meta.language = LANGUAGES.includes(lang) ? lang : "auto";
      s.profile.userName = getVal("userName").trim().slice(0, 40);
      const exp = getVal("experienceLevel");
      if (EXP_LEVELS.includes(exp)) s.profile.intimacy.experienceLevel = exp;
      const tab = getVal("tabooLevel");
      if (TABOO_LEVELS.includes(tab)) s.profile.intimacy.tabooLevel = tab;
      s.profile.intimacy.biggestKnownSize = getVal("biggestKnownSize").trim().slice(0, 30);
      s.profile.intimacy.userSize = getVal("userSize").trim().slice(0, 30);
      const cap = getVal("maxStartAllure");
      if (MAX_START_ALLURE_OPTIONS.includes(cap)) s.clothing.maxStartAllure = cap;
      s.profile.kinkPrompt = getVal("kinkPrompt").trim().slice(0, 2000);
      const genPreferences = getVal("prefMode") === "gen" || s.profile.kinkPrompt.length > 0;
      const genOutfits = !!modalEl.querySelector('[name="genOutfits"]')?.checked;
      const wantTranslate = (s.meta.language === "de" || s.meta.language === "en") && canTranslateOpening();
      s.meta.onboarded = true;
      const { baseInhib } = getTabooBaseline(s);
      if (!s.meta.bootstrapped) s.fast.taboo.inhibition = baseInhib;
      saveState(s, true);
      RUNTIME.modal = null;
      render(true);
      if (!s.meta.bootstrapped) {
        runFullBootstrap(false, { genOutfits, genPreferences, translateOpening: wantTranslate });
      } else if (wantTranslate && s.meta.language !== prevLang) {
        runTranslateOpeningMessages(s.meta.language);
      } else if (genPreferences && !s.profile.intimacy.preferences.length) {
        runGenerateIntimacy(true);
      } else {
        showToast("Setup gespeichert.", "success");
      }
      return;
    } else if (t === "import") {
      const parsed = extractJson(getVal("json"), false);
      if (!parsed) return showToast("Invalid JSON.", "error");
      saveState(sanitizeState(deepMerge(parsed, SCHEMA_DEFAULTS), parsed.meta), false);
    } else if (t === "wdEdit" || t === "uwEdit") {
      const isUw = t === "uwEdit";
      const nm = getVal("name").trim().slice(0, 70);
      if (!nm) return showToast("Please enter a name.", "error");
      const id = getVal("id").trim() || uid(isUw ? "uw" : "wd");
      const items = linesToItemsManual(getVal("items"), isUw ? "underwear" : "outer");

      if (isUw) {
        const old = s.clothing.underwearSets.find((x) => x.id === id);
        upsert(s.clothing.underwearSets, { id, name: nm, type: getVal("cat").trim().slice(0, 30) || "Set", items });
        const isCurrentUw = s.clothing.lastUnderwearId === id ||
          (old && s.clothing.activeUnderwearName.toLowerCase() === old.name.toLowerCase()) ||
          s.clothing.activeUnderwearName.toLowerCase() === nm.toLowerCase();
        if (isCurrentUw) {
          const keptOuter = s.clothing.items.filter((i) => !isUnderwearItem(i));
          s.clothing.items = [...keptOuter, ...deepClone(items)];
          s.clothing.activeUnderwearName = nm;
          s.clothing.lastUnderwearId = id;
          isClothingEdit = true;
        }
      } else {
        const old = s.clothing.wardrobe.find((x) => x.id === id);
        const cat = getVal("cat").trim().slice(0, 40) || "Everyday";
        const allure = normalizeAllure(getVal("allure")) || inferOutfitAllure({ name: nm, intendedFor: cat, intent: old?.intent || "" }, items);
        upsert(s.clothing.wardrobe, { id, name: nm, intendedFor: cat, allure, intent: old?.intent || "", items });
        const isCurrentWd = (old && s.clothing.outfit.name.toLowerCase() === old.name.toLowerCase()) ||
          s.clothing.outfit.name.toLowerCase() === nm.toLowerCase();
        if (isCurrentWd) {
          const keptUw = s.clothing.items.filter(isUnderwearItem);
          s.clothing.outfit.name = nm;
          s.clothing.outfit.intendedFor = cat;
          s.clothing.outfit.allure = allure;
          s.clothing.items = [...deepClone(items), ...keptUw];
          isClothingEdit = true;
        }
      }
    } else if (t === "clEdit") {
      const nm = getVal("name").trim().slice(0, 80);
      if (!nm) return showToast("Please enter an item name.", "error");
      isClothingEdit = true;
      upsert(s.clothing.items, {
        id: getVal("id").trim() || uid("cl"),
        name: nm,
        visual: getVal("visual").trim().slice(0, 260),
        layer: getVal("layer") === "underwear" ? "underwear" : "outer",
        status: CLOTHING_STATUSES.includes(getVal("status")) ? getVal("status") : "worn",
        condition: getVal("condition").trim().slice(0, 40) || "Normal",
        type: ""
      });
    } else if (t === "schEdit") {
      const time = getVal("time").trim().slice(0, 10);
      const title = getVal("title").trim().slice(0, 80);
      if (!time || !title) return showToast("Enter time and title.", "error");
      upsert(s.fast.agenda.schedule, {
        id: getVal("id").trim() || uid("sch"),
        time, title,
        status: SCHEDULE_STATUSES.includes(getVal("status")) ? getVal("status") : "pending"
      });
    } else if (t === "prefEdit") {
      const label = getVal("label").trim().slice(0, 60);
      if (!label) return showToast("Enter a preference label.", "error");
      s.profile.intimacy.preferences.push({
        id: uid("pref"), label,
        rating: PREF_RATINGS.includes(getVal("rating")) ? getVal("rating") : "curious",
        note: getVal("note").trim().slice(0, 100)
      });
    } else if (t === "memAdd") {
      const text = getVal("text").trim();
      if (!text) return showToast("Enter a memory fact.", "error");
      const tags = getVal("tags").split(",").map((x) => x.trim()).filter(Boolean);
      const imp = clamp(getVal("importance") || 2, 1, 3);
      addMemoryArchiveEntry(s, text, tags, imp);
    } else if (t === "npcEdit") {
      const nm = getVal("name").trim().slice(0, 50);
      if (!nm) return showToast("Enter an NPC name.", "error");
      upsert(s.world.npcs, {
        id: getVal("id").trim() || uid("npc"),
        name: nm,
        relation: getVal("relation").trim().slice(0, 40),
        location: getVal("location").trim().slice(0, 50) || "Off-screen",
        status: getVal("status").trim().slice(0, 60)
      });
    }

    saveState(s, isClothingEdit || (t !== "wdEdit" && t !== "uwEdit" && t !== "import"), isClothingEdit);
    RUNTIME.modal = null;
    showToast("Saved.", "success");
    render(true);
  }
