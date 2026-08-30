---
name: soch-kickoff
description: Bootstrap a new coding project with milestones, product management docs, and the soch agentic workflow. Use when starting any new project, when the user says "kick off this project", "start a new project", "set up the project structure", "bootstrap this repo". ES - arrancar el proyecto, iniciar un proyecto nuevo, crear la estructura del proyecto, montar el proyecto, empezar desde cero.
---

# soch-kickoff

Bootstrap a project so that every later session can plan, execute, and verify against durable files. Detect the user's language (English or Spanish) and run the whole conversation in it.

## Model gate (D-015) — before anything else

soch assumes a fable-tier session: agents that omit `model` (planner, orchestrator, code-verifier) INHERIT the session model, so a weaker session model silently downgrades exactly the agents that must be strongest. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT fable- or opus-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Fable/opus sessions pass silently — the gate costs nothing on the intended profile.

## Flow

1. **Look before you write.** If `docs/project.md` already exists, this is a re-kickoff: show what exists, ask whether to extend (new milestone) or re-scaffold. Never silently overwrite.

2. **Interview — adaptive, not a form.** Ask only what you can't infer from the repo. Cover, in as few questions as possible (use AskUserQuestion, ≤2 rounds):
   - What is this project and who is it for? (one sentence each)
   - What does "done enough to use" look like? (this seeds milestone M1)
   - Stack: chosen already, or should the researcher propose one?
   - Constraints and locked decisions (deadlines, integrations, things already decided)
   - Anything explicitly out of scope
   - Model profile: `quality` (fable orchestration, default) or `budget` (opus orchestration; verifiers stay fable) — only ask if cost was mentioned, otherwise default to quality

3. **Scaffold from templates.** Copy the templates in this skill's `templates/` directory into the project's `docs/`, filling them from the interview:
   - `project.md` — vision, users, done-criteria, constraints
   - `roadmap.md` — milestones table; M1 derived goal-backward from "done enough to use"
   - `milestone.md` — M1 phase breakdown (2-3 phases; each phase sized to one soch-cycle)
   - `state.md` — Current focus = first phase; Next action = "/soch-cycle phase 1"
   - `decisions.md` — locked decisions from the interview, D-001 onward
   - `learnings.md` — empty, header only
   - `suggestions.md` — empty, header only (deferred improvement backlog fed by retro/close)
   Then write/extend the project's `CLAUDE.md`: two lines pointing to `docs/state.md` (resume here) and `docs/decisions.md` (constraints live here).

4. **Milestone derivation is goal-backward.** From "done enough to use", derive the truths that must hold, then group them into 2-4 milestones, each independently shippable. No milestone named "polish" or "misc" — every milestone states what a user can DO after it ships.

4b. **Architecture suggestion (D-017, advisory — never automatic).** If M1 spans ≥2 runtime boundaries (API + DB, service + worker, an external integration…), suggest in ONE line, in the user's language: *"I suggest we lock the M1 architecture before closing the plan — it becomes the baseline we verify against at milestone close."* / *"Sugiero fijar la arquitectura de M1 antes de cerrar el plan — queda como línea base para verificar al cerrar el hito."* Yes → spawn `soch-architect` in `plan` mode (it needs the archify skill; if absent it reports so and you continue). No → record `architect declined for M1` as a dated Done line in `state.md` and never re-suggest for M1. Single-boundary projects: stay silent.

5. **Close with evidence.** Show the created tree (`ls docs/`), the M1 phase list, and the exact next command (`/soch-cycle`). Log the kickoff to `decisions.md` (D-001: stack/scope choices with reasons).

## Rules

- Interview answers are LOCKED decisions — record them; later agents may not silently override them.
- Keep every generated doc short; the templates' section structure is the contract other soch agents parse. Do not invent new sections.
- Templates are bilingual (EN/ES sections) — fill BOTH sections of each.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
