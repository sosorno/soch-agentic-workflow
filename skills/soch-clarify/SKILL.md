---
name: soch-clarify
description: Distill a short discussion with the user into locked scope, expectations, and acceptance criteria before a vague phase gets planned. Use for "clarify this phase", "the goal is vague", "what exactly should this deliver", or when the cycle's clarity gate fails. ES - aclarar la fase, definir el alcance, criterios de aceptación, discutir qué se espera, precisar el objetivo.
---

# soch-clarify

A vague goal handed to the planner produces a confident plan for the wrong interpretation. This skill closes that gap: a short, structured discussion in the MAIN context (no subagent — a conversation is not delegable work), distilled into files the existing pipeline already enforces. Detect the user's language (English or Spanish) and run the whole conversation in it.

## Preconditions

Read `docs/state.md`, `docs/roadmap.md` / `docs/milestone.md`, and `docs/decisions.md`. If they don't exist, stop and point the user to `/soch-kickoff`. The target phase is the one named by the user, else `state.md`'s Next action.

## Flow

1. **Infer first.** Attempt the goal-backward sketch yourself: from the phase entry, project.md, decisions.md, and the codebase (grep, don't guess), derive candidate truths, scope boundaries, and done-criteria. Everything you can infer is NOT a question. What remains are the genuine blockers.

2. **Interview — adaptive, not a form.** ≤2 AskUserQuestion rounds, only on blockers, in priority order:
   - **Scope forks:** where ≥2 materially different interpretations exist, present them as options with their consequences — never as an open question.
   - **Expectations:** what the user pictures when this phase is "working" (the demo they'd run).
   - **Acceptance criteria:** what must be observably TRUE to call it done — phrased so a hostile verifier could check each one.
   If a question can only be answered well with research, note it, offer `soch-researcher`, and let the user decide — don't block the interview on it.
   **Structural forks get a picture offer (D-017, advisory).** When a fork is about ownership, sync/async behavior, a data model, or an integration seam, add one line before the options: *"For this fork I think two small diagrams would align us faster than prose — want them?"* / *"Para esta bifurcación creo que dos diagramas pequeños nos alinean más rápido que el texto — ¿los hago?"* Yes → spawn `soch-architect` in `align` mode with the fork stated verbatim, then resume the interview over the rendered options. No → continue with prose; don't offer again in this clarify.

3. **Distill into the existing pipeline — no new file type:**
   - Append ONE entry to `docs/decisions.md` (`D-NNN — Phase <n> clarified scope`): scope IN / scope OUT (explicit list), acceptance criteria as user-observable statements, and any choices made at forks, each with its reason. These are proto-`must_haves` — the planner refines them into the verification contract; its coverage audit already forces every decision touching the phase to trace to a task.
   - If the clarified scope materially changes what the phase delivers, update its Delivers cell in `milestone.md` (both language sections, one line each).
   - Overwrite `state.md` Next action → run the cycle on the clarified phase.

4. **Close with the contract.** Show the D-entry verbatim, then route: `/soch-cycle`.

## Rules

- **Never ask what you can infer.** Every question must name what blocks planning without it. Two rounds is the budget, not the target — zero rounds (pure inference, confirm-and-go) is a valid outcome.
- **Answers are LOCKED decisions** — same rank as kickoff interview answers; later agents may not silently override them.
- **Out-of-scope is part of the contract.** An explicit OUT list is what lets the planner refuse scope creep without re-asking (core rule 5).
- **Clarify writes shared docs** (`decisions.md`, `state.md`) — in a fleet it therefore runs serially before fan-out, never inside a cycle (D-007 single-writer).
- Cost scales with vagueness: a sharp phase never reaches this skill (the cycle's clarity gate skips silently), and a half-sharp one should cost one round.
