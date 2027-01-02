  function getCharField(key) {
    if (typeof oc === "undefined") return "";
    // Strict precedence: thread override wins if non-empty, otherwise global oc.character
    const candidates = [oc.thread?.character?.[key], oc.character?.[key]];
    for (const c of candidates) {
      if (c === undefined || c === null) continue;
      let str = "";
      if (typeof c === "string") str = c.trim();
      else if (Array.isArray(c)) {
        str = c.map((m) => (typeof m === "string" ? m : (m?.content ? `[${String(m.author || "ai").toUpperCase()}]: ${m.content}` : ""))).filter(Boolean).join("\n").trim();
      } else if (isObj(c)) str = JSON.stringify(c);
      if (str) return str;
    }
    return "";
  }

  function isGermanActive(state = null) {
    const langPref = state?.meta?.language || "auto";
    if (langPref === "de") return true;
    if (langPref === "en") return false;
    const sample = getNonSystemMessages().slice(-4).map((m) => String(m.content || "").slice(0, 200)).join(" ");
    return /[äöüß]|\b(ich|du|und|nicht|ist|ein|eine|mit|noch|auf|für)\b/i.test(sample);
  }

  function getUserDescText() {
    try {
      const uc = typeof oc !== "undefined" ? (oc.thread?.userCharacter || oc.userCharacter) : null;
      return String(uc?.roleInstruction || uc?.description || "").trim();
    } catch (_) { return ""; }
  }

  const getCharName = () => getCharField("name") || "Character";
  const isPlaceholderUserName = (v) => /^(?:user|anon|anonymous)$/i.test(String(v || "").trim());
  const getUserName = (state = null) => {
    try {
      const custom = state?.profile?.userName ? String(state.profile.userName).trim() : "";
      if (custom && !isPlaceholderUserName(custom)) return custom;
      const saved = typeof oc !== "undefined" && oc.thread?.customData?.cwm7?.profile?.userName;
      if (saved && String(saved).trim() && !isPlaceholderUserName(saved)) return String(saved).trim();
      const candidates = typeof oc !== "undefined"
        ? [oc.thread?.userCharacter?.name, oc.character?.userCharacter?.name, oc.userCharacter?.name]
        : [];
      for (const c of candidates) {
        const s = String(c || "").trim();
        if (s && !isPlaceholderUserName(s)) return s;
      }
      const role = getCharField("roleInstruction");
      const m = role.match(/Dynamic\s+with\s+([A-ZÄÖÜ][a-zäöüß-]{1,24})\s*:/);
      if (m && m[1] && !isPlaceholderUserName(m[1])) return m[1];
      return "Du";
    } catch (_) { return "Du"; }
  };

  // Pure helper reused by both Leak-Guard mutation and oc.messageRenderingPipeline
  function stripLeakedReminderText(rawTxt) {
    if (typeof rawTxt !== "string") return rawTxt;
    let txt = rawTxt.replace(/<!--\s*CWM_START\s*-->[\s\S]*?(?:<!--\s*CWM_END\s*-->|$)/gi, "").trim();
    const leakRx = /(?:^|\n|\s{2,})(?:\[INTERNAL DIRECTOR NOTES[^\]]*\]|\[Now:\s*\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}[^\]]*\]|Outfit\s*\(current truth\):|CURRENT OUTFIT\s*\(ground truth[^)]*\):)/i;
    const m = txt.match(leakRx);
    if (m && typeof m.index === "number") {
      if (m.index >= 15) {
        txt = txt.slice(0, m.index).trim();
      } else {
        const splitIdx = txt.indexOf("\n\n", m.index + m[0].length);
        if (splitIdx !== -1 && txt.slice(splitIdx).trim().length >= 20) {
          txt = txt.slice(splitIdx).trim();
        }
      }
    }
    return txt;
  }

  // Zero-cost synchronous JS Leak-Guard: strips accidentally echoed reminder blocks from AI messages
  function stripLeakedReminderFromMsg(msgObj, state) {
    if (!msgObj || msgObj.author !== "ai" || typeof msgObj.content !== "string") return false;
    const orig = msgObj.content;
    const txt = stripLeakedReminderText(orig);
    if (txt !== orig && txt.length >= 10) {
      msgObj.content = txt;
      if (state) addEvent(state, "Leak-Guard: stripped echoed Director Notes from AI reply.", "low");
      return true;
    }
    return false;
  }

  // Perchance-native non-destructive render filter (docs: oc.messageRenderingPipeline)
  function registerLeakGuardPipeline() {
    if (typeof oc === "undefined" || !Array.isArray(oc.messageRenderingPipeline)) return;
    if (window.__CWM_V7_PIPELINE__) return;
    window.__CWM_V7_PIPELINE__ = true;
    oc.messageRenderingPipeline.push(function ({ message, reader }) {
      if (!message || typeof message.content !== "string") return;
      if (reader === "user" && message.author === "ai") {
        const cleaned = stripLeakedReminderText(message.content);
        if (cleaned.length >= 10) message.content = cleaned;
      }
    });
  }

  function getNonSystemMessages() {
    const all = (typeof oc !== "undefined" && oc.thread && Array.isArray(oc.thread.messages)) ? oc.thread.messages : [];
    return all.filter((m) => m && m.author !== "system");
  }

  function msgSigLegacy(msg, nonSysCount) {
    if (!msg) return "__init___0";
    const txt = String(msg.content || "").trim();
    let h = 0;
    const sample = `${msg.author}|${txt.length}|${txt.slice(0, 32)}|${txt.slice(-32)}`;
    for (let i = 0; i < sample.length; i++) h = ((h << 5) - h + sample.charCodeAt(i)) | 0;
    return `${(h >>> 0).toString(36)}_${nonSysCount}`;
  }

  function msgSig(msg, prevMsg = null) {
    if (!msg) return "__init___0";
    if (msg.id !== undefined && msg.id !== null && String(msg.id).trim()) {
      return `id_${String(msg.id).trim()}`;
    }
    const txt = String(msg.content || "").trim();
    const mid = txt.length > 96 ? txt.slice(Math.floor(txt.length / 2) - 16, Math.floor(txt.length / 2) + 16) : "";
    const pTxt = prevMsg ? String(prevMsg.content || "").trim() : "";
    const pSalt = prevMsg ? `${prevMsg.author}|${pTxt.length}|${pTxt.slice(-24)}` : "";
    let h = 0;
    const sample = `${msg.author}|${txt.length}|${txt.slice(0, 48)}|${mid}|${txt.slice(-48)}|${pSalt}`;
    for (let i = 0; i < sample.length; i++) h = ((h << 5) - h + sample.charCodeAt(i)) | 0;
    return `c_${(h >>> 0).toString(36)}_${txt.length}`;
  }

  function getLatestNonSysPair() {
    const all = (typeof oc !== "undefined" && oc.thread && Array.isArray(oc.thread.messages)) ? oc.thread.messages : [];
    let latest = null, prev = null;
    for (let i = all.length - 1; i >= 0; i--) {
      if (all[i] && all[i].author !== "system") {
        if (!latest) latest = all[i];
        else { prev = all[i]; break; }
      }
    }
    return { latest, prev };
  }

  function getLatestNonSysMessage() {
    return getLatestNonSysPair().latest;
  }

  function getLatestMsgSig() {
    const { latest, prev } = getLatestNonSysPair();
    return latest ? msgSig(latest, prev) : "__init___0";
  }

  function postHiddenFromAi(content) {
    try {
      if (typeof oc !== "undefined" && oc.thread && Array.isArray(oc.thread.messages)) {
        oc.thread.messages.push({ author: "system", content: String(content), hiddenFrom: ["ai"], expectsReply: false });
      }
    } catch (_) {}
  }

  function removeHiddenFromUserByPrefix(prefix) {
    try {
      if (!prefix || typeof oc === "undefined" || !oc.thread || !Array.isArray(oc.thread.messages)) return;
      for (let i = oc.thread.messages.length - 1; i >= 0; i--) {
        const msg = oc.thread.messages[i];
        if (msg?.author === "system" && Array.isArray(msg.hiddenFrom) && msg.hiddenFrom.includes("user") && String(msg.content || "").startsWith(prefix)) {
          oc.thread.messages.splice(i, 1);
        }
      }
    } catch (_) {}
  }

  function postHiddenFromUser(content, replacePrefix = "") {
    try {
      if (typeof oc === "undefined" || !oc.thread || !Array.isArray(oc.thread.messages)) return;
      if (replacePrefix) removeHiddenFromUserByPrefix(replacePrefix);
      oc.thread.messages.push({ author: "system", content: String(content), hiddenFrom: ["user"], expectsReply: false });
    } catch (_) {}
  }

  function syncShortcutButtons(state, choices) {
    try {
      if (typeof oc === "undefined" || !oc.thread) return;
      const cur = Array.isArray(oc.thread.shortcutButtons) ? oc.thread.shortcutButtons : [];
      // Keep any non-CWM user shortcuts intact across refreshes
      const userButtons = cur.filter((b) => b && !b.__cwmChoice);
      const list = Array.isArray(choices)
        ? choices
          .map((c) => {
            if (typeof c === "string") return { label: c.trim(), msg: c.trim() };
            if (c && typeof c === "object") {
              const lbl = String(c.label || c.name || c.text || "").trim();
              const msg = String(c.message || c.msg || lbl).trim();
              return { label: lbl, msg };
            }
            return null;
          })
          .filter((c) => c && c.label && c.msg)
          .slice(0, 4)
        : [];
      const dynamicButtons = list.map((c) => ({
        name: `▸ ${c.label.slice(0, 26)}`,
        message: c.msg.slice(0, 180),
        insertionType: "replace",
        autoSend: false,
        clearAfterSend: true,
        __cwmChoice: true
      }));
      const next = [...userButtons, ...dynamicButtons];
      if (JSON.stringify(cur) !== JSON.stringify(next)) {
        oc.thread.shortcutButtons = next;
      }
    } catch (_) {}
  }
