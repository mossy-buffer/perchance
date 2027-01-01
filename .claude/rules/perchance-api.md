# Perchance AI Character Chat API Rules

Use only documented `oc.*` APIs from `https://perchance.org/ai-character-chat-docs`.

## Core Objects & Scope
- `oc.character` — **global** character settings. Writing `oc.character.reminderMessage` or `roleInstruction` affects **ALL threads** immediately.
- `oc.thread.character` — **thread-specific** overrides (`name`, `avatar`, `reminderMessage`, `roleInstruction`). Always prefer this for live per-chat state.
- `oc.thread.customData` — persistent **per-thread** storage (right place for runtime state).
- `oc.character.customData.PUBLIC` — shared inside character share links; plain `oc.character.customData` is not.
- `oc.thread.userCharacter` / `oc.thread.systemCharacter` — thread-specific overrides; `oc.userCharacter` is read-only.

## Messages & Events
- Message fields: `author` (`"user" | "ai" | "system"`), `content`, `name`, `hiddenFrom` (`["user"]` / `["ai"]`), `expectsReply` (`false` prevents auto-reply), `customData`, `wrapperStyle`, `avatar`, `instruction`, `scene` (`{ background: { url, filter }, music: { url, volume } }`).
- Always set `expectsReply: false` on injected hidden system messages.
- Events on `oc.thread.on(...)`:
  - `MessageAdded` (`{ message }`) — runs for **both** user and AI messages; `async` handlers are `await`ed **before** the AI replies.
  - `MessageEdited` (`{ message }`), `MessageInserted` (`{ message }`), `MessageDeleted` (`{ message, originalIndex }`).
  - `StreamingMessage` (`{ chunks }`).
- Use `oc.messageRenderingPipeline.push(({ message, reader }) => ...)` for non-destructive per-reader (`"user" | "ai"`) rendering/filtering.

## Character & Thread Extras
- `oc.character.imagePromptPrefix`, `imagePromptSuffix` (`(negativePrompt:::...)` **overrides** the default negative prompt), `imagePromptTriggers` (`trigger phrase: description` per line).
- `oc.character.shortcutButtons` (defaults for new threads) / `oc.thread.shortcutButtons` (current thread): array of `{ autoSend, insertionType: "replace"|"prepend"|"append", message, name, clearAfterSend }`.
- `oc.thread.messageWrapperStyle` — thread-wide CSS for message bubbles (unless overridden by `message.wrapperStyle`). Use CSS `light-dark(a, b)` for dark/light mode support.
- `oc.character.stopSequences` (string array) and `oc.character.streamingResponse` (`true`/`false`).

## Generation APIs & Gotchas
- `await oc.generateText({ instruction, startWith, stopSequences })` returns `{ text, generatedText }` (handle string fallback too).
- `await oc.textToImage({ prompt, negativePrompt, resolution })` returns `{ dataUrl }`. Supported resolutions: `512x768`, `512x512`, `768x512`.
- Custom code executes inside a sandboxed `<script type="module">` iframe: inline DOM handlers (`onclick="..."`) require `window.fnName = ...`; prefer delegated `addEventListener`.
- No native `alert()` / `confirm()` / `prompt()` — use custom in-iframe modals/toasts.
- Perchance has **no write API** for built-in `/lore` or `/mem` entries.
