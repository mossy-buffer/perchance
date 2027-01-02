# Work Contract & Definition of Done

Standards for planning, implementing, auditing, and shipping changes cleanly.

## 1. Trace Before Editing
- Read the affected code paths **before** modifying anything: entry points, callers, event listeners, timers, async pipelines, and state writers.
- Identify the root cause and all equivalent trigger paths so fixes are applied consistently rather than patching only the first visible symptom.
- Check whether existing state, lifecycle flags, or UI flows impose preconditions on the change.

## 2. Explicit Precedence (No Silent Guessing)
- Maintain a strict precedence order: **explicit user input > persisted state > source/config text > safe empty default**.
- Never fabricate domain data or silently overwrite an explicit user choice with heuristics, defaults, or AI-generated output.
- When data is missing and genuinely requires a decision, leave it explicitly unset or collect it through an intentional user flow.

## 3. Full Lifecycle & Trigger Coverage
Whenever adding or changing a gate, flag, state field, or workflow, verify **every** path that can read, write, or trigger it:
- Initial load / startup
- Manual user actions (primary, secondary, skip/cancel, re-run)
- Reactive event listeners
- Background timers, watchdogs, and queues
- Async completion callbacks and error/retry paths
- Persistence, schema defaults, and migration of older saved state

## 4. Non-Destructive UI & Async Behavior
- Async or background tasks must never discard active user input, focus, scroll position, or open interactive views (such as forms or modals).
- Defer non-urgent re-renders while an interaction is active and flush them cleanly once it completes or closes.
- Ensure long-running or automatic initialization never blocks or races against a required user setup step.

## 5. Self-Audit Before Done
Before committing or presenting work as complete, explicitly check:
- **Duplicate paths:** Does any other listener, timer, or helper bypass a new guard or precondition?
- **Conflicting writers:** Could another function overwrite a field that is supposed to be user-controlled?
- **Migration safety:** Do existing saved states continue to work without unexpected resets or interruptions?
- **Adjacent flows:** Could the change stall a skip, retry, cancel, or manual override path?

## 6. Verification & Honest Reporting
- Match verification depth to the change: run syntax/build checks **plus** targeted behavioral checks covering both the happy path and the edge/regression cases.
- String-presence checks alone do not prove runtime behavior; execute the actual logic whenever practical.
- Report clearly what was verified, what changed, and any remaining limitations or untested paths. If a check uncovers a flaw, fix it before declaring the task done.
