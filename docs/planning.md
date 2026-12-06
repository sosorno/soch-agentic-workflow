---
goal: >-
  M5 phase 5.2, One executor and one verifier. The six executor/verifier agent files (three copies each
  of two bodies) become ONE soch-executor and ONE soch-code-verifier. The D-018 band (<3 lite,
  3–7.5 standard, >7.5 deep) picks their model AND effort per Agent call, from one band table kept as
  data in scripts/routing.json and checked against the routing text by verify.js. Frontmatter carries
  the standard band, so a Claude Code without per-call effort degrades to the standard band's effort
  (documented loss: the deep executor runs at medium). A project tunes each band in
  .soch/profile.json (routing.bands), validated by the installer before anything is written; keys that
  name the retired variants, or the two banded agents under `agents`, fail with the key to use. A
  ready, tested profile for accounts without the fable tier ships at profiles/no-fable.json. The four
  variant agents are retired through the installer's RETIRED list, max_agents 15 → 11, every mention
  is swept, and the design is recorded as D-026 plus CHANGELOG entries under [1.0.0] — unreleased.
  The D-018 cut-offs do not change.
version: "none (1.0.0 stays unreleased; phase 5.5 dates it and bumps the manifests)"
planned: 2026-12-06
planner: soch-planner (opus/high, D-018 fixed role)
previous_plans: "This file is replaced per phase. Earlier plans live in git history (5.1's plan is the docs/planning.md of the commit that closes 5.1)."
base: >-
  BASE = the commit HEAD points to when 5.2 starts (after 5.1-T3 and 5.1's docs commit). The
  orchestrating context writes it into state.md Current focus. 5.1-T3 merged soch-retro into
  soch-close, set max_skills 12, opened '## [1.0.0] — unreleased' in CHANGELOG.md and wrote D-025;
  every edit below that touches a file 5.1-T3 changed is described by intent, not by old text.
split_decision: >-
  Not split: three tasks, three waves, serial on purpose.
  - T1 owns the routing core: the two agents (and deleting the four variants), routing.json, the four
    routing texts (cycle, fleet, debug, orchestrator), verify.js checks 5/6/9 and a new retired-name
    check, budgets, and the band→agent constant in decide.js.
  - T2 owns the installer side: RETIRED, routing.bands validation, the error for banded and retired
    agent keys, install tests, the no-fable profile and CUSTOMIZING.
  - T3 owns the records and the sweep of user-facing text: README, manifests, CLAUDE.md, evals help,
    CHANGELOG, D-026, and the final six gates.
  T1 and T2 share no file, but running them in parallel (as 5.1 did) would force dual-state test
  branches (variants still shipped / already deleted; old / new routing.json shape) that stay in the
  repo forever. Serial keeps every new test unconditional. T3 fills sizes measured after T1+T2.
  Executors commit their own task (explicit paths, branch m5, never push), so each wave ends on a
  green, atomic commit.
evidence_gathered_while_planning:
  - "Read: CLAUDE.md; docs/decisions.md D-011, D-018, D-023, D-024 (D-025 not yet written: 5.1-T3 in flight); constitution; language.md; routing.json; budgets.json; verify.js (checks 1-10, incl. 5.1-T3's in-flight 2b); budget.js; bin/install.js (readProfile, planLocal, RETIRED, planRetired, help); install.test.js (IT-0..IT-29); the six variant agents; soch-orchestrator; soch-cycle, soch-fleet, soch-debug; CUSTOMIZING; README; evals/run.js, suite.json, evals/README; steward-gates.js; .claude/agents/soch-steward.md; decide.js; decide.test.js; decisions/jev.md; the 5.1 plan (shape)."
  - "Variant pairs differ only in name, description, model/effort and the reason comment (diffed). Bodies are byte-equal; verify check 6 (SYNC_FAMILIES) enforces it."
  - "Files that name a variant agent today: the 4 variant files; agents/soch-executor.md (comment); agents/soch-orchestrator.md (rule 3 list, rule 7 table); skills/soch-cycle (table B, step 3); skills/soch-fleet (Routing, steps 4 and 6); skills/soch-debug (bounded-fix bullet); scripts/routing.json; scripts/verify.js (SYNC_FAMILIES); scripts/decide.js (ROLES, lines 484-488) and scripts/decide.test.js (2 asserts, 'lite roles' and 'deep roles'). History only: CHANGELOG, docs/decisions.md, docs/learnings.md. None in README, CUSTOMIZING, CLAUDE.md, kickoff templates, evals/, manifests, decisions/, steward files."
  - "Roster counts to sweep: README 'Fifteen'/'Quince' (line 5/153) and '15 core agents'/'15 agentes centrales'; marketplace.json '15 tiered agents'/'15 agentes por nivel'; package.json description '15 core agents'."
  - "decide.js returns executor/verifier agent NAMES per band (ROLES). The Jev guide uses only total/signals, so the names are inert, but they are shipped text naming retired agents."
  - "Profile today: agents.<name> must be a core agent (so agents.soch-executor-lite would already fail, with the generic 'is not a core agent'); routing allows only cutoffs; model/effort are written into the INSTALLED agent copy; cutoffs and language are read at run time by cycle and orchestrator. Eight install tests (IT-2, 3, 6, 8, 10, 12, 14, 24) use agents.soch-executor as their sample agent."
  - "soch-fleet says 'The difficulty score is the only routing lever — there is no profile' (a leftover from D-018's quality/budget retirement) and soch-debug never reads the profile: with a no-fable profile, /soch-fleet and /soch-debug would still spawn fable at the deep band. Both must read routing.bands (and cutoffs) once routing moves into the profile."
  - "A .soch/agents.local override of soch-executor or soch-code-verifier still replaces the body, but per-call model/effort now win over its frontmatter. CUSTOMIZING must say so."
  - "steward-gates.js needs no change: it already forbids frontmatter edits except the description (so the standard-band defaults are fixed), routing.json is outside the allowlist (EXCEPTION), and verify.js — which the gates run for REVIEW changes — will fail a prose-only band re-tune once it checks table text against routing.json."
  - "evals: --pin-subagents sets CLAUDE_CODE_SUBAGENT_MODEL; suite cases spawn 'soch-code-verifier' by name (still valid, runs its standard-band frontmatter). No variant names in evals/."
  - "IT-29 parses RETIRED from ONE source line (`const RETIRED = [`): the four new entries must stay on that line."
  - "Sizes (LF): cycle 11,303 · fleet 9,158 · debug 9,437 · orchestrator 9,349 (caps 19,000 / 13,200); the four variant files 12,756 bytes; shipped core 339,373 with 5.1-T3 in flight. Projected after 5.2: about −10 KB shipped (variants out, installer and texts slightly up)."
  - "routing.json is read only by verify.js (and listed as a required file in check 10). It is not shipped; the routing texts are what sessions read."
open_questions:
  - id: OQ-1
    blocking: false
    question: "Profile shape for per-band tuning?"
    working_reading: >-
      routing.bands.<lite|standard|deep>.<executor|verifier>.{model,effort}. Any subset; each role object
      sets model and/or effort. Values are concrete per-call values: model fable|opus|sonnet|haiku,
      effort low|medium|high|xhigh|max — no `inherit` (a per-call argument cannot inherit). Read at run
      time by the four routing texts, exactly like routing.cutoffs; the installer only validates it.
  - id: OQ-2
    blocking: false
    question: "What happens to agents.soch-executor / agents.soch-code-verifier (valid in 0.17.0)?"
    working_reading: >-
      An install error naming the replacement: 'agents.soch-executor is routed per call by band
      (D-026) — set routing.bands.<lite|standard|deep>.executor instead'. Accepting it would be a
      silent no-op (the per-call model always wins over the installed frontmatter), which is worse than
      a clear error. Retired variant names get 'agents.soch-executor-lite was retired (D-026) — set
      routing.bands.lite.executor instead'. 1.0.0 is a breaking release; CHANGELOG says so.
  - id: OQ-3
    blocking: false
    question: "Should a profiled standard band also be written into the installed frontmatter, so an older Claude Code keeps a profiled standard effort?"
    working_reading: >-
      No. It adds a second code path (and uninstall bookkeeping) for the fallback only. The documented
      fallback is the core standard band; CUSTOMIZING says routing.bands effort values do not apply on
      a Claude Code without per-call effort. Recorded as a rejected alternative in D-026.
  - id: OQ-4
    blocking: false
    question: "Where does the no-fable profile live, and what does it map to?"
    working_reading: >-
      profiles/no-fable.json at the repo root, not installed (the installer never writes .soch/, and
      budget.js does not count it). CUSTOMIZING (EN/ES) and README (Customize, EN/ES) point to it.
      Mapping: soch-architect, soch-debugger, soch-security-auditor → opus/high; deep verifier →
      opus/xhigh, one effort step above the opus/high deep executor it must out-think (D-018's
      reason for fable there). Alternative: ship it inside skills/soch-forge so /soch-forge can write
      it — rejected for now as more skill text for a one-time copy.
  - id: OQ-5
    blocking: false
    question: "decide.js (5.3's file) maps bands to the retired agent names. Who changes it?"
    working_reading: >-
      5.2, minimally: ROLES maps every band to ['soch-executor', 'soch-code-verifier'] (output fields
      kept, so the result shape does not change) and decide.test.js's 'lite roles' / 'deep roles'
      asserts expect those names; case count unchanged. 5.2 lands first and its retired-name check
      scans decide.js. 5.3 rebases over these 5 lines and may drop the fields if it reshapes the output.
  - id: OQ-6
    blocking: false
    question: "With the band no longer encoded in the agent name, a session that forgets the `model` argument silently runs the deep verifier on sonnet. Add a self-report?"
    working_reading: >-
      Yes, cheap: the verifier's output contract starts with `Verifier model: <your model name>`, and
      cycle step 3 / orchestrator rule 4 void a report whose tier differs from the band's verifier
      cell and re-spawn with the cell's model. Effort cannot be self-checked; the executor needs no
      line because the verifier checks its work.
  - id: OQ-7
    blocking: false
    question: "Suggestion 3 (the deep band is almost never reached): any change now?"
    working_reading: >-
      No retune (D-018 cut-offs are data-owned; 5.4 produces the calibration data). One evidence-free
      safe addition: the routing session may route a task ABOVE its score's band, never below, with a
      one-line reason recorded on the task's state.md line (`T3 → 6 (2/1/2/1) band deep: <reason>`);
      the score stays as measured so 5.4's calibration data stays honest. Raising only adds cost and
      caution. D-026 records that the continuous totals of the Jev first pass are what reach > 7.5 today.
  - id: OQ-8
    blocking: false
    question: "Does CLAUDE_CODE_SUBAGENT_MODEL (evals --pin-subagents) still pin the model when the session passes `model` per call?"
    working_reading: >-
      Yes: Claude Code's subagent docs resolve the subagent model as (1) CLAUDE_CODE_SUBAGENT_MODEL,
      (2) the per-call model, (3) frontmatter, (4) the session model. The help line and evals/README say
      it pins the model while effort still follows the band. If the docs say otherwise when T3 runs, T3
      writes what the docs say and reports it.
  - id: OQ-9
    blocking: false
    question: "Should /soch-fleet and /soch-debug read the project profile (they do not today)?"
    working_reading: >-
      Yes, for routing.cutoffs and routing.bands. Without it a no-fable project would still spawn fable
      from /soch-fleet (deep verifier, integration verifier) and /soch-debug (deep executor never uses
      fable, but cut-offs would differ from /soch-cycle). Fleet's 'there is no profile' sentence goes.
  - id: OQ-10
    blocking: false
    question: "A machine without fable that uses a GLOBAL install has no way to apply the profile once for all projects (a global install ignores .soch/)."
    working_reading: >-
      Out of scope (it changes D-023's model of where the layer lives). CUSTOMIZING says to apply the
      profile in each project (--local). The scribe records one suggestion entry: 'a machine-wide
      profile for global installs'.
  - id: OQ-11
    blocking: false
    question: "What should a session do on a Claude Code whose Agent tool has no `effort` argument?"
    working_reading: >-
      Omit `effort` and keep `model`; the agent's frontmatter effort (standard band) applies. The
      routing text says so explicitly, so a session never fails a spawn on an unknown argument.
phase: "5.2"
verifier_tier: >-
  Max task score 5 → standard band: soch-code-verifier (sonnet/high), per D-018. This phase's own
  routing runs on the INSTALLED 0.17.0 roster (variant agents included); do not reinstall from this
  branch mid-phase. No security-auditor pass is needed: the deletion mechanism (D-025) is unchanged,
  only its list grows; the orchestrator may still opt in for T2.
waves:
  - step: S0
    reason: "orchestrating context: record BASE (git rev-parse HEAD) and the task → score lines in state.md"
  - wave: 1
    tasks: [5.2-T1]
    reason: "routing core; leaves every gate green with RETIRED still ['skills/soch-retro']"
  - wave: 2
    tasks: [5.2-T2]
    reason: "its tests assume the variants are gone from agents/ and routing.json has the new shape (T1); no dual-state branches"
  - wave: 3
    tasks: [5.2-T3]
    reason: "records and user-facing sweep; fills sizes measured after T1+T2; runs the six gates last"
must_haves:
  truths:
    - >-
      T-1 One agent per role. agents/ holds 11 files; soch-executor.md (opus/medium) and
      soch-code-verifier.md (sonnet/high) carry the standard band as frontmatter defaults with the RA
      reason comments and descriptions; their bodies are BASE's bodies (plus, for the verifier, the
      one VM sentence). The four variant files are deleted. budgets.json max_agents 11; budget.js
      reports 11/11 agents.
    - >-
      T-2 The band table is one piece of data. scripts/routing.json has `agents` (11 entries) and
      `bands` (cutoffs [3, 7.5]; lite/standard/deep × executor/verifier, values unchanged from D-018).
      soch-cycle and soch-orchestrator each carry the three table-B rows rendered from it exactly once;
      soch-fleet carries both compact lines, soch-debug the executor line. verify.js fails when any of
      these drifts from routing.json, or when routing.json's agents.soch-executor /
      agents.soch-code-verifier differ from bands.standard (N1, N2).
    - >-
      T-3 Per-call routing is explicit. cycle, fleet, debug and orchestrator tell the session to set
      `model` and `effort` explicitly to the band's values on every Agent call that spawns either
      agent, and to omit only `effort` on a Claude Code without it. The loss on older Claude Code (deep
      executor at medium; lite verifier at high) is stated in README (Install, EN/ES), CUSTOMIZING
      (EN/ES), both agents' reason comments and D-026. verify.js pins the per-call needle in all four (N3).
    - >-
      T-4 The verifier rule holds. A phase's verifier band = its highest task band (raised bands
      included); a repeat FAIL moves the task one band up as a model/effort change on the same agents
      (cycle step 3, orchestrator failure handling); fleet's per-phase and integration verifiers run at
      the band of the highest score. The verifier's report starts with `Verifier model: <name>`, and a
      report from another tier than the band's cell is void (cycle, orchestrator; pinned, N6).
    - >-
      T-5 Projects tune each band. The installer accepts routing.bands per OQ-1 and rejects, before
      anything is written, every malformed shape with one message each; agents.soch-executor,
      agents.soch-code-verifier and the four retired names fail with the routing.bands key to use;
      nothing about bands is written into installed files. The four routing texts read routing.bands
      at run time (verify check 9 pins it). IT-31 covers all of it.
    - >-
      T-6 Accounts without fable have a ready profile. profiles/no-fable.json parses, contains no
      'fable', installs cleanly with --project (no installed agent declares fable), and maps every
      fable slot of routing.json — a new fable slot without a mapping fails IT-32. CUSTOMIZING (EN/ES)
      and README (EN/ES) point to it.
    - >-
      T-7 An update from v0.17.0 removes the variants. RETIRED lists the four agent files (one source
      line). A global or --project install deletes them from the target, keeps user and unknown soch-*
      items byte-identical, keeps a local-layer agent of a retired name and prints one note for it
      (IT-30). IT-26..IT-29 still pass unchanged.
    - >-
      T-8 No shipped text names a retired item. A new verify check reads RETIRED from bin/install.js
      and fails when a scoped file names one (N4, N8). After T3, `grep -rlE
      "soch-(executor|code-verifier)-(lite|deep)"` outside .git lists only bin/install.js,
      scripts/install.test.js, CHANGELOG.md, docs/decisions.md, docs/learnings.md and docs/ files the
      orchestrating context or scribe wrote (planning, state).
    - >-
      T-9 Cut-offs unchanged. routing.json bands.cutoffs = [3, 7.5]; the table rows read '< 3',
      '3 – 7.5', '> 7.5'; the '8/8 only' sentence in the orchestrator stays. The band-raise rule (RAISE)
      is in cycle and orchestrator. D-026 names 5.4 as the source of calibration data and the Jev
      first pass as what reaches > 7.5 today.
    - >-
      T-10 Records. D-026 appended to docs/decisions.md (text D26); CHANGELOG '## [1.0.0] — unreleased'
      gains the CH2 bullets with breaking changes marked; package.json and plugin.json still read 0.17.0.
    - >-
      T-11 All six gates pass: verify.js, budget.js, evals/run.js --validate, install.test.js (33 cases),
      redact.test.js, decide.test.js (BASE's case count).
    - >-
      T-12 Hygiene. Three task commits on m5, never pushed, each ending with 'Co-Authored-By: Claude
      Fable 5.2 <noreply@anthropic.com>'. `git diff BASE` contains no local path, machine name, email,
      client, company or person name. docs/decision-log.jsonl stays empty; no live Jev consult.
  artifacts:
    - "agents/soch-executor.md, agents/soch-code-verifier.md (frontmatter description + comment; verifier VM sentence)"
    - "agents/soch-executor-lite.md, -deep.md, soch-code-verifier-lite.md, -deep.md (deleted)"
    - "scripts/routing.json (new shape RJ)"
    - "skills/soch-cycle, soch-fleet, soch-debug SKILL.md; agents/soch-orchestrator.md (routing text)"
    - "scripts/verify.js (checks 5, 6, 6b, 9; header; PASS line)"
    - "scripts/budgets.json (max_agents 11); scripts/decide.js (ROLES) + scripts/decide.test.js (2 asserts)"
    - "bin/install.js (RETIRED, routing.bands validation, banded/retired agent errors, overlay note, help); scripts/install.test.js (retargeted IT-2/3/6/8/10/12/14/24; IT-30..IT-32)"
    - "profiles/no-fable.json (new)"
    - "CUSTOMIZING.md, README.md (EN/ES); .claude-plugin/marketplace.json; package.json (description); CLAUDE.md (conventions, EN/ES); evals/run.js (help); evals/README.md (EN/ES)"
    - "CHANGELOG.md ([1.0.0] — unreleased), docs/decisions.md (D-026)"
  wiring:
    - "routing.json bands → verify.js renders ROWS + EXEC_LINE + VERIF_LINE → required in cycle/orchestrator (rows) and fleet/debug (lines); agents.<banded> == bands.standard.<role> → check 5 frontmatter equality → installed default = standard band"
    - "task score (+ optional RAISE) → band → table B cell (+ .soch/profile.json routing.bands at run time) → Agent call {subagent: soch-executor | soch-code-verifier, model, effort} → verifier's first line 'Verifier model:' → tier compared with the cell → void/re-spawn"
    - "repeat FAIL → next band → same agent, next cell's model/effort (cycle step 3, orchestrator failure handling, Jev escalation 'escalate' = one band up)"
    - ".soch/profile.json → bin/install.js readProfile (bands shape, banded/retired agent keys) → exit 1 before any write, or install with nothing band-related written"
    - "bin/install.js RETIRED (one line) → planRetired (unchanged) → '(retired)' lines; → verify retired-name check (names = basenames) over the scoped shipped text; → readProfile retired-agent message"
    - "profiles/no-fable.json → IT-32 (parse, no 'fable', covers every fable slot of routing.json, --project install clean) → CUSTOMIZING/README pointers"
    - "decide.js ROLES → task-routing result executor/verifier fields → decide.test.js 'lite roles'/'deep roles'"
tasks:
  - id: 5.2-T1
    title: "One executor and one verifier: agents (AG, VM), routing.json (RJ), routing texts (C, O, F, D), verify.js (V5, V6, V6B, V9), budgets, decide.js ROLES"
    files_modified: [agents/soch-executor.md, agents/soch-code-verifier.md, agents/soch-executor-lite.md, agents/soch-executor-deep.md, agents/soch-code-verifier-lite.md, agents/soch-code-verifier-deep.md, agents/soch-orchestrator.md, skills/soch-cycle/SKILL.md, skills/soch-fleet/SKILL.md, skills/soch-debug/SKILL.md, scripts/routing.json, scripts/verify.js, scripts/budgets.json, scripts/decide.js, scripts/decide.test.js]
    difficulty: {score: 5, steps: 2, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (standard band, opus/medium; installed 0.17.0 roster)"}
    done_when:
      - "Pre-flight, before any edit: apply V6B's scope and RETIRED (['skills/soch-retro'] at BASE) by grep. Expected: no hit outside T1's files. Any other hit → stop and report it (5.1-T3's sweep missed it; not T1's to fix)."
      - "AG and VM applied verbatim with the Edit tool; bodies otherwise byte-equal to BASE (`git diff BASE -- agents/soch-executor.md agents/soch-code-verifier.md` shows only frontmatter, comment and the VM sentence). The four variant files removed with `git rm` (explicit paths)."
      - "routing.json equals RJ. budgets.json: max_agents 11, nothing else."
      - "C1-C6, O1-O6, F1-F3, D1 applied verbatim (Edit tool, learnings 2026-09-30). `grep -nE 'soch-(executor|code-verifier)-(lite|deep)' skills agents -r` → empty."
      - "decide.js: only the ROLES constant changes (all three bands → ['soch-executor', 'soch-code-verifier']). decide.test.js: only the two role asserts change. `node scripts/decide.test.js` → PASS with BASE's case count."
      - "verify.js follows V5, V6, V6B, V9 and the header/PASS-line edits; no literal retired agent name in verify.js."
      - "Negative tests N1-N6, one at a time: copy the file to the scratchpad, plant, run `node scripts/verify.js`, show the FAIL line naming the file, restore from the copy (never git checkout: the tree is uncommitted)."
      - "`node scripts/verify.js` → PASS; `node scripts/budget.js` → WITHIN BUDGET — 11/11 agents, 12/12 skills; `node evals/run.js --validate` → ok; show outputs and the LF byte sizes of cycle, fleet, debug, orchestrator, executor, verifier."
      - "Commit by explicit paths on m5 (git add / git rm of exactly files_modified), message 'feat: one executor and one verifier; the band sets model and effort per call' + 2-4 sentence plain body + the Fable 5.2 trailer. Never push. Do NOT touch docs/state.md, docs/roadmap.md, CHANGELOG.md, docs/decisions.md."
  - id: 5.2-T2
    title: "Installer and profile: RETIRED + routing.bands validation + banded/retired agent errors + overlay note (IR2), tests retargeted + IT-30..IT-32 (IT2), profiles/no-fable.json (NF), CUSTOMIZING EN/ES (CU)"
    files_modified: [bin/install.js, scripts/install.test.js, profiles/no-fable.json, CUSTOMIZING.md]
    difficulty: {score: 5, steps: 2, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (standard band, opus/medium; installed 0.17.0 roster)"}
    depends_on: [5.2-T1]
    done_when:
      - "bin/install.js follows IR2 exactly; Node built-ins only; deletion still only via planRetired + the existing link guard; RETIRED stays one source line."
      - "install.test.js: IT-0..IT-29 keep their intent; the IT2 retarget list changes only the sample agent name (soch-executor → soch-researcher) and the new SRC_RES constant. IT-30, IT-31, IT-32 per IT2. `node scripts/install.test.js` → 'install.test.js: PASS (33 cases)'."
      - "profiles/no-fable.json equals NF byte-for-byte (LF, trailing newline)."
      - "A real run, not only a dry run (learnings 2026-08-30): seed a temp CLAUDE_CONFIG_DIR with the four variant agent files and agents/soch-mine.md, run `node bin/install.js --no-archify`, show the output and a listing of agents/ before and after. Then a temp project with `.soch/profile.json` = `{\"agents\":{\"soch-executor-lite\":{\"model\":\"haiku\"}}}`, `node bin/install.js --project --no-archify` → exit 1 with the replacement key, and no .claude/ written."
      - "CUSTOMIZING.md: CU1-CU9 applied in EN and ES; nothing else changes; no literal retired agent name."
      - "Negative tests: N7 (set routing.json bands.lite.verifier model to fable → IT-32 FAIL; restore), N8 (append 'soch-executor-lite' to CUSTOMIZING.md → verify FAIL from V6B; restore). Restore from scratchpad copies."
      - "`node scripts/verify.js` → PASS; `node scripts/budget.js` → WITHIN BUDGET."
      - "Commit by explicit paths, message 'feat: per-band profile keys, retired variant agents, a profile without the top tier' + plain body + trailer. Never push. Do NOT touch docs/state.md."
  - id: 5.2-T3
    title: "Records and sweep: README (RM), marketplace + package.json (MF), CLAUDE.md (CM), evals help (EV), CHANGELOG (CH2), D-026 (D26), final gates"
    files_modified: [README.md, .claude-plugin/marketplace.json, package.json, CLAUDE.md, evals/run.js, evals/README.md, CHANGELOG.md, docs/decisions.md]
    difficulty: {score: 2, steps: 1, ambiguity: 0, blast_radius: 1, retry_cost: 0, executor: "soch-executor-lite (lite band, sonnet/medium; installed 0.17.0 roster)"}
    depends_on: [5.2-T2]
    done_when:
      - "RM1-RM5, MF, CM, EV applied verbatim (EN and ES where given). package.json and plugin.json `version` unchanged (0.17.0); only package.json's description changes."
      - "CHANGELOG.md: CH2 bullets inserted into the existing '## [1.0.0] — unreleased' section (under its '### Changed' and '### Removed' headings, after 5.1's bullets), <n> filled from `node scripts/budget.js --json` (shippedBytes at BASE and now; the four variants' bytes from `git show BASE:`). Older sections untouched."
      - "docs/decisions.md: D26 appended after the last entry (D-025), <YYYY-MM-DD> = the day T3 runs; nothing else changes."
      - "OQ-8 check: read the Claude Code subagent documentation's model-resolution order if reachable; if it contradicts EV, write what it says and report it."
      - "`grep -rlE \"soch-(executor|code-verifier)-(lite|deep)\" --exclude-dir=.git .` → exactly bin/install.js, scripts/install.test.js, CHANGELOG.md, docs/decisions.md, docs/learnings.md (plus docs/planning.md / docs/state.md if the orchestrating context wrote them). Show it."
      - "All six gates, outputs shown: verify (PASS line), budget (11/11 agents, 12/12 skills, shipped bytes), evals --validate, install.test (33 cases), redact.test, decide.test (BASE's case count)."
      - "`git diff BASE` scanned for confidential strings (local paths, machine names, emails, client/company/person names): none."
      - "Commit by explicit paths, message 'docs: one executor and one verifier in the release notes and decisions' + plain body + trailer. Never push. Do NOT touch docs/state.md or docs/roadmap.md."
post_step:
  commits: >-
    Executors commit their own task (explicit paths, m5, never pushed). c1 = T1, c2 = T2, c3 = T3, then
    c4 = docs (planning.md, state.md, roadmap.md) by the orchestrating context after the scribe. Each
    message: a plain-language body of two to four sentences (no names, paths or issue references),
    ending with 'Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>'. If the phase verifier
    FAILs, fixes are new commits.
  scribe: >-
    Document stage:
    - Roadmap M5 cell, EN: '5.2 One executor and one verifier: ... without the top tier.' gains
      ' (done)'; ES: the matching 5.2 sentence gains ' (hecho)'.
    - state.md: a Done line with the four commits and the measured sizes; Next action → phase 5.3.
    - docs/suggestions.md: one S-NNN entry (status new): 'a machine-wide profile for global installs (OQ-10)'.
  human_verify: >-
    The maintainer, in a fresh session (learnings 2026-07-18: execute user-facing instructions before
    shipping):
    (1) On Claude Code 2.1.292 or later, install this branch into a temp CLAUDE_CONFIG_DIR, run
    /soch-cycle on the evals cycle-node-cli fixture and read the transcript: every Agent call to
    soch-executor / soch-code-verifier carries `model` and `effort` matching state.md's band, and the
    verifier's report starts with 'Verifier model:'.
    (2) Update from v0.17.0 (git worktree at 416f86e, install, then this branch's installer): the four
    variant agents and soch-retro are gone; a profile naming agents.soch-executor-lite stops the
    install with the routing.bands key.
    (3) A project with profiles/no-fable.json applied (--project): the installed debugger, auditor and
    architect declare opus; a task raised to deep spawns the verifier with model opus, effort xhigh.
    (4) Optional, costs money: one `evals/run.js --run --pin-subagents` case confirms the pinned model
    wins over the per-call model (OQ-8).
---

# Active Plan / Plan Activo — Phase 5.2: One executor and one verifier

## English

### Why this shape

The six agent files are two bodies kept in sync by a check. Since Claude Code 2.1.292 the Agent tool takes `effort` per call, which removes the reason D-011 gave for variants. So the band moves from the agent name to the call: one `soch-executor`, one `soch-code-verifier`, and the session sets `model` and `effort` from the band table on every spawn.

Three tasks, serial:

- **T1, the routing core.** Agents, the band table as data, the four texts that spawn executors and verifiers, the verify.js checks that replace variant body sync, the roster budget, and the band→agent constant in decide.js. It leaves every gate green on its own.
- **T2, the installer side.** Retire the four variants on update, validate the new profile keys, fail the old ones with a pointer to the new key, ship and test the no-fable profile, and document it all in CUSTOMIZING.
- **T3, records.** README, manifests, CLAUDE.md, the evals help, CHANGELOG and D-026, then the six gates on the final tree.

Each task is 10-30% of one context. Every new sentence is fixed below.

### Design choices

**Frontmatter = standard band, per call = the band (D-018 kept).** Both agents declare the standard band (executor opus/medium, verifier sonnet/high). A call that sets `model` and `effort` gets the band's values. A call without them, or a Claude Code whose Agent tool has no `effort` argument, runs the frontmatter. `model` per call works on every supported version, so the only loss on an older Claude Code is effort:

- the deep executor runs opus/**medium** instead of opus/high (the real loss);
- the lite verifier runs sonnet/**high** instead of sonnet/medium (costlier, not weaker);
- lite executor, standard band and deep verifier are unchanged.

This is stated in README (Install), CUSTOMIZING, both agents' reason comments and D-026.

**The table is data, the text is checked against it.** `scripts/routing.json` gets two parts: `agents` (the 11-agent roster, as today) and `bands` (cut-offs and the six cells). verify.js renders the three table-B rows and two compact lines from it and requires them verbatim in the routing texts. A prose-only retune fails verify; routing.json is outside the steward allowlist. So steward-gates.js needs no change.

**Self-report closes the new silent failure (OQ-6).** The band is no longer in the agent name, so a forgotten `model` argument would silently run the deep verifier on sonnet. The verifier now opens with `Verifier model: <name>`, and the routing session voids a report from another tier than the band's cell.

**Band raise, no retune (OQ-7, suggestion 3).** The cut-offs stay at 3 and 7.5. The session may route a task above its score's band, never below, with a reason on the task's state.md line. The score stays as measured, so 5.4's calibration data stays honest.

**Profile (OQ-1..OQ-3).** `routing.bands.<band>.<role>.{model,effort}` is read at run time like `routing.cutoffs`; the installer only validates it. `agents.soch-executor` / `agents.soch-code-verifier` and the four retired names are errors that name the key to use, because accepting them would be a silent no-op.

**Every spawner reads the profile (OQ-9).** /soch-fleet and /soch-debug now read `routing.cutoffs` and `routing.bands` like /soch-cycle; otherwise a no-fable project would still spawn fable from /soch-fleet.

**No-fable profile (OQ-4).** `profiles/no-fable.json`, not installed. It maps the three fable fixed roles to opus/high and the deep verifier to opus/xhigh. A test derives the fable slots from routing.json, so a future fable slot without a mapping fails.

**Retired on update (D-025 mechanism).** Four entries join `RETIRED`. The deletion code is unchanged. A local-layer agent with a retired name is kept (existing rule) and gets one note saying nothing routes to it.

**Bilingual convention.** Agent and skill bodies stay English (language.md rule 3); descriptions keep EN + ES; README, CUSTOMIZING, CLAUDE.md and evals/README change in both sections; CHANGELOG and decisions stay in the language written.

### Canonical texts

**RJ — scripts/routing.json (T1)**, exactly:

~~~~
{
  "agents": {
    "soch-executor": ["opus", "medium"],
    "soch-code-verifier": ["sonnet", "high"],
    "soch-orchestrator": ["opus", "high"],
    "soch-planner": ["opus", "high"],
    "soch-debugger": ["fable", "high"],
    "soch-security-auditor": ["fable", "high"],
    "soch-architect": ["fable", "high"],
    "soch-researcher": ["opus", "medium"],
    "soch-ui-researcher": ["opus", "high"],
    "soch-scribe": ["sonnet", "low"],
    "soch-mapper": ["haiku", "low"]
  },
  "bands": {
    "cutoffs": [3, 7.5],
    "lite": { "executor": ["sonnet", "medium"], "verifier": ["sonnet", "medium"] },
    "standard": { "executor": ["opus", "medium"], "verifier": ["sonnet", "high"] },
    "deep": { "executor": ["opus", "high"], "verifier": ["fable", "high"] }
  }
}
~~~~

**ROWS — rendered table B** (`c` = cutoffs, `x/y` = the cell joined with `/`, en dash U+2013, middle dot U+00B7):

~~~~
| Task score (0–8, four 0–2 signals: steps · ambiguity · blast radius · retry cost) | Band | soch-executor | soch-code-verifier |
|---|---|---|---|
| < 3 | lite | sonnet/medium | sonnet/medium |
| 3 – 7.5 | standard | opus/medium | sonnet/high |
| > 7.5 | deep | opus/high | fable/high |
~~~~

verify requires the three data rows. Their templates are `| < ${c0} | lite | … |`, `| ${c0} – ${c1} | standard | … |` and `| > ${c1} | deep | … |`.

**EXEC_LINE** = `executor <3 sonnet/medium · 3–7.5 opus/medium · >7.5 opus/high` and **VERIF_LINE** = `verifier <3 sonnet/medium · 3–7.5 sonnet/high · >7.5 fable/high`, both rendered from `bands`.

**PER_CALL** (cycle and orchestrator, after the table):

~~~~
**Per call (D-026):** one `soch-executor` and one `soch-code-verifier` serve every band. On every Agent call that spawns either, set `model` and `effort` explicitly to the band's values — the tool applies `effort` only when you set it. On a Claude Code without an `effort` argument (before 2.1.292), omit `effort` and keep `model`: the agent then runs at its frontmatter effort, the standard band's.
~~~~

The pinned needle (all four routing texts) is `set `model` and `effort` explicitly to the band's values`.

**RAISE** (cycle and orchestrator, right after PER_CALL):

~~~~
You may route a task above its score's band, never below, with a one-line reason (for example security or irreversibility): write it on the task's line as `T3 → 6 (2/1/2/1) band deep: <reason>`. The score stays as measured.
~~~~

The pinned needle is `never below, with a one-line reason`.

**PROFILE** (replaces the `**Project profile (D-023):**` paragraph in cycle and orchestrator; the bold label stays exactly `**Project profile (D-023):**` because verify check 9 pins it):

~~~~
**Project profile (D-023):** if `.soch/profile.json` exists, read it before scoring. Its `routing.cutoffs` replace 3 and 7.5 in this table (a Jev `total` is re-banded with them); each `routing.bands.<band>.<executor|verifier>` value replaces that cell's model or effort, and the call passes the replaced value (D-026); its `language` (`en` or `es`) fixes the reply language instead of detecting it. The other agents' model and effort overrides are already written into their installed files — never pass those per call.
~~~~

**AG — agent frontmatter + reason comment (T1).** Lines 2-8 of each file are replaced. The body below is unchanged, except for VM.

soch-executor:

~~~~
name: soch-executor
description: Implements one bounded task from a plan - writes code, runs tests, commits atomically. Use for every plan task; the caller sets model and effort from the task's difficulty band (D-018, D-026) - "execute this task", "implement the plan", "build this feature", "apply this simple edit", "this change is risky, go deep". ES triggers - ejecutar la tarea, implementar el plan, construir la funcionalidad, escribir el código, cambio pequeño, tarea compleja o crítica.
tools: Read, Write, Edit, Bash, Grep, Glob
model: opus
effort: medium
---
<!-- model: opus, effort: medium — the standard band (D-018) as the default: the routing session passes each task's band model and effort per call (D-026), so these lines apply only to a call without them, or to effort on a Claude Code without per-call effort (the deep band then runs at medium). Tasks arrive well-bounded and a verifier of the matching band gates the result, so slips are cheap to catch. -->
~~~~

soch-code-verifier:

~~~~
name: soch-code-verifier
description: Adversarially verifies completed work against the plan's must-haves — tries to DISPROVE that the goal was achieved. Use after a phase's execution; the caller sets model and effort from the phase's highest task band (D-018, D-026) - "verify this phase", "check the work", "is this actually done?", "deep check of this risky change". ES triggers - verificar la fase, revisar el trabajo, comprobar que funciona, revisión profunda, esto quedó bien?
tools: Read, Grep, Glob, Bash
model: sonnet
effort: high
---
<!-- model: sonnet, effort: high — the standard band (D-018) as the default; the routing session passes the phase's band per call (D-026): lite sonnet/medium (the dated 2026-09-30 exception to "never downgrade a verifier"), deep fable/high (it must out-think an opus/high executor). A lazy verifier fails silently by passing, so the default stays high. Read-only + test-running Bash: a verifier that can edit will "fix" instead of report. -->
~~~~

**VM — verifier output contract (T1).** In `## Output contract`, insert before `Report per must-have:` the sentence `Start with one line, `Verifier model: <your model name>`, so the caller can check you run at the phase's band. Then` and lowercase the following `Report` to `report`.

**Cycle edits (T1)**, in `skills/soch-cycle/SKILL.md` (no 5.1-T3 edits in this file; old text is exact):

- **C1**, step 2: ` Route by band table B:` → ` Route by band table B: each task's band gives the model and effort of its `soch-executor`; the phase's highest band gives those of its `soch-code-verifier`.`
- **C2**, the 3-row table plus its header → ROWS (header and separator included).
- **C3**, insert PER_CALL and RAISE as two paragraphs between the table and `**Jev first pass (D-019):**`. Keep one blank line around each.
- **C4**, the `**Project profile (D-023):**` paragraph → PROFILE.
- **C5**, `A phase's verifier tier = its highest-scoring task. Same contract in every variant — only the model and effort change.` → `A phase's verifier band = its highest task band, raised bands included.`
- **C6**, step 3:
  - the sentence from `Spawn the verifier tier of the phase's highest task score:` through `A verifier below the tier the score prescribes rubber-stamps.` → `Spawn `soch-code-verifier` with the verifier cell of the phase's highest band in table B, `model` and `effort` set on the call — read the scores and any raised band from state.md, never re-derive them. A verifier below the band the score prescribes rubber-stamps, so a report whose first line (`Verifier model: …`) names another model tier than the cell's is void: re-spawn with the cell's model.`
  - In the FAIL bullet, `(a repeat failure on the same task escalates one rung: lite → standard → deep)` → `(a repeat failure on the same task moves it one band up — lite → standard → deep — for its executor and the re-verification: the same agents with the next band's model and effort)`.
  - In `## Rules`, last bullet: `which picks both the executor and the verifier tier` → `which picks both bands`.

**Orchestrator edits (T1)**, in `agents/soch-orchestrator.md`:

- **O1**, rule 3 lead: `spawn by name; the executor and verifier tiers come from rule 7:` → `spawn by name; the model and effort of the executor and the verifier come from rule 7, per call:`
- **O2**, rule 3: the six lines `- soch-executor-lite …` through `- soch-code-verifier-deep …` → two lines:
  - `   - soch-executor — one bounded task per invocation; model and effort per call from the task's band (rule 7)`
  - `   - soch-code-verifier — adversarial verification; model and effort per call from the phase's highest band (rule 7)`
- **O3**, rule 4: `until a code-verifier of the tier rule 7 prescribes — a fresh context that did not do the work — has tried` → `until `soch-code-verifier` at the band rule 7 prescribes — a fresh context that did not do the work, whose report's first line names the band's model tier (another tier → void, re-spawn) — has tried`.
- **O4**, rule 7: ` Route by the band:` → ` Route by the band: the task's band gives its `soch-executor` call's model and effort; the phase's highest band gives its `soch-code-verifier`'s.` Then the table → ROWS, and PER_CALL plus RAISE are inserted after the table.
- **O5**, rule 7: the `**Project profile (D-023):**` paragraph → PROFILE. `A phase's verifier tier = its highest-scoring task.` → `A phase's verifier band = its highest task band, raised bands included.` The fixed-roles list, the state.md sentence and the '8/8' sentence stay.
- **O6**, `## Failure handling`: `escalate one rung: lite → standard → deep (executor and verifier alike)` → `move one band up: lite → standard → deep (executor and verifier alike — the same agents with the next band's model and effort)`.

**Fleet edits (T1)**, in `skills/soch-fleet/SKILL.md`:

- **F1**, the paragraph under `## Routing (D-018)` that starts `Every phase routes exactly like` → exactly:

~~~~
Every phase routes exactly like `/soch-cycle` step 2/3 — band table B, its per-call rule, band raises and the project profile (`routing.cutoffs`, `routing.bands`) included — from that phase's own plan (`docs/plans/phase-<n>.md` per-task `difficulty`): each task's band sets the model and effort of its `soch-executor` (executor <3 sonnet/medium · 3–7.5 opus/medium · >7.5 opus/high), the phase's highest band sets those of its `soch-code-verifier` (verifier <3 sonnet/medium · 3–7.5 sonnet/high · >7.5 fable/high), and on every such Agent call you set `model` and `effort` explicitly to the band's values (D-026). The `task → score (s/a/b/r)` lines are recorded in the phase's report — and in `docs/state.md` Current focus from this orchestrating context before fan-out — so each fresh Verify context reads them instead of re-deriving. The integration verifier runs at the band of the milestone's highest phase score. A verifier below the band the score prescribes rubber-stamps.
~~~~

- **F2**, step 4: `then that phase's own verifier at the tier of its highest task score (`soch-code-verifier-lite` / `soch-code-verifier` / `soch-code-verifier-deep`)` → `then that phase's own `soch-code-verifier` at the band of its highest task score`.
- **F3**, step 6: `spawn one final verifier at the tier of the milestone's highest phase score (<3 `soch-code-verifier-lite` · 3–7.5 `soch-code-verifier` · >7.5 `soch-code-verifier-deep`)` → `spawn one final `soch-code-verifier` at the band of the milestone's highest phase score`.

**Debug edit (T1)**, in `skills/soch-debug/SKILL.md`:

- **D1**, in the `fix_size: bounded` bullet: `and spawn the matching executor with the session file as context: `<3 soch-executor-lite` · `3–7.5 soch-executor` · `>7.5 soch-executor-deep`.` → `and spawn `soch-executor` at its band with the session file as context (executor <3 sonnet/medium · 3–7.5 opus/medium · >7.5 opus/high; a project's `routing.cutoffs` and `routing.bands` replace these, as in `/soch-cycle`): set `model` and `effort` explicitly to the band's values on the Agent call, omitting only `effort` on a Claude Code without it (D-026).`

**decide.js (T1).** `ROLES` keeps its three keys; each value becomes `['soch-executor', 'soch-code-verifier']`. Nothing else changes. In decide.test.js, the asserts labelled `'lite roles'` and `'deep roles'` expect `'soch-executor'` and `'soch-code-verifier'`.

**V5 — verify.js check 5 (T1).**

- **Constants.** `ROUTING` loads the new shape; `BANDED = { 'soch-executor': 'executor', 'soch-code-verifier': 'verifier' }`; `BAND_NAMES = ['lite', 'standard', 'deep']`.
- **Shape**, each failure as `scripts/routing.json: <what> (D-026)`:
  - `agents` and `bands` are objects;
  - `bands.cutoffs` is two ascending numbers within 0..8;
  - each band has `executor` and `verifier`, each a `[model, effort]` pair with the model in VALID_MODELS minus `inherit` and the effort in VALID_EFFORTS minus `inherit`.
- **Roster**: as today, against `ROUTING.agents`.
- **Defaults**: for each BANDED name, `ROUTING.agents[name]` deep-equals `ROUTING.bands.standard[role]`, else `scripts/routing.json: agents.<name> must equal bands.standard.<role> — the frontmatter default is the standard band (D-026)`. With the existing frontmatter check, the installed default is then the standard band.
- **Header comment 5:** `Routing (D-018, D-026): routing.json's agents roster equals agents/soch-*.md exactly, every agent's model/effort matches it, and soch-executor / soch-code-verifier match the standard band cell.`

**V6 — verify.js check 6, replacing variant body sync (T1).**

- **Delete** SYNC_FAMILIES and the sync loop.
- **Render** ROWS, EXEC_LINE and VERIF_LINE from `ROUTING.bands`.
- **Requirements:**
  - `skills/soch-cycle/SKILL.md` and `agents/soch-orchestrator.md`: each of the three data rows occurs exactly once; PER_CALL needle; RAISE needle; `Verifier model:`.
  - `skills/soch-fleet/SKILL.md`: EXEC_LINE, VERIF_LINE, PER_CALL needle.
  - `skills/soch-debug/SKILL.md`: EXEC_LINE, PER_CALL needle.
  - `agents/soch-code-verifier.md`: `` `Verifier model: <your model name>` ``.
- **Failure lines:** `<rel>: band table row missing or changed: '<row>' (D-026, scripts/routing.json)`, and `<rel>: missing '<needle>' (D-026)`.
- **Header comment 6:** `Band text (D-026): cycle and orchestrator carry table B rendered from routing.json bands; fleet and debug carry its compact lines; all four carry the per-call rule; the verifier reports its model.`

**V6B — verify.js check 6b, retired names (T1).**

- **Read RETIRED** from bin/install.js: the one line matching `/^const RETIRED = \[/`. Take the quoted entries; names = basename without `.md`.
- **Scope:**
  - every file under agents/, skills/ and decisions/;
  - bin/install.js, with the RETIRED line skipped;
  - scripts/decide.js, scripts/decide.test.js, scripts/routing.json;
  - README.md, CUSTOMIZING.md, CONTRIBUTING.md, SECURITY.md, CLAUDE.md, package.json;
  - .claude-plugin/*.json;
  - evals/run.js, evals/README.md, evals/suite.json;
  - .claude/agents/soch-steward.md.
- **Rule.** A match of `(?<![a-z0-9-])<name>(?![a-z0-9-])` fails with `<rel>: names <name>, a retired core item (RETIRED in bin/install.js, D-026)`. History (CHANGELOG.md, docs/) and install.test.js are out of scope.
- **Header line:** `6b. no shipped text names an item the installer's RETIRED list retired.`

**V9 — check 9 needles (T1).** Add `routing.bands.<band>.<executor|verifier>` to cycle and orchestrator. Add `` `routing.bands` `` to fleet and debug. The existing `Project profile (D-023)` needles stay.

**PASS line (T1).** `D-018 routing, variant body sync,` → `D-018/D-026 routing and band text, retired names,`.

**Negative tests (T1).** For each one: plant, run, expect a FAIL naming the file, then restore from the scratch copy.

- N1: in soch-cycle's deep row, change `fable/high` to `opus/high`.
- N2: in routing.json, set agents.soch-executor to `["opus", "high"]`. This expects the standard-band FAIL and the frontmatter FAIL.
- N3: delete the PER_CALL needle from soch-debug.
- N4: append the bare word `soch-retro` to README.md.
- N5: copy agents/soch-executor.md to agents/soch-executor-lite.md (roster FAIL), then delete the copy.
- N6: delete the VM sentence from soch-code-verifier.

**IR2 — bin/install.js (T2).**

- **RETIRED** (one line): `const RETIRED = ['skills/soch-retro', 'agents/soch-executor-lite.md', 'agents/soch-executor-deep.md', 'agents/soch-code-verifier-lite.md', 'agents/soch-code-verifier-deep.md'];`
- **Constants:**
  - `BANDED = { 'soch-executor': 'executor', 'soch-code-verifier': 'verifier' }`;
  - `BANDS = ['lite', 'standard', 'deep']`;
  - `CALL = { model: ['fable', 'opus', 'sonnet', 'haiku'], effort: ['low', 'medium', 'high', 'xhigh', 'max'] }`;
  - `RETIRED_AGENTS` = names from the RETIRED entries that start with `agents/`.
- **readProfile, agents loop.** Before the `!core.includes(name)` test, in this order:
  - a BANDED name → `agents.<name> is routed per call by band (D-026) — set routing.bands.<lite|standard|deep>.<role> instead`;
  - a RETIRED_AGENTS name → `agents.<name> was retired (D-026) — set routing.bands.<band>.<role> instead`, where band and role come from `^soch-(executor|code-verifier)-(lite|deep)$` (`code-verifier` → `verifier`). With no match: `agents.<name> was retired (D-026)`.
  - One message per entry; no path in any message (IT-23 stays valid).
- **readProfile, routing.** Allowed keys become `cutoffs, bands` (message `(allowed: cutoffs, bands)`). When `bands` is present:
  - `routing.bands must be an object`;
  - per key not in BANDS: `routing.bands: unknown band <k> (allowed: lite, standard, deep)`;
  - per band whose value is not a non-empty object: `routing.bands.<band> must be an object setting executor and/or verifier`;
  - per unknown role: `routing.bands.<band>: unknown role <k> (allowed: executor, verifier)`;
  - per role whose value is not a non-empty object: `routing.bands.<band>.<role> must be an object setting model and/or effort`;
  - per unknown key: `routing.bands.<band>.<role>: unknown key <k> (allowed: model, effort)`;
  - per bad value: `routing.bands.<band>.<role>.<k> <v> — expected one of <CALL list joined by |>`.
  - `<k>` and `<v>` go through `show()`. Nothing about bands is planned as a write.
- **planLocal, non-uninstall.** For each overlay agent whose name is in RETIRED_AGENTS, push `{action:'note', text: `  ! agents/<n>.md: names an agent retired in 1.0.0 (D-026) — nothing routes to it; soch-executor and soch-code-verifier take the band's model and effort per call``.
- **Header comment.**
  - The profile example becomes `{"language":"auto|en|es", "agents":{"soch-researcher":{"effort":"high"}}, "routing":{"cutoffs":[3,7.5],"bands":{"deep":{"verifier":{"model":"opus","effort":"xhigh"}}}}}`.
  - Add the sentence: `routing.bands is only validated here: the routing steps read it at run time and pass it per Agent call (D-026). agents.soch-executor, agents.soch-code-verifier and retired agent names are errors.`
- **No other behaviour changes.**

**IT2 — tests (T2).**

- **Retarget.** In IT-2, IT-3, IT-6 (the four `agents.soch-executor` error rows), IT-8, IT-10, IT-12, IT-14 and IT-24:
  - the profile/overlay sample agent `soch-executor` → `soch-researcher`;
  - add `const SRC_RES = path.join(REPO, 'agents', 'soch-researcher.md')` and use it wherever those cases used SRC_EXEC;
  - the expected strings follow, e.g. `kept soch-researcher`.
  - IT-1 keeps SRC_EXEC. The header range becomes IT-0..IT-32.
- **IT-30, update from a v0.17.0 layout.**
  - **Global.** Seed the target with the four variant agent files ('old'), `agents/soch-mine.md` and `agents/other.md`.
    - Run: exit 0; the Done count equals CORE_ITEMS.
    - The four files are gone, and each has an `- agents/<name>.md  (retired)` line.
    - The output has `4 retired core item(s) removed.`.
    - soch-mine and other are byte-identical.
  - **--project.** Use `.soch/agents.local/soch-executor-deep.md` = AGENT('soch-executor-deep') and a stale `.claude/agents/soch-executor-deep.md`.
    - The local file is installed.
    - There is no `(retired)` line for it.
    - The `names an agent retired in 1.0.0` note is printed once.
    - `.soch` is byte-identical.
- **IT-31, band profile.**
  - **Valid profile.** `{"routing":{"cutoffs":[3,7.5],"bands":{"lite":{"executor":{"model":"haiku"}},"deep":{"verifier":{"model":"opus","effort":"xhigh"}}}}}` exits 0. The installed soch-executor.md and soch-code-verifier.md are byte-identical to the core, and no `~ agents/` line is printed.
  - **Error table.** Each row: exit 1, exactly one `  x ` line containing the substring, and no `.claude` written.
    - `{"routing":{"bands":[]}}` → `routing.bands must be an object`
    - `{"routing":{"bands":{"medium":{}}}}` → `unknown band "medium"`
    - `{"routing":{"bands":{"deep":{}}}}` → `routing.bands.deep must be an object setting executor and/or verifier`
    - `{"routing":{"bands":{"deep":{"auditor":{"model":"opus"}}}}}` → `unknown role "auditor"`
    - `{"routing":{"bands":{"lite":{"executor":{}}}}}` → `routing.bands.lite.executor must be an object setting model and/or effort`
    - `{"routing":{"bands":{"lite":{"executor":{"tools":"x"}}}}}` → `unknown key "tools"`
    - `{"routing":{"bands":{"lite":{"executor":{"model":"inherit"}}}}}` → `routing.bands.lite.executor.model "inherit"`
    - `{"routing":{"bands":{"deep":{"verifier":{"effort":"extreme"}}}}}` → `routing.bands.deep.verifier.effort "extreme"`
    - `{"agents":{"soch-executor":{"model":"sonnet"}}}` → `routing.bands.<lite|standard|deep>.executor`
    - `{"agents":{"soch-code-verifier":{"effort":"high"}}}` → `routing.bands.<lite|standard|deep>.verifier`
    - `{"agents":{"soch-executor-lite":{"model":"haiku"}}}` → `routing.bands.lite.executor`
    - `{"agents":{"soch-code-verifier-deep":{"model":"opus"}}}` → `routing.bands.deep.verifier`
- **IT-32, the no-fable profile.**
  - Read `profiles/no-fable.json`. It parses, and its text has no `fable`.
  - Coverage, from `scripts/routing.json`:
    - every `agents` entry whose model is `fable` has `agents.<name>.model` in the profile;
    - every `bands` cell whose model is `fable` has `routing.bands.<band>.<role>.model`.
  - Copy it to `.soch/profile.json` and run `--project`: exit 0, and no installed `agents/*.md` has a `model: fable` frontmatter line.

**NF — profiles/no-fable.json (T2)**, exactly:

~~~~
{
  "agents": {
    "soch-architect": { "model": "opus", "effort": "high" },
    "soch-debugger": { "model": "opus", "effort": "high" },
    "soch-security-auditor": { "model": "opus", "effort": "high" }
  },
  "routing": {
    "bands": {
      "deep": { "verifier": { "model": "opus", "effort": "xhigh" } }
    }
  }
}
~~~~

**CU — CUSTOMIZING.md (T2).** EN first, then the same edit in ES.

- **CU1**, the tree line.
  - EN: `language, per-agent model and effort, routing cut-offs` → `language, per-agent model and effort, routing cut-offs and bands`
  - ES: `idioma, modelo y esfuerzo por agente, cortes del ruteo` → `idioma, modelo y esfuerzo por agente, cortes y bandas del ruteo`
- **CU2**, both example JSON blocks become:

~~~~
{
  "language": "es",
  "agents": {
    "soch-researcher": { "effort": "high" }
  },
  "routing": {
    "cutoffs": [2.5, 7],
    "bands": {
      "lite": { "executor": { "model": "haiku" } },
      "deep": { "verifier": { "effort": "max" } }
    }
  }
}
~~~~

- **CU3**, the `agents.<name>.model` row, last sentence.
  - EN: `` `<name>` must be a core agent, for example `soch-executor`. `` → `` `<name>` must be a core agent other than `soch-executor` and `soch-code-verifier`, for example `soch-researcher`. ``
  - ES: `` `<name>` debe ser un agente del núcleo, por ejemplo `soch-executor`. `` → `` `<name>` debe ser un agente del núcleo distinto de `soch-executor` y `soch-code-verifier`, por ejemplo `soch-researcher`. ``
- **CU4**, the `routing.cutoffs` effect.
  - EN: `Read by the routing steps of `/soch-cycle`, `/soch-fleet`, `/soch-debug` and soch-orchestrator: they replace the default difficulty band limits (3 and 7.5) that pick each task's band. A Jev score is re-banded with them too.`
  - ES: `Los leen los pasos de ruteo de `/soch-cycle`, `/soch-fleet`, `/soch-debug` y soch-orchestrator: reemplazan los límites de banda de dificultad por defecto (3 y 7.5) que eligen la banda de cada tarea. Un puntaje de Jev también se reubica con ellos.`
- **CU5**, two new rows after `routing.cutoffs`.
  - EN:
    - `` | `routing.bands.<band>.<role>.model` | `fable`, `opus`, `sonnet`, `haiku` | `<band>` is `lite`, `standard` or `deep`; `<role>` is `executor` or `verifier`. Replaces that cell of the band table: the same routing steps read it when they run and pass it on each Agent call to `soch-executor` or `soch-code-verifier`. Nothing is written into the installed agent files. | ``
    - `` | `routing.bands.<band>.<role>.effort` | `low`, `medium`, `high`, `xhigh`, `max` | Same, for effort. Needs Claude Code 2.1.292 or later (see below). | ``
  - ES:
    - `` | `routing.bands.<band>.<role>.model` | `fable`, `opus`, `sonnet`, `haiku` | `<band>` es `lite`, `standard` o `deep`; `<role>` es `executor` o `verifier`. Reemplaza esa celda de la tabla de bandas: los mismos pasos de ruteo la leen al correr y la pasan en cada llamada Agent a `soch-executor` o `soch-code-verifier`. No se escribe nada en los archivos instalados de los agentes. | ``
    - `` | `routing.bands.<band>.<role>.effort` | `low`, `medium`, `high`, `xhigh`, `max` | Igual, para el esfuerzo. Requiere Claude Code 2.1.292 o posterior (ver abajo). | ``
- **CU6**, the sentence after the table.
  - EN: `Each entry under `agents` must set `model`, `effort`, or both.` → `Each entry under `agents`, and each `<role>` under `routing.bands`, must set `model`, `effort`, or both. `soch-executor` and `soch-code-verifier` get their model and effort from the band of each task, so an `agents` entry for either of them, or for one of the four variant agents that 1.0.0 retired, is an error whose message names the `routing.bands` key to use.`
  - ES: `Cada entrada bajo `agents` debe definir `model`, `effort` o ambos.` → `Cada entrada bajo `agents`, y cada `<role>` bajo `routing.bands`, debe definir `model`, `effort` o ambos. `soch-executor` y `soch-code-verifier` toman su modelo y esfuerzo de la banda de cada tarea, así que una entrada de `agents` para cualquiera de ellos, o para uno de los cuatro agentes variantes que retiró la 1.0.0, es un error cuyo mensaje nombra la clave de `routing.bands` que corresponde.`
  - The installer-error sentence that follows stays.
- **CU7**, a new paragraph after CU6.
  - EN: `**Claude Code version.** The band's effort is passed on each call, which needs Claude Code 2.1.292 or later. An earlier version ignores it and runs both agents at the effort in their files, the standard band's: the executor at `medium` (so a deep-band task loses its `high` effort) and the verifier at `high`. The band's model still applies. `effort` values under `routing.bands` are not applied there either.`
  - ES: `**Versión de Claude Code.** El esfuerzo de la banda se pasa en cada llamada, lo que requiere Claude Code 2.1.292 o posterior. Una versión anterior lo ignora y corre ambos agentes con el esfuerzo de sus archivos, el de la banda estándar: el ejecutor en `medium` (así una tarea de banda profunda pierde su esfuerzo `high`) y el verificador en `high`. El modelo de la banda sí se aplica. Los valores `effort` bajo `routing.bands` tampoco se aplican allí.`
- **CU8**, a new subsection right before `### Applying your changes` / `### Aplicar tus cambios`.
  - EN: `### Without the top model tier` / `If your account cannot use `fable`, start from [`profiles/no-fable.json`](profiles/no-fable.json) in the core repo: copy it to `.soch/profile.json` (or merge its keys into the profile you have) and apply with `--project` or `--local`. It moves every `fable` slot to opus: soch-debugger, soch-security-auditor and soch-architect to opus/high, and the deep band's verifier to opus/xhigh, one effort step above the opus/high executor it checks. A global install ignores `.soch/`, so apply it in each project.`
  - ES: `### Sin el nivel de modelo más alto` / `Si tu cuenta no puede usar `fable`, parte de [`profiles/no-fable.json`](profiles/no-fable.json) del repo central: cópialo a `.soch/profile.json` (o une sus claves al perfil que ya tienes) y aplícalo con `--project` o `--local`. Mueve cada puesto de `fable` a opus: soch-debugger, soch-security-auditor y soch-architect a opus/high, y el verificador de la banda profunda a opus/xhigh, un paso de esfuerzo por encima del ejecutor opus/high que revisa. Una instalación global ignora `.soch/`, así que aplícalo en cada proyecto.`
  - If the ES heading for "Applying your changes" differs, use the ES section's matching heading.
- **CU9**, "Overriding a core agent", appended to its last paragraph.
  - EN: ` For `soch-executor` and `soch-code-verifier`, the band's model and effort are passed on every call and win over your file's frontmatter; set them under `routing.bands`.`
  - ES: ` Para `soch-executor` y `soch-code-verifier`, el modelo y el esfuerzo de la banda se pasan en cada llamada y ganan sobre el frontmatter de tu archivo; defínelos bajo `routing.bands`.`

**RM — README.md (T3).**

- **RM1**, the intro paragraph: `Fifteen core agents` → `Eleven core agents`; ES `Quince agentes centrales` → `Once agentes centrales`.
- **RM2**, the D-018 bullet.
  - EN, append: ` One `soch-executor` and one `soch-code-verifier` serve every band: the session passes the band's model and effort on each call (D-026).`
  - ES, append: ` Un solo `soch-executor` y un solo `soch-code-verifier` sirven a todas las bandas: la sesión pasa el modelo y el esfuerzo de la banda en cada llamada (D-026).`
- **RM3**: `**15 core agents**` → `**11 core agents**`; `**15 agentes centrales**` → `**11 agentes centrales**`.
- **RM4**, a new bullet after the decision-layer bullet of the install section.
  - EN: `- **Claude Code version:** the band's effort is passed per call, which needs Claude Code 2.1.292 or later. On an earlier version both agents run at the standard band's effort (executor medium, verifier high), so deep-band tasks execute at medium; models still follow the band. See [CUSTOMIZING.md](CUSTOMIZING.md).`
  - ES: `- **Versión de Claude Code:** el esfuerzo de la banda se pasa en cada llamada, lo que requiere Claude Code 2.1.292 o posterior. En una versión anterior ambos agentes corren con el esfuerzo de la banda estándar (ejecutor medium, verificador high), así que las tareas de banda profunda se ejecutan en medium; los modelos sí siguen la banda. Ver [CUSTOMIZING.md](CUSTOMIZING.md).`
- **RM5**, the Customize bullet.
  - EN: `language, per-agent model and effort, routing cut-offs.` → `language, per-agent model and effort, routing cut-offs and band models. Without the `fable` tier, start from `profiles/no-fable.json`.`
  - ES: `idioma, modelo y esfuerzo por agente, cortes del ruteo.` → `idioma, modelo y esfuerzo por agente, cortes y bandas del ruteo. Sin el nivel `fable`, parte de `profiles/no-fable.json`.`

**MF — manifests (T3).**

- marketplace.json: `15 tiered agents` → `11 tiered agents` and `15 agentes por nivel` → `11 agentes por nivel`.
- package.json `description`: `15 core agents` → `11 core agents`.

**CM — CLAUDE.md (T3)**, in the Conventions line.

- EN: `per the D-018 table (verify.js enforces it) with a one-line reason.` → `per the D-018 table (verify.js enforces it) with a one-line reason; soch-executor and soch-code-verifier declare the standard band and get each band's model and effort per call (D-026).`
- ES: `según la tabla D-018 (verify.js lo exige) con una razón de una línea.` → `según la tabla D-018 (verify.js lo exige) con una razón de una línea; soch-executor y soch-code-verifier declaran la banda estándar y reciben el modelo y el esfuerzo de cada banda en cada llamada (D-026).`
- Rule 4 is unchanged: its values still hold.

**EV — evals (T3).**

- run.js help: `--pin-subagents  also run subagents on the model under test (CLAUDE_CODE_SUBAGENT_MODEL)` → `--pin-subagents  also run subagents on the model under test (CLAUDE_CODE_SUBAGENT_MODEL, which outranks the per-call model; effort still follows the band, D-026)`.
- evals/README:
  - EN: `(with `--pin-subagents` to test a tier for the whole team)` → `(with `--pin-subagents` to test a tier for the whole team: it pins every subagent's model, while effort still follows each task's band)`.
  - ES: `(con `--pin-subagents` para evaluar un nivel para todo el equipo)` → `(con `--pin-subagents` para evaluar un nivel para todo el equipo: fija el modelo de cada subagente, mientras el esfuerzo sigue la banda de cada tarea)`.

**CH2 — CHANGELOG.md (T3)**, into the existing `## [1.0.0] — unreleased`:

Under `### Changed`, after 5.1's bullets:

~~~~
- **One executor and one verifier (D-026)** — `soch-executor` and `soch-code-verifier` serve every difficulty band: the session sets `model` and `effort` on each Agent call from the band table, now data in `scripts/routing.json` and checked against the routing text by `verify.js`. Same cut-offs (3, 7.5) and the same model/effort per band as D-018. Per-call effort needs Claude Code 2.1.292 or later; an earlier version runs the standard band's effort (the deep-band executor at medium). The verifier names its model on its first line, and a report from another model tier than the band's is void. The routing session may raise a task's band, never lower it, with a one-line reason. /soch-fleet and /soch-debug now read the project profile's cut-offs and bands too. Shipped core from <n> to <n> bytes.
- **Project profile** — new keys `routing.bands.<lite|standard|deep>.<executor|verifier>.{model,effort}`, read at run time by the routing steps. **Breaking:** `agents.soch-executor`, `agents.soch-code-verifier` and the four retired variant names are install errors that name the key to use. `profiles/no-fable.json` is a ready, tested profile for accounts without the `fable` tier.
- **verify.js** — variant body sync is replaced by checks that the band-table text matches `routing.json`, that the two banded agents default to the standard band, that every routing text carries the per-call rule, and that no shipped text names a retired item.
- **Budgets** — `max_agents` 15 → 11.
~~~~

Under `### Removed`:

~~~~
- **soch-executor-lite, soch-executor-deep, soch-code-verifier-lite, soch-code-verifier-deep** — **Breaking:** spawn `soch-executor` / `soch-code-verifier` with the band's `model` and `effort` instead. An update removes the installed copies (the installer's retired list, D-025); a local-layer agent of the same name is kept, and the installer notes that nothing routes to it.
~~~~

**D26 — docs/decisions.md (T3)**, appended after D-025. The date is the day T3 runs.

~~~~
## D-026 — One executor and one verifier: the band sets model and effort per call; per-band profile keys; a profile without the top tier (<YYYY-MM-DD>)

**Decision:**
- **One agent per role.** `soch-executor` and `soch-code-verifier` replace the six files of D-011/D-018; the `-lite` and `-deep` variants are retired. The D-018 band table is unchanged (cut-offs 3 and 7.5; lite sonnet/medium · sonnet/medium, standard opus/medium · sonnet/high, deep opus/high · fable/high) and is now data: `scripts/routing.json` → `bands`. The routing texts (soch-cycle, soch-fleet, soch-debug, soch-orchestrator) set `model` and `effort` explicitly on every Agent call that spawns either agent: the task's band for the executor, the phase's highest band for the verifier. A repeat FAIL moves a task one band up: the same agents with the next band's values.
- **Defaults and older Claude Code.** Both agents' frontmatter is the standard band. A call without arguments, or a Claude Code before 2.1.292 (its Agent tool has no `effort` argument), runs the frontmatter effort; `model` per call works on every supported version. What is lost there: the deep executor runs opus/medium instead of opus/high; the lite verifier runs sonnet/high instead of sonnet/medium (costlier, not weaker). README (Install), CUSTOMIZING and both agents' reason comments say so.
- **Self-report.** The verifier's report starts with `Verifier model: <name>`; a report from another model tier than the band's verifier cell is void and the verifier is re-spawned with the cell's model. Effort cannot be self-checked.
- **Band raise.** The routing session may route a task above its score's band, never below, with a one-line reason on the task's state.md line; the score stays as measured.
- **Profile (amends D-023).** `.soch/profile.json` gains `routing.bands.<lite|standard|deep>.<executor|verifier>.{model,effort}` (models fable|opus|sonnet|haiku, efforts low|medium|high|xhigh|max; no `inherit`, a per-call value must be concrete). It is read at run time by the four routing texts, like `routing.cutoffs`; the installer validates it before anything is written and writes nothing for it. `agents.soch-executor`, `agents.soch-code-verifier` and every retired variant name under `agents` stop the install with a message naming the `routing.bands` key to use. A `.soch/agents.local/` override of either agent still replaces its body, but the per-call values win over its frontmatter.
- **Without the top tier.** `profiles/no-fable.json` (not installed; CUSTOMIZING and README point to it) maps every `fable` slot to opus: soch-debugger, soch-security-auditor and soch-architect to opus/high, and the deep verifier to opus/xhigh, one effort step above the opus/high executor it checks. `scripts/install.test.js` fails when `routing.json` gains a fable slot the profile does not map.
- **Retired on update.** The installer's RETIRED list (D-025) gains the four variant agents; `max_agents` 15 → 11.
- **Cut-offs unchanged.** 3 and 7.5 are data-owned (D-018). With the integer planner rubric only 8/8 reaches the deep band; what reaches > 7.5 today are the continuous totals of the Jev first pass. Phase 5.4 produces the band calibration data any retune needs; a retune is a `routing.json` change through the exception queue.
- **verify.js.** Check 5 reads the new `routing.json` (11-agent roster; each banded agent equals the standard cell). Check 6 (variant body sync, S-003) is replaced by band-text checks: cycle and orchestrator carry the three table rows rendered from `routing.json`, fleet and debug the compact lines, all four the per-call rule. A new check 6b fails when shipped text names an item of the installer's RETIRED list.

**Reason:** six files held two bodies that differed in two frontmatter lines, kept equal by a check. Since Claude Code 2.1.292 the Agent tool takes `effort` per call, which removes the reason D-011 gave for variants ("Claude Code cannot override effort per Agent call"). One file per role is smaller (−4 agents, about <n> bytes of shipped core), and the band table becomes one piece of data that verify.js checks against the text.
- *Why per-call values are acceptable now, though D-023 rejected them:* D-023 rejected them because effort per call depended on the Claude Code version and frontmatter was checkable. The frontmatter default is now the standard band, so an older version degrades to a known, documented band instead of failing. And verify.js checks the band text against `routing.json`.
- *Why `agents.soch-executor` is an error, not an alias:* the per-call model always wins over the installed frontmatter, so an accepted entry would silently do nothing.
- *Why the band profile is read at run time:* its values are passed per call, so they never need to be written into a file; cut-offs and language already work this way.

**Amends:** D-011 (per-task effort no longer needs a variant definition; its "cannot override effort per Agent call" no longer holds from Claude Code 2.1.292); D-018 (the executor and verifier columns name one agent each with model/effort per band; the escalation ladder is a band change; verify.js no longer checks variant body sync; the session may raise a band with a reason); D-023 (band model/effort are passed per call — its rejected alternative is adopted for these two agents — and the profile gains `routing.bands`); D-025 (RETIRED gains four agents).
**Alternatives:** keep the variants (rejected — three copies of one body and four more files in every install); per-call `model` only, with effort from variant files (rejected — keeps the duplication for one field); writing `routing.bands.standard` into the installed frontmatter so an older Claude Code keeps a profiled standard effort (rejected — a second code path for the fallback only); aliasing `agents.soch-executor` to `routing.bands.standard.executor` (rejected — the installer never writes `.soch/`, and every runtime reader would need the alias too); retuning the cut-offs now (rejected — no calibration data before phase 5.4).
~~~~

### Tasks, scores, waves

| Task | Scope | Score (s/a/b/r) | D-018 executor (installed 0.17.0 roster) | Files | Wave |
|---|---|---|---|---|---|
| — | S0: BASE + scores into state.md | — | orchestrating context | — | before 1 |
| 5.2-T1 | AG, VM, RJ, C1-C6, O1-O6, F1-F3, D1, V5/V6/V6B/V9, budgets, ROLES; N1-N6 | 5 (2/1/1/1) | soch-executor (opus/medium) | 15 | 1 |
| 5.2-T2 | IR2, IT2 (retarget + IT-30..32), NF, CU1-CU9; N7-N8 | 5 (2/1/1/1) | soch-executor (opus/medium) | 4 | 2 |
| 5.2-T3 | RM, MF, CM, EV, CH2, D26; final gates | 2 (1/0/1/0) | soch-executor-lite (sonnet/medium) | 8 | 3 |

**Shared files.** None between tasks. T1 → T2 → T3 are serial because of semantic coupling: T2's tests assume T1's tree, and T3 measures the final tree.

**Verifier.** soch-code-verifier (sonnet/high), on T-1..T-12. It:

- diffs both agent bodies against `git show BASE:`;
- re-renders ROWS from routing.json by hand and greps them;
- re-runs all six gates;
- re-runs at least N1, N4 and N7;
- reads IT-30..IT-32 for unconditional assertions;
- greps `git diff BASE` for confidential strings.

### Locked decisions traced

- **D-018:**
  - the cut-offs and the six cells are unchanged (RJ);
  - verifier band = the highest task band;
  - escalation is one band up;
  - fixed roles are unchanged;
  - the planner still emits per-task `difficulty`, and the session records score lines before spawning;
  - the '8/8 only' sentence stays.
- **D-011:** the rubric is unchanged. Its variant rationale is amended in D26.
- **D-023:**
  - the installer only reads `.soch/` and validates before any write (IT-31);
  - the overlay still wins by name (IT-30);
  - runtime reading mirrors `routing.cutoffs`;
  - its rejected alternative is reversed with a reason in D26.
- **D-025:** the RETIRED mechanism is unchanged and the list grows. IT-26..IT-29 pass unchanged.
- **D-024 / constitution:**
  - simplicity: −4 agents, net shipped bytes down;
  - max_agents lowered as asked;
  - routing.json and the installer stay maintainer-only, and steward-gates.js is unchanged (finding).
- **D-019/D-021:**
  - the Jev guide is untouched;
  - decide.js changes only ROLES;
  - no live consult, and the decision log stays empty.
- **D-015:** gate text untouched.
- **D-013:** the new invariants go into verify.js and install.test.js, not hooks.
- **D-003 / language.md:**
  - bodies English;
  - descriptions EN + ES;
  - README, CUSTOMIZING, CLAUDE.md and evals/README change in both sections;
  - this plan is EN + ES.
- **Learnings applied:**
  - negative tests prove the verifier (2026-07-18);
  - user-facing install steps are executed (2026-07-18, 2026-08-30);
  - negative tests restore from a scratch copy (2026-09-30);
  - Edit over generated scripts for doc text (2026-09-30).

### Out of scope (with reason)

- **Changing the D-018 cut-offs or cells.** They are data-owned; phase 5.4 produces the calibration data.
- **decide.js's `bandOf` hard-coding 3/7.5.** It duplicates `routing.json` cutoffs, but decide.js ships standalone without routing.json. Seam with 5.3/5.4.
- **A machine-wide profile for global installs (OQ-10).** It changes D-023's layer model. It becomes a suggestion entry.
- **Jev guide text (decisions/jev.md).** No variant names are in it. Its raise wording is 5.3's.
- **The constitution's "ceilings set to the size of the core at v0.17.0".** It is maintainer-only text, and it was already inexact after 5.1 lowered max_skills.
- **A live `evals/run.js --run`.** It costs money; it is human_verify (4) and part of 5.4.
- **Version bump.** That is phase 5.5.

### Riskiest assumption

The plan assumes that a session reliably sets both `model` and `effort` on every Agent call that spawns the executor or the verifier. Before, the agent's name encoded the band; now only the text does, and verify.js can pin the text but not the call.

- **A forgotten `model`.** It silently runs the standard model. The verifier's `Verifier model:` line catches this for the verifier, which is the dangerous case (a deep phase checked by sonnet), and the verifier catches a weaker executor's work.
- **A forgotten `effort`.** It cannot be self-checked, and it degrades to the standard band's effort, the same as an older Claude Code.

Human-verify step (1) reads a real transcript to confirm the calls carry both arguments.

The second assumption, from the request and the Claude Code docs: the Agent tool on 2.1.292+ honours `effort` when the text explicitly tells the caller to set it, and `CLAUDE_CODE_SUBAGENT_MODEL` outranks the per-call model (OQ-8).

---

## Español

**Objetivo:** fase 5.2 de M5, un ejecutor y un verificador. Los seis archivos de agentes (tres copias de cada uno de dos cuerpos) quedan en UN `soch-executor` y UN `soch-code-verifier`.

- **La banda en cada llamada.** La banda D-018 (<3 lite, 3–7.5 standard, >7.5 deep) fija el modelo y el esfuerzo en cada llamada Agent. La tabla vive como dato en `scripts/routing.json`, y verify.js la compara con el texto de ruteo.
- **Frontmatter de la banda estándar.** Un Claude Code sin esfuerzo por llamada (antes de 2.1.292) cae al esfuerzo estándar. Se pierde que el ejecutor profundo corre en medium; lo documentan README, CUSTOMIZING y D-026.
- **Ajuste por proyecto.** `routing.bands.<banda>.<rol>.{model,effort}` en `.soch/profile.json`, validado por el instalador antes de escribir. Las claves viejas fallan con un mensaje que nombra la nueva.
- **Perfil listo sin `fable`.** `profiles/no-fable.json`, probado.
- **Variantes retiradas.** Los cuatro agentes variantes salen por la lista RETIRED del instalador, y `max_agents` baja de 15 a 11.
- **Registro.** D-026 y CHANGELOG bajo `[1.0.0] — unreleased`.
- **Cortes sin cambio.**

**Hallazgos que cambian el alcance:**
- **decide.js (de la fase 5.3) devuelve los nombres de los agentes variantes por banda.** 5.2 cambia solo la constante `ROLES` y dos aserciones del test.
- **/soch-fleet y /soch-debug no leen el perfil del proyecto** (fleet dice "there is no profile"). Con el perfil sin `fable`, /soch-fleet seguiría usando fable. Ambos pasan a leer `routing.cutoffs` y `routing.bands`.
- **Ocho pruebas del instalador usan `agents.soch-executor` como ejemplo.** Pasan a `soch-researcher`, porque esa clave ahora es un error.
- **Un override local de `soch-executor` o `soch-code-verifier` en `.soch/agents.local/` pierde su frontmatter frente a los valores por llamada.** CUSTOMIZING lo explica.
- **steward-gates.js no necesita cambios.** El frontmatter ya está fijo, routing.json queda fuera de la lista permitida, y verify.js atrapará un cambio de bandas hecho solo en prosa.
- **Al no estar la banda en el nombre, olvidar `model` correría el verificador profundo en sonnet sin aviso.** Por eso el verificador abre su informe con `Verifier model: <nombre>`.

**Tareas (en serie):**
- **5.2-T1** (5, soch-executor): agentes, routing.json, los cuatro textos de ruteo, verify.js (chequeos 5, 6, 6b, 9) con pruebas negativas, budgets y `ROLES`.
- **5.2-T2** (5, soch-executor): instalador (RETIRED, validación de `routing.bands`, errores para claves de agentes con banda o retirados, nota para overlays), pruebas reorientadas más IT-30 a IT-32, `profiles/no-fable.json` y CUSTOMIZING (EN/ES).
- **5.2-T3** (2, soch-executor-lite): README, manifiestos, CLAUDE.md, ayuda de evals, CHANGELOG, D-026 y las seis compuertas.
- **Verificación:** soch-code-verifier (sonnet/high).
- **Commits:** cada ejecutor hace el commit de su tarea con rutas explícitas en m5, sin push, con `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

**Costuras con 5.3 y 5.4:**
- **5.3** rebasa sobre:
  - `ROLES` en decide.js y las dos aserciones del test;
  - `readProfile` en install.js e install.test.js (5.3 agrega la clave `autonomy` a la misma lista de claves);
  - las tablas de CUSTOMIZING, los textos de ruteo de cycle y orchestrator, verify.js y CHANGELOG.
- **Numeración.** Toma D-027 en adelante.
- **Formato en state.md.** La subida de banda (`band deep: <razón>`) convive con el "raised over jev" de la guía de Jev, que es de 5.3.
- **5.4:**
  - sus casos por banda deben lanzar `soch-code-verifier` con `model` y `effort` explícitos, leyendo `routing.json` → `bands`;
  - un recalibrado es un cambio de `bands.cutoffs`, y además del `bandOf` fijo en decide.js;
  - también toca la línea de ayuda de `--pin-subagents`.

**Preguntas abiertas (ninguna bloqueante; lectura por defecto):**
- OQ-1: forma `routing.bands.<banda>.<rol>.{model,effort}`, sin `inherit`.
- OQ-2: `agents.soch-executor` y `agents.soch-code-verifier` son error, no alias.
- OQ-3: no se escribe la banda estándar perfilada en el frontmatter.
- OQ-4: `profiles/no-fable.json`, sin instalar. Fijos a opus/high y verificador profundo a opus/xhigh.
- OQ-5: 5.2 cambia `ROLES`.
- OQ-6: línea `Verifier model:`.
- OQ-7: subir banda con razón, sin recalibrar.
- OQ-8: la variable `CLAUDE_CODE_SUBAGENT_MODEL` gana sobre el modelo por llamada.
- OQ-9: fleet y debug leen el perfil.
- OQ-10: no hay perfil global; queda como sugerencia.
- OQ-11: sin argumento `effort`, se omite y se mantiene `model`.

**Supuesto más riesgoso:** que la sesión pase siempre `model` y `effort` en cada llamada. La línea `Verifier model:` atrapa el olvido del modelo en el verificador; el esfuerzo no se puede auto-verificar y cae a la banda estándar. La verificación humana (1) lo revisa en una transcripción real.
