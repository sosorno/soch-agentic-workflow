---
name: soch-migrate
description: Migrate a GSD-scaffolded project (.planning/ structure) to the soch docs/ structure - mapped, reviewed, and reversible. Use for "migrate this project to soch", "convert from GSD", "switch this repo to the soch workflow". ES - migrar el proyecto a soch, convertir desde GSD, cambiar este repo al flujo soch, pasar de planning a docs.
---

# soch-migrate

Convert a GSD project (`.planning/`) to soch (`docs/`) — opt-in, reviewed where lossy, reversible until you delete the archive. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

This skill's gates, scoring and routing run in the session itself and assume an opus-tier model (fable passes too). Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed it in THIS session, stop and ask via AskUserQuestion: continue on it, or switch — the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; opus and fable pass silently.

## Preconditions

- `.planning/` must exist; otherwise there's nothing to migrate — point to `/soch-kickoff`.
- If `docs/project.md` already exists, stop and ask: this project looks already migrated or soch-native.
- Uncommitted changes → have the user commit or stash first; migration must be a clean, revertable commit.

## Mapping

| From (.planning/) | To (docs/) | Mode |
|---|---|---|
| `PROJECT.md` | `project.md` | automatic (vision, users, done-criteria, constraints) |
| `ROADMAP.md` + milestone files | `roadmap.md` + `milestone.md` | automatic; convert phases to user-capability milestones |
| `STATE.md` | `state.md` | automatic; `stopped_at`/continuity → Current focus + concrete Next action |
| decisions in CONTEXT.md, discussion logs, config | `decisions.md` | **REVIEWED** — extract locked decisions as D-001…; show the list for approval before writing. A lost locked decision is the worst migration failure. |
| `*-UI-SPEC.md` phase files | `ui-contract.md` | automatic; newest spec's tokens become `## System`, per-phase copy/states become phase sections; conflicts between specs listed in the report |
| UAT-correction history inside specs or contracts (adenda files, "correcciones" sections) | `ui-amendments.md` | automatic; becomes retroactive `AM-NNN` entries, values consolidated into `ui-contract.md` with `(AM-NNN)` markers (D-012); originals archived |
| `todos/pending/`, unresolved UAT items | `roadmap.md` or state.md Next action | automatic, listed in the report |
| phase PLAN/SUMMARY history, debug sessions | **archived, not migrated** | history lives in git + archive |

## Process

1. Read `.planning/` fully. Build the mapped content in memory.
2. Present the decisions extraction (the reviewed step) — wait for approval. Everything else, show as a summary table.
3. Write `docs/`, filling BOTH EN/ES sections of the bilingual templates. Create an empty `suggestions.md`; GSD todos that are improvement ideas (rather than work items) land there instead of roadmap. Never copy soch-kickoff's D-020 templates (`portfolio.md`, `handoffs.md`, `handoff.md`, `child-ritual.md`) here — a parent's portfolio is set up by `/soch-kickoff` step 3b.
4. Rename `.planning/` → `.planning-archive/` (never delete). Add a line to the project's CLAUDE.md pointing at `docs/state.md`. If an ancestor directory has `docs/handoffs.md` (the nearest wins), also apply the child ritual below; take Code and Inbox from the parent's `docs/portfolio.md`, and if the registry has no row for this path show the user the row to add there (migrate never writes the parent's files):

**Child ritual (D-020):** read soch-kickoff's `templates/child-ritual.md` (`../soch-kickoff/` from this skill's folder) and do what it says, its permission check included.

5. Commit: `chore: migrate GSD .planning/ to soch docs/ (archive kept)`.

## Verify (the gate)

- Every milestone in old ROADMAP appears in new roadmap.md or is explicitly listed as dropped — show the diff count.
- Every pending todo/UAT item landed somewhere — list each with its destination.
- `state.md` Next action is concrete and true (cross-check against git log).
- Close with: what migrated, what's archived, and "run `/soch-progress` to confirm the project reads correctly."

Recommend keeping `.planning-archive/` until a few `/soch-cycle` runs prove the migrated state trustworthy.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. On an error or `(gauge unavailable …)`, print nothing.
