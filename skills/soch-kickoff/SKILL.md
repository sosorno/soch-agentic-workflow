---
name: soch-kickoff
description: Bootstrap a new coding project with milestones, product management docs, and the soch agentic workflow. Use when starting any new project, when the user says "kick off this project", "start a new project", "set up the project structure", "bootstrap this repo", "set up a project portfolio", "join the parent portfolio". ES - arrancar el proyecto, iniciar un proyecto nuevo, crear la estructura del proyecto, montar el proyecto, empezar desde cero, montar el portafolio de proyectos, unir al portafolio.
---

# soch-kickoff

Bootstrap a project so that every later session can plan, execute, and verify against durable files. Detect the user's language (English or Spanish) and run the whole conversation in it.

## Model gate (D-015) — before anything else

This skill's gates, scoring and routing run in the session itself and assume an opus-tier model (fable passes too). Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed it in THIS session, stop and ask via AskUserQuestion: continue on it, or switch — the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; opus and fable pass silently.

## Flow

1. **Look before you write.** If `docs/project.md` already exists, this is a re-kickoff: show what exists, ask whether to extend (new milestone) or re-scaffold. Never silently overwrite.

2. **Interview — adaptive, not a form.** Ask only what you can't infer from the repo. Cover, in as few questions as possible (use AskUserQuestion, ≤2 rounds):
   - What is this project and who is it for? (one sentence each)
   - What does "done enough to use" look like? (this seeds milestone M1)
   - Stack: chosen already, or should the researcher propose one?
   - Constraints and locked decisions (deadlines, integrations, things already decided)
   - Anything explicitly out of scope

3. **Scaffold from templates.** Copy the templates in this skill's `templates/` directory into the project's `docs/`, filling them from the interview:
   - `project.md` — vision, users, done-criteria, constraints
   - `roadmap.md` — milestones table; M1 derived goal-backward from "done enough to use"
   - `milestone.md` — M1 phase breakdown (2-3 phases; each phase sized to one soch-cycle)
   - `state.md` — Current focus = first phase; Next action = "/soch-cycle phase 1"
   - `decisions.md` — locked decisions from the interview, D-001 onward
   - `learnings.md` — empty, header only
   - `suggestions.md` — empty, header only (deferred improvement backlog fed by /soch-close)
   Then write/extend the project's `CLAUDE.md`: two lines pointing to `docs/state.md` (resume here) and `docs/decisions.md` (constraints live here). `portfolio.md`, `handoffs.md`, `handoff.md` and `child-ritual.md` in `templates/` are NOT copied here — they belong to step 3b (D-020). Offer once, in one line, to block secrets and force-pushes in this project; on yes, merge `"deny": ["Read(./.env)", "Read(./.env.*)", "Read(./secrets/**)", "Bash(git push --force*)", "Bash(git push -f*)", "Bash(git push * --force*)", "Bash(git push * -f*)"]` into `permissions` of `.claude/settings.json`, keeping what is there. It is a guard against slips, not a sandbox.

3b. **Portfolio (D-020) — silent unless one of these holds.**
   - **Parent** — the user says this repo coordinates other projects, or ≥2 immediate subdirectories are git repos (`*/.git`): offer in ONE line, in the user's language: *"This repo coordinates other projects — I suggest a portfolio registry and a cross-project handoff ledger (`docs/portfolio.md`, `docs/handoffs.md`); the ledger pays off from the second handoff between projects."* / *"Este repo coordina otros proyectos — sugiero un registro de portafolio y un libro de handoffs entre proyectos (`docs/portfolio.md`, `docs/handoffs.md`); el libro rinde desde el segundo handoff entre proyectos."* Yes → copy `portfolio.md` and `handoffs.md` from `templates/` into `docs/`, one registry row per project (this repo as `./`), default Inbox `docs/inbox/`. No → record `portfolio declined` as a dated Done line in `state.md`; never re-offer.
   - **Child** — an ancestor directory has `docs/handoffs.md` (the nearest wins): apply the child ritual below. Take this project's Code and Inbox from the parent's `docs/portfolio.md`; if the registry has no row for this path, show the user the row to add there — kickoff never writes the parent's files.
   A re-kickoff (step 1) may run step 3b alone when the user asks ("join the portfolio" / "unir al portafolio").

**Child ritual (D-020):** read `templates/child-ritual.md` and do what it says, its permission check included.

4. **Milestone derivation is goal-backward.** From "done enough to use", derive the truths that must hold, then group them into 2-4 milestones, each independently shippable. No milestone named "polish" or "misc" — every milestone states what a user can DO after it ships.

4b. **Architecture suggestion (D-017, advisory — never automatic).** If M1 spans ≥2 runtime boundaries (API + DB, service + worker, an external integration…), suggest in ONE line, in the user's language: *"I suggest we lock the M1 architecture before closing the plan — it becomes the baseline we verify against at milestone close."* / *"Sugiero fijar la arquitectura de M1 antes de cerrar el plan — queda como línea base para verificar al cerrar el hito."* Yes → spawn `soch-architect` in `plan` mode (it needs the archify skill; if absent it reports so and you continue). No → record `architect declined for M1` as a dated Done line in `state.md` and never re-suggest for M1. Single-boundary projects: stay silent.

5. **Close with evidence.** Show the created tree (`ls docs/`), the M1 phase list, and the exact next command (`/soch-cycle`). Log the kickoff to `decisions.md` (D-001: stack/scope choices with reasons).

## Rules

- Interview answers are LOCKED decisions — record them; later agents may not silently override them.
- Keep every generated doc short; the templates' section structure is the contract other soch agents parse. Do not invent new sections.
- Templates are bilingual (EN/ES sections) — fill BOTH sections of each.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. On an error or `(gauge unavailable …)`, print nothing.
