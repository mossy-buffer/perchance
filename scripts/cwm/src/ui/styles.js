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
      :root{color-scheme:dark;}
      html,body{margin:0;padding:0;background:#0b0f14;color:#e6edf3;color-scheme:dark;-webkit-tap-highlight-color:transparent;}
      #cwm-root{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px;line-height:1.45;background:#0b0f14;min-height:100vh;padding-bottom:calc(74px + env(safe-area-inset-bottom,0px));}
      #cwm-root *{box-sizing:border-box;}
      @keyframes cwm-spin{to{transform:rotate(360deg);}}
      .cwm-spinner{width:15px;height:15px;border:2.5px solid #2d333b;border-top-color:#58a6ff;border-radius:50%;animation:cwm-spin .75s linear infinite;flex-shrink:0;}
      .cwm-hdr{position:sticky;top:0;z-index:20;background:rgba(19,25,34,0.96);backdrop-filter:blur(8px);border-bottom:1px solid #242d3a;padding:8px 58px 8px 12px;display:flex;flex-direction:column;gap:6px;}
      .cwm-hdr-top{display:flex;align-items:center;justify-content:space-between;gap:6px;}
      .cwm-hdr-id{display:flex;align-items:baseline;gap:6px;min-width:0;overflow:hidden;}
      .cwm-hdr-sub{font-size:11px;color:#8b949e;white-space:nowrap;}
      .cwm-hdr-acts{display:flex;align-items:center;gap:5px;flex-shrink:0;}
      .cwm-icon-btn{min-width:34px;height:34px;padding:0;border-radius:9px;border:1px solid #2e3948;background:#1c2430;color:#e6edf3;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}
      .cwm-icon-btn svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;}
      .cwm-icon-btn:disabled{opacity:.38;cursor:not-allowed;}
      .cwm-icon-btn.pri{background:#2374f2;border-color:#448aff;color:#fff;}
      .cwm-bnav{position:fixed;bottom:0;left:0;right:0;z-index:30;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;background:rgba(15,20,28,0.98);backdrop-filter:blur(12px);border-top:1px solid #26303d;padding:5px 6px calc(6px + env(safe-area-inset-bottom,0px));}
      .cwm-tab{appearance:none;border:0;background:transparent;color:#8b949e;font-size:10.5px;font-weight:600;min-height:48px;padding:4px 2px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-radius:10px;transition:color .12s,background .12s;}
      .cwm-tab svg{width:20px;height:20px;display:block;}
      .cwm-tab.active{color:#6cb6ff;background:rgba(88,166,255,0.14);}
      .cwm-busy{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:8px;background:rgba(210,153,34,0.16);border:1px solid #d29922;color:#f2cc60;font-size:12px;font-weight:600;}
      .cwm-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
      .cwm-title{font-size:16px;font-weight:700;color:#f0f6fc;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .cwm-chip{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:#1c2430;border:1px solid #2c3643;color:#c9d1d9;font-size:11px;white-space:nowrap;}
      .cwm-chip-btn{cursor:pointer;font-weight:600;min-height:30px;}
      .cwm-chip-on{background:rgba(63,185,80,0.18);border-color:rgba(63,185,80,0.55);color:#7ee787;}
      .cwm-chip-off{background:rgba(248,81,73,0.14);border-color:rgba(248,81,73,0.5);color:#ffa198;}
      .cwm-chip-stage{background:rgba(163,113,247,0.18);border-color:rgba(163,113,247,0.55);color:#d2a8ff;font-weight:600;}
      .cwm-chip-mood{background:rgba(88,166,255,0.16);border-color:rgba(88,166,255,0.5);color:#79c0ff;font-weight:600;}
      .cwm-chip-love{color:#7ee787;border-color:rgba(63,185,80,0.55);background:rgba(63,185,80,0.16);}
      .cwm-chip-limit{color:#ffa198;border-color:rgba(248,81,73,0.55);background:rgba(248,81,73,0.16);}
      .cwm-main{padding:9px 11px;display:flex;flex-direction:column;gap:8px;}
      .cwm-grid{display:grid;grid-template-columns:1fr;gap:6px;}
      .cwm-grid.c2{grid-template-columns:repeat(2,minmax(0,1fr));}
      .cwm-grid.c3{grid-template-columns:repeat(3,minmax(0,1fr));}
      .cwm-grid.c4{grid-template-columns:repeat(4,minmax(0,1fr));}
      .cwm-grp-lbl{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#7d8590;font-weight:700;padding:2px 2px 0;}
      .cwm-btn{min-height:40px;padding:6px 10px;border-radius:9px;border:1px solid #2c3643;background:#1c2430;color:#e6edf3;font-size:13px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:normal;text-align:center;line-height:1.2;}
      .cwm-btn:disabled{opacity:.48;cursor:not-allowed;}
      .cwm-btn-p{background:#2374f2;border-color:#448aff;color:#fff;}
      .cwm-btn-d{background:rgba(248,81,73,0.12);border-color:rgba(248,81,73,0.45);color:#ffa198;}
      .cwm-btn-sm{min-height:36px;font-size:12px;padding:5px 8px;}
      .cwm-btn-on{background:rgba(63,185,80,0.15);border-color:rgba(63,185,80,0.45);color:#7ee787;}
      .cwm-sec{border:1px solid #26303d;border-radius:10px;background:#131922;overflow:hidden;}
      .cwm-sec-hdr{width:100%;min-height:44px;padding:0 12px;border:0;background:#131922;color:#f0f6fc;font-size:13.5px;font-weight:600;cursor:pointer;display:flex;justify-content:space-between;align-items:center;}
      .cwm-sec-body{padding:12px;border-top:1px solid #1e2631;display:flex;flex-direction:column;gap:10px;}
      .cwm-tile{background:#131922;border:1px solid #222c3a;border-radius:8px;padding:6px 8px;display:flex;flex-direction:column;gap:4px;}
      .cwm-tile-top{display:flex;align-items:baseline;justify-content:space-between;gap:3px;}
      .cwm-lbl{font-size:9.5px;text-transform:uppercase;letter-spacing:.03em;color:#8b949e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .cwm-val{font-size:13px;font-weight:700;color:#f0f6fc;white-space:nowrap;}
      .cwm-dl{font-size:10px;font-weight:700;padding:0 3px;border-radius:3px;margin-left:2px;}
      .cwm-dl.pos{color:#3fb950;background:rgba(63,185,80,0.14);}
      .cwm-dl.neg{color:#f85149;background:rgba(248,81,73,0.14);}
      .cwm-bar{height:4px;background:#242f3e;border-radius:999px;overflow:hidden;}
      .cwm-bar>span{display:block;height:100%;background:#58a6ff;border-radius:999px;}
      .cwm-bar.ok>span{background:#3fb950;}
      .cwm-bar.love>span{background:#f778ba;}
      .cwm-bar.warn>span{background:#d29922;}
      .cwm-bar.bad>span{background:#f85149;}
      .cwm-bar.purp>span{background:#a371f7;}
      .cwm-seg{display:grid;gap:4px;background:#0d1218;border:1px solid #222c3a;border-radius:10px;padding:3px;}
      .cwm-seg.s3{grid-template-columns:repeat(3,minmax(0,1fr));}
      .cwm-seg.s4{grid-template-columns:repeat(4,minmax(0,1fr));}
      .cwm-seg-btn{appearance:none;border:0;background:transparent;color:#8b949e;font-size:12px;font-weight:600;min-height:34px;border-radius:7px;padding:4px 6px;cursor:pointer;transition:background .12s,color .12s;white-space:nowrap;}
      .cwm-seg-btn.active{background:#2374f2;color:#fff;}
      .cwm-pill-row{display:flex;flex-wrap:wrap;gap:5px;}
      .cwm-item-chip{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:999px;background:#1c2430;border:1px solid #2c3643;color:#e6edf3;font-size:11.5px;font-weight:500;}
      .cwm-item-chip.uw{background:rgba(247,120,186,0.1);border-color:rgba(247,120,186,0.35);color:#f9b4d4;}
      .cwm-item-chip.off{opacity:.48;text-decoration:line-through;}
      .cwm-wd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;}
      .cwm-wd-list{display:flex;flex-direction:column;gap:8px;}
      .cwm-wd-card{background:#131922;border:1px solid #222c3a;border-radius:11px;padding:10px 11px;display:flex;flex-direction:column;gap:7px;min-width:0;}
      .cwm-wd-card.uw{border-color:rgba(247,120,186,0.3);}
      .cwm-wd-card.worn{border-color:#448aff;background:rgba(35,116,242,0.08);}
      .cwm-swatch-bar{display:flex;height:5px;border-radius:999px;overflow:hidden;gap:2px;background:#1d2530;}
      .cwm-swatch-bar>span{flex:1;display:block;border-radius:999px;}
      .cwm-swatch-dot{width:9px;height:9px;border-radius:999px;flex-shrink:0;border:1px solid rgba(255,255,255,0.22);display:inline-block;}
      .cwm-wd-top{display:flex;align-items:flex-start;justify-content:space-between;gap:6px;}
      .cwm-wd-name{font-size:13.5px;font-weight:700;color:#f0f6fc;line-height:1.25;}
      .cwm-wd-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:#8b949e;}
      .cwm-dot{width:7px;height:7px;border-radius:999px;flex-shrink:0;background:#8b949e;}
      .cwm-dot.modest{background:#58a6ff;}
      .cwm-dot.casual{background:#3fb950;}
      .cwm-dot.fitted{background:#d29922;}
      .cwm-dot.bold{background:#f778ba;}
      .cwm-dot.revealing{background:#f85149;}
      .cwm-wd-items{font-size:11px;color:#9eaab8;line-height:1.3;flex:1;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
      .cwm-wd-item-list{display:flex;flex-direction:column;gap:4px;}
      .cwm-wd-item-row{display:flex;align-items:center;gap:7px;font-size:12px;color:#dbe2ea;background:#0d1218;border:1px solid #1e2631;border-radius:7px;padding:4px 8px;line-height:1.3;}
      .cwm-wd-acts{display:flex;gap:5px;align-items:center;margin-top:2px;}
      .cwm-wd-acts .cwm-btn-sm{min-height:34px;padding:4px 10px;font-size:12px;}
      .cwm-wd-icon{min-width:34px;height:34px;padding:0;border-radius:8px;border:1px solid #2c3643;background:#1c2430;color:#c9d1d9;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}
      .cwm-wd-icon.d{background:rgba(248,81,73,0.1);border-color:rgba(248,81,73,0.4);color:#ffa198;}
      .cwm-wd-icon svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;}
      .cwm-menu-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;}
      .cwm-menu-tile{appearance:none;border:1px solid #222c3a;background:#131922;color:#c9d1d9;border-radius:10px;padding:8px 6px;min-height:54px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11px;font-weight:600;}
      .cwm-menu-tile.active{border-color:#448aff;background:rgba(35,116,242,0.14);color:#f0f6fc;}
      .cwm-menu-tile svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;}
      .cwm-card{background:#131922;border:1px solid #222b36;border-radius:10px;padding:11px 12px;display:flex;flex-direction:column;gap:8px;}
      .cwm-card-sub{background:#0d1218;border:1px solid #1e2631;border-radius:8px;padding:9px 10px;display:flex;flex-direction:column;gap:6px;}
      .cwm-in,.cwm-sel,.cwm-ta{width:100%;min-height:40px;background:#0d1218;border:1px solid #2c3643;color:#f0f6fc;border-radius:8px;padding:7px 10px;font-size:14px;font-family:inherit;}
      .cwm-ta{min-height:72px;resize:vertical;}
      .cwm-rng{width:100%;height:26px;accent-color:#58a6ff;}
      .cwm-muted{color:#8b949e;font-size:12px;}
      .cwm-kv{display:grid;grid-template-columns:64px minmax(0,1fr);gap:4px 8px;font-size:12.5px;align-items:start;}
      .cwm-kv>span:first-child{color:#8b949e;font-weight:600;}
      .cwm-pre{margin:0;font-size:11px;white-space:pre-wrap;word-break:break-word;background:#0d1218;border:1px solid #1e2631;padding:8px;border-radius:6px;color:#c9d1d9;}
      .cwm-img-frame{width:100%;border-radius:9px;display:block;border:1px solid #222b36;background:#0d1218;}
      .cwm-img-empty{border:1px dashed #2c3643;border-radius:9px;padding:28px 14px;text-align:center;color:#8b949e;font-size:12.5px;}
      .cwm-modal-bg{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.74);display:flex;align-items:center;justify-content:center;padding:12px;}
      .cwm-modal{width:100%;max-width:460px;max-height:90vh;overflow-y:auto;background:#131922;border:1px solid #388bfd;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;}
      .cwm-toast-fixed{position:fixed;bottom:calc(68px + env(safe-area-inset-bottom,0px));left:12px;right:12px;z-index:10000;padding:10px 14px;border-radius:9px;font-size:13px;font-weight:600;background:#1f2937;border:1px solid #388bfd;color:#cae8ff;box-shadow:0 6px 20px rgba(0,0,0,0.45);}
      .cwm-toast-fixed.error{background:#3b1416;border-color:#f85149;color:#ffdcd7;}
      .cwm-toast-fixed.success{background:#122d1a;border-color:#3fb950;color:#aff5b4;}
    `;
    document.head.appendChild(s);
  }
