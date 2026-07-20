# Changelog

Semver. Every agent or skill change bumps the version. Entries stay in the language they were written in. / Semver. Cada cambio de agente o skill sube la versión. Las entradas quedan en su idioma original.

## [0.5.0] — 2026-07-20

The UI contract release: frontend phases lock their visual decisions before planning — GSD's ui-phase machinery distilled into one agent and a gate (D-009).

### Added
- **soch-ui-researcher** (8th core agent, opus) — writes `docs/ui-contract.md`: codebase-first design-system detection, then a prescriptive `## System` section (spacing ×4, 3-4 type sizes / 2 weights, 60/30/10 color with explicit accent reserved-for list) and APPEND-only per-phase sections (screens, focal point, loading/empty/error states, copy). Self-audits before writing (GSD's 6 checker dimensions folded into the agent); third-party UI code is source-viewed before entering the contract.

### Changed
- **soch-cycle** — Plan stage gains the UI gate: frontend phases (judged by deliverable, keywords as hints) require a covering `docs/ui-contract.md` before the planner runs; executors receive their phase's contract sections; the verifier receives the contract for UI must-haves.
- **soch-fleet** — UI gate runs serially before parallel planning: one researcher covers all frontend candidates; the contract is a shared doc and is never written from inside a cycle (D-007 single-writer).
- **soch-planner** — contract values rank like locked decisions; UI `must_haves` derive from them; a contract-less frontend phase bounces back to the orchestrator instead of getting invented design.
- **soch-executor** — the contract is the visual source of truth; needing to change it is Rule 4.
- **soch-code-verifier** — UI must-haves verify against contract values, not taste; drift on the locked contract is a BLOCKER.
- **soch-migrate** — GSD `*-UI-SPEC.md` files fold into `docs/ui-contract.md` (newest tokens → System, per-phase copy/states kept, conflicts reported).
- Roadmap M3 narrows to the retroactive UI audit suite (the contract half now lives in core).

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
