  function extractOutfitsFromParsed(p) {
    if (!p) return [];
    if (Array.isArray(p.outfits)) return p.outfits;
    if (isObj(p.outfit)) return [p.outfit];
    if (p.name && Array.isArray(p.items)) return [p];
    return [];
  }

  function resolveWardrobeAllureCap(state, styleText) {
    const opt = state?.clothing?.maxStartAllure || "auto";
    if (opt === "all") return { capIdx: 4, allowOneException: false, rule: "" };
    if (opt !== "auto") {
      const idx = ALLURE_LEVELS.indexOf(opt);
      if (idx >= 0) {
        return {
          capIdx: idx,
          allowOneException: idx < 4,
          rule: `ALLURE CAP: Keep almost all outfits at "${opt}" or lower (at most 1 optional exception above "${opt}"). Do NOT fill the closet with bolder/revealing items.`
        };
      }
    }
    const hay = String(styleText || "");
    const conservativeStart = /(?:starts?\s+without\s+[^.\n]{0,40}(?:bold|revealing)|without\s+bold\/revealing|early\s+(?:owned\s+)?baseline[^.\n]{0,60}(?:tomboy|relaxed|oversized|baggy|modest)|tomboy(?:ish)?|anfangs\s+[^.\n]{0,40}(?:keine|ohne)\s+[^.\n]{0,20}(?:freizügig|eng))/i.test(hay);
    if (conservativeStart) {
      return {
        capIdx: 1,
        allowOneException: true,
        rule: `ALLURE CAP (conservative/evolving start): Almost ALL outfits MUST be "modest" or "casual" (loose, relaxed, everyday). Allow AT MOST 1 single "fitted"/"bold" exception tucked away. Ignore any "later/unlocked" revealing pieces during initial wardrobe generation!`
      };
    }
    return { capIdx: 4, allowOneException: false, rule: "" };
  }

  async function runGenerateWardrobe() {
    if (RUNTIME.isBootstrapping) return;
    if (typeof oc?.generateText !== "function") return showToast("oc.generateText unavailable.", "error");

    const { roleText, initCleanText } = getCharTexts();
    const state = getState();
    const styleSection = extractStyleSection(roleText) || extractStyleSection(initCleanText);
    const settingHint = [extractSettingSection(roleText) || extractSettingSection(initCleanText), state.profile.relationshipBaseline].filter(Boolean).join(" ").slice(0, 380);
    const focusedStyle = [state.clothing.styleProfile, styleSection].filter(Boolean).join("\n").slice(0, 1100) || roleText.slice(0, 1300);
    const styleCtx = `${focusedStyle}\n${roleText}`;
    const rawDislikes = extractDislikesFallback(roleText);
    const dislikes = state.clothing.dislikes.length ? state.clothing.dislikes : (rawDislikes.length ? rawDislikes : extractDislikesFallback(initCleanText));
    const dislikesStr = dislikes.join(", ");
    const allureCap = resolveWardrobeAllureCap(state, styleCtx);
    let exceptionsUsed = 0;

    RUNTIME.isBootstrapping = true;
    let added = 0;

    try {
      let plan = [];
      const existingAll = state.clothing.wardrobe.map((w) => w.name).slice(-18).join(", ");
      const planPrompt = `Output ONLY valid minified JSON. No markdown.
Plan a realistic, cohesive 12-outfit outer wardrobe blueprint for ${getCharName()} (no underwear here).
Respect her Style Profile's main staples, proportions/weights, occasional casual alternatives, preferred colors, and exceptions.
Match her Setting & lifestyle (climate, home, active, casual outings, going out, swimwear/pool if relevant, sleepwear).
${allureCap.rule ? allureCap.rule + "\n" : ""}CRITICAL: Every slot MUST lock specific garment colors in "colors", explicit cuts/sleeve types in "concept", and an "allure" level (modest|casual|fitted|bold|revealing).
Style Profile: ${focusedStyle}
Dislikes (NEVER include): ${dislikesStr || "none specified"}
Setting: ${settingHint || "modern everyday life"}
${existingAll ? `Already in wardrobe (do NOT duplicate): ${existingAll}.` : ""}
JSON: {"plan":[{"cat":"Everyday|Active|Casual|Lounge|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","colors":"specific color per piece","concept":"1-line outfit concept with explicit sleeve/cut/length"}]}`;

      for (let attempt = 0; attempt < 2 && plan.length < 6; attempt++) {
        RUNTIME.busyText = `Step 4/5: Planning 12-outfit blueprint${attempt ? " (retry)" : ""}…`;
        render(true);
        const { raw, data: p } = await generateJson(planPrompt, true);
        const rawList = Array.isArray(p?.plan) ? p.plan : (Array.isArray(p?.outfits) ? p.outfits : []);
        const cleaned = rawList
          .map((x) => {
            if (typeof x === "string") return { cat: "Everyday", allure: "", colors: "", concept: x.trim() };
            if (!isObj(x)) return null;
            const concept = String(x.concept || x.description || x.name || "").replace(/\bmicro-?mini\b/gi, "short mini skirt").trim();
            if (!concept) return null;
            return {
              cat: String(x.cat || x.category || "Everyday").slice(0, 30),
              allure: normalizeAllure(x.allure),
              colors: String(x.colors || x.color || "").trim().slice(0, 90),
              concept: concept.slice(0, 150)
            };
          })
          .filter(Boolean);

        const filteredDis = cleaned.filter((c) => !matchesDislikes(c.concept, dislikes));
        const baseList = filteredDis.length >= 4 ? filteredDis : cleaned;
        let planEx = 0;
        const capped = baseList.filter((c) => {
          const al = c.allure || inferOutfitAllure({ name: c.concept, intendedFor: c.cat }, []);
          const idx = ALLURE_LEVELS.indexOf(al);
          if (idx <= allureCap.capIdx) return true;
          if (allureCap.allowOneException && planEx < 1) { planEx++; return true; }
          return false;
        });
        plan = (capped.length >= 4 ? capped : baseList).slice(0, 12);

        if (plan.length < 6 && attempt === 1) {
          RUNTIME.lastBootstrapError = `Planner weak/invalid JSON: ${String(raw).slice(0, 90)}`;
          addEvent(state, RUNTIME.lastBootstrapError);
        }
        if (plan.length < 6) await sleep(240);
      }

      if (plan.length < 4) {
        const hasSwimCtx = /\b(pool|swim|schwimm|beach|strand|bikini|swimsuit|badeanzug)\b/i.test(`${focusedStyle} ${settingHint}`);
        if (allureCap.capIdx <= 1) {
          plan = [
            { cat: "Everyday", allure: "casual", colors: "charcoal top, dark bottoms", concept: "Relaxed oversized everyday staple #1" },
            { cat: "Everyday", allure: "modest", colors: "olive top, dark bottoms", concept: "Loose practical everyday staple #2" },
            { cat: "Everyday", allure: "casual", colors: "white tee, relaxed bottoms", concept: "Simple boxy tee casual look" },
            { cat: "Active", allure: "casual", colors: "navy tee, dark joggers", concept: "Comfortable workout outfit" },
            { cat: "Lounge", allure: "modest", colors: "heather grey hoodie, sweatpants", concept: "Oversized home lounge outfit" },
            { cat: "Lounge", allure: "modest", colors: "black hoodie, relaxed shorts", concept: "Relaxed evening lounge set" },
            { cat: "Casual", allure: "casual", colors: "charcoal sweater, cargo pants", concept: "Layered errand outfit" },
            { cat: "Night", allure: "modest", colors: "soft grey oversized tee, shorts", concept: "Simple sleepwear" },
            ...(hasSwimCtx ? [{ cat: "Pool", allure: "fitted", colors: "matte black one-piece", concept: "One tucked-away fitted swimsuit exception" }] : [])
          ];
        } else {
          plan = [
            { cat: "Everyday", allure: "casual", colors: "neutral palette", concept: "Primary everyday staple look #1 matching style profile" },
            { cat: "Everyday", allure: "fitted", colors: "signature accent top, dark bottoms", concept: "Primary everyday staple look #2 matching style profile" },
            { cat: "Everyday", allure: "casual", colors: "earth-tone top, dark bottoms", concept: "Primary everyday staple look #3 matching style profile" },
            { cat: "Active", allure: "fitted", colors: "navy top, black bottoms", concept: "Active workout outfit matching lifestyle and style profile" },
            { cat: "Casual", allure: "casual", colors: "soft neutral top, charcoal bottoms", concept: "Relaxed errand outfit matching style profile" },
            { cat: "Lounge", allure: "modest", colors: "heather grey top, dark bottoms", concept: "Comfortable home lounge outfit" },
            { cat: "Casual", allure: "casual", colors: "white top, casual bottoms", concept: "Warm-weather casual alternative matching style profile" },
            { cat: "Going Out", allure: "bold", colors: "dark statement outfit", concept: "Going-out evening outfit faithful to style profile" },
            { cat: "Going Out", allure: "bold", colors: "deep accent evening look", concept: "Second going-out look faithful to style profile" },
            hasSwimCtx
              ? { cat: "Pool", allure: "revealing", colors: "deep accent swimwear", concept: "Swimwear option #1 matching style profile" }
              : { cat: "Casual", allure: "casual", colors: "layered neutral look", concept: "Layered outdoor outfit matching climate and setting" },
            hasSwimCtx
              ? { cat: "Pool", allure: "revealing", colors: "black swimwear", concept: "Swimwear option #2 matching style profile" }
              : { cat: "Lounge", allure: "modest", colors: "warm dark lounge set", concept: "Relaxed indoor evening outfit" },
            { cat: "Night", allure: "casual", colors: "soft pastel sleepwear", concept: "Comfortable sleepwear matching style profile" }
          ];
        }
      }

      state.clothing.lastPlan = plan.map((x) => `[${x.cat}${x.allure ? `, ${x.allure}` : ""}] ${x.colors ? `(${x.colors}) ` : ""}${x.concept}`);
      saveState(state, false);

      const chunks = [];
      for (let i = 0; i < plan.length; i += 3) chunks.push(plan.slice(i, i + 3));

      for (let b = 0; b < chunks.length; b++) {
        const chunk = chunks[b];
        const numbered = chunk.map((c, idx) => `${idx + 1}. [${c.cat}${c.allure ? `, ${c.allure}` : ""}] Colors: ${c.colors || "use preferred palette"} | Concept: ${c.concept}`).join("\n");
        let batchAdded = 0;

        for (let attempt = 0; attempt < 2 && batchAdded === 0; attempt++) {
          RUNTIME.busyText = `Step 4/5: Building outfits ${b + 1}/${chunks.length}${attempt ? " (retry)" : ""}…`;
          render(true);
          const existing = state.clothing.wardrobe.map((w) => w.name).slice(-18).join(", ");
          const execPrompt = `Output ONLY valid minified JSON. No markdown.
Build these EXACT ${chunk.length} planned outfits for ${getCharName()} (outerwear only, no underwear).
Planned Outfits:
${numbered}
Style & Palette: ${focusedStyle}
${allureCap.rule ? allureCap.rule + "\n" : ""}${dislikesStr ? `Strictly avoid: ${dislikesStr}.` : ""}
STRICT ITEM RULES (so image generation stays 100% consistent):
- Follow each planned concept and its EXACT colors.
- Set "allure" to one of: modest | casual | fitted | bold | revealing.
- NEVER leave "c" (color), "cut", or "mat" blank!
- For EVERY top/dress/hoodie: "cut" MUST state exact sleeve type (sleeveless, spaghetti-strap, short-sleeved, long-sleeved, off-shoulder, or halter), neckline (crew neck, scoop neck, V-neck, square neck), and length (cropped above waist, hip-length, mini).
- For EVERY bottom/skirt: "cut" MUST state waist rise and length (e.g. high-waisted ankle-length, high-waisted mini, high-waisted short).
- For EVERY bikini: "cut" MUST state strap/cup/bottom style (e.g. triangle tie-strap halter, high-cut tie-side).
- Write "n" as a vivid image-prompt-style garment phrase (NOT bare words like "hoodie" or "top"): e.g. "oversized drop-shoulder hoodie", "ribbed cropped baby tee", "high-waisted wide-leg cargo pants", "scrunch push-up gym leggings".
${existing ? `Do NOT reuse titles: ${existing}.` : ""}
JSON: {"outfits":[{"name":"Short Title","cat":"Everyday|Active|Casual|Lounge|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","intent":"short vibe","items":[{"n":"descriptive garment phrase","c":"exact color","cut":"sleeve/strap + neckline + length/rise","mat":"fit + fabric/finish"}]}]}`;

          const { raw, data: p } = await generateJson(execPrompt, true);
          const list = extractOutfitsFromParsed(p);
          if (list.length) {
            list.slice(0, chunk.length).forEach((o, idx) => {
              if (!o?.name) return;
              const nm = String(o.name).replace(/\bmicro-?mini\b/gi, "Mini Skirt").trim().slice(0, 70);
              if (state.clothing.wardrobe.some((w) => w.name.toLowerCase() === nm.toLowerCase())) return;
              const rawItems = Array.isArray(o.items) ? o.items : [];
              const itemNamesText = `${nm} ${rawItems.map((x) => typeof x === "string" ? x : (x?.n || x?.name || "")).join(" ")}`;
              if (matchesDislikes(itemNamesText, dislikes)) return;
              const items = rawItems.slice(0, 6).map((it) => normalizeGeneratedItem(it, styleCtx, "outer")).filter(Boolean);
              if (!items.length) return;
              const cat = String(o.cat || o.intendedFor || chunk[idx]?.cat || "Everyday").slice(0, 40);
              const intent = String(o.intent || "").slice(0, 100);
              const allure = normalizeAllure(o.allure) || normalizeAllure(chunk[idx]?.allure) || inferOutfitAllure({ name: nm, intendedFor: cat, intent }, items);
              const alIdx = ALLURE_LEVELS.indexOf(allure);
              if (alIdx > allureCap.capIdx) {
                if (allureCap.allowOneException && exceptionsUsed < 1) { exceptionsUsed++; }
                else return;
              }
              state.clothing.wardrobe.push({
                id: uid("wd"), name: nm,
                intendedFor: cat,
                allure,
                intent,
                items
              });
              added++; batchAdded++;
            });
          } else if (attempt === 1) {
            RUNTIME.lastBootstrapError = `Executor batch ${b + 1}/${chunks.length} invalid JSON: ${String(raw).slice(0, 90)}`;
            addEvent(state, RUNTIME.lastBootstrapError);
          }
          if (batchAdded === 0) await sleep(240);
        }
        if (b < chunks.length - 1) await sleep(220);
      }

      if (added > 0) {
        addEvent(state, `Wardrobe built via Atomic Planner→Executor (+${added} outfits, total ${state.clothing.wardrobe.length}${allureCap.capIdx < 4 ? `, cap=${ALLURE_LEVELS[allureCap.capIdx]}` : ""}).`);
        saveState(state, false);
        showToast(`Wardrobe ready (+${added} outfits).`, "success");
      } else {
        saveState(state, false);
        showToast("Wardrobe generation failed (see Debug).", "error");
      }
    } catch (e) {
      RUNTIME.lastBootstrapError = `Wardrobe error: ${e?.message || "unknown"}`;
      showToast(RUNTIME.lastBootstrapError, "error");
    } finally {
      RUNTIME.isBootstrapping = false;
      RUNTIME.busyText = "";
      render(true);
    }
  }

  async function runGenerateUnderwear() {
    if (RUNTIME.isBootstrapping) return;
    const { roleText, initCleanText } = getCharTexts();
    const state = getState();
    const focusedStyle = [state.clothing.styleProfile, extractStyleSection(roleText) || extractStyleSection(initCleanText)].filter(Boolean).join("\n").slice(0, 900) || roleText.slice(0, 1200);
    const styleCtx = `${focusedStyle}\n${roleText}`;
    const dislikesStr = state.clothing.dislikes.join(", ");
    RUNTIME.isBootstrapping = true; RUNTIME.busyText = "Step 5/5: Underwear sets…"; render(true);
    try {
      const prompt = `Output ONLY valid minified JSON. Create 6 underwear presets for ${getCharName()} (adult 18+).
STRICT rules: ${focusedStyle}
${dislikesStr ? `Avoid dislikes: ${dislikesStr}.` : ""}
Follow her exact preferred cuts and include variety within her style (2 matching sets, 1 mismatched combo, 1 bottom-only/no-bra, 1 lace/lingerie set, 1 commando with empty items []).
NEVER leave "c" (exact color), "cut" (strap/style), or "mat" (fabric/finish) blank for any item!
Write "n" as a vivid image-prompt-style phrase (NOT bare "bra" or "panties"): e.g. "scalloped floral lace push-up bra", "minimal seamless cotton string thong".
JSON: {"sets":[{"name":"Preset Name","type":"Matching|Mismatched|Bottom Only|Lingerie|Commando","items":[{"n":"descriptive garment phrase","c":"exact color","cut":"exact cut/straps","mat":"fabric/finish"}]}]}`;

      let added = 0;
      for (let attempt = 0; attempt < 2 && added === 0; attempt++) {
        const { raw, data: p } = await generateJson(prompt, true);
        if (Array.isArray(p?.sets)) {
          p.sets.slice(0, 6).forEach((s) => {
            if (!s?.name || state.clothing.underwearSets.some((u) => u.name.toLowerCase() === String(s.name).toLowerCase())) return;
            const items = (Array.isArray(s.items) ? s.items : []).slice(0, 4).map((it) => normalizeGeneratedItem(it, styleCtx, "underwear")).filter(Boolean);
            state.clothing.underwearSets.push({ id: uid("uw"), name: String(s.name).slice(0, 70), type: String(s.type || "Set").slice(0, 30), items });
            added++;
          });
          if (!state.clothing.items.some(isUnderwearItem) && state.clothing.underwearSets.length) switchUnderwear(state, state.clothing.underwearSets[0].id, false);
        } else if (attempt === 1) {
          RUNTIME.lastBootstrapError = `Underwear invalid JSON: ${String(raw).slice(0, 80)}`;
          addEvent(state, RUNTIME.lastBootstrapError);
        }
        if (added === 0) await sleep(240);
      }
      saveState(state, false);
      showToast(`Underwear ready (+${added} sets).`, added ? "success" : "error");
    } finally { RUNTIME.isBootstrapping = false; RUNTIME.busyText = ""; render(true); }
  }

  async function runGenerateSingleOutfit() {
    if (RUNTIME.isBootstrapping) return showToast("Es läuft bereits eine Generierung…", "info");
    if (typeof oc?.generateText !== "function") return showToast("oc.generateText nicht verfügbar.", "error");
    const state = getState();
    const domVal = document.querySelector('[data-set="clothing.wardrobePrompt"]')?.value;
    const desc = String(domVal ?? state.clothing.wardrobePrompt ?? "").trim();
    if (!desc) return showToast("Bitte zuerst eine Outfit-Beschreibung eingeben.", "error");
    state.clothing.wardrobePrompt = desc;

    const { roleText, initCleanText } = getCharTexts();
    const styleCtx = getStyleContext(state);
    RUNTIME.isBootstrapping = true;
    RUNTIME.busyText = "Erstelle einzelnes Outfit…";
    render(true);

    try {
      const prompt = `Output ONLY valid minified JSON. No markdown.
Create ONE specific outfit for ${getCharName()} based strictly on this request: "${desc}".
Style & color profile: "${state.clothing.styleProfile || extractStyleSection(roleText) || extractStyleSection(initCleanText) || "see description"}".
CRITICAL: Set "allure" (modest|casual|fitted|bold|revealing), and for EVERY item fill exact color ("c"), explicit sleeve/strap/neckline/length/rise ("cut"), and fabric/fit ("mat") so image generation stays consistent. Write "n" as a vivid image-prompt-style garment phrase (NOT bare words like "top" or "pants").
JSON: {"name":"Short Title","cat":"Everyday|Costume|Going Out|Pool|Night","allure":"modest|casual|fitted|bold|revealing","intent":"short vibe","items":[{"n":"descriptive garment phrase","c":"exact color","cut":"sleeve/strap + neckline + length/rise","mat":"fit + fabric/finish"}]}`;

      const { raw, data } = await generateJson(prompt, true);
      const list = extractOutfitsFromParsed(data);
      const p = list[0] || (data?.outfit && isObj(data.outfit) ? data.outfit : null) || (data?.name ? data : null);

      if (p && p.name) {
        const nm = String(p.name).trim().slice(0, 70);
        const cat = String(p.cat || p.intendedFor || "Custom").slice(0, 40);
        const intent = String(p.intent || "").slice(0, 100);
        const items = (Array.isArray(p.items) ? p.items : []).slice(0, 8).map((i) => normalizeGeneratedItem(i, styleCtx, "outer")).filter(Boolean);
        const allure = normalizeAllure(p.allure) || inferOutfitAllure({ name: nm, intendedFor: cat, intent }, items);
        const entry = {
          id: uid("wd"), name: nm,
          intendedFor: cat,
          allure,
          intent,
          items
        };
        const idx = state.clothing.wardrobe.findIndex((w) => w.name.toLowerCase() === nm.toLowerCase());
        if (idx >= 0) {
          entry.id = state.clothing.wardrobe[idx].id;
          if (state.clothing.wardrobe[idx].reaction) entry.reaction = state.clothing.wardrobe[idx].reaction;
          if (state.clothing.wardrobe[idx].reactionNote) entry.reactionNote = state.clothing.wardrobe[idx].reactionNote;
          state.clothing.wardrobe[idx] = entry;
        } else {
          state.clothing.wardrobe.unshift(entry);
        }

        state.clothing.wardrobePrompt = "";
        addEvent(state, `Custom outfit created: "${nm}" (${allure}, ${items.length} items).`);
        saveState(state, false);
        showToast(`Outfit „${nm}“ hinzugefügt.`, "success");
      } else {
        RUNTIME.lastBootstrapError = `Custom outfit invalid JSON: ${String(raw).slice(0, 90)}`;
        addEvent(state, RUNTIME.lastBootstrapError);
        saveState(state, false);
        showToast("Outfit-JSON ungültig (siehe Diagnose).", "error");
      }
    } catch (e) {
      RUNTIME.lastBootstrapError = `Custom outfit error: ${e?.message || "unknown"}`;
      showToast(RUNTIME.lastBootstrapError, "error");
    } finally {
      RUNTIME.isBootstrapping = false;
      RUNTIME.busyText = "";
      render(true);
    }
  }
