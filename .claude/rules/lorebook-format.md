# Perchance Lorebook & Persona Format Rules

## Lorebook (`.txt`)
- Plain text file hosted via `perchance.org/upload` (or CORS-enabled raw URL) and linked under Character Editor → Advanced → `Lorebook URLs`.
- Separate every entry with **one blank line**.
- Each entry MUST be **short and completely self-contained** (usually 1 sentence).
- **Never rely on pronouns or order:** use full names (e.g. `"Mia hates horror movies because..."`, NOT `"She hates them."`).
- Keep static world facts, locations, NPC bios, backstory, routines, and fixed preferences in `lorebook.txt` — not in `roleInstruction`.
- Remember: updating a hosted lorebook URL requires `/lore` → hidden options → reload inside existing threads.

## Character `roleInstruction` & Reminder
- Target **250–450 words** (ideally under 500 words so chat memory stays sharp; up to ~1000 only if truly needed).
- Focus on: core personality, relationship dynamic, speaking style + short example dialogue, and key boundaries.
- **Avoid undocumented `{{user}}` macros** in native Perchance instructions/reminders; use the explicit `<User Name>` or `the user`.
- **Advanced instruction messages** (`[AI]:`, `[USER]:`, `[SYSTEM]:` inside `roleInstruction`) are **never summarized away**, unlike `Initial Messages` which are treated as normal chat messages.
- Format optional `Initial Messages` using documented text properties (`hiddenFrom=`, `name=`): `[AI]: ...`, `[USER]: ...`, `[SYSTEM; hiddenFrom=ai]: ...`, `[SYSTEM; name=Bob, hiddenFrom=ai]: ...`. (Use `expectsReply: false` on JS message objects in `oc.thread.messages`, not in text syntax.)
- Native static reminders should stay **under 100 words** (prefer `[AI]: (OOC: ...)` or `[AI]: (Thought: ...)` so the AI doesn't reply to them). Dynamic CWM state reminders are intentionally larger up to `REMINDER_WORD_CAP`.
- Put appearance/wardrobe/body notes concisely if CWM bootstraps from them.
