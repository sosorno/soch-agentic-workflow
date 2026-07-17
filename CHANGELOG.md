# Changelog

Semver. Every agent or skill change bumps the version. Entries stay in the language they were written in. / Semver. Cada cambio de agente o skill sube la versión. Las entradas quedan en su idioma original.

## [0.4.0] — 2026-07-17

The self-improvement release: projects customize soch locally and proven value flows back to the core through an evaluation gate.

### Added
- **docs/suggestions.md** (project + core) — deferred improvement backlog: retro/close APPEND entries, progress surfaces max 2 fragments, forge consumes them when there's slack. Never interrupts active work.
- **soch-harvest** — distills a proven project-local improvement into a `[candidate]` issue on the core repo, self-scored against the promotion criteria (simple + universal; value on workflow / cost / quality / context-awareness). Falls back to `docs/harvest-outbox/` when gh is unavailable.
- **soch-curate** — the internal evaluation system, run in the core repo: rubric scoring with evidence, veto checks (harness-native? duplicate? weakens a core contract?), ACCEPT/ITERATE/REJECT verdicts. Core says no by default; the maintainer decides on every ACCEPT. Delivers the internal half of milestone M2.
- **.github/ISSUE_TEMPLATE/candidate.md** + `candidate` label — the structured shape soch-curate consumes.

### Changed
- **soch-retro** — new Suggest step: repeated friction becomes an S-NNN backlog entry; criteria-meeting entries get a harvest offer.
- **soch-close** — check 5 now also captures half-formed improvement fragments into suggestions.md.
- **soch-progress** — report gains a deferred Suggestions section (max 2, explicitly not part of Next).
- **soch-forge** — treats the suggestions backlog as its work queue; marks entries forged.
- **soch-kickoff / soch-migrate** — scaffold suggestions.md; GSD improvement-idea todos migrate there.

## [0.3.0] — 2026-07-17

### Added
- **soch-migrate** — reviewed, reversible migration from GSD `.planning/` to soch `docs/` (decisions extraction requires approval; archive kept).
- **soch-debug** — file-as-brain debug sessions (`docs/debug/`), inquiry-first hypothesis falsification, mandatory 5-field reasoning gate before any fix, knowledge loop into learnings.md.
- **soch-fleet** — N parallel cycles under one orchestrator: parallel planning, deterministic independence computation (`files_modified` disjointness + roadmap deps), worktree-isolated cycles, Rule-4 escalation, cross-phase integration gate, single-scribe rule.
- **Profile** (`quality`/`budget`) in project.md — routes orchestration to fable or opus; verifiers never downgraded below fable.

### Changed
- **soch-cycle** — Act stage now runs wave-based: tasks with disjoint `files_modified` execute as parallel fresh executors; overlapping tasks serialize; simultaneous Rule-4 stops presented together.
- **soch-planner** — `files_modified` per task is now exhaustive and mandatory (wave-scheduler input).
- **soch-kickoff** — sets the model profile at interview (defaults to quality).

## [0.2.0] — 2026-07-16

### Added
- **soch-progress** — situational command: milestone progress report + cheap integrity cross-check (state vs git vs roadmap) + routing to the exact next command. Distilled from gsd-progress.
- **soch-close** — preventive 6-check session close-out (state accuracy, mid-flight work, deferred scope, operational steps, learnings, roadmap truthfulness) with CLEAN/FIXED/OPEN verdicts. Distilled from the maintainer's custom gsd-close-session; the preventive counterpart to soch-progress's detective pass.

## [0.1.0] — 2026-07-16

Initial release. Distilled from an audit of the 33-agent GSD system down to a minimal core (see `docs/decisions.md` D-002).

### Added
- 7 core agents with declared model tiers: soch-orchestrator (fable/high), soch-planner (fable), soch-code-verifier (fable), soch-executor (opus), soch-researcher (opus), soch-scribe (sonnet), soch-mapper (haiku)
- 4 skills: soch-kickoff (project bootstrap with milestones), soch-cycle (plan→act→verify→document loop), soch-forge (meta-skill that generates skills/agents/loops), soch-retro (learning loop)
- Bilingual-by-construction convention (docs/language.md): single-file EN/ES docs, bilingual trigger descriptions
- Dual distribution: npx installer (bin/install.js, soch- namespace, --project/--uninstall/--dry-run) + Claude Code plugin packaging
- Structural verification script (scripts/verify.js, wired as npm test)
- Project templates for kickoff: project, roadmap, milestone, state, decisions, learnings
