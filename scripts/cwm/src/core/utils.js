  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const deepClone = (o) => JSON.parse(JSON.stringify(o));
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const clamp = (n, min = 0, max = 100) => { const x = Number(n); return Number.isFinite(x) ? Math.max(min, Math.min(max, Math.round(x))) : min; };
  const uid = (p = "id") => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const pad2 = (n) => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, "0");
  const formatDate = (t) => t ? `${t.year}-${pad2(t.month)}-${pad2(t.day)}` : "2026-10-31";
  const formatClock = (t) => t ? `${pad2(t.hour)}:${pad2(t.minute)}` : "19:30";
  const formatTime = (t) => `${formatDate(t)} ${formatClock(t)}`;
  const escapeHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const countWords = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;

  function deepMerge(target, defaults) {
    const out = isObj(target) ? deepClone(target) : {};
    for (const k of Object.keys(defaults)) {
      const d = defaults[k], c = out[k];
      if (Array.isArray(d)) out[k] = Array.isArray(c) ? c : deepClone(d);
      else if (isObj(d)) out[k] = deepMerge(isObj(c) ? c : {}, d);
      else if (c === undefined || c === null) out[k] = d;
    }
    return out;
  }

  function smartFind(list, key, getName = (x) => x.name) {
    if (!Array.isArray(list) || !key) return null;
    const q = String(key).toLowerCase().trim();
    if (!q) return null;
    const exact = list.find((x) => String(getName(x) || "").toLowerCase().trim() === q);
    if (exact) return exact;
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wb = new RegExp(`\\b${esc}\\b`, "i");
    const wordHit = list.find((x) => wb.test(String(getName(x) || "")));
    if (wordHit) return wordHit;
    if (q.length < 3) return null;
    return list.find((x) => {
      const nm = String(getName(x) || "").toLowerCase();
      return nm.length >= 3 && (nm.includes(q) || q.includes(nm));
    }) || null;
  }

  function addUniqueCapped(arr, text, max = MAX_SLOW_LIST) {
    const clean = String(text || "").trim().slice(0, 120);
    if (!clean || arr.some((x) => String(x).toLowerCase() === clean.toLowerCase())) return;
    arr.push(clean);
    if (arr.length > max) arr.splice(0, arr.length - max);
  }

  function setPath(obj, path, val) {
    const keys = path.split("."); let c = obj;
    for (let i = 0; i < keys.length - 1; i++) { if (!isObj(c[keys[i]])) c[keys[i]] = {}; c = c[keys[i]]; }
    c[keys[keys.length - 1]] = val;
  }
