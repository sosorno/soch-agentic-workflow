---
name: soch-migrate
description: Migrate a GSD-scaffolded project (.planning/ structure) to the soch docs/ structure - mapped, reviewed, and reversible. Use for "migrate this project to soch", "convert from GSD", "switch this repo to the soch workflow". ES - migrar el proyecto a soch, convertir desde GSD, cambiar este repo al flujo soch, pasar de planning a docs.
---

# soch-migrate

Convert a GSD project (`.planning/`) to soch (`docs/`) — opt-in, reviewed where lossy, reversible until you delete the archive. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

soch's intended session profile is opus-tier (fable passes too): the session context itself runs this skill's gates, difficulty scoring, and routing, and the D-018 routing table assumes that judgment runs on at least opus. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Opus/fable sessions pass silently — the gate costs nothing on the intended profile.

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
3. Write `docs/`, filling BOTH EN/ES sections of the bilingual templates. Create an empty `suggestions.md`; GSD todos that are improvement ideas (rather than work items) land there instead of roadmap. Never copy soch-kickoff's D-020 templates (`portfolio.md`, `handoffs.md`, `handoff.md`) here — a parent's portfolio is set up by `/soch-kickoff` step 3b.
4. Rename `.planning/` → `.planning-archive/` (never delete). Add a line to the project's CLAUDE.md pointing at `docs/state.md`. If an ancestor directory has `docs/handoffs.md` (the nearest wins), also apply this block — the same block as soch-kickoff step 3b, kept identical (verify.js checks it); take Code and Inbox from the parent's `docs/portfolio.md`, and if the registry has no row for this path show the user the row to add there (migrate never writes the parent's files):

<!-- D-020 ritual:start -->
**Child ritual (D-020).** Write into this project's `CLAUDE.md` — under `## English` / `## Español` when the file has both sections, otherwise in the project's language — filling `{ledger}` (relative path to the parent's `docs/handoffs.md`), `{code}` and `{inbox}`:

> **Cross-project handoffs (D-020).** Ledger: `{ledger}` · this project's code: `{code}` · inbox: `{inbox}`.
> 1. **On session open**, before the Next action: list `{inbox}/H-*-to-{code}-*.md` and the ledger rows whose destination is `{code}` and whose state is not `closed`. Anything not yet registered in `docs/state.md` is read and decided (action, or a written non-action) before continuing.
> 2. **On closing a task with an effect outside this repo** (data, contracts, credentials, or configuration another project reads): emit the cross-project handoff in the same step — fill soch-kickoff's `templates/handoff.md`; soch-scribe assigns the id from the ledger, writes the file to the destination's inbox and appends the row.

> **Handoffs entre proyectos (D-020).** Libro: `{ledger}` · código de este proyecto: `{code}` · bandeja: `{inbox}`.
> 1. **Al abrir sesión**, antes del Next action: listar `{inbox}/H-*-to-{code}-*.md` y las filas del libro con destino `{code}` y estado distinto de `closed`. Lo que no esté registrado en `docs/state.md` se lee y se decide (acción, o no-acción escrita) antes de seguir.
> 2. **Al cerrar una tarea con efecto fuera del repo** (datos, contratos, credenciales o configuración que otro proyecto lee): emitir el handoff entre proyectos en el mismo paso — llenar `templates/handoff.md` de soch-kickoff; soch-scribe asigna el id desde el libro, escribe el archivo en la bandeja del destino y agrega la fila.

**Permission check (field lesson) — warn, never edit settings.** Read `permissions.additionalDirectories` from `.claude/settings.local.json`, `.claude/settings.json` and `~/.claude/settings.json`. If no entry (resolved against this project's root) equals or contains the parent directory that holds `docs/handoffs.md`, warn in ONE line, in the user's language: *"This project must read and write the parent's ledger, but no settings file lists `{parent}` in `permissions.additionalDirectories` — with `blockReadsOutsideWorkingDirectories` the harness blocks it even in bypass mode (field lesson). Add `\"additionalDirectories\": [\"{parent}\"]` under `permissions` in `.claude/settings.local.json`, or start sessions with `--add-dir {parent}`. I won't edit settings."* / *"Este proyecto debe leer y escribir el libro del padre, pero ningún settings incluye `{parent}` en `permissions.additionalDirectories` — con `blockReadsOutsideWorkingDirectories` el harness lo bloquea incluso en bypass (field lesson). Agrega `\"additionalDirectories\": [\"{parent}\"]` bajo `permissions` en `.claude/settings.local.json`, o abre las sesiones con `--add-dir {parent}`. No edito settings."* Never write a settings file.
<!-- D-020 ritual:end -->

5. Commit: `chore: migrate GSD .planning/ to soch docs/ (archive kept)`.

## Verify (the gate)

- Every milestone in old ROADMAP appears in new roadmap.md or is explicitly listed as dropped — show the diff count.
- Every pending todo/UAT item landed somewhere — list each with its destination.
- `state.md` Next action is concrete and true (cross-check against git log).
- Close with: what migrated, what's archived, and "run `/soch-progress` to confirm the project reads correctly."

Recommend keeping `.planning-archive/` until a few `/soch-cycle` runs prove the migrated state trustworthy.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
