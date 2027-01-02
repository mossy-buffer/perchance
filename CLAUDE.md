# Perchance AI Character Chat Workspace

Modular repository for Perchance AI Character Chat scripts, personas, lorebooks, and rules.

## Build & Verify
```bash
node scripts/cwm/build.js   # -> scripts/cwm/dist/cwm.js + node --check
```
Never edit `scripts/cwm/dist/cwm.js` directly — always edit under `scripts/cwm/src/` and rebuild.

## Layout
- `.claude/rules/` — focused rules loaded on demand:
  - `work-contract.md` — trace-first workflow, precedence, lifecycle coverage, self-audit, verification
  - `coding-standards.md` — minimal scope, clear contracts, safe defaults, idempotency, UI/UX standards
  - `perchance-api.md` — documented `oc.*` API, events, pipeline, gotchas
  - `cwm-conventions.md` — zero-deps, Single Concern, backwards compatibility, context budget
  - `lorebook-format.md` — self-contained lorebook & `roleInstruction` rules
- `scripts/cwm/` — Character & World Manager (`v7.16.0`): `build.js`, `src/` (19 modules), `dist/cwm.js`
  - `src/config.js`, `src/core/` (`utils`, `perchance`, `state`, `json`)
  - `src/domain/` (`clothing`, `time`, `psychology`, `memory`)
  - `src/engine/` (`reminder`, `fact-engine`, `analyzer`, `bootstrap`, `wardrobe-gen`, `image`)
  - `src/ui/` (`styles`, `modals`, `render`, `events`)
- `personas/_template/` — copy to `personas/<slug>/` for new characters (`character.md`, `lorebook.txt`)
- `templates/script/` — copy to `scripts/<slug>/` for new Perchance custom scripts

## Key Rules
- Zero external dependencies, no native dialogs (`alert`/`confirm`/`prompt`).
- Always use `oc.thread.character.reminderMessage` for thread state and `expectsReply: false` on hidden system messages.
- Keep `oc.thread.customData.cwm7` backwards-compatible.
