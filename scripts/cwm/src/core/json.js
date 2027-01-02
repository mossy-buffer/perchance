  function cleanJsonFragment(fragment) {
    let out = "", inStr = false, esc = false;
    for (let i = 0; i < fragment.length; i++) {
      const c = fragment[i];
      if (esc) { out += c; esc = false; continue; }
      if (c === "\\") { out += c; if (inStr) esc = true; continue; }
      if (c === "\"") { inStr = !inStr; out += c; continue; }
      if (!inStr && c === "+") {
        const prev = out.trimEnd().slice(-1);
        if (prev === ":" && /\d/.test(fragment[i + 1] || "")) continue;
      }
      if (!inStr && c === ",") {
        let j = i + 1;
        while (j < fragment.length && /\s/.test(fragment[j])) j++;
        if (fragment[j] === "}" || fragment[j] === "]") continue;
      }
      out += c;
    }
    return out;
  }

  function balanceAndParseJson(fragment) {
    const cleaned = cleanJsonFragment(fragment);
    let inStr = false, esc = false;
    const stack = [];
    for (let i = 0; i < cleaned.length; i++) {
      const c = cleaned[i];
      if (esc) { esc = false; continue; }
      if (c === "\\") { if (inStr) esc = true; continue; }
      if (c === "\"") { inStr = !inStr; continue; }
      if (inStr) continue;
      if (c === "{" || c === "[") stack.push(c);
      else if (c === "}" && stack[stack.length - 1] === "{") stack.pop();
      else if (c === "]" && stack[stack.length - 1] === "[") stack.pop();
    }
    if (inStr) return null;
    let closing = "";
    for (let i = stack.length - 1; i >= 0; i--) closing += stack[i] === "{" ? "}" : "]";
    try {
      const p = JSON.parse(cleaned + closing);
      return isObj(p) ? p : null;
    } catch (_) { return null; }
  }

  function extractJson(raw, salvage = false) {
    if (!raw || typeof raw !== "string") return null;
    const text = raw.trim().replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
    const start = text.indexOf("{");
    if (start === -1) return null;

    let inStr = false, esc = false, depth = 0, end = -1;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (esc) { esc = false; continue; }
      if (c === "\\") { if (inStr) esc = true; continue; }
      if (c === "\"") { inStr = !inStr; continue; }
      if (inStr) continue;
      if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) { end = i; break; }
      }
    }

    if (end > start) {
      const slice = cleanJsonFragment(text.slice(start, end + 1));
      try {
        const parsed = JSON.parse(slice);
        if (isObj(parsed)) return parsed;
      } catch (_) {
        const repaired = balanceAndParseJson(slice);
        if (repaired) return repaired;
      }
    }

    if (salvage) {
      const direct = balanceAndParseJson(text.slice(start));
      if (direct) return direct;
      let pos = text.lastIndexOf("}"), tries = 0;
      while (pos > start && tries < 10) {
        const res = balanceAndParseJson(text.slice(start, pos + 1));
        if (res) return res;
        pos = text.lastIndexOf("}", pos - 1);
        tries++;
      }
    }
    return null;
  }

  async function generateJson(instruction, salvage = false) {
    const res = await oc.generateText({ instruction, startWith: "{" });
    let raw = typeof res === "string"
      ? res
      : (res?.text || (res?.generatedText ? "{" + res.generatedText : "") || res?.output || "");
    const t = raw.trim();
    if (t && !t.startsWith("{") && !t.startsWith("```")) raw = "{" + t;
    return { raw, data: extractJson(raw, salvage) };
  }
