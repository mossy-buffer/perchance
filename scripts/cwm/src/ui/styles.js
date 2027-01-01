  function postDeltaCardToChat(timeStr, deltas, timeAdded, stageChange = "") {
    const entries = Object.entries(deltas);
    if (!entries.length && !stageChange) return;
    const pill = (bg, bd, col, txt) => `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${bg};border:1px solid ${bd};color:${col};margin:2px 4px 2px 0;">${txt}</span>`;
    const pills = [];
    if (timeAdded > 0) pills.push(pill("rgba(56,139,253,0.14)", "rgba(56,139,253,0.45)", "#79c0ff", `+${timeAdded}m`));
    if (stageChange) pills.push(pill("rgba(163,113,247,0.16)", "rgba(163,113,247,0.5)", "#d2a8ff", escapeHtml(stageChange)));
    for (const [k, v] of entries) {
      const rawKey = k.split(".").pop();
      const txt = `${escapeHtml(rawKey)} ${v > 0 ? "+" : ""}${v}`;
      if (rawKey === "shyness") {
        pills.push(pill("rgba(139,148,158,0.16)", "rgba(139,148,158,0.45)", "#c9d1d9", txt));
      } else {
        const isGood = NEGATIVE_STATS.has(rawKey) ? v < 0 : v > 0;
        pills.push(isGood
          ? pill("rgba(63,185,80,0.14)", "rgba(63,185,80,0.45)", "#3fb950", txt)
          : pill("rgba(248,81,73,0.14)", "rgba(248,81,73,0.45)", "#f85149", txt));
      }
    }
    postHiddenFromAi(`<div style="background:#161b22;border:1px solid #30363d;border-radius:10px;padding:8px 10px;margin:4px 0;font-family:system-ui,-apple-system,sans-serif;"><div style="font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:#8b949e;margin-bottom:4px;">State Shift · ${escapeHtml(timeStr)}</div><div style="display:flex;flex-wrap:wrap;align-items:center;">${pills.join("")}</div></div>`);
  }

  function renderToastOnly() {
    let slot = document.getElementById("cwm-toast-slot");
    if (!slot) { slot = document.createElement("div"); slot.id = "cwm-toast-slot"; (document.body || document.documentElement).appendChild(slot); }
    slot.innerHTML = RUNTIME.toast ? `<div class="cwm-toast-fixed ${RUNTIME.toast.type}">${escapeHtml(RUNTIME.toast.msg)}</div>` : "";
  }

  function showToast(msg, type = "info", ms = 3800) {
    RUNTIME.toast = { msg: String(msg), type };
    if (RUNTIME.toastTimer) clearTimeout(RUNTIME.toastTimer);
    if (ms > 0) RUNTIME.toastTimer = setTimeout(() => { RUNTIME.toast = null; renderToastOnly(); }, ms);
    renderToastOnly();
  }

  function injectStyles() {
    if (document.getElementById("cwm7-styles")) return;
    const s = document.createElement("style");
    s.id = "cwm7-styles";
    s.textContent = `
      html,body{margin:0;padding:0;background:#0d1117;color:#e6edf3;}
      #cwm-root{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.45;background:#0d1117;min-height:100vh;padding-bottom:84px;}
      #cwm-root *{box-sizing:border-box;}
      @keyframes cwm-spin{to{transform:rotate(360deg);}}
      .cwm-spinner{width:15px;height:15px;border:2.5px solid #30363d;border-top-color:#388bfd;border-radius:50%;animation:cwm-spin .75s linear infinite;}
      .cwm-hdr{position:sticky;top:0;z-index:20;background:#161b22;border-bottom:1px solid #30363d;padding:12px 14px;display:flex;flex-direction:column;gap:8px;}
      .cwm-busy{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:8px;background:rgba(210,153,34,0.16);border:1px solid #d29922;color:#f2cc60;font-size:12px;font-weight:600;}
      .cwm-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
      .cwm-title{font-size:16px;font-weight:700;color:#f0f6fc;}
      .cwm-chip{display:inline-flex;padding:2px 8px;border-radius:999px;background:#21262d;border:1px solid #30363d;color:#c9d1d9;font-size:11.5px;white-space:nowrap;}
      .cwm-chip-btn{cursor:pointer;font-weight:600;}
      .cwm-chip-on{background:rgba(63,185,80,0.15);border-color:rgba(63,185,80,0.5);color:#7ee787;}
      .cwm-chip-off{background:rgba(248,81,73,0.12);border-color:rgba(248,81,73,0.45);color:#ffa198;}
      .cwm-chip-stage{background:rgba(163,113,247,0.16);border-color:rgba(163,113,247,0.5);color:#d2a8ff;font-weight:600;}
      .cwm-chip-love{color:#7ee787;border-color:rgba(63,185,80,0.5);background:rgba(63,185,80,0.14);}
      .cwm-chip-limit{color:#ffa198;border-color:rgba(248,81,73,0.5);background:rgba(248,81,73,0.14);}
      .cwm-main{padding:12px 14px;display:flex;flex-direction:column;gap:10px;}
      .cwm-grid{display:grid;grid-template-columns:1fr;gap:8px;}
      .cwm-grid.c2{grid-template-columns:repeat(2,minmax(0,1fr));}
      .cwm-grid.c3{grid-template-columns:repeat(3,minmax(0,1fr));}
      .cwm-btn{min-height:38px;padding:6px 8px;border-radius:8px;border:1px solid #30363d;background:#21262d;color:#e6edf3;font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:normal;text-align:center;line-height:1.2;}
      .cwm-btn:disabled{opacity:.5;cursor:not-allowed;}
      .cwm-btn-p{background:#1f6feb;border-color:#388bfd;color:#fff;}
      .cwm-btn-d{background:rgba(248,81,73,0.12);border-color:rgba(248,81,73,0.45);color:#ffa198;}
      .cwm-btn-sm{min-height:32px;font-size:11.5px;padding:4px 8px;}
      .cwm-sec{border:1px solid #30363d;border-radius:10px;background:#161b22;overflow:hidden;}
      .cwm-sec-hdr{width:100%;min-height:44px;padding:0 14px;border:0;background:#161b22;color:#f0f6fc;font-size:13.5px;font-weight:600;cursor:pointer;display:flex;justify-content:space-between;align-items:center;}
      .cwm-sec-body{padding:12px;border-top:1px solid #21262d;display:flex;flex-direction:column;gap:10px;}
      .cwm-tile{background:#0d1117;border:1px solid #21262d;border-radius:8px;padding:8px 10px;}
      .cwm-lbl{font-size:10.5px;text-transform:uppercase;letter-spacing:.04em;color:#8b949e;}
      .cwm-val{font-size:16px;font-weight:700;color:#f0f6fc;}
      .cwm-dl{font-size:11px;font-weight:700;padding:1px 5px;border-radius:4px;margin-left:5px;}
      .cwm-dl.pos{color:#3fb950;background:rgba(63,185,80,0.14);}
      .cwm-dl.neg{color:#f85149;background:rgba(248,81,73,0.14);}
      .cwm-bar{height:4px;background:#21262d;border-radius:999px;margin-top:4px;overflow:hidden;}
      .cwm-bar>span{display:block;height:100%;background:#388bfd;}
      .cwm-card{background:#0d1117;border:1px solid #21262d;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:6px;}
      .cwm-in,.cwm-sel,.cwm-ta{width:100%;min-height:38px;background:#0d1117;border:1px solid #30363d;color:#f0f6fc;border-radius:7px;padding:6px 10px;font-size:13px;font-family:inherit;}
      .cwm-ta{min-height:68px;resize:vertical;}
      .cwm-rng{width:100%;accent-color:#388bfd;}
      .cwm-muted{color:#8b949e;font-size:12px;}
      .cwm-pre{margin:0;font-size:11px;white-space:pre-wrap;word-break:break-word;background:#0d1117;border:1px solid #21262d;padding:8px;border-radius:6px;color:#c9d1d9;}
      .cwm-modal-bg{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.72);display:flex;align-items:center;justify-content:center;padding:14px;}
      .cwm-modal{width:100%;max-width:460px;max-height:90vh;overflow-y:auto;background:#161b22;border:1px solid #388bfd;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;}
      .cwm-toast-fixed{position:fixed;bottom:14px;left:14px;right:14px;z-index:10000;padding:10px 14px;border-radius:8px;font-size:13px;font-weight:600;background:#1f2937;border:1px solid #388bfd;color:#cae8ff;}
      .cwm-toast-fixed.error{background:#3b1416;border-color:#f85149;color:#ffdcd7;}
      .cwm-toast-fixed.success{background:#122d1a;border-color:#3fb950;color:#aff5b4;}
    `;
    document.head.appendChild(s);
  }
