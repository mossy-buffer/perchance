  const isUnderwearItem = (i) => String(i?.layer || "").toLowerCase() === "underwear";

  function normalizeAllure(val) {
    const clean = String(val || "").trim().toLowerCase();
    return ALLURE_LEVELS.includes(clean) ? clean : "";
  }

  function inferOutfitAllure(outfit, items) {
    const explicit = normalizeAllure(outfit?.allure);
    if (explicit) return explicit;
    const itemText = (Array.isArray(items) ? items : [])
      .map((i) => typeof i === "string" ? i : `${i?.name || ""} ${i?.visual || ""}`)
      .join(" ");
    const hay = `${outfit?.name || ""} ${outfit?.intendedFor || ""} ${outfit?.intent || ""} ${itemText}`.toLowerCase();

    if (/\b(bikini|swimsuit|swimwear|badeanzug|badehose|lingerie|dessous|sheer|durchsichtig|see-?through|cut-?out|backless|rückenfrei|micro|string\s+thong|tanga|nightie|nachthemd|tiny\s+sleep\s+shorts|tiny\s+shorts|unclothed|naked|nude|nackt|unbekleidet|commando)\b/i.test(hay)) {
      return "revealing";
    }
    if (/\b(catsuit|bodycon|mini\s+skirt|minirock|hotpants|corset|korsett|latex|halter|strapless|trägerlos|tube\s+top|bodysuit|deep\s+v|going\s*out|club|party|provocative|seductive|verführerisch|cheeky|high-?cut|hochgeschnitten)\b/i.test(hay)) {
      return "bold";
    }
    if (/\b(crop\s+top|cropped|scrunch|push-?up|leggings?|yoga\s+pants?|ribbed|fitted|figurbetont|skin-?tight|eng\s+anliegend|tight|spaghetti-?strap|camisole|cami|tank\s+top|baby\s+tee|form-?fitting|racerback|sports?\s*bra|sport-?bh|shorts)\b/i.test(hay)) {
      return "fitted";
    }
    if (/\b(oversized|baggy|loose|locker|weit|sweatshirt|sweater|pullover|pulli|cardigan|coat|mantel|jacket|jacke|pajama|pyjama|schlafanzug|conservative|modest|bedeckt|turtleneck|rollkragen|maxi|long\s+skirt|langer\s+rock|hoodie)\b/i.test(hay)) {
      return "modest";
    }
    return "casual";
  }

  function formatOutfitTag(outfit, items) {
    const cat = String(outfit?.intendedFor || "").trim();
    const allure = inferOutfitAllure(outfit, items);
    const react = outfit?.reaction && OUTFIT_REACTIONS.includes(outfit.reaction) ? outfit.reaction : "";
    const parts = [cat, allure, react].filter(Boolean);
    return parts.length ? `[${parts.join(", ")}]` : "";
  }

  function sortWardrobeByContext(wardrobe, state, ctxText = "") {
    if (!Array.isArray(wardrobe) || !wardrobe.length) return [];
    const loc = String(state?.world?.locations?.character?.location || "").toLowerCase();
    const h = Number(state?.world?.time?.hour);
    const tod = Number.isFinite(h) ? h : 12;
    const text = `${ctxText || ""} ${loc}`.toLowerCase();

    const wantPool = /(?:pool|swim|schwimm|bikini|badeanzug|badehose|patio|terrasse|beach|strand|water|wasser|sunbath|sonnen|hot\s*tub|whirlpool)/i.test(text);
    const wantActive = /(?:gym|fitness|workout|training|\brun\b|jog|lauf|yoga|exercise|sport|stretch|active)/i.test(text);
    const wantNight = /(?:sleep|schlaf|\bbed\b|\bbett|night|nacht|pajama|pyjama|tired|müde|late|spät|\bnap\b|midnight|mitternacht|bedroom|schlafzimmer)/i.test(text) || tod >= 23 || tod < 6;
    const wantGoingOut = /(?:party|club|\bbar\b|\bdate\b|dinner|abendessen|restaurant|going\s*out|ausgeh|dress\s*up|schick|event|concert|konzert|night\s*out)/i.test(text);
    const wantLounge = /(?:chill|couch|sofa|movie|film|\btv\b|fernseh|\bhome\b|zuhause|relax|entspann|cozy|gemütlich|lazy|hoodie|pulli|living\s*room|wohnzimmer)/i.test(text) || (tod >= 19 && tod < 23 && !wantGoingOut);
    const wantCasual = /(?:errand|\bshop|einkauf|mall|\bwalk\b|spazier|coffee|kaffee|cafe|school|schule|\buni\b|class|casual|alltag|outside|draußen)/i.test(text);

    return wardrobe
      .map((wd, idx) => {
        const hay = `${wd.name || ""} ${wd.intendedFor || ""} ${wd.intent || ""} ${(wd.items || []).map((i) => i.name).join(" ")}`.toLowerCase();
        const cat = String(wd.intendedFor || "").toLowerCase();
        let score = 0;
        if (wantPool && (/\b(pool|swim|schwimm|beach|strand)\b/.test(cat) || /\b(bikini|swimsuit|badeanzug|swim)\b/.test(hay))) score += 10;
        if (wantActive && (/\b(active|gym|sport|fitness)\b/.test(cat) || /\b(workout|sport|racerback|legging|yoga|training)\b/.test(hay))) score += 9;
        if (wantNight && (/\b(night|nacht|sleep|schlaf|pajama|pyjama)\b/.test(cat) || /\b(camisole|sleep|schlaf|nightie|nachthemd|pajama|pyjama|shorts)\b/.test(hay))) score += 8;
        if (wantGoingOut && (/\b(going\s*out|ausgehen|party|club|date|formal|evening|abend)\b/.test(cat) || /\b(dress|kleid|bodycon|catsuit|skirt|rock|bodysuit)\b/.test(hay))) score += 7;
        if (wantLounge && (/\b(lounge|home|zuhause|cozy|gemütlich)\b/.test(cat) || /\b(hoodie|pulli|sweat|cozy|lounge|gemütlich)\b/.test(hay))) score += 6;
        if (wantCasual && (/\b(casual|everyday|alltag)\b/.test(cat))) score += 5;
        if (!score && /\b(everyday|casual|alltag)\b/.test(cat)) score += 2;
        return { wd, idx, score };
      })
      .sort((a, b) => (b.score - a.score) || (a.idx - b.idx))
      .map((x) => x.wd);
  }

  // Diminishing-returns delta so mood values curve naturally near 0 / 100 instead of slamming into walls

  function classifyOuterSlot(item) {
    const txt = `${item?.name || ""} ${item?.type || ""} ${item?.visual || ""}`;
    if (/\b(dress|nightie|romper|jumpsuit|one-?piece|swimsuit|catsuit)\b/i.test(txt)) return "full";
    if (/\b(hoodie|jacket|cardigan|coat|blazer|zip-?up|sweater|sweatshirt)\b/i.test(txt)) return "jacket";
    if (/\b(bikini top|swim top)\b/i.test(txt)) return "upper";
    if (/\b(bikini bottom|swim bottom)\b/i.test(txt)) return "lower";
    if (/\b(leggings?|yoga pants?|tights|pants?|jeans|shorts|hotpants|skirt|bottoms?|trousers)\b/i.test(txt)) return "lower";
    if (/\b(top|shirt|tee|tank|crop|bodysuit|cami|camisole|blouse|halter|turtleneck|corset)\b/i.test(txt)) return "upper";
    if (/\b(shoes?|sneakers?|heels?|boots?|sandals?|flats?|socks?)\b/i.test(txt)) return "footwear";
    return "other";
  }

  function isBraItem(item) {
    return /\b(bra|bralette|push-?up|bustier|lingerie top)\b/i.test(`${item?.name || ""} ${item?.visual || ""}`);
  }

  function isBottomUwItem(item) {
    return /\b(thong|string|panties|briefs|knickers|boyshorts|hipsters|lingerie bottom)\b/i.test(`${item?.name || ""} ${item?.visual || ""}`);
  }

  function getGarmentSlotInfo(item) {
    if (isUnderwearItem(item)) {
      if (isBraItem(item)) return { key: "bra", label: "BH", zone: "Oberkörper" };
      if (isBottomUwItem(item)) return { key: "panty", label: "Slip", zone: "Hüfte" };
      return { key: "bra", label: "Unterwäsche", zone: "Körper" };
    }
    const slot = classifyOuterSlot(item);
    if (slot === "full") return { key: "full", label: "Einteiler", zone: "Ganzkörper" };
    if (slot === "jacket") return { key: "jacket", label: "Überzieher", zone: "Oberkörper" };
    if (slot === "upper") return { key: "upper", label: "Oberteil", zone: "Oberkörper" };
    if (slot === "lower") return { key: "lower", label: "Unterteil", zone: "Beine" };
    if (slot === "footwear") return { key: "footwear", label: "Schuhe/Socken", zone: "Füße" };
    return { key: "other", label: "Accessoire", zone: "Detail" };
  }

  function flattenStyleProfile(val) {
    if (typeof val === "string") { const s = val.trim(); return s === "[object Object]" ? "" : s; }
    if (Array.isArray(val)) return val.map(flattenStyleProfile).filter(Boolean).join(", ");
    if (isObj(val)) return Object.entries(val).map(([k, v]) => { const fv = flattenStyleProfile(v); return fv ? `${k}: ${fv}` : ""; }).filter(Boolean).join("; ");
    return "";
  }

  function extractStyleSection(roleText) {
    const txt = String(roleText || "");
    if (!txt) return "";
    const m = txt.match(/(?:^|\n)(?:wardrobe|style|clothing|outfit)[^\n]*:([\s\S]*?)(?=\n\s*\n(?:setting|personality|background|appearance|dynamic|relationship)|\n(?:setting|personality|background)\b|$)/i);
    return m ? m[0].trim() : "";
  }

  function extractDislikesFallback(roleText) {
    const txt = String(roleText || "");
    const m = txt.match(/(?:strictly\s+)?(?:dislikes|never\s+wears|avoids)(?:\s*\/\s*never\s+wears)?\s*:\s*([^\n.]+)/i);
    if (!m || !m[1]) return [];
    const cleaned = m[1].replace(/\([^)]*\)/g, "");
    return cleaned
      .split(/,|;|\band\b/i)
      .map((x) => x.replace(/^(?:any|all|strictly\s+no|no)\s+/i, "").trim().toLowerCase())
      .filter((x) => x.length >= 4 && x.length <= 42)
      .slice(0, 15);
  }

  function matchesDislikes(text, dislikes) {
    if (!text || !Array.isArray(dislikes) || !dislikes.length) return false;
    const hay = String(text).toLowerCase();
    for (const raw of dislikes) {
      const term = String(raw || "").trim().toLowerCase();
      if (term.length < 4) continue;
      if (/^(?:loose|baggy|plain|clothes|clothing|outfits?)$/i.test(term)) continue;
      const variants = term.includes("/") ? term.split("/").map((v) => v.trim()).filter((v) => v.length >= 4) : [term];
      for (const v of variants) {
        const esc = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/s$/, "s?");
        if (new RegExp(`\\b${esc}\\b`, "i").test(hay)) return true;
      }
    }
    return false;
  }

  function getStyleContext(state) {
    const role = getCharField("roleInstruction");
    const initClean = String(getCharField("initialMessages") || "")
      .replace(/<summary[^>]*>[\s\S]*?<\/summary>/gi, "\n")
      .replace(/<[^>]+>/g, "\n");
    const section = extractStyleSection(role) || extractStyleSection(initClean);
    return [flattenStyleProfile(state?.clothing?.styleProfile), section || role].filter(Boolean).join("\n");
  }

  function smartFindClothing(items, query, preferStatus = null) {
    if (!Array.isArray(items) || !query) return null;
    const q = String(query).toLowerCase().trim();
    if (!q) return null;

    const ordered = preferStatus
      ? [...items.filter((i) => i.status === preferStatus), ...items.filter((i) => i.status !== preferStatus)]
      : items;

    const basic = smartFind(ordered, q);
    if (basic) return basic;

    const stop = new Set(["the", "her", "his", "off", "and", "with", "pair", "some", "tight", "fitted"]);
    const qTokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !stop.has(t));
    if (qTokens.length) {
      let bestItem = null, bestScore = 0;
      for (const item of ordered) {
        const hay = `${item.name || ""} ${item.visual || ""}`.toLowerCase();
        const hits = qTokens.filter((t) => hay.includes(t)).length;
        const score = hits / qTokens.length;
        if (hits > 0 && score >= 0.6 && score > bestScore) {
          bestScore = score;
          bestItem = item;
        }
      }
      if (bestItem) return bestItem;
    }

    for (const bucket of GARMENT_BUCKETS) {
      if (bucket.rx.test(q)) {
        const hit = ordered.find((i) => {
          const isUw = isUnderwearItem(i);
          if (bucket.layer === "underwear" && !isUw) return false;
          if (bucket.layer === "outer" && isUw) return false;
          return bucket.rx.test(`${i.name || ""} ${i.visual || ""}`);
        });
        if (hit) return hit;
      }
    }
    return null;
  }

  function normalizeGeneratedItem(rawItem, styleContext, defaultLayer = "outer") {
    const isStr = typeof rawItem === "string";
    let baseName = String(isStr ? rawItem : (rawItem?.name || rawItem?.n || "")).trim();
    if (!baseName) return null;

    const color = (!isStr ? String(rawItem?.c || rawItem?.color || "") : "").replace(/[()]/g, "").trim();
    const cut = (!isStr ? String(rawItem?.cut || "") : "").replace(/[()]/g, "").replace(/,\s*/g, " ").trim();
    const mat = (!isStr ? String(rawItem?.mat || rawItem?.material || "") : "").replace(/[()]/g, "").replace(/,\s*/g, " ").trim();
    let rawVisual = (!isStr ? String(rawItem?.visual || rawItem?.v || "") : "").replace(/[()]/g, "").trim();
    const layer = String(!isStr && rawItem?.layer ? rawItem.layer : defaultLayer).toLowerCase() === "underwear" ? "underwear" : "outer";
    const ctx = String(styleContext || "")
      .replace(/\b(?:later|eventually|gradually\s+adds|only\s+after|never\s+wears?|dislikes?|avoids?)[^.!?\n]*/gi, " ");

    baseName = baseName.replace(/\bmicro-?mini(\s+skirt)?\b/gi, "short mini skirt");
    rawVisual = rawVisual.replace(/\bmicro-?mini(\s+skirt)?\b/gi, "short tight mini skirt");

    if (/scrunch|push-?up/i.test(ctx) && /\b(leggings?|yoga pants?|tights)\b/i.test(baseName)) {
      if (!/scrunch|push-?up/i.test(baseName)) baseName = baseName.replace(/\b(leggings?|yoga pants?|tights)\b/i, "high-waisted scrunch push-up leggings");
    }
    if (layer === "underwear") {
      if (/thong|string/i.test(ctx) && /\b(briefs?|brazilians?|boyshorts?|hipsters?|bikini bottoms?|cheeky panties)\b/i.test(baseName)) {
        baseName = baseName.replace(/\b(briefs?|brazilians?|boyshorts?|hipsters?|bikini bottoms?|cheeky panties)\b/gi, "string thong");
        if (rawVisual) rawVisual = rawVisual.replace(/\b(briefs?|brazilians?|boyshorts?|hipsters?|cheeky)\b/gi, "minimal string thong");
      }
      if (/push-?up bra/i.test(ctx) && /\b(bralette|sports bra|t-shirt bra|wireless bra|bandeau)\b/i.test(baseName)) {
        baseName = baseName.replace(/\b(bralette|sports bra|t-shirt bra|wireless bra|bandeau)\b/gi, "push-up bra");
        if (rawVisual) rawVisual = rawVisual.replace(/\b(bralette|sports bra|t-shirt bra|wireless bra|bandeau)\b/gi, "contoured push-up bra");
      }
    }

    const hasColorInName = color && baseName.toLowerCase().includes(color.toLowerCase());
    const finalName = (color && !hasColorInName) ? `${color} ${baseName}` : baseName;

    let visual = "";
    if (color || cut || mat) {
      const segs = [];
      const addSeg = (seg) => {
        const s = String(seg || "").replace(/\s+/g, " ").trim();
        if (!s) return;
        const joined = segs.join(" ").toLowerCase();
        if (!joined.includes(s.toLowerCase())) segs.push(s);
      };
      addSeg(color);
      addSeg(cut);
      addSeg(mat);
      const nameClean = color ? baseName.replace(new RegExp(`^${color.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`, "i"), "").trim() : baseName;
      addSeg(nameClean || baseName);
      visual = segs.join(" ");
    } else if (rawVisual) {
      visual = rawVisual.replace(/,\s*/g, " ");
    } else {
      visual = finalName;
    }

    if (/scrunch|push-?up/i.test(ctx) && /\b(leggings?|yoga pants?|tights)\b/i.test(finalName) && !/ruched/i.test(visual)) {
      visual += " skin-tight ruched center-back seam contoured fit";
    }

    return {
      id: (!isStr && rawItem?.id) ? String(rawItem.id) : uid("cl"),
      name: finalName.replace(/\s+/g, " ").trim().slice(0, 80),
      type: String(!isStr && rawItem?.type ? rawItem.type : "").slice(0, 40),
      layer,
      condition: String(!isStr && rawItem?.condition ? rawItem.condition : "Normal").slice(0, 40),
      status: (!isStr && CLOTHING_STATUSES.includes(rawItem?.status)) ? rawItem.status : "worn",
      visual: visual.replace(/\s+/g, " ").trim().slice(0, 260)
    };
  }

  function saveCurrentOutfitToWardrobe(state, silent = false) {
    const name = String(state.clothing.outfit.name || "").trim();
    if (!name) return;
    const outerItems = state.clothing.items.filter((i) => !isUnderwearItem(i));
    const snap = {
      id: uid("wd"),
      name: name.slice(0, 70),
      intent: String(state.clothing.outfit.intent || "").slice(0, 100),
      intendedFor: String(state.clothing.outfit.intendedFor || "Everyday").slice(0, 40),
      allure: inferOutfitAllure(state.clothing.outfit, outerItems),
      items: deepClone(outerItems)
    };
    const idx = state.clothing.wardrobe.findIndex((w) => w.name.toLowerCase() === name.toLowerCase());
    if (idx >= 0) {
      const prev = state.clothing.wardrobe[idx];
      snap.id = prev.id;
      if (prev.reaction) snap.reaction = prev.reaction;
      if (prev.reactionNote) snap.reactionNote = prev.reactionNote;
      state.clothing.wardrobe[idx] = snap;
    }
    else state.clothing.wardrobe.unshift(snap);
    if (!silent) showToast(`Saved "${name}" to wardrobe.`, "success");
  }

  const ALLURE_RANK = { modest: 0, casual: 1, fitted: 2, bold: 3, revealing: 4 };

  function applyOutfitChangeImpact(state, prevAllure, newAllure, hadOuter = true, hasOuter = true) {
    const f = state.fast, w = state.world, pi = state.profile.intimacy;
    const prevRank = hadOuter ? (ALLURE_RANK[prevAllure] ?? 1) : 5;
    const newRank = hasOuter ? (ALLURE_RANK[newAllure] ?? 1) : 5;
    const delta = newRank - prevRank;
    if (delta === 0) return;

    const nonPrivate = w.privacy !== "private";
    const tabooLvl = pi.tabooLevel || "low";
    const inhibFactor = f.taboo.inhibition >= 50 || tabooLvl === "moderate" || tabooLvl === "high";

    if (delta > 0 && newRank >= 3) {
      // More exposed / revealing outfit (or stripped outer clothes)
      const scale = newRank === 5 ? 1.5 : (newRank === 4 ? 1.0 : 0.6);
      const privMult = w.privacy === "public" ? 1.4 : (nonPrivate ? 1.15 : 0.7);
      if (nonPrivate || inhibFactor) {
        f.mood.shyness = applyDampedDelta(f.mood.shyness, Math.round(6 * scale * privMult));
        f.phys.tension = applyDampedDelta(f.phys.tension, Math.round(4 * scale * privMult));
        if (tabooLvl !== "none") {
          f.taboo.innerConflict = applyDampedDelta(f.taboo.innerConflict, Math.round((tabooLvl === "high" ? 9 : (tabooLvl === "moderate" ? 5 : 2)) * scale));
        }
      }
      if (hasOuter === false && !nonPrivate && f.intimacy.arousal >= 20) {
        f.intimacy.arousal = applyDampedDelta(f.intimacy.arousal, 4);
      }
    } else if (delta < 0 && prevRank >= 3 && newRank <= 2) {
      // Covered back up -> slight drop in shyness & tension
      f.mood.shyness = applyDampedDelta(f.mood.shyness, -5);
      f.phys.tension = applyDampedDelta(f.phys.tension, -4);
    }
  }

  function isSwimOutfit(wd, items) {
    const itemText = (Array.isArray(items) ? items : []).map((i) => `${i?.name || ""} ${i?.visual || ""}`).join(" ");
    return /\b(swim|schwimm|bikini|swimsuit|badeanzug|badehose|swimwear|pool|hot\s*tub|whirlpool|nude|naked|nackt|unclothed|unbekleidet)\b/i.test(`${wd?.name || ""} ${wd?.intendedFor || ""} ${itemText}`);
  }

  function switchOutfit(state, key, announce = false) {
    const wd = state.clothing.wardrobe.find((x) => x.id === key) || smartFind(state.clothing.wardrobe, key);
    if (!wd) return null;
    const prevOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const prevAllure = prevOuter.length ? inferOutfitAllure(state.clothing.outfit, prevOuter) : "revealing";
    const outer = deepClone(wd.items || []).map((i) => ({ ...i, status: "worn", layer: "outer" }));
    const isSwim = isSwimOutfit(wd, outer);
    let keptUw = isSwim ? [] : state.clothing.items.filter(isUnderwearItem);
    if (!isSwim && !keptUw.length && state.clothing.activeUnderwearName === "None (Swimwear)" && state.clothing.underwearSets.length) {
      const restore = state.clothing.underwearSets.find((u) => u.id === state.clothing.lastUnderwearId) || state.clothing.underwearSets[0];
      if (restore) {
        keptUw = deepClone(restore.items || []).map((i) => ({ ...i, status: "worn", layer: "underwear" }));
        state.clothing.activeUnderwearName = restore.name;
      }
    }
    const allure = inferOutfitAllure(wd, outer);
    state.clothing.outfit = { name: wd.name, intent: wd.intent || "", intendedFor: wd.intendedFor || "Everyday", allure };
    state.clothing.items = [...outer, ...keptUw];
    if (isSwim) {
      state.clothing.activeUnderwearName = "None (Swimwear)";
      removeHiddenFromUserByPrefix("[System Underwear Update:");
    }
    applyOutfitChangeImpact(state, prevAllure, allure, prevOuter.length > 0, outer.length > 0);
    if (announce) {
      const tag = formatOutfitTag(state.clothing.outfit, outer);
      postHiddenFromUser(`[System Outfit Update: ${getCharName()} is now wearing "${wd.name}" ${tag} (${outer.map((i) => i.name).join(", ") || wd.name}). Earlier clothing descriptions in previous messages are outdated.]`, "[System Outfit Update:");
    }
    addEvent(state, `Switched outfit → "${wd.name}" (${allure}).`);
    return wd;
  }

  function switchUnderwear(state, key, announce = false) {
    const uw = state.clothing.underwearSets.find((x) => x.id === key) || smartFind(state.clothing.underwearSets, key);
    if (!uw) return null;
    const keptOuter = state.clothing.items.filter((i) => !isUnderwearItem(i));
    const uwItems = deepClone(uw.items || []).map((i) => ({ ...i, status: "worn", layer: "underwear" }));
    state.clothing.items = [...keptOuter, ...uwItems];
    state.clothing.activeUnderwearName = uw.name;
    state.clothing.lastUnderwearId = uw.id;
    if (announce) {
      postHiddenFromUser(`[System Underwear Update: ${getCharName()}'s underwear layer is now "${uw.name}" (${uwItems.map((i) => i.name).join(", ") || "commando"}). Keep hidden unless outer clothes are removed.]`, "[System Underwear Update:");
    }
    addEvent(state, `Switched underwear → "${uw.name}".`);
    return uw;
  }

  function removeLayerItems(state, mode) {
    const prevOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
    const prevAllure = prevOuter.length ? inferOutfitAllure({ name: "" }, prevOuter) : "revealing";
    let changed = 0;
    for (const item of state.clothing.items) {
      if (item.status !== "worn") continue;
      const isUw = isUnderwearItem(item);
      if (mode === "all" || (mode === "outer" && !isUw) || (mode === "underwear" && isUw)) {
        item.status = "removed";
        changed++;
      }
    }
    if (changed > 0) {
      const remOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
      const newAllure = remOuter.length ? inferOutfitAllure({ name: "" }, remOuter) : "revealing";
      if (mode === "all" || remOuter.length === 0) {
        state.clothing.outfit.name = "Unclothed";
        state.clothing.outfit.allure = "revealing";
        removeHiddenFromUserByPrefix("[System Outfit Update:");
      } else if (mode === "outer") {
        state.clothing.outfit.allure = newAllure;
        removeHiddenFromUserByPrefix("[System Outfit Update:");
      }
      if (mode === "all" || mode === "underwear") {
        removeHiddenFromUserByPrefix("[System Underwear Update:");
      }
      if (mode !== "underwear" || remOuter.length === 0) {
        applyOutfitChangeImpact(state, prevAllure, newAllure, prevOuter.length > 0, remOuter.length > 0);
      }
      addEvent(state, `Undressed (${mode}: ${changed} item${changed > 1 ? "s" : ""} removed).`);
    }
    return changed;
  }

  function displaceConflictingOuterSlot(state, newItem) {
    if (isUnderwearItem(newItem)) return;
    const newSlot = classifyOuterSlot(newItem);
    if (!["upper", "lower", "full", "jacket"].includes(newSlot)) return;
    for (const existing of state.clothing.items) {
      if (existing.id === newItem.id || existing.status !== "worn" || isUnderwearItem(existing)) continue;
      const exSlot = classifyOuterSlot(existing);
      const conflict = (newSlot === exSlot) ||
        (newSlot === "full" && (exSlot === "upper" || exSlot === "lower")) ||
        ((newSlot === "upper" || newSlot === "lower") && exSlot === "full");
      if (conflict) existing.status = "removed";
    }
  }

  // ---------------------------------------------------------------------------
