  function stripBootstrapHtml(s) {
    return String(s || "")
      .replace(/<summary[^>]*>[\s\S]*?<\/summary>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?(?:details|p|div|li|ul|ol)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function extractSettingSection(text) {
    const txt = stripBootstrapHtml(text);
    if (!txt) return "";
    const m = txt.match(/(?:^|\n)(?:setting|world|location)[^\n]*:([\s\S]*?)(?=\n\s*\n|$)/i);
    return m ? m[0].replace(/\s+/g, " ").trim().slice(0, 340) : "";
  }

  function getCharTexts() {
    const roleText = getCharField("roleInstruction").slice(0, 3500);
    const initParts = [];
    const initRaw = getCharField("initialMessages");
    const initClean = stripBootstrapHtml(initRaw);
    if (initRaw) initParts.push(initRaw);
    const threadMsgs = getNonSystemMessages().slice(0, 3).map((m) => `[${m.author.toUpperCase()}]: ${String(m.content || "")}`);
    if (threadMsgs.length) initParts.push(threadMsgs.join("\n"));
    return { roleText, initCleanText: initClean.slice(0, 2200), initMsgText: initParts.join("\n---\n").slice(0, 2200) };
  }

  function cleanExtractedPhrase(s, maxLen = 70) {
    return String(s || "")
      .replace(/^(?:with\s+(?:a\s+|an\s+)?|and\s+(?:a\s+|an\s+)?|has\s+(?:a\s+|an\s+)?)/i, "")
      .replace(/[,.;:\s]+$/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function lookupAliasedField(obj, targetKey) {
    if (!isObj(obj)) return "";
    const aliases = BODY_KEY_ALIASES[targetKey] || [targetKey.toLowerCase()];
    for (const [k, v] of Object.entries(obj)) {
      if (aliases.includes(String(k).toLowerCase().replace(/[^a-z_]/g, ""))) {
        if (typeof v === "string" && v.trim() && !/^(none|n\/a|unspecified|unknown|-)$/i.test(v.trim())) {
          return v.trim();
        }
      }
    }
    return "";
  }

  function applyBodyRegexFallback(state, roleText, overwrite = false) {
    if (!roleText) return 0;
    const b = state.profile.body;
    const firstParas = roleText.split(/\n\s*\n/).slice(0, 2).join(" ");
    let filled = 0;
    const setIfEmpty = (key, rx) => {
      if (!overwrite && b[key]) return;
      const m = firstParas.match(rx);
      if (m && m[1]) {
        const val = cleanExtractedPhrase(m[1], 65);
        if (val) { b[key] = val; filled++; }
      }
    };

    setIfEmpty("height", /(petite\s*\([^)]*\)|~?\d{3}\s*cm|\b\d'\d{1,2}"?)/i);
    setIfEmpty("build", /\b((?:slender|slim|petite|athletic|curvy)\s+hourglass(?:\s+figure)?|(?:slender|petite|slim|athletic)\s+(?:build|figure|frame))\b/i);
    setIfEmpty("chest", /((?:round|firm|very firm|full|small|medium|large|perky|proportionate|well-trained)[^,.;\n]{0,28}\b(?:breasts?|bust|chest)\b)/i);
    setIfEmpty("waist", /((?:narrow|slim|tiny|small|slender)[^,.;\n]{0,16}\bwaist\b)/i);
    setIfEmpty("hips", /((?:wide|curvy|slim|slender|proportionate|subtly curved)[^,.;\n]{0,18}\bhips?\b)/i);
    setIfEmpty("butt", /((?:round|firm|very firm|toned|slim|proportionate|natural|shapely)[^,.;\n]{0,26}\b(?:butt|ass|glutes?|backside)\b)/i);
    setIfEmpty("thighs", /((?:clear\s+)?thigh\s+gap|(?:slender|toned|slim|athletic)\s+(?:thighs?|legs?|limbs?))/i);
    setIfEmpty("shoulders", /((?:narrow|slim|slender|petite|broad)\s+shoulders?)/i);

    if (overwrite || !state.profile.visualAppearance.trim()) {
      const vis = [];
      const ageEth = firstParas.match(/\b(\d{2}-year-old\s+[A-Za-z-]+(?:\s+(?:young\s+)?(?:woman|man|girl|student))?)/i);
      const hair = firstParas.match(/([a-z-]+\s+(?:wavy|straight|curly|long|short)\s+[a-z]+\s+hair|(?:wavy|straight|curly)\s+[a-z]+\s+hair)/i);
      const eyes = firstParas.match(/((?:striking|warm|bright|deep|dark|light)?\s*(?:blue|brown|green|hazel|amber|grey|gray|black)\s+eyes)/i);
      const skin = firstParas.match(/((?:fair|pale|tan|olive|warm|porcelain|sun-kissed)\s+skin)/i);
      if (ageEth) vis.push(ageEth[1].trim());
      if (hair) vis.push(hair[1].trim());
      if (eyes) vis.push(eyes[1].trim());
      if (skin) vis.push(skin[1].trim());
      if (vis.length) state.profile.visualAppearance = vis.join(", ").slice(0, 220);
    }
    return filled;
  }

  async function runBootstrapCore(overwrite = false, showMsg = false) {
    const { roleText, initCleanText } = getCharTexts();
    if (!roleText) {
      RUNTIME.lastBootstrapError = "roleInstruction is empty (0 chars). Save character & reload page.";
      if (showMsg) showToast(RUNTIME.lastBootstrapError, "error");
      render(true);
      return false;
    }

    const state = getState();
    const userDescText = getUserDescText();
    const initStyleHint = extractStyleSection(roleText) ? "" : (extractStyleSection(initCleanText) || "");
    const initSettingHint = extractSettingSection(roleText) ? "" : (extractSettingSection(initCleanText) || "");
    const styleSourceText = [roleText, initStyleHint, initSettingHint].filter(Boolean).join("\n\n");
    RUNTIME.isBootstrapping = true;
    RUNTIME.lastBootstrapError = "none";
    let bodyOk = false, styleOk = false;

    try {
      RUNTIME.busyText = "Step 1a/5: Extracting face & body…";
      render(true);

      const userPromptPart = userDescText ? `\nUser Description (optional short visual summary for userVisualAppearance):\n${userDescText.slice(0, 500)}\n` : "";
      const bodyPrompt = `Output ONLY valid minified JSON. Extract ONLY face/hair and body attributes from the character description below. Fill every field mentioned in the text; use "" only if truly absent.
Description:
${roleText.slice(0, 1400)}${userPromptPart}
Return JSON with these exact keys:
{"visualAppearance":"<age, ethnicity, hair, eyes, skin>"${userDescText ? `,"userVisualAppearance":"<concise visual appearance of user>"` : ""},"body":{"height":"<text>","build":"<text>","muscleTone":38,"bodyFat":28,"chest":"<text>","waist":"<text>","hips":"<text>","butt":"<text>","thighs":"<text>","shoulders":"<text>","distinctiveFeatures":"<text>"}}`;

      let bodyFilled = 0;
      for (let attempt = 0; attempt < 2 && !bodyOk; attempt++) {
        const { raw, data: p } = await generateJson(bodyPrompt, true);
        if (p) {
          const vis = p.visualAppearance || p.appearance || "";
          if (typeof vis === "string" && vis.trim() && !vis.includes("<") && (overwrite || !state.profile.visualAppearance.trim())) {
            state.profile.visualAppearance = vis.trim().slice(0, 220);
          }
          if (typeof p.userVisualAppearance === "string" && p.userVisualAppearance.trim() && !p.userVisualAppearance.includes("<") && (overwrite || !state.profile.userVisualAppearance.trim())) {
            state.profile.userVisualAppearance = p.userVisualAppearance.trim().slice(0, 180);
          }
          const bSrc = isObj(p.body) ? p.body : (isObj(p.Body) ? p.Body : p);
          for (const [k] of BODY_TEXT_FIELDS) {
            const val = lookupAliasedField(bSrc, k) || lookupAliasedField(p, k);
            if (val && !val.includes("<") && (overwrite || !String(state.profile.body[k] || "").trim())) {
              state.profile.body[k] = val.slice(0, 70);
              bodyFilled++;
            }
          }
          if (Number.isFinite(Number(bSrc.muscleTone))) state.profile.body.muscleTone = clamp(bSrc.muscleTone);
          if (Number.isFinite(Number(bSrc.bodyFat))) state.profile.body.bodyFat = clamp(bSrc.bodyFat);
          if (bodyFilled > 0) bodyOk = true;
        } else if (attempt === 1) {
          RUNTIME.lastBootstrapError = `Body JSON invalid: ${String(raw).slice(0, 90)}`;
        }
        if (!bodyOk) await sleep(220);
      }

      const regexAdded = applyBodyRegexFallback(state, roleText, overwrite && bodyFilled === 0);
      if (bodyFilled + regexAdded > 0) bodyOk = true;

      RUNTIME.busyText = "Step 1b/5: Extracting style, dislikes & dynamic…";
      render(true);

      const stylePrompt = `Output ONLY valid minified JSON. Extract from the description:
1. "relationshipBaseline": 1 short sentence on starting relationship & setting.
2. "styleProfile": 1 plain text string preserving ALL wardrobe staples, weights, occasional alternatives, cuts, underwear rules, colors, and exceptions.
3. "dislikes": short array of specific clothing types the character dislikes or never wears (exclude any allowed exceptions!).

Description:
${styleSourceText}

Return JSON: {"relationshipBaseline":"<sentence>","styleProfile":"<single plain string>","dislikes":["<item1>","<item2>"]}`;

      for (let attempt = 0; attempt < 2 && !styleOk; attempt++) {
        const { raw, data: p } = await generateJson(stylePrompt, true);
        if (p) {
          if (typeof p.relationshipBaseline === "string" && p.relationshipBaseline.trim() && !p.relationshipBaseline.includes("<") && (overwrite || !state.profile.relationshipBaseline.trim())) {
            state.profile.relationshipBaseline = p.relationshipBaseline.trim().slice(0, 220);
          }
          const fs = flattenStyleProfile(p.styleProfile);
          if (fs && !fs.includes("<") && (overwrite || !state.clothing.styleProfile.trim())) {
            state.clothing.styleProfile = fs.slice(0, 560);
            styleOk = true;
          }
          if (Array.isArray(p.dislikes) && (overwrite || !state.clothing.dislikes.length)) {
            const parsedDis = p.dislikes
              .map((x) => String(x || "").trim().toLowerCase())
              .filter((x) => x.length >= 3 && x.length <= 42 && !x.includes("<"))
              .slice(0, 15);
            if (parsedDis.length) state.clothing.dislikes = parsedDis;
          }
        } else if (attempt === 1) {
          RUNTIME.lastBootstrapError = `Style JSON invalid: ${String(raw).slice(0, 90)}`;
        }
        if (!styleOk) await sleep(220);
      }

      if (!state.clothing.styleProfile.trim() || (overwrite && !styleOk)) {
        const extracted = extractStyleSection(roleText) || extractStyleSection(initCleanText);
        if (extracted) {
          state.clothing.styleProfile = extracted.replace(/\s+/g, " ").slice(0, 560);
          styleOk = true;
        }
      }
      if (!state.clothing.dislikes.length) {
        const rawDis = extractDislikesFallback(roleText);
        state.clothing.dislikes = rawDis.length ? rawDis : extractDislikesFallback(initCleanText);
      }

      if (bodyOk || styleOk) {
        addEvent(state, `Core bootstrapped (${bodyFilled} LLM + ${regexAdded} regex body fields, ${state.clothing.dislikes.length} dislikes).`);
        saveState(state, true);
      }
      if (showMsg) showToast(bodyOk ? `Body & Style ready (${bodyFilled + regexAdded} fields).` : "Body extraction incomplete (see Debug).", bodyOk ? "success" : "error");
    } finally {
      RUNTIME.isBootstrapping = false;
      RUNTIME.busyText = "";
      render(true);
    }
    return bodyOk || styleOk;
  }

  async function runBootstrapOpening(showToastMsg = false) {
    const { roleText, initMsgText } = getCharTexts();
    if (!roleText && !initMsgText) return false;
    const state = getState();
    RUNTIME.isBootstrapping = true; RUNTIME.busyText = "Step 2/5: Opening scene, NPCs & schedule…"; render(true);
    try {
      const u = getUserName(state);
      const uDesc = getUserDescText();
      const uDescPart = uDesc ? `\nUser Description (${u}): ${uDesc.slice(0, 450)}\nFirst-impression chemistry: if ${u}'s description makes him noticeably attractive/athletic/charismatic/successful, reflect that in initial "physicalAttraction" (20-45) and slight "shyness", while keeping romantic "attraction" (5-15) and "trust" low for strangers.` : "";
      const { data: p } = await generateJson(`Output ONLY valid minified JSON. Extract opening scene from Description + Opening.
For every outfit item, fill exact color ("c"), explicit cut/sleeve/neckline/length ("cut"), and fabric/fit ("mat").
Include any other people mentioned in Opening or Description in "npcs" (e.g. parents, roommates, friends). Set "relation" relative to ${getCharName()}/${u} (e.g. "mother", "father", "family", "friend" — never "partner" for a parent).
Name: ${getCharName()} (User: ${u})${uDescPart}
Description: ${roleText.slice(0, 1200)}
Opening: ${initMsgText || "(none)"}
JSON: {"worldTime":{"year":2026,"month":10,"day":31,"hour":19,"minute":30},"privacy":"private|semi-private|public","places":["${u}'s Bedroom","${getCharName()}'s Bedroom","Hallway","Living Room","Kitchen","Pool Patio"],"loc":{"user":"room","userPos":"position","character":"room","charPos":"position"},"proximity":{"description":"short distance note","canSee":true,"canHear":true,"canTouch":false},"relationship":{"stage":"hostile|distant|tense|neutral|casual-banter|close-bond|romantic-tension|partners","trust":18,"affection":8,"attraction":8,"physicalAttraction":15,"closeness":5,"resentment":0},"mood":{"valence":0,"stress":20,"shyness":18,"energy":68,"fatigue":25,"tension":18,"inhibition":62},"outfit":{"name":"Outfit Name","cat":"Everyday|Active|Casual|Lounge|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","items":[{"n":"garment noun","c":"exact color","cut":"sleeve type neckline length/rise","mat":"fabric and fit"}]},"openThreads":[],"schedule":[{"time":"21:00","title":"plan"}],"npcs":[{"name":"Parents","relation":"family","location":"Living Room","status":"relaxing"}],"sceneFocus":"1 short sentence"}`, true);
      if (p) {
        if (isObj(p.worldTime)) {
          if (p.worldTime.year) state.world.time.year = clamp(p.worldTime.year, 1900, 2200);
          if (p.worldTime.month) state.world.time.month = clamp(p.worldTime.month, 1, 12);
          if (p.worldTime.day) state.world.time.day = clamp(p.worldTime.day, 1, 31);
          if (Number.isFinite(Number(p.worldTime.hour))) state.world.time.hour = clamp(p.worldTime.hour, 0, 23);
          if (Number.isFinite(Number(p.worldTime.minute))) state.world.time.minute = clamp(p.worldTime.minute, 0, 59);
        }
        if (PRIVACY_LEVELS.includes(p.privacy)) state.world.privacy = p.privacy;
        if (Array.isArray(p.places) && p.places.length) state.world.places = p.places.map((x) => String(x).slice(0, 50)).slice(0, 12);
        if (isObj(p.loc)) {
          if (p.loc.user) state.world.locations.user.location = String(p.loc.user).slice(0, 60);
          if (p.loc.userPos) state.world.locations.user.position = String(p.loc.userPos).slice(0, 60);
          if (p.loc.character) state.world.locations.character.location = String(p.loc.character).slice(0, 60);
          if (p.loc.charPos) state.world.locations.character.position = String(p.loc.charPos).slice(0, 60);
        }
        if (isObj(p.proximity)) {
          if (p.proximity.description) state.world.proximity.description = String(p.proximity.description).slice(0, 140);
          for (const k of ["canSee", "canHear", "canTouch"]) if ([true, false, null].includes(p.proximity[k])) state.world.proximity[k] = p.proximity[k];
        }
        if (isObj(p.relationship)) {
          for (const k of ["trust", "affection", "attraction", "physicalAttraction", "closeness", "resentment"]) {
            if (Number.isFinite(Number(p.relationship[k]))) state.slow.relationship[k] = clamp(p.relationship[k], 0, 100);
          }
          state.slow.relationship.stage = computeCandidateStage(state.slow.relationship);
        }
        if (isObj(p.mood)) {
          if (Number.isFinite(Number(p.mood.valence))) state.fast.mood.valence = clamp(p.mood.valence, -100, 100);
          if (Number.isFinite(Number(p.mood.stress))) state.fast.mood.stress = clamp(p.mood.stress, 0, 100);
          if (Number.isFinite(Number(p.mood.shyness))) state.fast.mood.shyness = clamp(p.mood.shyness, 0, 100);
          if (Number.isFinite(Number(p.mood.energy))) state.fast.phys.energy = clamp(p.mood.energy, 0, 100);
          if (Number.isFinite(Number(p.mood.fatigue))) state.fast.phys.fatigue = clamp(p.mood.fatigue, 0, 100);
          if (Number.isFinite(Number(p.mood.tension))) state.fast.phys.tension = clamp(p.mood.tension, 0, 100);
          if (Number.isFinite(Number(p.mood.inhibition))) state.fast.taboo.inhibition = clamp(p.mood.inhibition, 0, 100);
          state.fast.mood.primary = "";
          state.fast.mood.primary = derivePrimaryMood(state);
        }
        const applyOpeningOutfit = (o) => {
          if (!isObj(o) || !o.name) return 0;
          const nm = String(o.name).trim().slice(0, 70);
          const cat = String(o.cat || o.intendedFor || "Everyday").slice(0, 40);
          const ctx = getStyleContext(state);
          const keptUw = state.clothing.items.filter(isUnderwearItem);
          const parsed = (Array.isArray(o.items) ? o.items : []).slice(0, 8).map((i) => normalizeGeneratedItem(i, ctx, "outer")).filter(Boolean);
          if (!parsed.length) return 0;
          const allure = normalizeAllure(o.allure) || inferOutfitAllure({ name: nm, intendedFor: cat }, parsed);
          state.clothing.outfit.name = nm;
          state.clothing.outfit.intendedFor = cat;
          state.clothing.outfit.allure = allure;
          state.clothing.items = [...parsed, ...keptUw];
          if (!state.clothing.wardrobe.some((w) => w.name.toLowerCase() === nm.toLowerCase())) {
            state.clothing.wardrobe.push({ id: uid("wd"), name: nm, intendedFor: cat, allure, intent: "", items: deepClone(parsed) });
          }
          return parsed.length;
        };
        let outerCount = applyOpeningOutfit(p.outfit);
        if (!outerCount && !state.clothing.items.some((i) => i.status === "worn" && !isUnderwearItem(i))) {
          RUNTIME.busyText = "Step 2/5: Extracting opening outfit…";
          render(true);
          const { data: miniOutfit } = await generateJson(`Output ONLY valid minified JSON. Extract ONLY the outer outfit ${getCharName()} is wearing in the opening scene below.
For every item fill exact color ("c"), explicit cut/sleeve/neckline/length ("cut"), and fabric/fit ("mat").
Opening: ${initMsgText || "(none)"}
Description: ${roleText.slice(0, 600)}
JSON: {"name":"Outfit Name","cat":"Everyday|Lounge|Active|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","items":[{"n":"garment noun","c":"exact color","cut":"sleeve/strap + neckline + length","mat":"fabric/fit"}]}`, true);
          outerCount = applyOpeningOutfit(miniOutfit?.outfit || miniOutfit);
          if (!outerCount) {
            RUNTIME.lastBootstrapError = "Opening outfit missing after micro-fallback (left unset).";
            addEvent(state, RUNTIME.lastBootstrapError, "low");
          }
        }
        if (Array.isArray(p.openThreads)) { state.fast.openThreads = []; p.openThreads.slice(0, MAX_OPEN_THREADS).forEach((t) => addUniqueCapped(state.fast.openThreads, t, MAX_OPEN_THREADS)); state.meta.threadsTurn = Number(state.meta.turnCounter) || 0; }
        if (Array.isArray(p.schedule) && !state.fast.agenda.schedule.length) {
          state.fast.agenda.schedule = p.schedule.filter((s) => s?.title).slice(0, 5).map((s) => ({ id: uid("sch"), time: String(s.time || "").slice(0, 10), title: String(s.title).slice(0, 80), status: "pending" }));
        }
        if (Array.isArray(p.npcs) && p.npcs.length) state.world.npcs = p.npcs.filter((n) => n?.name).slice(0, 6).map((n) => ({ id: uid("npc"), name: String(n.name).slice(0, 50), relation: String(n.relation || "").slice(0, 40), location: String(n.location || "Off-screen").slice(0, 50), status: String(n.status || "").slice(0, 60) }));
        if (p.sceneFocus) { state.fast.sceneFocus = String(p.sceneFocus).slice(0, 160); state.meta.sceneFocusTurn = Number(state.meta.turnCounter) || 0; }
        state.meta.openingSynced = outerCount > 0 || state.clothing.items.some((i) => i.status === "worn" && !isUnderwearItem(i));
        pushSnapshot(state, getLatestMsgSig(), getNonSystemMessages().length);
        saveState(state, false);
        if (showToastMsg) {
          showToast(
            state.meta.openingSynced ? `Opening synced (${formatTime(state.world.time)}).` : `Opening synced — outfit still unset.`,
            state.meta.openingSynced ? "success" : "info"
          );
        }
        return true;
      }
    } finally { RUNTIME.isBootstrapping = false; RUNTIME.busyText = ""; render(true); }
    return false;
  }

  async function runGenerateIntimacy(preserveExp = false) {
    if (RUNTIME.isBootstrapping) return;
    const { roleText } = getCharTexts();
    const state = getState();
    RUNTIME.isBootstrapping = true; RUNTIME.busyText = "Step 3/5: Intimacy & boundaries…"; render(true);
    try {
      const hint = state.profile.kinkPrompt ? ` User guidance: ${state.profile.kinkPrompt}.` : "";
      const { data: p } = await generateJson(`Output ONLY minified JSON. Extrapolate realistic, personality-faithful adult (18+) intimacy profile for ${getCharName()}.${hint}
RULES:
- Match her personality and experienceLevel strictly. Do NOT invent hardcore/extreme kinks (like Hard BDSM, impact play, pain) unless explicitly requested in Description or User guidance!
- For "hard_limit", name the ACTUAL disliked thing directly (e.g. "Humiliation", "Rough pain", "Emotional coldness") — NEVER use double-negatives like "Pain-Free Sex".
- Include 6-8 grounded preferences across ratings (including 1-2 clear hard_limit).
Description: ${roleText.slice(0, 1600)}
JSON: {"experienceLevel":"inexperienced|moderate|experienced","roleDynamics":{"outerPersona":"cheerful/teasing","naturalTendency":"soft/submissive"},"preferences":[{"label":"specific dynamic or preference","rating":"love|like|curious|neutral|hesitant|dislike|hard_limit","note":"short nuance"}]}`, true);
      if (p) {
        if (!preserveExp && EXP_LEVELS.includes(p.experienceLevel)) state.profile.intimacy.experienceLevel = p.experienceLevel;
        if (isObj(p.roleDynamics)) {
          if (p.roleDynamics.outerPersona) state.profile.intimacy.roleDynamics.outerPersona = String(p.roleDynamics.outerPersona).slice(0, 120);
          if (p.roleDynamics.naturalTendency) state.profile.intimacy.roleDynamics.naturalTendency = String(p.roleDynamics.naturalTendency).slice(0, 140);
        }
        if (Array.isArray(p.preferences)) {
          state.profile.intimacy.preferences = p.preferences.filter((x) => x?.label).slice(0, 10).map((x) => ({
            id: uid("pref"), label: String(x.label).slice(0, 60),
            rating: PREF_RATINGS.includes(x.rating) ? x.rating : "neutral",
            note: String(x.note || "").slice(0, 100)
          }));
        }
        const { baseInhib } = getTabooBaseline(state);
        state.fast.taboo.inhibition = baseInhib;
        saveState(state, true);
        showToast("Intimacy profile ready.", "success");
      }
    } finally { RUNTIME.isBootstrapping = false; RUNTIME.busyText = ""; render(true); }
  }

  function canTranslateOpening() {
    if (typeof oc === "undefined" || !Array.isArray(oc.thread?.messages)) return false;
    return !oc.thread.messages.some((m) => m?.author === "user" && String(m.content || "").trim());
  }

  async function runTranslateOpeningMessages(targetLang) {
    if (RUNTIME.isBootstrapping) return false;
    if (targetLang !== "de" && targetLang !== "en") return false;
    if (typeof oc?.generateText !== "function" || !canTranslateOpening()) return false;
    const targets = oc.thread.messages.filter((m) => {
      if (!m || (m.author !== "system" && m.author !== "ai")) return false;
      const hf = Array.isArray(m.hiddenFrom) ? m.hiddenFrom : [];
      if (hf.includes("user")) return false;
      const txt = String(m.content || "").trim();
      const withoutDetails = txt.replace(/<details[\s\S]*?<\/details>/gi, "").trim();
      if (hf.includes("ai") && withoutDetails.length < 12) return false;
      return withoutDetails.length >= 12;
    });
    if (!targets.length) return false;

    const langName = targetLang === "de" ? "natural, idiomatic German" : "natural, idiomatic English";
    const state = getState();
    let changed = 0;
    RUNTIME.isBootstrapping = true;
    try {
      for (let i = 0; i < targets.length; i++) {
        const msg = targets[i];
        RUNTIME.busyText = `Translating opening ${i + 1}/${targets.length}…`;
        render(true);
        const rawContent = String(msg.content || "").trim();
        const detailsMatch = rawContent.match(/^(<details[\s\S]*?<\/details>\s*)/i);
        const prefix = detailsMatch ? detailsMatch[1] : "";
        const orig = (prefix ? rawContent.slice(prefix.length) : rawContent).trim();
        if (orig.length < 12) continue;

        let out = "";
        for (let attempt = 0; attempt < 2; attempt++) {
          const res = await oc.generateText({
            instruction: `Translate EVERY paragraph of the following roleplay opening message completely into ${langName}.\nDo NOT summarize, shorten, skip any paragraph, or drop trailing dialogue.\nKeep the exact tone, pacing, character voice, names, line breaks, and markdown (*action* and "dialogue").\nIf it is already written in ${targetLang === "de" ? "German" : "English"}, return it unchanged.\nOutput ONLY the full translated message with no preamble or commentary.\n\n${orig}`
          });
          const cand = String(typeof res === "string" ? res : (res?.text || res?.generatedText || "")).trim();
          if (cand.length >= Math.max(8, Math.floor(orig.length * 0.45))) {
            out = cand;
            break;
          }
          if (!out && cand.length >= 8) out = cand;
        }
        if (out && out !== orig) {
          msg.content = prefix + out;
          changed++;
        }
      }
      if (changed > 0) {
        addEvent(state, `Translated ${changed} opening message(s) to ${targetLang.toUpperCase()}.`);
        saveState(state, false);
        showToast(targetLang === "de" ? `Startnachrichten auf Deutsch übersetzt (${changed}).` : `Opening messages translated to English (${changed}).`, "success");
      }
      return changed > 0;
    } catch (e) {
      RUNTIME.lastBootstrapError = `Translate error: ${e?.message || "unknown"}`;
      addEvent(state, RUNTIME.lastBootstrapError);
      return false;
    } finally {
      RUNTIME.isBootstrapping = false;
      RUNTIME.busyText = "";
      render(true);
    }
  }

  async function runFullBootstrap(isManualReboot = false, opts = {}) {
    if (RUNTIME.isBootstrapping) return;
    const genOutfits = opts.genOutfits !== false;
    const genPreferences = opts.genPreferences === true;
    const targetLang = getState().meta?.language || "auto";
    const coreOk = await runBootstrapCore(isManualReboot, false);
    if (!coreOk && !getCharField("roleInstruction")) {
      showToast("Bootstrap aborted: roleInstruction empty. Save & reload.", "error");
      return;
    }
    if (opts.translateOpening && (targetLang === "de" || targetLang === "en")) {
      await sleep(180);
      await runTranslateOpeningMessages(targetLang);
    }
    await sleep(220);
    const openOk = await runBootstrapOpening(false);
    if (genPreferences && !getState().profile.intimacy.preferences.length) {
      await sleep(220);
      await runGenerateIntimacy(true);
    }
    if (genOutfits) {
      await sleep(220);
      if (getState().clothing.wardrobe.length <= 1) await runGenerateWardrobe();
      await sleep(220);
      if (!getState().clothing.underwearSets.length) await runGenerateUnderwear();
    }
    const s = getState();
    if (coreOk || openOk) s.meta.bootstrapped = true;
    saveState(s, false); render(true);
  }
