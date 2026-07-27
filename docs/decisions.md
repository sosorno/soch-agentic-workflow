# Decision Log / Registro de Decisiones

Lightweight ADR format: date, decision, reason, alternatives considered. Entries stay in the language they were written in. / Formato ADR ligero: fecha, decisión, razón, alternativas. Las entradas quedan en su idioma original.

---

## D-001 — Model tiers per agent (2026-07-16)

**Decision:** orchestrator + planner + code-verifier on `fable`; executor + researcher on `opus`; scribe on `sonnet`; mapper on `haiku`.
**Reason:** Anthropic's guidance — Fable for ambiguous/long-horizon work and critical verification, Opus for background research and execution, Sonnet/Haiku for mechanical tasks. Verification runs on the strongest model because a verifier weaker than the executor rubber-stamps.
**Alternatives:** all-fable (cost-prohibitive on mechanical tasks); executor on fable (unneeded — tasks arrive well-bounded from the planner).

## D-002 — 7 core agents, distilled from GSD's 33 (2026-07-16)

**Decision:** Collapse the audited GSD roster into orchestrator, planner, executor, researcher, code-verifier, mapper, scribe. Drop code-reviewer/fixer (harness `/code-review` covers it), doc-writer and user-profiler (Fable-native / out of scope), intel-updater (duplicate of mapper). Defer UI suite, AI-eval suite, debug suite to skill-forge generation (milestone M3).
**Reason:** Fable 5 plans better than prescriptive scaffolding; per-agent audit showed 12 of 33 agents merge into 5 roles, and the specialized suites are cohesive optional bundles, not core.
**Alternatives:** porting GSD wholesale (the sprawl the spec explicitly rejects).

## D-003 — Single-file bilingual docs; bilingual description fields (2026-07-16)

**Decision:** Every doc = one file, `## English` + `## Español` sections. Every skill/agent `description` carries trigger phrases in both languages. Bodies in English with reply-in-user's-language instruction.
**Reason:** Separate per-language files drift. Skill/agent matching is semantic — English-only descriptions under-trigger for Spanish prompts (the load-bearing detail).
**Alternatives:** parallel `docs/en/` + `docs/es/` trees (drift risk); machine-translation pass at release (bilingual becomes an afterthought).

## D-004 — Dual distribution: npx installer + Claude Code plugin (2026-07-16)

**Decision:** GSD-style npm package (`npx soch-agentic-workflow`) copying into `~/.claude/` with the `soch-` namespace, PLUS `.claude-plugin/` packaging for `/plugin install`.
**Reason:** User wants the GSD experience (global install, kickoff command anywhere); plugin path is the official versioned mechanism and costs little to add.
**Alternatives:** plugin-only (loses the familiar npx flow); script-only (loses versioned updates).

## D-005 — State-file write discipline (2026-07-16)

