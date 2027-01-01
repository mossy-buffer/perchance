  const VERSION = "0.1.0";
  const FLAG = "__PERCHANCE_SCRIPT_TEMPLATE__";
  const HANDLER_KEY = "__PERCHANCE_SCRIPT_TEMPLATE_BOUND__";
  if (window[FLAG] === VERSION) return;
  window[FLAG] = VERSION;

  // Can be async — Perchance awaits MessageAdded before generating the AI reply.
  async function onMessage({ message }) {
    if (!message || message.author !== "ai") return;
    // TODO: handle message (use expectsReply: false on any injected hidden system messages)
  }

  function renderTransform({ message, reader }) {
    // Non-destructive display transform for "user" or "ai" reader.
    // Prefer this over mutating message.content for visual-only changes.
  }

  // Delegate through window so hot-reloading a new VERSION replaces logic without double-registering.
  window[HANDLER_KEY + "_onMsg"] = onMessage;
  window[HANDLER_KEY + "_render"] = renderTransform;

  function init() {
    if (typeof oc === "undefined" || window[HANDLER_KEY]) return;
    window[HANDLER_KEY] = true;
    if (oc.thread?.on) {
      oc.thread.on("MessageAdded", (e) => window[HANDLER_KEY + "_onMsg"](e));
    }
    if (Array.isArray(oc.messageRenderingPipeline)) {
      oc.messageRenderingPipeline.push((e) => window[HANDLER_KEY + "_render"](e));
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
