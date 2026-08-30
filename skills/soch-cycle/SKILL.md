---
name: soch-cycle
description: Run one plan-act-verify-document cycle on the current milestone phase using the soch agents. Use when the user says "run the next phase", "work the plan", "continue the milestone", "execute the cycle". ES - correr la siguiente fase, trabajar el plan, continuar el hito, ejecutar el ciclo, avanzar el proyecto.
---

# soch-cycle

One milestone phase, end to end: plan → act → verify → document. Fresh context per stage — state travels through files, not the conversation. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

soch assumes a fable-tier session: agents that omit `model` (planner, orchestrator, code-verifier) INHERIT the session model, so a weaker session model silently downgrades exactly the agents that must be strongest. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT fable- or opus-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Fable/opus sessions pass silently — the gate costs nothing on the intended profile.

## Preconditions

Read `docs/state.md` and `docs/roadmap.md`. If they don't exist, stop and point the user to `/soch-kickoff`. The phase to run is `state.md`'s Next action unless the user names one.

## The loop

1. **Plan.** Spawn `soch-planner` with: the phase goal, `docs/project.md`, `docs/decisions.md`, and (if present) `docs/codebase-map.md` and `docs/ui-contract.md`. In an unfamiliar or fresh repo, spawn `soch-mapper` first.
   **Clarity gate (before everything):** attempt a goal-backward sketch of the phase from its entry + decisions.md. Run `/soch-clarify` (interactive, main context) instead of planning if ANY of these fail: you can't derive 2-3 user-observable truths without guessing; ≥2 materially different scope interpretations exist; a hostile verifier reading only the phase text wouldn't know what to check; the phase rests on a load-bearing choice (data model, UX flow, integration) that decisions.md doesn't cover. A sharp phase skips this gate silently — it costs nothing when the phase is already plan-ready. The planner may also bounce a phase back here; two bounces on the same phase → checkpoint the user directly.
   **Architecture suggestion (D-017, advisory — never automatic):** if the clarity sketch surfaces a load-bearing structural choice, or `docs/architecture/M<n>.planned.architecture.json` exists and this phase's deliverable crosses one of its boundaries (new service/worker, new external integration, a seam between two components), say in ONE line: *"This phase touches the seam between X and Y — I suggest reviewing it against the planned architecture before we plan."* / *"Esta fase toca la costura entre X y Y — sugiero revisarla contra la arquitectura planeada antes de planificar."* Yes → spawn `soch-architect` (`align` for the seam, or `plan` if no baseline exists yet) and hand its output to the planner alongside `decisions.md`. No → note `architect declined for M<n>` in state.md's Done and stay silent for the rest of the milestone. Single-module phases and UI-only phases never trigger this — the anti-signals in `soch-architect` apply.
   **UI gate:** before the planner, judge whether the phase delivers anything a user sees — screens, pages, components, forms, dashboards. Keywords are hints, not the test: judge by the deliverable, not the wording. If it does and `docs/ui-contract.md` is missing or lacks a section for this phase, spawn `soch-ui-researcher` first; the contract then feeds the planner at the same rank as `decisions.md`. Skipping the gate on a frontend phase requires the user's explicit say-so, noted in state.md.
   The plan lands in `docs/planning.md` with goal-backward `must_haves` and 2-3 bounded tasks.
2. **Act — in waves.** Compute waves from the plan's per-task `files_modified`: tasks whose file sets are disjoint form a wave and run as PARALLEL fresh `soch-executor` spawns (single message, multiple Agent calls); tasks that overlap any file serialize into the next wave. **Effort routing (D-011):** score each task 0-2 on steps, ambiguity, blast radius, and retry cost; a task scoring ≥5 spawns `soch-executor-deep` (high effort) instead of `soch-executor` — same contract, more thinking. Each executor gets only: its task, done-when criteria, relevant decisions, its file list, and — for frontend tasks — its phase's `ui-contract.md` sections. When in doubt about overlap (shared config, generated files, lockfiles), serialize — a lost minute beats a silent conflict. Executors apply deviation rules autonomously and STOP on Rule 4 (architectural change) — surface those to the user immediately; two Rule-4 stops from one wave get presented together, since they may interact.
3. **Verify — the gate.** Spawn `soch-code-verifier` with the plan's `must_haves` — plus `docs/ui-contract.md` for frontend phases, so UI must-haves verify against the contract's declared values, not taste. It did not do the work; it tries to disprove it up the four-level ladder (exists → substantive → wired → data flows).
   - **FAIL:** re-delegate the blockers to a fresh executor with the verifier's evidence. Two consecutive FAILs on the same blocker → stop and checkpoint the user with both reports.
   - **PASS:** proceed.
4. **Document.** Spawn `soch-scribe`: mark the phase in `roadmap.md`, append Done entries and set the next concrete action in `state.md`, log any Rule-1/2/3 deviations worth remembering into `learnings.md`.

## Rules

- **Verification is not skippable**, even for "trivial" phases — the executor's own report never closes a phase.
- **UI feedback never edits the contract directly (D-012).** When the user's review of a frontend phase produces visual or copy corrections, route them as an amendment: one `AM-NNN` entry appended to `docs/ui-amendments.md` plus same-act consolidation of the new values into `docs/ui-contract.md` (marked `(AM-NNN)`) — `soch-scribe` for value swaps, `soch-ui-researcher` for `## System` or structural changes — then re-delegate the implementation to a fresh executor against the consolidated contract. The contract stays current-truth-only; history lives in the log.
- One phase per invocation. If the plan reveals the phase is too big (>3 tasks), have the planner split it and update `roadmap.md` before executing anything.
- Surface the verifier's evidence (not the executor's claims) in your closing summary, plus the exact next command.
- Orchestration overhead is real: if the phase is a single bounded task in a known codebase, you may run executor + verifier only, skipping the planner — note the shortcut in state.md.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