**Decision:** Adopt GSD's per-section write disciplines for all state files: frontmatter/`Current focus` = OVERWRITE, evidence/lessons = APPEND-only, original goals/symptoms = IMMUTABLE. Update state BEFORE acting; `next_action` must be concrete.
**Reason:** This is what makes fresh-context resumption actually work — proven in GSD's debugger, the strongest file-as-brain implementation in the audit.
**Alternatives:** free-form state notes (rot into narrative that a fresh context can't act on).

## D-006 — soch-progress + soch-close as core skills (2026-07-16)

**Decision:** Add two situational skills to the core: soch-progress (report + integrity cross-check + route to next command) and soch-close (preventive 6-check close-out, distilled from the maintainer's custom gsd-close-session).
**Reason:** Requested by the maintainer after v0.1.0. Fresh-context-per-task only works if sessions open with orientation (progress) and close without leaks (close). Close prevents bad state; progress's integrity pass detects it — complementary, both cheap (file reads + git log, no CLI runtime).
**Alternatives:** folding both into soch-retro (rejected — retro is about system improvement, not state hygiene, and runs less often); porting gsd-progress's full A-F routing engine and gsd-sdk tooling (rejected — soch state files are small enough to read directly).

## D-007 — Parallelism lives above the agents; fleet contract (2026-07-17)

**Decision:** Executor and planner keep no Agent tool. Parallelism enters at two levels: wave-based execution inside soch-cycle (tasks with disjoint `files_modified` run as parallel fresh executors) and soch-fleet (N phase-cycles under one orchestrator). Fleet contract: independence computed deterministically (roadmap deps + footprint disjointness), worktree isolation per cycle, Rule-4 escalation to the orchestrator only, one cross-phase integration verifier after merge, and a single scribe as the only writer of shared docs. Profile line in project.md (`quality`/`budget`) routes orchestration to fable or opus; verifier tier is not profile-reachable.
**Reason:** Subagent nesting is capped in Claude Code; single-writer discipline prevents parallel-write corruption of state files (the worst failure mode — it poisons every future session); a verifier weaker than the fleet it checks rubber-stamps. Proposed by the maintainer (multi-cycle fan-out + profile-switchable orchestrator), 2026-07-17.
**Alternatives:** giving executors the Agent tool (fails on nesting limits and single-writer); judging phase independence by model instead of computing it from `files_modified` (non-deterministic, conflict-prone); letting the budget profile downgrade verifiers (rubber-stamping).

## D-008 — Self-improvement: deferred suggestions + harvest/curate gate (2026-07-17)

**Decision:** Two systems, per the maintainer's design (2026-07-17). Project-local: customization is additive-only (project `.claude/` layer via forge; core behaviors untouchable), fed by a deferred `docs/suggestions.md` backlog — retro/close write, progress surfaces fragments (max 2), forge consumes; suggestions never interrupt active work. Core-bound: soch-harvest auto-files criteria-scored candidate issues from working projects; soch-curate evaluates in the core repo with a reject-by-default stance. Promotion criteria (the rubric): simple AND universal, plus real value on ≥1 axis — workflow, cost, quality, context awareness. The maintainer decides every ACCEPT.
**Reason:** The repo must improve project-over-project without accreting — GSD's failure mode was accumulation without a gate (69 commands). Deferral protects flow (suggestions are backlog, not interrupts); the criteria-based bar beats a usage-count bar because value, not popularity, is what core-worthiness means; issues give an audit trail and become the external contribution lane for the rest of M2.
**Alternatives:** count-based promotion (≥2 projects — rejected by the maintainer in favor of criteria); allowing per-project overrides of core behavior (rejected: projects drift from the core contract); direct PRs as the harvest lane (heavier per candidate, no discussion trail).

## D-009 — UI contract gate in core; one agent, no checker (2026-07-20)

**Decision:** Frontend work requires a UI contract before planning. New 8th core agent `soch-ui-researcher` (opus) writes a single project-level `docs/ui-contract.md` — a stable `## System` section (design system state, spacing ×4, 3-4 type sizes / 2 weights, 60/30/10 color with an explicit accent reserved-for list) plus APPEND-only per-phase sections (screens, focal point, loading/empty/error states, copy). soch-cycle gates the Plan stage on it (frontend detection by judgment of the deliverable; keywords are hints only); soch-fleet runs the gate serially before fan-out because the contract is a shared doc (D-007 single-writer). GSD's checker/auditor roles collapse into the agent's self-audit plus the fable code-verifier checking implementations against contract values. M3's UI scope narrows to the retroactive audit suite.
**Reason:** Distilled from GSD's ui-phase machinery (plan-phase step 5.6 + gsd-ui-researcher). The load-bearing ideas: contract-before-planning prevents design debt from ad-hoc styling; codebase-first detection; prescriptive values with constraint budgets; copy and states are part of the contract, not implementation detail. The ceremony is sprawl: per-phase UI-SPEC files duplicate tokens and drift, a dedicated checker plus max-2 revision loop adds an agent for what the fable verifier already out-checks, and a keyword-grep gate both misses frontend phases described without UI words and false-triggers on backend phases that mention "dashboard". Requested by the maintainer 2026-07-20.
**Alternatives:** separate `/soch-ui` command (rejected — GSD needed one only because its plan workflow exits on the gate; soch-cycle spawns the agent inline); porting gsd-ui-checker as an agent (rejected — verification stays with the fable verifier); per-phase contract files (rejected — token duplication drifts); grep-based detection (rejected — judgment with keyword hints instead).

## D-010 — Clarity gate + soch-clarify; a skill, not an agent (2026-07-21)

**Decision:** Vague phases are clarified with the user before planning. New core skill `soch-clarify` (main-context, interactive): infer-first, ≤2 AskUserQuestion rounds only on genuine planning blockers (scope forks presented as options, expectations, acceptance criteria), distilled into ONE `decisions.md` D-entry (scope IN/OUT + acceptance criteria as proto-must_haves) that the planner's existing coverage audit enforces. soch-cycle gates the Plan stage on a goal-backward plan-readiness sketch (four tests: underivable truths, scope forks, unverifiable done, uncovered load-bearing decision); soch-planner bounces irreducibly ambiguous goals back with the specific unanswered questions instead of picking an interpretation; soch-fleet runs the gate serially before fan-out (clarify writes shared docs — D-007 single-writer). GSD's discuss-phase machinery (gsd-advisor-researcher, gsd-assumptions-analyzer, per-phase CONTEXT.md) is deliberately NOT ported.
**Reason:** The cycle went state.md → planner with nothing forcing "what do you actually want here?" — and a fable planner given a vague goal confidently derives must-haves for the wrong interpretation, which poisons execution AND verification (the verifier checks the wrong contract). Distillation keeps cost proportional to vagueness: sharp phases skip the gate silently, so well-run projects pay zero overhead. A skill rather than an agent because an interactive discussion is main-context work — a subagent burning a fresh context to hold a conversation violates core rule 4. Output routes through decisions.md because the planner already traces decisions to tasks — no new file type, no bilingual duplication in milestone.md. Requested by the maintainer 2026-07-21.
**Alternatives:** porting discuss-phase with its advisor/assumptions agents (rejected — sprawl; research stays an on-demand soch-researcher offer); per-phase CONTEXT.md files (rejected — GSD's drift problem); mandatory clarify on every phase (rejected — overhead on sharp phases kills adoption); keyword-based vagueness detection (rejected — same failure mode D-009 rejected grep for: misses vague phases worded confidently, false-triggers on sharp ones worded loosely).

## D-011 — Effort routing per agent; soch-executor-deep variant (2026-07-27)

**Decision:** Every agent declares `effort` alongside `model` in frontmatter: fable tier (orchestrator, planner, code-verifier) → high; ui-researcher → high (its contract is Rule-4-locked downstream — wrong values get faithfully enforced); researcher → medium (breadth over per-finding depth; a fable context re-reasons over findings); executor → medium (the fable verifier is the safety net); scribe/mapper → low (the format is the spec). New 9th agent `soch-executor-deep` (opus, high effort), body identical to soch-executor — spawned when a task scores ≥5 on a 4-signal difficulty rubric evaluated before delegation: steps (≤3 / 4-10 / >10), ambiguity (specified / judgment calls / novel), blast radius (reversible / multi-file / security-financial), retry cost (cheap / moderate / wastes the cycle), 0-2 each. Claude Code cannot override effort per Agent call (only `model`), so per-task effort variance requires a variant definition, not a parameter.
**Reason:** With model routing settled (D-001), reasoning effort is the remaining cost lever. Governing principle: spend effort where errors are expensive to DETECT (planning, verification, contract-locking — these fail silently), save it where errors are cheap to CATCH (bounded execution gated by an adversarial verifier). Only the executor's per-task difficulty varies enough to justify a variant. Criteria designed with the maintainer 2026-07-27; mirrored in his global CLAUDE.md "Effort Routing for Subagents" section.
**Alternatives:** dynamic per-call effort via Workflow scripts (rejected for core — needs explicit opt-in and would rewrite cycle/fleet orchestration); a deep variant per role (rejected — planner/verifier/researcher difficulty is stable per invocation); all-high effort (rejected — pays thinking tokens for a guarantee the verifier already provides).
