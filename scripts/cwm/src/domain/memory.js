  const MEMORY_STOPWORDS = new Set([
    "the", "and", "for", "that", "this", "with", "from", "have", "has", "had", "was", "were",
    "are", "not", "but", "you", "your", "her", "his", "she", "him", "they", "them", "our",
    "what", "when", "where", "who", "how", "why", "into", "out", "about", "just", "very",
    "good", "hey", "hello", "morning", "afternoon", "evening", "night", "today", "tomorrow",
    "der", "die", "das", "den", "dem", "des", "und", "oder", "aber", "ein", "eine", "einen",
    "einem", "einer", "ich", "mich", "mir", "dich", "dir", "wir", "uns", "ihr", "sie", "ist",
    "sind", "war", "nicht", "auch", "noch", "nur", "mit", "von", "für", "auf", "aus", "bei",
    "nach", "über", "unter", "wie", "was", "wer", "wenn", "weil", "dass", "mal", "schon",
    "hallo", "guten", "morgen", "abend", "nacht", "heute"
  ]);

  function tokenizeMemoryText(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9äöüß\s]+/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !MEMORY_STOPWORDS.has(t));
  }

  function addMemoryArchiveEntry(state, text, tags = [], importance = 2) {
    if (!state?.memory) return false;
    if (!Array.isArray(state.memory.archive)) state.memory.archive = [];
    const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 200);
    if (clean.length < 8) return false;

    const lower = clean.toLowerCase();
    const newTokens = new Set(tokenizeMemoryText(clean));
    for (const ex of state.memory.archive) {
      if (!ex?.text) continue;
      if (String(ex.text).toLowerCase() === lower) {
        ex.importance = Math.max(Number(ex.importance) || 1, Number(importance) || 1);
        ex.turn = state.meta?.turnCounter || ex.turn || 0;
        return false;
      }
      if (newTokens.size >= 3) {
        const exTokens = tokenizeMemoryText(ex.text);
        if (exTokens.length >= 3) {
          let overlap = 0;
          for (const tk of exTokens) if (newTokens.has(tk)) overlap++;
          const union = newTokens.size + exTokens.length - overlap;
          if (union > 0 && (overlap / union) >= 0.82) return false;
        }
      }
    }

    const cleanTags = (Array.isArray(tags) ? tags : [])
      .map((t) => String(t || "").trim().toLowerCase().slice(0, 24))
      .filter(Boolean)
      .slice(0, 5);

    state.memory.archive.push({
      id: uid("mem"),
      time: formatTime(state.world?.time),
      turn: state.meta?.turnCounter || 0,
      text: clean,
      tags: cleanTags,
      importance: Math.max(1, Math.min(3, Math.round(Number(importance) || 2)))
    });

    // Evict lowest-importance oldest entry when capped
    while (state.memory.archive.length > MAX_ARCHIVE_ENTRIES) {
      let dropIdx = 0;
      let dropScore = Infinity;
      for (let i = 0; i < state.memory.archive.length; i++) {
        const e = state.memory.archive[i];
        const s = (Number(e.importance) || 1) * 100000 + (Number(e.turn) || i);
        if (s < dropScore) { dropScore = s; dropIdx = i; }
      }
      state.memory.archive.splice(dropIdx, 1);
    }
    return true;
  }

  function retrieveRelevantMemories(state, queryText, maxResults = 3) {
    const archive = state?.memory?.archive;
    if (!Array.isArray(archive) || !archive.length) return [];
    const ignoreNames = new Set([getCharName(), getUserName(state)].map((n) => String(n || "").toLowerCase()));
    const qTokens = Array.from(new Set(tokenizeMemoryText(queryText))).filter((t) => !ignoreNames.has(t));
    if (!qTokens.length) return [];

    const docs = archive.map((entry) => {
      const tokens = tokenizeMemoryText(`${entry.text || ""} ${(entry.tags || []).join(" ")}`);
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
      return { entry, tf, len: tokens.length || 1 };
    });

    const N = docs.length;
    const avgLen = docs.reduce((acc, d) => acc + d.len, 0) / N;
    const df = new Map();
    for (const q of qTokens) {
      let count = 0;
      for (const d of docs) if (d.tf.has(q)) count++;
      df.set(q, count);
    }

    const k1 = 1.2, b = 0.75;
    const scored = [];
    for (const d of docs) {
      let score = 0;
      let matchedTerms = 0;
      for (const q of qTokens) {
        const f = d.tf.get(q) || 0;
        if (!f) continue;
        matchedTerms++;
        const nq = df.get(q) || 0;
        const idf = Math.log(1 + (N - nq + 0.5) / (nq + 0.5));
        const norm = f * (k1 + 1) / (f + k1 * (1 - b + b * (d.len / avgLen)));
        score += idf * norm;
      }
      if (!matchedTerms) continue;
      score += (Number(d.entry.importance) || 1) * 0.15;
      // Avoid noisy single-word false positives on larger archives, while allowing hits when N < 5
      const minThreshold = matchedTerms >= 2 ? 0.9 : (N < 5 ? 0.25 : 1.45);
      if (score >= minThreshold) scored.push({ entry: d.entry, score });
    }

    return scored
      .sort((a, b) => (b.score - a.score) || ((b.entry.turn || 0) - (a.entry.turn || 0)))
      .slice(0, maxResults)
      .map((x) => x.entry);
  }

  function formatMemoryLorebookText(state) {
    const ch = getCharName();
    const lines = [];
    const pushUnique = (s) => {
      const clean = String(s || "").replace(/\s+/g, " ").trim();
      if (clean && !lines.some((l) => l.toLowerCase() === clean.toLowerCase())) lines.push(clean);
    };
    (state.slow?.traits || []).forEach((t) => pushUnique(`${ch} trait: ${t}.`));
    (state.slow?.habits || []).forEach((h) => pushUnique(`${ch} habit: ${h}.`));
    (state.slow?.learnedPrefs || []).forEach((p) => pushUnique(`${ch} learned preference: ${p}.`));
    (state.slow?.milestones || []).forEach((m) => pushUnique(`${m}`));
    (state.memory?.archive || []).forEach((e) => pushUnique(e?.text));
    return lines.join("\n\n");
  }
