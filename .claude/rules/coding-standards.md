# Coding Standards

Language- and feature-agnostic engineering standards for clean, maintainable code.

## 1. Scope & Minimalism
- Make surgical, minimal changes that directly solve the task.
- Keep existing public contracts, comments, and unrelated behavior intact unless a change requires updating them.
- Avoid speculative abstractions, dead code, and unused helpers or styles.

## 2. Clear Contracts & Single Responsibility
- Give each function a clear purpose, explicit parameters, and predictable return values.
- When callers require different side-effect or precedence rules (e.g., preserving vs. overwriting a value), pass an explicit parameter/option rather than hiding implicit behavior.
- Separate state/domain logic, orchestration/IO, and UI rendering so side effects remain easy to trace.

## 3. Safe Defaults & Error Boundaries
- Prefer explicit empty/unset values over invented placeholder defaults that could be mistaken for real data.
- Validate external, persisted, and LLM-generated data at the boundary before merging into application state.
- Guard optional host APIs and handle failures gracefully without corrupting state or leaving locks/busy indicators stuck (`try`/`finally`).

## 4. Idempotency & Determinism
- Initialization, sync, event handling, and migrations must be safe to run more than once without duplicating entries, clobbering user data, or introducing loops.
- Deduplicate or lock in-flight work where concurrent events or timers can trigger the same operation.
- Use explicit ordering whenever stage transitions, fallbacks, or array priorities affect behavior.

## 5. Maintainable UI & UX
- Use clear, unambiguous labels in the UI language; avoid unnecessary abbreviations.
- Every visual indicator (icon, badge, tag, bar) must communicate real, immediately understandable meaning—avoid decorative noise.
- Favor sensible automatic behavior over extra configuration toggles unless the user genuinely needs a choice.
- Show essential details directly where users act on them instead of hiding them behind extra edit dialogs.

## 6. Verification Baseline
- Always run the project build and syntax check after edits.
- Test edge cases (empty state, existing state, repeated calls, concurrent/interrupted flows) before committing.
- Keep commit messages concise and descriptive, scoped to a single coherent change.
