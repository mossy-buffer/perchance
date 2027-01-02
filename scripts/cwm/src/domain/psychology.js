  function applyDampedDelta(cur, delta, min = 0, max = 100) {
    const c = Number(cur) || 0;
    const d = Number(delta) || 0;
    if (!d) return clamp(c, min, max);
    const span = Math.max(1, max - min);
    const headRoom = d > 0 ? Math.max(0, max - c) / span : Math.max(0, c - min) / span;
    const mult = 0.35 + 0.65 * Math.sqrt(Math.max(0, Math.min(1, headRoom)));
    const rawStep = d * mult;
    // Intentionally rounds without forcing +-1 so small nudges soft-cap around ~95 / ~5.
    const step = Math.round(rawStep);
    return clamp(c + step, min, max);
  }

  function getTabooBaseline(state) {
    const pi = state.profile.intimacy || {};
    const r = state.slow.relationship || {};
    const lvl = pi.tabooLevel || "low";
    const exp = pi.experienceLevel || "inexperienced";

    let baseInhib = lvl === "high" ? 76 : (lvl === "moderate" ? 58 : (lvl === "low" ? 38 : 18));
    if (exp === "inexperienced") baseInhib += 10;
    else if (exp === "experienced") baseInhib -= 8;
    // Long-term trust/closeness softens baseline inhibition gradually, but never erases taboo completely
    const trustRelief = Math.max(0, ((Number(r.trust) || 45) - 55) * 0.22);
    const stageRelief = r.stage === "partners" ? 12 : (r.stage === "romantic-tension" ? 4 : 0);
    baseInhib = clamp(baseInhib - trustRelief - stageRelief, lvl === "high" ? 35 : (lvl === "moderate" ? 22 : 10), 92);

    const baseConflict = lvl === "high" ? 26 : (lvl === "moderate" ? 14 : (lvl === "low" ? 6 : 0));
    const baseGuilt = lvl === "high" ? 8 : (lvl === "moderate" ? 3 : 0);
    return { baseInhib, baseConflict, baseGuilt };
  }

  function parseSizeCm(str) {
    const s = String(str || "").trim();
    if (!s) return null;
    const m = s.match(/(\d+(?:[.,]\d+)?)\s*(cm|in|inch|inches|")?/i);
    if (!m) return null;
    const num = parseFloat(m[1].replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) return null;
    const unit = (m[2] || "").toLowerCase();
    if (unit === "in" || unit === "inch" || unit === "inches" || unit === "\"") return num * 2.54;
    if (!unit && num <= 12) return num * 2.54;
    return num;
  }

  function computeSizeTier(intimacy) {
    if (!intimacy) return "normal";
    if (intimacy.sizeImpact && intimacy.sizeImpact !== "auto") return intimacy.sizeImpact;
    const uStr = String(intimacy.userSize || "").trim();
    const kStr = String(intimacy.biggestKnownSize || "").trim();
    if (!uStr) return "normal";
    const uCm = parseSizeCm(uStr);
    const kCm = parseSizeCm(kStr) || 15;
    if (uCm !== null) {
      const delta = uCm - kCm;
      const ratio = uCm / Math.max(1, kCm);
      if (delta >= 6.5 || ratio >= 1.38 || uCm >= 21) return "extreme";
      if (delta >= 3.0 || ratio >= 1.18 || uCm >= 18) return "large";
      return "normal";
    }
    if (/\b(extreme|massive|huge|enormous|gigantic|monster|very\s+big|very\s+large)\b/i.test(uStr)) return "extreme";
    if (/\b(big|large|thick|well-?endowed|above\s+average)\b/i.test(uStr)) return "large";
    return "normal";
  }

  function computeCandidateStage(r) {
    const cur = r.stage;
    if (r.resentment >= 65 && r.trust <= 25) return "hostile";
    if (cur === "hostile" && r.resentment >= 50) return "hostile";

    if (r.resentment >= 45) return "tense";
    if (cur === "tense" && r.resentment >= 34) return "tense";

    if (r.trust <= 20 && r.closeness <= 25) return "distant";
    if (cur === "distant" && r.trust <= 28 && r.closeness <= 32) return "distant";

    if ((cur === "partners" && r.attraction >= 62 && r.affection >= 62 && r.trust >= 58) ||
        (r.attraction >= 75 && r.affection >= 74 && r.trust >= 68)) return "partners";

    if ((cur === "romantic-tension" && r.attraction >= 42 && r.closeness >= 44 && r.trust >= 40) ||
        (r.attraction >= 54 && r.closeness >= 54 && r.trust >= 48)) return "romantic-tension";

    if ((cur === "close-bond" && r.trust >= 52 && r.affection >= 48 && r.closeness >= 48) ||
        (r.trust >= 62 && r.affection >= 58 && r.closeness >= 58)) return "close-bond";

    if ((cur === "casual-banter" && r.trust >= 28 && r.affection >= 24 && r.resentment < 36) ||
        (r.trust >= 36 && r.affection >= 32 && r.resentment < 28)) return "casual-banter";

    return "neutral";
  }

  function evaluateStageEvolution(state, hasMilestone = false) {
    const r = state.slow.relationship;
    const oldStage = r.stage;
    const candidate = computeCandidateStage(r);
    const pending = state.meta.stagePending;

    if (candidate === oldStage) { pending.target = ""; pending.streak = 0; return ""; }

    const oldIdx = REL_STAGES.indexOf(oldStage);
    const candIdx = REL_STAGES.indexOf(candidate);
    const immediateCrisis = (candidate === "hostile" || candidate === "tense") && candIdx < oldIdx;

    if (pending.target === candidate) pending.streak++;
    else { pending.target = candidate; pending.streak = 1; }

    if (!immediateCrisis && !hasMilestone && pending.streak < 2) return "";

    const nextStage = (immediateCrisis || Math.abs(candIdx - oldIdx) === 1)
      ? candidate
      : REL_STAGES[oldIdx + (candIdx > oldIdx ? 1 : -1)];

    r.stage = nextStage;
    pending.target = ""; pending.streak = 0;
    addEvent(state, `Relationship stage shifted: ${oldStage} → ${nextStage}.`);
    return `${oldStage} → ${nextStage}`;
  }

  function derivePrimaryMood(state, explicitTone = "", hesitation = "") {
    const f = state.fast, m = f.mood, tb = f.taboo, ph = f.phys;
    if (m.primary === "Afterglow" || m.primary === "Conflicted Afterglow") return m.primary;
    if (m.primary === "Rested" && !explicitTone) return m.primary;
    if (explicitTone === "hurt" || m.valence <= -45) return "Hurt";
    if (explicitTone === "hostile" || m.frustration >= 70) return "Angry";
    if (tb.guilt >= 45) return "Guilty";
    if (tb.innerConflict >= 42 || explicitTone === "conflicted") return "Conflicted";
    if (hesitation === "pulled_back" || hesitation === "strong" || explicitTone === "hesitant") return "Hesitant";
    if (explicitTone === "flustered" || (m.shyness >= 48 && (f.intimacy.arousal >= 25 || f.intimacy.desire >= 30))) return "Flustered";
    if (m.stress >= 62 || ph.tension >= 62 || explicitTone === "tense") return "Tense";
    if (ph.fatigue >= 72 || ph.energy <= 24 || explicitTone === "tired") return "Worn Out";
    if (explicitTone === "guarded" || (tb.inhibition >= 68 && m.valence < 10)) return "Guarded";
    if (explicitTone === "awkward" || m.shyness >= 52) return "Awkward";
    if (explicitTone === "apologetic") return "Apologetic";
    if (explicitTone === "playful") return "Playful";
    if (explicitTone === "warm") return "Warm";
    if (explicitTone === "relaxed") return "Relaxed";
    if (m.valence >= 35 && m.stress <= 25) return "Content";
    if (m.valence <= -15) return "Unsettled";
    return "Neutral";
  }
