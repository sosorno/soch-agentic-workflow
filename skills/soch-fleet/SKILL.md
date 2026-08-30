---
name: soch-fleet
description: Run multiple independent milestone phases as parallel plan-act-verify cycles under one orchestrator, with an integration gate at the end. Use for "run the whole milestone", "parallelize these phases", "fleet the remaining work". ES - correr todo el hito, paralelizar las fases, ejecutar varias fases a la vez, lanzar la flota.
---

# soch-fleet

One orchestrator, N parallel cycles — a whole milestone instead of one phase. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

soch assumes a fable-tier session: agents that omit `model` (planner, orchestrator, code-verifier) INHERIT the session model, so a weaker session model silently downgrades exactly the agents that must be strongest. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT fable- or opus-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Fable/opus sessions pass silently — the gate costs nothing on the intended profile.

## When NOT to fleet

Fewer than 2 genuinely independent phases → this is `/soch-cycle` with extra cost (~15x tokens buys nothing without independent threads). Check first; say so and route there.

## Profile (read from docs/project.md, default `quality`)

| Profile | Orchestrator/planners | Executors | Verifiers |
|---|---|---|---|
| `quality` | fable | opus | fable |
| `budget` | opus | opus | **fable — never downgraded** |

Pass the model override on each Agent spawn. The verifier tier is not profile-reachable: a verifier weaker than the fleet it checks rubber-stamps.

## The run

1. **Gates first, serially.** *Clarity:* sketch each candidate phase goal-backward; any phase failing the plan-readiness tests (see soch-cycle's clarity gate) gets `/soch-clarify` with the user BEFORE fan-out — clarify is interactive and writes shared docs (`decisions.md`), so per the single-scribe rule it never runs inside a cycle. *UI:* if any candidate phase is frontend (judge by deliverable — screens, pages, components) and `docs/ui-contract.md` doesn't cover it, run ONE `soch-ui-researcher` covering all such phases before fan-out. The contract is a shared doc: per the single-scribe rule, nothing inside a cycle may write it. Same for `docs/ui-amendments.md` (D-012): UI feedback consolidation — AM entry + in-place contract update — runs in the orchestrating context between waves, never inside a cycle.
2. **Plan all candidates in parallel.** One `soch-planner` per pending phase, spawned in a single message — planners are read-only, N of them cannot conflict. Each plan lands in `docs/plans/phase-<n>.md` with per-task `files_modified`.
3. **Compute independence — deterministic, not judged.** Phase A ∥ Phase B iff (a) roadmap declares no dependency between them AND (b) the union of their `files_modified` sets is disjoint. Overlap or dependency → later wave. Present the schedule (wave 1: phases X,Y; wave 2: phase Z) before executing.
4. **Fan out cycles, isolated.** Per phase in the wave: executors (wave logic from soch-cycle applies within each) then that phase's own `soch-code-verifier` — with `docs/ui-contract.md` for frontend phases. Executors run with worktree isolation so even a wrong footprint declaration can't corrupt a sibling cycle; merge only after that phase's verifier passes.
5. **Rule-4 escalation.** Cycles never checkpoint the user directly. Architectural stops route to YOU (the orchestrating context); collect simultaneous Rule-4s, check whether they interact, and present ONE coherent decision.
6. **Integration gate.** After all cycles merge, spawn one final `soch-code-verifier` with the milestone's cross-phase must-haves: do the phases work TOGETHER — an E2E flow that crosses the seams, contracts between the pieces honored. Per-cycle verifiers cannot see this by construction. FAIL here → fix task to a fresh executor, re-verify integration only.
   **Drift suggestion (D-017, advisory):** when the integration verdict is PASS and `docs/architecture/M<n>.planned.architecture.json` exists, say in ONE line: *"Before marking M<n> done, I suggest comparing as-built vs planned architecture — unexplained drift goes to retro."* / *"Antes de marcar M<n> como hecho, sugiero comparar la arquitectura construida contra la planeada — el desvío sin explicación va a la retro."* Yes → spawn `soch-architect` in `verify` mode; its drift list goes into the scribe's fold (intentional items: confirm the cited D-entry; unexplained items: a `learnings.md` line and, if they break a must-have, a fix task before close). No baseline → stay silent.
7. **Single scribe, last.** Parallel cycles NEVER write `docs/state.md`, `roadmap.md`, or `learnings.md` — each returns a structured report (phase, commits, verifier verdict + evidence, deviations, deferred items). Exactly one `soch-scribe` folds all reports into the shared docs at the end. This rule is absolute: shared-state corruption poisons every future session.

## Reporting

Close with: schedule as executed, per-phase verifier verdicts (their evidence, not executor claims), integration verdict, total deviations, and the exact next command. If Claude Code's Workflow tool is available and the user has opted in (ultracode), you may use it as the pipelining harness for steps 1-6 — it removes barriers between phases; the contract above stays identical.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
