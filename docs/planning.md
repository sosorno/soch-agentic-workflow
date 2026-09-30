---
goal: "v0.14.0 — routing overhaul (D-018): continuous difficulty score with cut-offs 3 / 7.5 routes executor AND verifier tier per task; orchestrator + planner move to opus/high; debugging and security get dedicated fable/high agents (soch-debugger, soch-security-auditor); D-015 gate accepts opus-tier as the intended profile; verify.js enforces the D-018 table and variant body sync; docs, versions, README roster, and the global ~/.claude/CLAUDE.md match."
version: 0.14.0
planned: 2026-09-30
planner: soch-planner (fable/high — the v0.13.0 roster is what is installed while this plan runs)
executes_on_roster: "v0.13.0 installed agents. The lite/deep verifier and executor-lite do not exist yet in ~/.claude, so the cycle running 14a–14c routes with the nearest installed agent (score <3 → soch-executor; verifier → soch-code-verifier fable/high, a superset of every D-018 verifier tier). D-018 routing is live from the first cycle after the post-step propagation."
open_questions: []  # OQ-1..4 resolved 2026-09-30 — working readings confirmed
sub_phases:
  - id: 14a
    name: agents + decision
    verifier_tier: "max task score 5 → soch-code-verifier (sonnet/high) under D-018; runs as the installed fable verifier this cycle"
    must_haves:
      truths:
        - "T-a1 Every file in agents/ declares model + effort exactly per the D-018 table (15 agents), with a one-line HTML comment naming its band/reason."
        - "T-a2 soch-executor-lite, soch-executor-deep, soch-code-verifier-lite, soch-code-verifier-deep exist; each body (after frontmatter and the rationale comment) is byte-identical to its standard variant; each description carries EN 'Use…' + ES triggers naming its score band."
        - "T-a3 soch-debugger and soch-security-auditor exist (fable/high), follow protocols C and D below, carry bilingual triggers and a Verification section (like soch-architect)."
        - "T-a4 soch-orchestrator rule 7 states the D-018 bands for executor AND verifier, 'phase verifier tier = highest-scoring task', the fixed fable/high roles, and the score-recording step; its routing table lists all 15 agents; failure handling escalates one rung up the lite→standard→deep ladder; soch-planner's output contract emits per-task difficulty (score + 4 signals)."
        - "T-a5 docs/decisions.md has D-018 (decision / reason / alternatives) with an explicit 'supersedes' list: D-001 tier table, D-007 profile clause (OQ-3), D-011 ≥5 threshold + 'verifier never downgraded', D-015 rationale paragraph."
        - "T-a6 grep of agents/ for '≥5', 'fable planner', 'fable verifier', 'inherit the session' returns nothing."
      artifacts:
        - agents/soch-executor-lite.md (new)
        - agents/soch-code-verifier-lite.md (new)
        - agents/soch-code-verifier-deep.md (new)
        - agents/soch-debugger.md (new)
        - agents/soch-security-auditor.md (new)
        - agents/soch-orchestrator.md, agents/soch-planner.md, agents/soch-executor.md, agents/soch-executor-deep.md, agents/soch-code-verifier.md (retiered / rewritten comments)
        - docs/decisions.md (D-018 appended)
      wiring:
        - "orchestrator routing table → every name resolves to a file in agents/ (15/15)"
        - "orchestrator rule 7 band table == D-018 table in decisions.md == planner difficulty field semantics"
        - "soch-debugger output statuses (protocol C) are the exact statuses soch-debug will route on in 14b"
    tasks:
      - id: 14a-T1
        title: "Retier orchestrator + planner to opus/high; rewrite rule 7 / routing table / failure ladder; planner emits per-task difficulty; write D-018"
        files_modified: [agents/soch-orchestrator.md, agents/soch-planner.md, docs/decisions.md]
        difficulty: {score: 4, steps: 1, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
        done_when:
          - "frontmatter of both agents: model: opus, effort: high (OQ-1 working reading: explicit, not inherit); comment names the D-018 reason"
          - "rule 7 contains the band table B verbatim (three rows, executor + verifier columns), the sentence 'A phase's verifier tier = its highest-scoring task', the fixed roles line, and 'record score + breakdown in state.md before spawning'"
          - "routing table lists 15 agents with (model/effort); soch-security-auditor entry carries the OQ-2 reading-A spawn rule; soch-debugger entry says soch-debug routes to it"
          - "failure handling: 'escalate one rung: lite → standard → deep (executor and verifier alike); at deep, checkpoint the user'"
          - "planner output contract: each task carries difficulty {score 0–8, steps, ambiguity, blast_radius, retry_cost}; the cycle's Act stage may override and records the final value"
          - "D-018 present with the content list G; `grep -n 'D-018' docs/decisions.md` shows the heading dated 2026-09-30"
      - id: 14a-T2
        title: "Executor and verifier variant families (lite/standard/deep) + stale-tier comment sweep"
        files_modified: [agents/soch-executor-lite.md, agents/soch-executor.md, agents/soch-executor-deep.md, agents/soch-code-verifier-lite.md, agents/soch-code-verifier.md, agents/soch-code-verifier-deep.md, agents/soch-ui-researcher.md, agents/soch-architect.md]
        difficulty: {score: 2, steps: 1, ambiguity: 0, blast_radius: 1, retry_cost: 0, executor: "soch-executor-lite (sonnet/medium) under D-018 → soch-executor this cycle"}
        done_when:
          - "executor-lite: sonnet/medium; executor: opus/medium; executor-deep: opus/high — comments name band '<3' / '3–7.5' / '>7.5' and 'Body kept in sync with soch-executor.md — verify.js enforces it'"
          - "verifier-lite: sonnet/medium (comment states the explicit override of the 'never downgrade a verifier' rule and why: <3 tasks are ≤3 steps, fully specified, reversible); verifier: sonnet/high (retiered from fable; comment cites the maintainer's cost/quality trade); verifier-deep: fable/high (must out-think an opus/high executor)"
          - "`diff <(body soch-executor.md) <(body soch-executor-lite.md)` and the -deep pair are empty; same for the verifier triple — where body = text after the closing --- with the first <!-- … --> comment removed (show the diff commands and their empty output)"
          - "descriptions: EN 'Use…' + ES triggers present (run `node scripts/verify.js` — it already checks this) and each names its band"
          - "soch-ui-researcher.md and soch-architect.md comments no longer say 'fable planner' / 'same as the planner'; `grep -rn 'fable planner\\|fable verifier\\|≥5' agents/` is empty"
      - id: 14a-T3
        title: "New agents: soch-debugger and soch-security-auditor (fable/high)"
        files_modified: [agents/soch-debugger.md, agents/soch-security-auditor.md]
        difficulty: {score: 5, steps: 1, ambiguity: 2, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium) — the 5–7.5 band deliberately runs medium; the deep variant is not used here"}
        done_when:
          - "soch-debugger: tools Read, Grep, Glob, Bash, Write, Edit; model fable; effort high; body implements protocol C (session-file ownership with D-005 disciplines, inquiry-first rules 1–4, five-field reasoning gate before any fix, small fix applied + validated, bounded fix returned as fix-proposed/bounded with exact validation commands, needs-oracle instead of asking the user, structural_hypothesis flag, 3-attempt limit, never writes learnings/state/decisions); output contract ≤10 lines with status ∈ {investigating, needs-oracle, fix-proposed, blocked, resolved}"
          - "soch-security-auditor: tools Read, Grep, Glob, Bash (read-only); model fable; effort high; body implements protocol D (assume-exploitable stance, named surface only, the check list, evidence = file:line + triggering input or command, BLOCKER/WARNING severities, never fixes, `VERDICT: PASS | FAIL (<n> blockers)`); states it is model-level review, not a runtime scanner (D-013)"
          - "both carry bilingual descriptions and a '## Verification (how to check this agent works)' section with one EN and one ES trigger and the expected output shape"
          - "`node scripts/verify.js` PASS (the current script; the D-018 checks arrive in 14c)"
  - id: 14b
    name: skills routing + gate
    verifier_tier: "max task score 4 → soch-code-verifier (sonnet/high) under D-018; installed fable verifier this cycle"
    must_haves:
      truths:
        - "T-b1 The 8 session-scale skills (cycle, fleet, debug, progress, close, kickoff, migrate, retro) open with the identical gate paragraph A (heading unchanged: '## Model gate (D-015) — before anything else'); intended profile is opus-tier, fable passes."
        - "T-b2 soch-cycle Act routes each task by band table B, Verify spawns the verifier tier of the phase's highest task score, and the scores are written to state.md before the wave so the fresh Verify context reads them; soch-fleet does the same per phase and spawns the integration verifier at the tier of the milestone's highest phase score (OQ-4); the quality/budget profile table and 'pass the model override' sentence are gone (OQ-3)."
        - "T-b3 soch-debug is a main-context router around soch-debugger per protocol C: gate → session file → spawn → act on status; oracle questions, executor hand-off (scored per D-018), learnings.md line, and the D-017 architect offer stay in the skill."
        - "T-b4 grep of skills/ for 'verifiers stay fable', 'verifiers always fable', 'fable orchestration', '≥5', 'omit `model`' returns nothing; soch-forge's tier rule reads: orchestration/planning/research/execution → opus by difficulty band, debugging/security/top-band verification → fable, mechanical → sonnet/haiku, verification tiered sonnet→fable by band (D-018)."
      artifacts:
        - skills/soch-cycle/SKILL.md, skills/soch-fleet/SKILL.md
        - skills/soch-debug/SKILL.md
        - skills/soch-progress/SKILL.md, skills/soch-close/SKILL.md, skills/soch-kickoff/SKILL.md, skills/soch-migrate/SKILL.md, skills/soch-retro/SKILL.md
        - skills/soch-forge/SKILL.md
        - skills/soch-kickoff/templates/project.md (Profile line, OQ-3)
      wiring:
        - "cycle/fleet spawn names (soch-executor-lite/-deep, soch-code-verifier-lite/-deep, soch-debugger, soch-security-auditor) resolve to 14a files"
        - "soch-debug routes on the exact status set soch-debugger returns (protocol C)"
        - "score written by Act (state.md Current focus) is what Verify reads — 'fresh context per stage' holds"
    tasks:
      - id: 14b-T1
        title: "soch-cycle + soch-fleet: D-018 bands for executor and verifier, phase = max score, integration verifier tier, profile table removed, gate paragraph A"
        files_modified: [skills/soch-cycle/SKILL.md, skills/soch-fleet/SKILL.md]
        difficulty: {score: 4, steps: 1, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
        done_when:
          - "cycle step 2: 'Effort routing (D-018)' — score 0–2 × 4 signals (planner's difficulty as input, override allowed), band table B, write `task → score (s/a/b/r)` lines into state.md Current focus BEFORE spawning the wave"
          - "cycle step 3: 'Spawn the verifier tier of the phase's highest task score: <3 soch-code-verifier-lite · 3–7.5 soch-code-verifier · >7.5 soch-code-verifier-deep — read the scores from state.md, never re-derive them'; the skip-the-planner shortcut still scores the single task"
          - "cycle: OQ-2 reading A → no auto-spawn of soch-security-auditor; if OQ-2 resolves B, add the one sentence given under OQ-2 to step 3"
          - "fleet: profile section replaced by 'Routing (D-018)' — one paragraph: bands per phase from that phase's plan, integration verifier at the milestone's highest phase score, 'a verifier below the tier the score prescribes rubber-stamps'; step 4 and step 6 name the tiered verifier; 'Pass the model override on each Agent spawn' removed (OQ-3 working reading; if 'redefine', the table stays with the maintainer's rows instead)"
          - "both gate sections equal paragraph A byte-for-byte (`diff` between the two skills' gate sections is empty)"
      - id: 14b-T2
        title: "soch-debug routes to soch-debugger (protocol C) + gate paragraph A"
        files_modified: [skills/soch-debug/SKILL.md]
        difficulty: {score: 4, steps: 1, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
        done_when:
          - "flow: gate → create/resume docs/debug/<slug>.md with Symptoms (verbatim, IMMUTABLE) → spawn soch-debugger with the session-file path and the user's language → status switch: needs-oracle (≤1 AskUserQuestion round, answers APPENDED to Evidence, re-spawn) · fix-proposed/small (show the validation output; core-value/financial bugs: user sees it before commit) · fix-proposed/bounded (score the fix as a task per D-018, spawn the matching executor with the session file, then re-spawn soch-debugger to validate against the original repro + one sibling case) · blocked (present surviving hypotheses) · resolved (skill APPENDS the learnings.md line — the debugger never writes shared docs)"
          - "structural_hypothesis: true in the debugger's report → the skill makes the D-017 one-line offer (existing EN/ES copy kept verbatim); yes → soch-architect align, re-spawn debugger with the diagram path; no → not offered again this session"
          - "session-file schema and write disciplines remain in the skill as the contract both sides follow (unchanged block)"
          - "gate section equals paragraph A byte-for-byte"
      - id: 14b-T3
        title: "Gate paragraph A in progress/close/kickoff/migrate/retro; soch-forge tier rule; profile line retired in kickoff, migrate, project template (OQ-3)"
        files_modified: [skills/soch-progress/SKILL.md, skills/soch-close/SKILL.md, skills/soch-kickoff/SKILL.md, skills/soch-migrate/SKILL.md, skills/soch-retro/SKILL.md, skills/soch-forge/SKILL.md, skills/soch-kickoff/templates/project.md]
        difficulty: {score: 2, steps: 1, ambiguity: 0, blast_radius: 1, retry_cost: 0, executor: "soch-executor-lite under D-018 → soch-executor this cycle"}
        done_when:
          - "the 5 gate sections equal paragraph A byte-for-byte (show `grep -c 'intended session profile is opus-tier' skills/*/SKILL.md` = 8 after 14b-T1/T2 merge)"
          - "soch-forge 'Route by tier' line matches T-b4 wording and cites D-018"
          - "kickoff interview: the 'Model profile' bullet removed; migrate step 3: 'Set profile' removed; templates/project.md: Profile line removed in BOTH EN/ES sections (OQ-3 working reading; if 'redefine', the same three places carry the new two-row definition instead)"
          - "`grep -rn 'verifiers stay fable\\|verificadores siempre fable\\|fable orchestration\\|orquestación fable' skills/` is empty"
  - id: 14c
    name: verify.js + docs + global CLAUDE.md + post-step
    verifier_tier: "max task score 3 → soch-code-verifier (sonnet/high) under D-018; installed fable verifier this cycle"
    must_haves:
      truths:
        - "T-c1 `node scripts/verify.js` PASSes on the final tree and FAILs — with a finding naming the file — on each planted defect: (a) one agent's effort flipped, (b) one word inserted into soch-executor-deep's body, (c) an agents/soch-extra.md not in the table, (d) a table agent's file removed. Evidence: the four FAIL outputs and the restoring PASS."
        - "T-c2 package.json and .claude-plugin/plugin.json say 0.14.0; CHANGELOG has the 0.14.0 entry (Added: 5 agents; Changed: retiers, gate, cycle/fleet/debug routing, verify.js, README, profile retirement per OQ-3; Decision: D-018); README EN+ES say fifteen agents, list soch-debugger and soch-security-auditor like the soch-architect bullet, and state the tiering in one sentence; package.json + marketplace.json descriptions say 15 agents; repo CLAUDE.md rule 4 (EN+ES) states D-018 routing; docs/suggestions.md S-003 status: done with a dated resolution line."
        - "T-c3 ~/.claude/CLAUDE.md 'Model Routing for Subagents' and 'Effort Routing for Subagents' state D-018 exactly (band table B, cut-offs 3/7.5, fixed roles, explicit models in soch frontmatter, opus-tier intended session, the <3 verifier exception dated 2026-09-30 amending the 'never downgrade a verifier' rule); the GSD note and the rubric table stay."
        - "T-c4 Post-step executed and recorded: both installs list 15 agents, v0.14.0 tagged and pushed, CI verify run green, profile-b + open sessions restarted (state.md Next action carries whatever is still pending)."
      artifacts:
        - scripts/verify.js
        - CHANGELOG.md, package.json, .claude-plugin/plugin.json, .claude-plugin/marketplace.json, README.md, CLAUDE.md, docs/suggestions.md
        - ~/.claude/CLAUDE.md (outside the repo — not committed)
      wiring:
        - "verify.js ROUTING table == D-018 table == orchestrator rule 7 == global CLAUDE.md table (four copies of one truth; verify.js is the only executable one)"
        - "verify.js runs unchanged in .github/workflows/verify.yml (`node scripts/verify.js`) — no CI edit"
        - "bin/install.js copies agents/soch-*.md wholesale — 15 agents propagate with no installer change (`node bin/install.js --dry-run` lists them)"
    tasks:
      - id: 14c-T1
        title: "verify.js: D-018 routing table + roster exactness + variant body sync, with negative tests"
        files_modified: [scripts/verify.js]
        difficulty: {score: 3, steps: 1, ambiguity: 1, blast_radius: 1, retry_cost: 0, executor: "soch-executor (opus/medium)"}
        done_when:
          - "a `ROUTING` constant (name → [model, effort], 15 entries, comment '// D-018 — the single executable copy of the routing table') and check 5: every agents/soch-*.md is a key AND every key has a file; model/effort mismatch → `<file>: model/effort <got> != D-018 <expected>`; effort now required for every agent"
          - "check 6 (S-003): `SYNC_FAMILIES = [['soch-executor','soch-executor-lite','soch-executor-deep'], ['soch-code-verifier','soch-code-verifier-lite','soch-code-verifier-deep']]`; body(file) = text after the closing frontmatter `---`, first `<!-- … -->` comment removed, CRLF→LF, trailing whitespace trimmed; any member ≠ first member → finding naming both files and the first differing line number"
          - "header comment lists checks 5 and 6; PASS line mentions routing + sync"
          - "negative tests run and shown as in T-c1 (edit → run → restore, per learnings 2026-07-18); final `node scripts/verify.js` PASS"
      - id: 14c-T2
        title: "Version 0.14.0, CHANGELOG, README roster (EN+ES), manifest descriptions, repo CLAUDE.md rule 4, S-003 closed"
        files_modified: [CHANGELOG.md, package.json, .claude-plugin/plugin.json, .claude-plugin/marketplace.json, README.md, CLAUDE.md, docs/suggestions.md]
        difficulty: {score: 2, steps: 1, ambiguity: 0, blast_radius: 1, retry_cost: 0, executor: "soch-executor-lite under D-018 → soch-executor this cycle"}
        done_when:
          - "`node -e \"console.log(require('./package.json').version, require('./.claude-plugin/plugin.json').version)\"` → `0.14.0 0.14.0`"
          - "CHANGELOG 0.14.0 entry dated, same shape as 0.7.0/0.13.0; historical entries untouched (0.7.0 still says ≥5 — history is not rewritten)"
          - "README: 'Ten core agents' → 'Fifteen core agents' (ES 'Quince agentes centrales'); '10 core agents' bullet → 15 with one sentence on D-018 tiering; new bullets for soch-debugger and soch-security-auditor (both sections); skills count stays thirteen"
          - "package.json description '10 core agents' → 15; marketplace.json '9 tiered agents' → 15 (both languages)"
          - "repo CLAUDE.md rule 4 EN+ES: 'Delegate by difficulty and role (D-018): score the task; <3 sonnet, 3–7.5 opus, >7.5 opus/high execution with a verifier of the same band (sonnet/medium · sonnet/high · fable/high); orchestration and planning → opus/high; debugging and security → fable/high; mechanical → sonnet/haiku' — the ~15x multi-agent sentence stays"
          - "S-003 status: done + line '2026-09-30 — resolved by v0.14.0 (D-018): three executor tiers, verify.js body-sync check'; S-004 untouched"
      - id: 14c-T3
        title: "Global ~/.claude/CLAUDE.md: rewrite Model Routing + Effort Routing to D-018"
        files_modified: ["~/.claude/CLAUDE.md"]
        difficulty: {score: 2, steps: 0, ambiguity: 1, blast_radius: 1, retry_cost: 0, executor: "soch-executor-lite under D-018 → soch-executor this cycle"}
        done_when:
          - "'Model Routing for Subagents': default session model = opus-tier (fable passes the D-015 gate); soch agents declare model explicitly (no inherit) — table B plus fixed roles (orchestrator/planner opus-high, debugger/security-auditor/architect fable-high, researcher opus-medium, ui-researcher opus-high, scribe sonnet-low, mapper haiku-low); the GSD note above it unchanged"
          - "'Effort Routing for Subagents': rubric table unchanged; 'Total → effort' line replaced by 'Total → tier: <3 lite · 3–7.5 standard · >7.5 deep (D-018); with today's integer rubric only 8/8 reaches deep — the 7.5 cut-off is set for the continuous scores of v0.16.0'; 'Defaults by role' rewritten (planners opus/high; executors by band; debuggers fable/high; verifiers by band with the <3 sonnet/medium exception stated as a dated amendment of the never-downgrade rule; scribes/mappers unchanged); pointer: 'canonical: soch-agentic-workflow docs/decisions.md D-018'"
          - "no model display name or context-window size is invented — only tier names"
post_step:
  operational_after_commit:
    - "node bin/install.js  → expect 'Done: 28 item(s) installed' (15 agents + 13 skills) and 'archify: found'"
    - "CLAUDE_CONFIG_DIR=C:/Users/<profile-b>/.claude node bin/install.js  → same counts"
    - "git tag v0.14.0 && git push --follow-tags; confirm the CI verify run is green (workflow_dispatch if the webhook is swallowed, cf. 2026-08-06)"
    - "restart any open Claude Code session (agents load at launch); one line in project-x's state.md: soch v0.14.0 live, routing per D-018"
    - "scribe records any unfinished item above in state.md Next action"
---

# Active Plan / Plan Activo — v0.14.0 routing overhaul

## English

### Open questions (resolve before Act; the plan is written against the stated working reading, and the files_modified sets do not change with the answer)

**RESOLVED 2026-09-30 by the maintainer:** OQ-1 explicit `model: opus` · OQ-2 reading A (opt-in only, never auto-spawned) · OQ-3 retire the profile · OQ-4 accepted as stated. All working readings stand; ignore the "if … resolves otherwise" deltas.

- **OQ-1 — `model: opus` explicit vs `model: inherit` for orchestrator and planner.** D-015's text says the fable agents "omit `model` and INHERIT" and rejected hard-coding as an alternative — but every agent file has always declared an explicit model (`model: fable`), so the gate paragraph describes a mechanism that was never implemented. The spec says "orchestrator opus/high · planner opus/high". Working reading: explicit `model: opus` (matches the repo's actual practice and every other agent); D-018 records that D-015's inherit rationale is corrected, and the gate protects the session context that runs the skills' scoring/routing, not inheriting agents. If the maintainer wants inherit, the delta is the `model:` line in two files + one sentence in D-018 and paragraph A.
- **OQ-2 — how soch-security-auditor is reached.** The spec creates the agent but names no caller. (A) Reachable via the orchestrator routing table (spawned on explicit user request or when the orchestrator judges a task security-critical — blast radius 2 for a security reason) and via its own trigger phrases; cycle/fleet never auto-spawn it (same posture as D-017's never-automatic architect). (B) cycle step 3 / fleet step 4 auto-spawn it after execution for any task that scored blast-radius 2 for a security reason; its BLOCKERs close the phase like the verifier's. Working reading: A. Delta for B: one sentence in soch-cycle step 3 and soch-fleet step 4 (task 14b-T1) — the sentence is: *"Tasks that scored blast-radius 2 for a security reason also get `soch-security-auditor` (fable/high, read-only) on their changed surface; its BLOCKERs close the phase exactly like the verifier's."*
- **OQ-3 — the `quality`/`budget` profile (D-007) contradicts the locked spec.** `quality` = fable orchestration and both profiles say "verifiers always fable"; under D-018 the orchestrator is opus/high and verifiers are tiered by score, so neither row survives. Retire (D-018 supersedes D-007's profile clause; the difficulty score is the only routing lever; kickoff stops asking; migrate stops setting; template line removed; existing project.md Profile lines are ignored) or redefine (the maintainer supplies two new rows). Working reading: retire. Same seven files either way (14b-T1, 14b-T3).
- **OQ-4 (minor, derived) — fleet integration verifier tier** = the milestone's highest phase score (cross-phase must-haves are at least as hard as the hardest phase). Confirm or name another rule.

### Consequence to state, not a question

With today's integer rubric (four 0–2 signals, sum 0–8) the >7.5 band is reached only by 8/8. The maintainer chose 7.5 knowingly ("the 5–7.5 band deliberately drops from high to medium"); the continuous cut-off anticipates the typed Scores of v0.16.0. D-018, the orchestrator rule, and the global CLAUDE.md say this in one sentence each so nobody "fixes" it to 7.

### Locked decisions traced

- D-018 (this phase) — every task. D-011 rubric retained verbatim; only the thresholds and the verifier clause change (14a-T1, 14c-T3). D-013 — verify.js extended, no hook (14c-T1); the security auditor is model-level review, not a scanner (14a-T3). D-015 — gate stays, intended profile becomes opus-tier (paragraph A, 14b). D-016 — `gauge.js --model` untouched (verified: it prints the transcript model id and has no tier logic). D-005 — the debugger inherits the session-file write disciplines (14a-T3, 14b-T2). D-007 — single-writer holds: the debugger and auditor never write shared docs; profile clause per OQ-3. D-003 — all new descriptions bilingual, planning.md bilingual. D-017 — architect stays fable/high; the debug skill keeps the advisory offer.

### Canonical texts (paste verbatim — three parallel executors write the gate; drift between them is the failure this section prevents)

**Paragraph A — the model gate (all 8 session-scale skills; heading unchanged):**

> ## Model gate (D-015) — before anything else
>
> soch's intended session profile is opus-tier (fable passes too): the session context itself runs this skill's gates, difficulty scoring, and routing, and the D-018 routing table assumes that judgment runs on at least opus. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Opus/fable sessions pass silently — the gate costs nothing on the intended profile.

**Table B — D-018 routing (orchestrator rule 7, cycle step 2/3, fleet, global CLAUDE.md, verify.js `ROUTING`):**

| Task score (0–8, four 0–2 signals: steps · ambiguity · blast radius · retry cost) | Executor | Verifier |
|---|---|---|
| < 3 | soch-executor-lite (sonnet/medium) | soch-code-verifier-lite (sonnet/medium) |
| 3 – 7.5 | soch-executor (opus/medium) | soch-code-verifier (sonnet/high) |
| > 7.5 | soch-executor-deep (opus/high) | soch-code-verifier-deep (fable/high) |

A phase's verifier tier = its highest-scoring task. Fixed roles, score-independent: soch-orchestrator opus/high · soch-planner opus/high · soch-debugger fable/high · soch-security-auditor fable/high · soch-architect fable/high · soch-researcher opus/medium · soch-ui-researcher opus/high · soch-scribe sonnet/low · soch-mapper haiku/low. Unchanged from v0.13.0: researcher, ui-researcher, architect, scribe, mapper.

**Protocol C — soch-debug ↔ soch-debugger.** The skill (main context) owns the user and the shared docs; the agent (fable/high, fresh context) owns the investigation and `docs/debug/<slug>.md`. Skill: gate → create/resume the session file with Symptoms verbatim → spawn the debugger with the file path and the user's language → switch on the returned `status`: `needs-oracle` (ask the listed questions, ≤1 round, append answers to Evidence, re-spawn) · `fix-proposed` with `fix_size: small` (already applied and validated by the debugger; show the output; core-value/financial → user sees it before commit) · `fix-proposed` with `fix_size: bounded` (score the fix per table B, spawn that executor with the session file, then re-spawn the debugger to validate: original repro + one sibling case) · `blocked` (3 attempts spent; present the surviving hypotheses) · `resolved` (skill appends the learnings.md line). A `structural_hypothesis: true` flag triggers the D-017 offer in the skill. Debugger: never asks the user directly, never writes learnings/state/decisions, fills the five-field reasoning gate before any fix, applies small fixes itself, returns ≤10 lines: status, next_action, hypothesis, evidence refs, and either the questions or the fix + validation commands.

**Protocol D — soch-security-auditor.** Read-only (Read, Grep, Glob, Bash). Stance: the named surface is exploitable until evidence proves otherwise. Scope is the diff or surface the caller names — never the whole repo unless asked. Checks: trust boundaries on input · authn/authz paths · secrets and config exposure · injection classes (SQL, command, template, path) · dependency provenance (the slopsquatting rule the executors already carry) · PII in logs/errors · crypto misuse · for agentic code, prompt-injection and tool-permission surface. Evidence: file:line plus the input that triggers it, or the command run. Two severities like the verifier — BLOCKER (exploitable, data exposure) / WARNING (hardening) — so cycle/fleet fold them identically. Never fixes. Ends `VERDICT: PASS | FAIL (<n> blockers)`. Model-level review per D-013, not a runtime scanner.

**Content G — D-018 entry.** Decision: table B + fixed roles; cut-offs 3/7.5 on the D-011 rubric (integer consequence stated); phase verifier = max task score; soch-debug routes to soch-debugger; D-015 intended profile = opus-tier; explicit `model:` on every agent (OQ-1); profile retired (OQ-3); verify.js enforces the table and variant body sync (S-003 resolved). Reason: the maintainer 2026-09-30 — "Opus 5.5 is cost-efficient and a great executor"; the 5–7.5 band drops from high to medium on purpose; D-011's detectability principle is kept but re-priced — sonnet/high verifies opus/medium execution (his cost/quality trade, already in his global CLAUDE.md), fable is reserved for the roles where a wrong answer is least detectable and most expensive: diagnosis, security, top-band verification, architecture; the <3 verifier at sonnet/medium is an explicit, dated override of "never downgrade a verifier" (a fable verifier on a 2-point task is the ~15x waste rule 1 warns about; the lite band is ≤3 steps, fully specified, reversible). Supersedes: D-001's tier table; D-007's profile clause and "verifier tier is not profile-reachable" (the score is the lever now); D-011's ≥5 threshold and verifier-never-downgraded clause; D-015's inherit rationale paragraph (the gate itself stands). Alternatives: keep the fable planner (rejected — cost; plans are checked by the verifier chain and the user); per-call effort via Workflow scripts (still rejected — D-011); one verifier tier at sonnet/high (rejected — a >7.5 task needs a verifier that out-thinks an opus/high executor); security scanners (rejected — D-013).

### Sub-phases, tasks, scores, waves

One `/soch-cycle` per sub-phase, in order 14a → 14b → 14c (14c's verify.js asserts the roster 14a creates and the CHANGELOG describes 14b). Inside each sub-phase every task's `files_modified` set is disjoint, so each sub-phase is **one wave of three parallel executors**. Note for the orchestrating context: executors' "update state.md before starting" collides in a parallel wave — write the wave's Current focus (with the task scores) once from the orchestrating context and tell each executor not to touch state.md (D-007 single-writer; operational guidance, not a contract change).

| Sub-phase | Task | Score (s/a/b/r) | D-018 executor | Files |
|---|---|---|---|---|
| 14a agents + decision | T1 orchestrator + planner retier, rule 7, routing table, planner difficulty field, D-018 | 4 (1/1/1/1) | soch-executor | 3 |
| | T2 executor + verifier families, comment sweep | 2 (1/0/1/0) | soch-executor-lite | 8 |
| | T3 soch-debugger + soch-security-auditor | 5 (1/2/1/1) | soch-executor (medium — by design) | 2 |
| 14b skills routing + gate | T1 cycle + fleet routing, integration tier, profile removal, gate | 4 (1/1/1/1) | soch-executor | 2 |
| | T2 soch-debug → soch-debugger | 4 (1/1/1/1) | soch-executor | 1 |
| | T3 gate ×5, forge tier rule, profile retirement ×3 | 2 (1/0/1/0) | soch-executor-lite | 7 |
| 14c verify + docs + global | T1 verify.js table + sync + negative tests | 3 (1/1/1/0) | soch-executor | 1 |
| | T2 versions, CHANGELOG, README, manifests, CLAUDE.md, S-003 | 2 (1/0/1/0) | soch-executor-lite | 7 |
| | T3 global ~/.claude/CLAUDE.md | 2 (0/1/1/0) | soch-executor-lite | 1 |

Phase verifier tiers (max task score): 14a → 5, 14b → 4, 14c → 3 — all `soch-code-verifier` (sonnet/high) under D-018. This cycle runs on the installed v0.13.0 roster, so the fable verifier verifies all three (a superset tier); `soch-executor` stands in for the not-yet-installed lite variant. Verification of each sub-phase must include the grep truths (T-a6, T-b4) and, for 14c, the four negative tests.

### Out of scope (with reason)

- **S-004** (verify.js check that the 8 session-scale skills carry the gate + gauge sections) — a deferred suggestion, not in the locked spec; 14c-T1 gives it a natural home later, but it is not pulled in. **S-005** — unrelated.
- **learnings.md** retro entry for the routing change — soch-retro's job at close, not a task.
- **v0.15.0 portfolio / v0.16.0 TypeSafe** — separate releases; the 7.5 cut-off anticipates v0.16.0's continuous scores but nothing TypeSafe lands here.
- **gauge.js / lib.js** — verified untouched: `--model` prints the transcript model id only; lib.js's fable→1M rule is window inference (D-014/D-016), not the gate.
- **bin/install.js, .github/workflows/verify.yml** — no change needed; propagation is the post-step.
- **docs/roadmap.md, docs/state.md** — written by the scribe at each Document stage.
- **Historical CHANGELOG entries** (0.7.0's "≥5") — history is not rewritten.
- **Agents with unchanged tiers** (researcher, ui-researcher, architect, scribe, mapper) — only stale "fable planner/verifier" comment wording is touched (14a-T2).

### Riskiest assumption

OQ-3 (retiring the D-007 profile) — it touches a user-facing interview question, the migrate flow, and the project template, and it amends a locked decision; if the maintainer wants the lever kept under a new definition, 14b-T1 and 14b-T3 change text but not files.

---

## Español

**Objetivo:** v0.14.0 — reestructura de ruteo (D-018): puntaje de dificultad continuo (rúbrica D-011, 4 señales 0–2, suma 0–8) con cortes en 3 y 7.5 que elige el nivel del ejecutor Y del verificador por tarea (nivel del verificador de la fase = tarea de mayor puntaje); orquestador y planner a opus/high; depuración y seguridad con agentes fable/high nuevos (soch-debugger, soch-security-auditor; soch-debug rutea al debugger); la compuerta D-015 acepta opus-tier como perfil previsto; verify.js exige la tabla D-018 y la sincronía de cuerpos entre variantes; docs, versiones, roster del README y el CLAUDE.md global quedan alineados.

**Preguntas abiertas (resolver antes de actuar; el plan asume la lectura indicada y los archivos por tarea no cambian con la respuesta):** OQ-1 `model: opus` explícito vs `inherit` en orquestador/planner (lectura: explícito). OQ-2 cómo se alcanza soch-security-auditor: A = tabla de ruteo del orquestador + disparadores propios, nunca automático (lectura), o B = cycle/fleet lo lanzan para tareas con radio de impacto 2 por seguridad. OQ-3 el perfil `quality`/`budget` (D-007) contradice la especificación: retirar (lectura) o redefinir. OQ-4 (menor) verificador de integración del fleet = mayor puntaje de fase del hito. Consecuencia declarada: con la rúbrica entera actual, la banda >7.5 solo se alcanza con 8/8 — elegido a sabiendas, anticipa los puntajes continuos de v0.16.0.

**Subfases (un `/soch-cycle` cada una, en orden; cada subfase es una ola de 3 ejecutores paralelos con archivos disjuntos):**
- **14a agentes + decisión:** T1 orquestador + planner a opus/high, regla 7 con tabla B, tabla de ruteo de 15 agentes, campo de dificultad por tarea en el planner, D-018 (puntaje 4). T2 familias lite/estándar/deep de ejecutor y verificador con cuerpos idénticos, barrido de comentarios obsoletos (2). T3 soch-debugger y soch-security-auditor (5; corre en medium a propósito).
- **14b skills ruteo + compuerta:** T1 cycle + fleet con bandas para ejecutor y verificador, puntajes escritos en state.md antes de la ola, verificador de integración, tabla de perfil retirada, párrafo A (4). T2 soch-debug rutea a soch-debugger según el protocolo C (4). T3 párrafo A en progress/close/kickoff/migrate/retro, regla de niveles de soch-forge, retiro del perfil en kickoff/migrate/plantilla (2).
- **14c verify + docs + global:** T1 verify.js con tabla `ROUTING`, roster exacto, sincronía de cuerpos y cuatro pruebas negativas (3). T2 versión 0.14.0, CHANGELOG, README EN+ES con quince agentes, manifiestos, regla 4 del CLAUDE.md del repo, S-003 cerrada (2). T3 CLAUDE.md global: secciones de ruteo de modelo y esfuerzo reescritas a D-018 (2).

**Criterios de terminado:** las verdades T-a1…T-c4 del frontmatter, con evidencia (diffs vacíos entre cuerpos de variantes, greps vacíos de menciones obsoletas, las cuatro salidas FAIL y el PASS final de verify.js, versiones iguales). **Paso posterior (operativo, tras el commit):** `node bin/install.js` global y con `CLAUDE_CONFIG_DIR=C:/Users/<profile-b>/.claude` (28 ítems: 15 agentes + 13 skills), tag v0.14.0 + push, CI verde, reiniciar sesiones abiertas, una línea en el state.md de project-x. **Fuera de alcance:** S-004/S-005, entrada de learnings (retro), v0.15/v0.16, gauge.js/lib.js e install.js (verificados sin cambios), roadmap/state (scribe), historial del CHANGELOG. **Supuesto más riesgoso:** OQ-3.
