# CWM Development Conventions

- Edit **only** modules under `scripts/cwm/src/`; never edit `scripts/cwm/dist/cwm.js` directly.
- Rebuild and verify with `node scripts/cwm/build.js` after every change.
- **Zero external dependencies**, no `import`/`export` inside `src/` (files are concatenated in one IIFE in `scripts/cwm/build.js`).
- **Single Concern:** keep helpers/domain logic in `core/` or `domain/`, LLM/reminder pipelines in `engine/`, DOM/events in `ui/`.
- **Backwards compatibility:** keep `oc.thread.customData.cwm7` safe for older saves — add defaults in `SCHEMA_DEFAULTS`, sanitize in `getState()`, and infer missing values where possible.
- **Context budget:** keep idle `buildReminder()` compact (~150 words) and respect `REMINDER_WORD_CAP`; emit optional blocks (`Session`, `Wardrobe`, `Intimacy`, `Recall`) only when active/relevant.
- **Bilingual (DE/EN):** regex heuristics for chat/clothing/drying must support German inflected/separable terms alongside English.
- Bump `VERSION` in `scripts/cwm/src/config.js` and the header banner in `scripts/cwm/build.js` for releases so Perchance hot-reloads cleanly.
