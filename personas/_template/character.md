# Persona: <Character Name>

> Copy `personas/_template/` to `personas/<slug>/` to create a new character.
> Keep `roleInstruction` under ~500 words; put detailed world/NPC/backstory facts into `lorebook.txt`.

## Basic Settings
- **Name:** `<Character Name>`
- **Avatar URL:** ``
- **Reply length limit:** `1-2 paragraphs`
- **Image Prompt Prefix:** ``
- **Image Prompt Suffix:** `(negativePrompt:::blurry, low quality, deformed)` *(note: `(negativePrompt:::...)` overrides Perchance's default negative prompt instead of appending)*
- **Image Prompt Triggers:** *(optional, one per line: `trigger phrase: visual description`)*
- **Lorebook URLs:** *(host `lorebook.txt` via `perchance.org/upload`; reload existing threads via `/lore` → hidden options → reload)*
- **Message Style (CSS):** *(optional; use `light-dark(lightVal, darkVal)` for dark/light mode support)*
- **Shortcut Buttons:** *(optional; e.g. `/ai <instruction>` or `/image`)*

## roleInstruction (paste into Character Editor)
*(Note: Unlike `Initial Messages`, `roleInstruction` — including multi-author `[AI]:` / `[USER]:` / `[SYSTEM]:` blocks — is never summarized away.)*
```text
<Character Name> is a <age/role/background>.

Appearance: <concise face, hair, eyes, skin, height, build>.
Wardrobe / Style: <preferred staples, colors, cuts, dislikes/never wears>.

Personality & Voice: <3-5 grounded traits, flaws, boundaries, pacing>.
Dynamic with <User Name>: <starting relationship baseline & personal space>.

Example dialogue:
"<User Name>..." <short action + line showing tone & voice>
```

## Reminder (optional base note; keep <100 words without CWM)
```text
[AI]: (OOC: Stay grounded, move the scene forward, never act for <User Name>.)
```

## Initial Messages *(summarized as the chat grows)*
```text
[SYSTEM; hiddenFrom=ai]: Optional user note or tips.

[AI]: <Opening message setting time, location, outfit, and scene focus.>
```
