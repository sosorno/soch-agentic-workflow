# Changelog

Semver. Every agent or skill change bumps the version. Entries stay in the language they were written in. / Semver. Cada cambio de agente o skill sube la versión. Las entradas quedan en su idioma original.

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
