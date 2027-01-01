  function buildImagePrompt(state) {
    if (state.scene.image.promptOverride.trim()) return state.scene.image.promptOverride.trim();
    const p = state.scene.pose, w = state.world, imgCfg = state.scene.image;
    const parts = [];

    const shotMap = { closeup: "close-up portrait", bust: "bust shot chest up", cowboy: "medium-full shot mid-thigh up", full: "full body shot", wide: "wide environmental shot" };
    const oriMap = { front: "facing camera", "three-quarter": "three-quarter view", side: "side profile", back: "back view" };
    if (shotMap[p.shot]) parts.push(shotMap[p.shot]);
    if (oriMap[p.orientation]) parts.push(oriMap[p.orientation]);
    if (p.cameraAngle) parts.push(`${p.cameraAngle} angle`);

    const charDesc = [state.profile.visualAppearance.trim() || getCharName(), buildBodySummary(state.profile.body)].filter(Boolean).join(", ");
    const userDesc = state.profile.userVisualAppearance.trim() || "another person";
    if (p.subjects === "both") { parts.push(`${charDesc} with ${userDesc}`); if (p.interaction.trim()) parts.push(p.interaction.trim()); }
    else if (p.subjects === "user") parts.push(userDesc);
    else parts.push(charDesc);

    if (p.poseDescription.trim()) parts.push(p.poseDescription.trim());
    const loc = [w.locations.character.location, w.locations.character.position].filter(Boolean).join(", ");
    if (loc && loc !== "Unknown") parts.push(`in ${loc}`);
    parts.push(`${getTimeOfDay(w.time)} lighting`);

    if (p.subjects !== "user") {
      const wornOuter = state.clothing.items.filter((i) => i.status === "worn" && !isUnderwearItem(i));
      const wornUw = state.clothing.items.filter((i) => i.status === "worn" && isUnderwearItem(i));
      const hasUpperOuter = wornOuter.some((i) => ["upper", "full", "jacket"].includes(classifyOuterSlot(i)));
      const hasLowerOuter = wornOuter.some((i) => ["lower", "full"].includes(classifyOuterSlot(i)));

      const visible = [...wornOuter];
      wornUw.forEach((u) => {
        const explicitVis = /visible|peek|showing|exposed|undressed/i.test(u.condition || "");
        const bra = isBraItem(u), bot = isBottomUwItem(u);
        const slotExposed = (bra && !hasUpperOuter) || (bot && !hasLowerOuter) || (!bra && !bot && (!hasUpperOuter || !hasLowerOuter));
        if (wornOuter.length === 0 || slotExposed || explicitVis) visible.push(u);
      });
      if (visible.length) parts.push(`wearing ${visible.map((i) => (i.visual && i.visual.trim()) ? i.visual.trim() : i.name).join(", ")}`);
      else parts.push("unclothed");

      const visualCond = (state.fast.phys.bodyCondition || []).filter((c) => /\b(wet|damp|sweat|flush|blush|messy|tousled|glisten|breathless)/i.test(c));
      if (visualCond.length) parts.push(visualCond.join(", "));
    }

    if (state.fast.mood.primary && state.fast.mood.primary !== "Neutral") parts.push(`${state.fast.mood.primary} expression`);

    const prefix = imgCfg.styleOverride.trim() || getCharField("imagePromptPrefix");
    const suffix = imgCfg.negativeOverride.trim() || getCharField("imagePromptSuffix");

    const seen = new Set();
    const deduped = `${prefix ? prefix.replace(/,\s*$/, "") + ", " : ""}${parts.join(", ")}`
      .split(",")
      .map((t) => t.trim())
      .filter((t) => {
        if (!t) return false;
        const k = t.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .join(", ");

    if (!suffix) return deduped;
    const cleanSuf = suffix.replace(/^[,\s]+/, "");
    return cleanSuf.startsWith("(") ? `${deduped} ${cleanSuf}` : `${deduped}, ${cleanSuf}`;
  }

  async function generateSceneImage() {
    if (RUNTIME.isGeneratingImage) return;
    if (typeof oc?.textToImage !== "function") return showToast("oc.textToImage unavailable.", "error");
    const state = getState();
    let prompt = buildImagePrompt(state);
    let negativePrompt = "";
    const negMatch = prompt.match(/\(negativePrompt:::([^)]+)\)/i);
    if (negMatch) {
      negativePrompt = negMatch[1].trim();
      prompt = prompt.replace(negMatch[0], "").replace(/,\s*,/g, ",").replace(/\s{2,}/g, " ").trim();
    } else if (state.scene.image.negativeOverride.trim() && !state.scene.image.negativeOverride.trim().startsWith("(")) {
      negativePrompt = state.scene.image.negativeOverride.trim();
    }
    RUNTIME.isGeneratingImage = true;
    RUNTIME.lastImagePrompt = prompt;
    RUNTIME.openSections.image = true;
    render(false);
    try {
      const opts = { prompt };
      if (negativePrompt) opts.negativePrompt = negativePrompt;
      if (state.scene.image.resolution && state.scene.image.resolution !== "default") opts.resolution = state.scene.image.resolution;
      const res = await oc.textToImage(opts);
      const url = typeof res === "string" ? res : (res?.dataUrl || res?.url || res?.image || "");
      if (url) { RUNTIME.lastImageDataUrl = url; showToast("Image ready.", "success"); }
      else showToast("Empty image result.", "error");
    } catch (e) { showToast("Image error: " + (e?.message || "unknown"), "error"); }
    finally { RUNTIME.isGeneratingImage = false; render(false); }
  }
