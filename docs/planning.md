---
goal: >-
  M5 phase 5.1, Slim core. The shipped core gets clearly smaller and nothing it does changes.
  (a) Every Jev consult text (clarity, task-routing first pass, escalation, checkpoint triage,
  handoff triage, rubric) and the rules every call shares move out of the seven consumers
  (soch-cycle, soch-fleet, soch-debug, soch-progress, soch-close, soch-curate, soch-orchestrator)
  into ONE on-demand guide, decisions/jev.md. It ships with scripts/decide.js in soch-decide/, and a
  session reads it only after decide.js --status says Jev is on. soch-cycle drops from 18,995 to
  at most 11,264 bytes.
  (b) soch-retro merges into soch-close: one skill for the close-out checks and the retro. The roster
  goes to 12 skills, and an update from v0.17.0 removes the stale soch-retro copy without touching
  local-layer or non-soch items.
  No version bump. Entries go under a new [1.0.0] — unreleased section of CHANGELOG.md.
version: "none (1.0.0 stays unreleased; phase 5.5 dates it and bumps the manifests)"
planned: 2026-12-06
planner: soch-planner (opus/high, D-018 fixed role)
previous_plans: "This file is replaced per phase. Earlier plans live in git history (the 16c/v0.16.2 plan is at bf795b0^)."
base: "BASE = the commit HEAD points to before wave 1. The orchestrating context writes it into state.md Current focus. Every 'moved verbatim' rule below compares against `git show BASE:<file>`."
split_decision: >-
  Not split: three tasks, two waves. The two roadmap halves are independent in purpose but share
  two files (soch-close, soch-progress) and verify.js. The installer change shares nothing.
  - T1 takes every Jev edit, including the ones in close and progress, plus the check-8 rewrite of
    verify.js.
  - T2 takes the installer and its test, and runs beside T1.
  - T3 does the retro merge, the reference sweep and the release notes, after T1, because it edits
    close, progress and verify.js again.
  Each task leaves verify.js green on its own. The orchestrating context can therefore commit after
  each wave and get three atomic commits, each passing every gate.
evidence_gathered_while_planning:
  - "Read: CLAUDE.md; roadmap (M5 row); state.md; constitution; language.md; D-003..D-008, D-013..D-024; verify.js (716 lines, all checks); budget.js + budgets.json; bin/install.js; install.test.js (IT-0..IT-25); steward-gates.js allowlist; evals/run.js --validate; the seven consumers; soch-retro; the 16c plan's shape (bf795b0^)."
  - "Baseline at 8958e21, all green: verify PASS (30 s, includes the decide, install and redact suites); budget WITHIN, 15/15 agents, 13/13 skills, shipped 350,402/351,000 bytes; evals --validate ok (5 cases). Every byte count in this plan is LF-normalized, as budget.js measures."
  - "Per-file headroom at BASE: soch-cycle is 18,995 against a 19,000 ceiling; soch-orchestrator is 13,157 against 13,200 (43 bytes left, which 5.2 needs too)."
  - "Duplicated Jev text found. The locate one-liner (747 bytes) sits in 7 files. The D-021 triage block (2,874 bytes) is identical in 4 files: cycle, fleet, debug, orchestrator. The D-022 handoff-triage block is in 2: progress and close. The summary-redaction rules are repeated in 8 places, with 3 slightly different never-lists. The 'Jev decision layer' preamble paragraph is in 5 files, in 2 variants. soch-clarify has no Jev text."
  - "Installer behaviour on update: planSkills copies each CURRENT core folder (rmSync + cpSync). Nothing removes a soch-* folder that the core no longer ships. A v0.17.0 user who updates keeps skills/soch-retro, and it keeps triggering on 'close the session' and 'cerrar la sesión' beside the merged soch-close. Only --uninstall removes stale soch-* entries, and it removes all of them."
  - "Distribution: planDecide copies scripts/decide.js and decisions/ (recursively) into <target>/soch-decide/ in both global and --project modes. A --project copy is never run (D-019 locate fence). Plugin installs ship no soch-decide. decide.js lists sets with readdir + .json filter, so a .md file in decisions/ is inert to it. verify 8e lists every top-level file of decisions/ and must learn the guide. steward-gates does not allowlist decisions/, so the steward can never edit the guide (the constitution's 'Jev decision layer' exception)."
  - "Dry runs in a scratchpad, against BASE, with the canonical texts below. soch-cycle 18,995 → 11,237. Orchestrator 13,157 → 9,283. Debug 12,111 → 9,358. Fleet 12,361 → 8,863. Progress 10,278 → 8,166. Close 9,616 → 7,343 after T1, then about 11,150 with the retro. Curate 7,888 → 6,090. The guide is 12,112 bytes and 57 lines and holds every needle verify.js pins today. Projected shipped total: about 337,400 (−13 KB). The always-loaded skill and agent text shrinks by about 23 KB."
  - "A proposed generic check (every `/soch-<name>` in shipped prose must be an existing skill) was dry-run over agents, skills, decisions, README, CUSTOMIZING, CONTRIBUTING, SECURITY and the plugin manifests. Zero false positives; the only hit is /soch-retro (5 places)."
  - "References to soch-retro outside history: README (4 lines + the two skill counts), .claude-plugin/marketplace.json, skills/soch-close (check 5), soch-progress (2), soch-context, soch-forge, soch-kickoff + 3 templates, docs/learnings.md and docs/suggestions.md headers, and the example in .claude/agents/soch-steward.md. History stays: CHANGELOG, decisions.md (D-006/D-014/D-015/D-017), dated learnings entries. evals/ has none."
  - "docs/decision-log.jsonl is empty in this public core. Its reset was part of v0.17.0."
open_questions:
  - id: OQ-1
    blocking: false
    question: "Where does the one shared Jev copy live: skills/soch-cycle/jev.md (the roadmap's example) or decisions/jev.md, shipped with decide.js?"
    working_reading: >-
      decisions/jev.md, installed as <config>/soch-decide/decisions/jev.md.
      - Every consumer derives its path from the path the locate one-liner printed. The guide is
        therefore read from the same realpath-checked, out-of-tree copy as the script that runs
        with the key.
      - A skill-folder copy would be found by a path the session works out. A global skill could end
        up reading a repository's .claude/skills copy, which reopens the fence D-019 closes.
      - The orchestrator agent has no skill base directory to look in.
      - It versions with the engine whose contract it describes: set names, fields, floors.
      - Global and --project installs both ship it. Only the global copy is ever read, and that is
        the only place Jev ever runs. Project-only and plugin installs have Jev off, so they never
        need it.
  - id: OQ-2
    blocking: false
    question: "The request names the locate command as duplicated text that should be shared. Should it leave the seven consumers?"
    working_reading: >-
      No. It stays inline in each consumer, once, and the plan says so in D-025.
      - It is the on/off gate that runs before anything else is read. cycle and fleet run it on every
        invocation, because they print the keyless reminder.
      - Reading it from a file would put a path lookup in front of the D-019 fence, and would load
        Jev text into Jev-off sessions.
      - verify 8f keeps pinning it verbatim in all seven.
      Everything around it is shared: summary rules, input-file rule, single writer, notice rule,
      every consult.
  - id: OQ-3
    blocking: false
    question: "soch-retro step 5, 'Track maturity': after 5 retro-driven improvements, remind the user to freeze v1.0 (roadmap M4). Keep it in the merged skill?"
    working_reading: >-
      Drop it, and record the removal in CHANGELOG. It points at the core's own roadmap (M4 is done),
      no user project has that milestone, and v1.0 is the release this milestone produces.
  - id: OQ-4
    blocking: false
    question: "Does a close that ends a milestone run the retro without asking?"
    working_reading: >-
      Yes. soch-progress used to route 'all milestones done → /soch-retro', and D-017 hooks the
      milestone-closing retro. Mid-milestone, the retro runs only when asked, or when check 5's
      one-line offer is accepted.
  - id: OQ-5
    blocking: false
    question: "Record the three choices (guide location, retro merge, retired-item removal) as a new decision entry?"
    working_reading: >-
      Yes, as D-025 (text D25). It amends D-006's rejected alternative, the 'eight session-scale
      skills' of D-014/D-015, and D-017's one-suggestion rule. It also restates where D-021/D-022's
      'consumer text' now lives.
  - id: OQ-6
    blocking: false
    question: "Unifying the summary rules makes the never-list stricter for task-routing, clarity and escalation summaries ('code' and 'quoted text' join it). Acceptable?"
    working_reading: "Yes. Less leaves the machine, and nothing a summary needs is code or a quote."
  - id: OQ-7
    blocking: false
    question: "budget.js caps per-file size only for agents and SKILL.md. Should reference files such as decisions/jev.md get a per-file cap?"
    working_reading: >-
      Not in this phase. The guide is capped by the shipped-core total, and the steward cannot edit
      it. A per-file cap for every shipped .md changes the constitution's wording ('every agent and
      every SKILL.md'), which only the maintainer does. The scribe records it as a suggestion entry
      (post_step).
  - id: OQ-8
    blocking: false
    question: "With TYPESAFE_API_KEY set, this cycle's own Act stage consults Jev and appends lines to this public repo's empty docs/decision-log.jsonl. Wanted?"
    working_reading: >-
      The maintainer decides before wave 1. Default: the skill runs as written. The appended lines
      (redacted shape-of-work summaries only) are reviewed for confidentiality and committed with
      the docs commit.
phase: "5.1"
verifier_tier: >-
  Max task score 5 → soch-code-verifier (sonnet/high), per D-018. Recommended opt-in, at the
  orchestrator's judgment: one soch-security-auditor pass over the T1 + T2 diffs. T2 adds deletion
  on users' machines next to the link guard. T1 moves where the session reads instructions for the
  keyed script.
waves:
  - step: S0
    reason: "orchestrating context: record BASE (git rev-parse HEAD) in state.md, plus the task → score lines; decide OQ-8"
  - wave: 1
    tasks: [5.1-T1, 5.1-T2]
    reason: >-
      Disjoint file sets. T2's new test is written to pass whether or not soch-retro is still in the
      core, so it does not wait for T3. Executors never commit. The orchestrating context commits T1
      and T2 separately (explicit paths) once both are green.
  - wave: 2
    tasks: [5.1-T3]
    reason: "edits skills/soch-close, skills/soch-progress and scripts/verify.js after T1, and deletes soch-retro, which flips T2's test to the removal branch"
must_haves:
  truths:
    - >-
      T-1 Jev off loads no consult text. Under agents/ and skills/, no file contains the D-021 or
      D-022 block markers or any of the six '<set> --in' call strings. Each consumer holds only its
      `## Jev decision layer` section (locate one-liner, --status, notice rule) and one-line
      pointers ('the Jev guide's `## <heading>`'). verify.js fails if consult text reappears there.
    - >-
      T-2 Jev on behaves as at BASE. decisions/jev.md equals the canonical text GJ. Every consult's
      steps, fields, floors, fences and record lines are present; every phrase verify pins at BASE
      is in the guide or in the consumer. Every pointer heading exists in the guide, and every guide
      section is pointed to.
    - >-
      T-3 One copy. The triage block, the handoff-triage block, the summary rules, the input-file
      rule and the six set-call strings each appear exactly once: in the guide.
    - >-
      T-4 The guide is read only where Jev runs. Global and --project installs place it at
      <target>/soch-decide/decisions/jev.md (an install.test case asserts every decisions/ file
      ships). Each consumer derives its path only from the locate one-liner's printed path, which
      stays verbatim in all seven (8f). No consumer or guide text names a project .claude/soch-decide
      path. A missing guide means Jev is off.
    - >-
      T-5 Keyless output is unchanged. cycle prints the one reminder only when the invocation reaches
      step 2; fleet prints it once per fleet run; debug, orchestrator, progress, close and curate print
      nothing about Jev.
    - >-
      T-6 /soch-close does both jobs. It runs the 7 checks (check 7 and the D-020 needle intact) and,
      when due, the retro: outcome vs goal, lessons, suggestions, diffs for approval, and the D-017
      milestone hook. Its description carries the EN and ES triggers of both former skills.
      skills/soch-retro is gone, the roster is 12 skills and max_skills is 12. No shipped text names
      /soch-retro (a new verify check). The D-015 gate and the context gauge are in 7 skills.
    - >-
      T-7 Updating from v0.17.0 removes the stale skill and nothing else. A global or --project
      install deletes skills/soch-retro from the target. It keeps a local-layer soch-retro, any other
      soch-* entry the core never shipped, and every non-soch entry, all byte-identical. It refuses
      to delete through a link, writes nothing on --dry-run, and --local never removes anything.
    - >-
      T-8 All six gates pass: verify.js, budget.js, evals/run.js --validate, install.test.js,
      redact.test.js and decide.test.js (decide.js unchanged, case count unchanged).
    - >-
      T-9 Clearly smaller. budget.js --json reports:
      - shipped core ≤ 340,000 bytes (BASE 350,402);
      - soch-cycle ≤ 11,264, soch-orchestrator ≤ 9,800, soch-debug ≤ 9,800, soch-fleet ≤ 9,400;
      - soch-progress ≤ 8,600, soch-curate ≤ 6,500, soch-close ≤ 11,500;
      - decisions/jev.md ≤ 13,000 bytes and ≤ 95 lines.
    - >-
      T-10 Records and hygiene.
      - CHANGELOG.md opens with '## [1.0.0] — unreleased' (text CH), and D-025 is appended (text D25).
      - package.json and plugin.json still read 0.17.0.
      - Three atomic commits on m5, never pushed, each ending with the trailer
        'Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>'.
      - `git diff BASE` contains no local path, machine name, email, client, company or person name.
  artifacts:
    - "decisions/jev.md (new, GJ)"
    - "skills/soch-cycle, soch-fleet, soch-debug, soch-progress, soch-curate SKILL.md; agents/soch-orchestrator.md (Jev sections → preamble + pointers)"
    - "skills/soch-close/SKILL.md (Jev pointer in T1, then the retro merge in T3)"
    - "scripts/verify.js (check 8 rewrite in T1; check 2b, slash commands, in T3)"
    - "bin/install.js + scripts/install.test.js (retired items, IT-26..IT-29)"
    - "skills/soch-retro/ (deleted)"
    - "scripts/budgets.json (max_skills 12)"
    - "README.md, .claude-plugin/marketplace.json, SECURITY.md, CUSTOMIZING.md, soch-context/forge/kickoff + 3 templates, docs/learnings.md and docs/suggestions.md headers, .claude/agents/soch-steward.md example"
    - "CHANGELOG.md ([1.0.0] — unreleased), docs/decisions.md (D-025)"
  wiring:
    - "consumer `## Jev decision layer` → LOCATE (verbatim) → printed path → '--status' → enabled → guide = printed path with trailing scripts/decide.js replaced by decisions/jev.md → the section a pointer names"
    - "installer planDecide (cpSync decisions/) → <target>/soch-decide/decisions/jev.md; IT-29 asserts every repo decisions/ file is present after install"
    - "verify 8: GUIDE needles + block checks moved to decisions/jev.md; single-copy walk over agents/ + skills/; pointer headings resolve both ways; 8e top-level list = six sets + jev.md; heredoc and project-path regexes also cover the guide"
    - "verify 2b: every `/soch-<name>` in shipped prose ↔ skills/soch-<name>/SKILL.md"
    - "close description triggers ↔ the retro phrases; progress routing (milestone end, Next template) → /soch-close"
    - "install.js RETIRED → planRetired() (global and --project only, after the overlay is known) → remove steps → the existing link guard → '(retired)' lines + a separate removed count"
    - "budgets.json max_skills 12 → budget.js → CI verify"
tasks:
  - id: 5.1-T1
    title: "One Jev guide: write decisions/jev.md (GJ), slim the seven consumers to preamble + pointers (C, F, D, O, P, K, U), rewrite verify.js check 8 (V8)"
    files_modified: [decisions/jev.md, skills/soch-cycle/SKILL.md, skills/soch-fleet/SKILL.md, skills/soch-debug/SKILL.md, agents/soch-orchestrator.md, skills/soch-progress/SKILL.md, skills/soch-close/SKILL.md, skills/soch-curate/SKILL.md, scripts/verify.js]
    difficulty: {score: 5, steps: 2, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
    done_when:
      - "decisions/jev.md is byte-identical (after CRLF→LF) to the GJ block. Moved text is copied from `git show BASE:<file>`, never from the working tree, because T2 runs in parallel."
      - >-
        Every consumer edit follows C1-C6, F1-F5, D1-D3, O1-O5, P1-P3, K1-K3 and U1-U2, using the
        Edit tool rather than generated scripts (learnings 2026-09-30). LOCATE is copied
        byte-for-byte from BASE. `git diff BASE` on the seven files removes text only inside the
        listed spans.
      - "`node scripts/budget.js --json`: the T-9 per-file limits hold for cycle, fleet, debug, orchestrator, progress and curate; close ≤ 7,700 at this point. `wc -l decisions/jev.md` ≤ 95."
      - "verify.js follows V8. Header comment for check 8 rewritten; the stale 'All four consumers' comment fixed."
      - >-
        Negative tests N1-N6, one at a time: save a copy to the scratchpad, plant, run, show the FAIL
        line naming the file, restore from the copy. Never git checkout: the tree is uncommitted.
      - >-
        Final `node scripts/verify.js` → PASS. If T2 is still in flight, the only acceptable finding
        is a scripts/install.test.js line; re-run after T2.
      - "`node scripts/decide.test.js` → PASS with BASE's case count; `node scripts/budget.js` → WITHIN BUDGET."
      - "Do NOT touch docs/state.md, docs/roadmap.md or CHANGELOG.md."
  - id: 5.1-T2
    title: "Installer removes retired core items on install/update (IR), tests IT-26..IT-29, SECURITY.md + CUSTOMIZING.md notes EN/ES"
    files_modified: [bin/install.js, scripts/install.test.js, SECURITY.md, CUSTOMIZING.md]
    difficulty: {score: 5, steps: 1, ambiguity: 1, blast_radius: 2, retry_cost: 1, executor: "soch-executor (opus/medium)"}
    done_when:
      - "bin/install.js follows IR exactly. It deletes only via the new 'retired' remove steps, which pass the existing link guard. Node built-ins only; `process.exitCode`, never a new process.exit on success paths."
      - >-
        install.test.js gains IT-26..IT-29 per IT. `node scripts/install.test.js` → 'install.test.js:
        PASS (30 cases)'. IT-0..IT-25 are unchanged and pass. Run it twice: now (soch-retro still in
        the core: the 'current core item' branch), and once more after T3 (the removal branch). Show
        both outputs.
      - >-
        A real run, not only a dry run (learnings 2026-08-30). Seed a temp CLAUDE_CONFIG_DIR with
        skills/soch-retro/SKILL.md, skills/soch-mine/SKILL.md and skills/other/SKILL.md, run
        `node bin/install.js --no-archify`, and show the output plus a listing of skills/ before and
        after.
      - "`node bin/install.js --help` shows the retired-items paragraph."
      - "SECURITY.md (EN + ES 'What the installer writes' bullets) and CUSTOMIZING.md (EN + ES 'generated copies' bullets) gain the SD sentences verbatim; nothing else in either file changes."
      - "`node scripts/verify.js` → PASS (or, with T1 in flight, findings only in T1's files)."
      - "Do NOT touch docs/state.md."
  - id: 5.1-T3
    title: "soch-retro merges into soch-close (CL), the reference sweep (RS), verify check 2b (V2B), max_skills 12, README/marketplace, CHANGELOG [1.0.0] — unreleased (CH), D-025 (D25)"
    files_modified: [skills/soch-close/SKILL.md, skills/soch-progress/SKILL.md, skills/soch-retro/SKILL.md, skills/soch-context/SKILL.md, skills/soch-forge/SKILL.md, skills/soch-kickoff/SKILL.md, skills/soch-kickoff/templates/handoffs.md, skills/soch-kickoff/templates/learnings.md, skills/soch-kickoff/templates/suggestions.md, README.md, .claude-plugin/marketplace.json, scripts/budgets.json, scripts/verify.js, docs/learnings.md, docs/suggestions.md, .claude/agents/soch-steward.md, CHANGELOG.md, docs/decisions.md]
    difficulty: {score: 4, steps: 2, ambiguity: 1, blast_radius: 1, retry_cost: 0, executor: "soch-executor (opus/medium)"}
    depends_on: [5.1-T1]
    done_when:
      - "skills/soch-close/SKILL.md follows CL. The retro text is copied from `git show BASE:skills/soch-retro/SKILL.md` with only the CL edits. T1's Jev section and check-7 pointer are untouched."
      - "skills/soch-retro/ is deleted (the folder, not just the file). Executors do not stage it; the orchestrating context commits the deletion."
      - "Every RS edit is applied verbatim."
      - >-
        `grep -rln "soch-retro" --exclude-dir=.git .` lists exactly: bin/install.js,
        scripts/install.test.js, SECURITY.md, CHANGELOG.md, docs/decisions.md, docs/roadmap.md,
        docs/planning.md.
      - "`grep -l '^## Model gate (D-015)' skills/*/SKILL.md | wc -l` → 7; `grep -l '^## Context gauge' skills/*/SKILL.md | wc -l` → 7."
      - "scripts/budgets.json: max_skills 12, nothing else. `node scripts/budget.js` → 'WITHIN BUDGET — 15/15 agents, 12/12 skills, shipped core <n>/351000 bytes', with n ≤ 340,000 (T-9). Every T-9 per-file limit holds."
      - "verify.js gains check 2b per V2B, plus the header line. Negative test N7, restored from the copy."
      - "CHANGELOG.md: the CH section is inserted above '## [0.17.0]', with <…> filled from budget.js output; older entries untouched. docs/decisions.md: D25 appended after D-024, nothing else changed."
      - "All six gates pass, outputs shown: verify (PASS line), budget, evals --validate, install.test (30 cases, removal branch), redact.test, decide.test."
      - "Do NOT touch docs/state.md or docs/roadmap.md (scribe, Document stage)."
post_step:
  commits: >-
    The orchestrating context commits after each wave's done-when evidence is green, with explicit
    paths (never `git add -A`), on branch m5, never pushed.
    - c1 = T1, 'refactor: Jev consult text moves to one guide shipped with decide.js'.
    - c2 = T2, 'feat: the installer removes retired core items on update'.
    - c3 = T3, including the deletion of skills/soch-retro, 'feat: soch-retro merges into soch-close'.
    - c4 = docs (planning.md, state.md, roadmap.md; the decision log if OQ-8 allowed lines).
    Each message: a plain-language body of two to four sentences saying what changed and why (no
    names, paths or issue references), ending with 'Co-Authored-By: Claude Fable 5.2
    <noreply@anthropic.com>'. If the phase verifier then FAILs, fixes are new commits.
  scribe: >-
    Document stage:
    - Roadmap M5 cell, EN: '5.1 Slim core: ... merges into soch-close.' gains ' (done)'; ES: '5.1
      Núcleo liviano: ... se une a soch-close.' gains ' (hecho)'.
    - state.md: a Done line with the four commits and the measured sizes; Next action → phase 5.2.
    - docs/suggestions.md: one S-NNN entry (status new): 'per-file budget for shipped reference .md
      files (OQ-7)'.
  human_verify: >-
    The maintainer, in a fresh session (learnings 2026-07-18: execute user-facing instructions
    before shipping):
    (1) Seed CLAUDE_CONFIG_DIR=<a temp dir> with a v0.17.0 install (git worktree at 416f86e, then
    node bin/install.js), then run this branch's node bin/install.js. skills/soch-retro is gone and
    soch-decide/decisions/jev.md is present.
    (2) Keyless: /soch-cycle prints the one reminder line exactly as before; /soch-progress and
    /soch-close print nothing about Jev.
    (3) With the key: /soch-cycle reads the guide and writes the 'clarity →' and 'T1 → … jev' lines
    to state.md. Note whether reading a file in the global config folder asks for permission; if
    it does, that is a README line for 5.5.
    (4) 'run the retro' / 'hacer la retro' trigger soch-close's retro.
---

# Active Plan / Plan Activo — Phase 5.1: Slim core

## English

### Why this shape

The two roadmap halves are separate in purpose, but files tie them together. Three tasks cover all of it:

- **T1, the Jev guide.** It owns every Jev edit (seven consumers), the new guide and the check-8 rewrite of verify.js. It leaves verify green on its own.
- **T2, the installer.** It touches only the installer, its test and two user docs, so it runs beside T1. Its new test accepts both states of the core: soch-retro still present (before T3) or deleted (after).
- **T3, the merge.** It merges retro into close, sweeps every reference, adds a verify check for stale slash commands, and writes the release notes and D-025. It runs after T1, because it edits close, progress and verify.js again.

Each task is 10-30% of one context. Every new sentence is fixed below, and most of the guide is text moved verbatim from BASE.

### Design choices (each traces to a decision or an OQ)

**Where the shared copy lives (OQ-1).** The guide is `decisions/jev.md`, installed as `<config>/soch-decide/decisions/jev.md`.

- **How a consumer finds it.** It takes the path its own locate one-liner printed and replaces the trailing `scripts/decide.js` with `decisions/jev.md`. The text that tells a session how to call the keyed script therefore comes from the same realpath-checked, out-of-tree copy as the script (D-019).
- **Who never needs it.** Project-only and plugin installs have no usable global `decide.js`, so Jev is off there and the guide is never wanted.
- **Who cannot edit it.** The steward: `decisions/` is not on its allowlist. That matches the constitution's "Jev decision layer" exception.

**What stays in each consumer (OQ-2).** One `## Jev decision layer` section: the verbatim locate one-liner, `--status`, the guide path, and the consumer's notice rule. It comes in two canonical variants:

- **Reminder variant** (cycle, fleet). These print the keyless reminder.
- **Silent variant** (debug, orchestrator, progress, close, curate). These print nothing keyless.

Pointers are one line each, of the form "the Jev guide's `## <heading>`".

**Behaviour preserved, including two subtleties.**

- cycle printed the keyless reminder only when the invocation reached step 2 (BASE line 22), and the cycle preamble keeps that rule.
- The orchestrator's escalation floors differ from cycle's ladder, and the guide's escalation section states both.

**The only intended difference is OQ-6.** One summary never-list for every call, slightly stricter for three sets.

**Retro inside close (OQ-3, OQ-4, D-006, D-017).**

- **When it runs.** The retro is its own section. It runs when asked, at a milestone close, or when check 5's one-line offer is accepted, so it still runs less often than the checks, which was D-006's point.
- **What it drops.**
  - Its state.md step: check 1 does that, and gains the "spawn soch-scribe in a long session" note.
  - Its "resumable state" rule: checks 1-2 do that.
  - "Track maturity": OQ-3.
- **One architect suggestion per invocation (D-017).** If the retro offered soch-architect, check 4 reports a stale baseline without a second offer.

**Retired items (D-023 fence).** An explicit list, `RETIRED = ['skills/soch-retro']`, rather than "delete every unknown soch-*", because a user may own soch-named items. It also needs no manifest of past installs, which v0.17.0 installs lack. What it never touches:

- a current core item;
- a name in the project's `.soch/` overlay;
- anything in `--local` or `--uninstall` mode (`--uninstall` already removes every soch-* entry);
- anything outside `soch-` (a regex on the list);
- anything through a link (the existing guard).

The "Done: N item(s) installed" count excludes removals, so IT-1/IT-4/IT-12 keep their counts.

**Budgets.** `max_skills` 13 → 12, as asked. The byte ceilings stay where they are: the goal is room for 5.2-5.4 and the steward, and lowering them would take that room away. The per-file cap for reference files is OQ-7.

**Bilingual convention.** The guide is an agent/skill body, which `docs/language.md` rule 3 makes single-language English, so it has no ES section. Descriptions keep EN + ES. README, SECURITY and CUSTOMIZING change in both sections. CHANGELOG and decisions stay in the language written. This plan is EN + ES.

### Canonical texts

**LOCATE** = the one-liner exactly as in BASE (verify.js's `LOCATE` constant), inside a ```` ```sh ```` fence. It is not reproduced here; copy it byte-for-byte.

**PRE-R (reminder variant)**: cycle's text. F2 gives fleet's three differing phrases.

~~~~
## Jev decision layer (D-019)

Optional: with Jev off, every step runs exactly as written. Once per invocation, before step 1 (or before scoring when the planner is skipped), run this exact command, verbatim, from the project root; the global copy is the only copy ever run (an in-tree install or config would run repo code with the key in env):

```sh
LOCATE
```

Empty output → no global copy: Jev is off, silently. Otherwise run `node "<printed path>" --status`. A script error → off, silently; `"enabled": false` → off, and keep its `notice` only if this invocation reaches step 2; `"enabled": true` → on: read the Jev guide, the printed path with its trailing `scripts/decide.js` replaced by `decisions/jev.md` (no such file → off, silently), and follow the Jev guide's `## Rules for every call` and the section each step names. Print the first non-null `notice` kept or returned ONCE in the closing summary, right above the context gauge line.
~~~~

**PRE-S (silent variant)**: the heading keeps each file's BASE citation. That is `(D-019, D-021)` for debug and orchestrator, and `(D-019, D-022)` for progress, close and curate.

~~~~
## Jev decision layer (D-019, D-02x)

Optional: with Jev off, nothing here changes and nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet). The first time a step needs Jev, and at most once per run, run this exact command, verbatim, from the project root; the global copy is the only copy ever run:

```sh
LOCATE
```

Empty output or a script error → Jev is off, silently. Otherwise run `node "<printed path>" --status`; `"enabled": false` → off, silently; `"enabled": true` → on: read the Jev guide, the printed path with its trailing `scripts/decide.js` replaced by `decisions/jev.md` (no such file → off, silently), and follow the Jev guide's `## Rules for every call` and the section the step names. Print the first non-null `notice` from a call ONCE at the end of your report, right above the context gauge line when there is one — never more than one notice line per run.
~~~~

**GJ — `decisions/jev.md`**: write exactly this. Its blocks are BASE text with only the summary and write sentences folded into `## Rules for every call`.

~~~~
# Jev guide (D-019, D-021, D-022)

How soch skills and agents consult the optional Jev decision layer. Read this file only after your own `## Jev decision layer` section ran `--status` and it said `"enabled": true`, and only from the global `soch-decide/` copy that section located; with Jev off, nothing here applies. Each section names who uses it. Jev can only add caution: no section lets it skip a gate, lower a rung, hide a row or decide for the user.

## Rules for every call

- **Input file.** Write `{"tasks":[...]}` with the Write tool to a temp file in your scratchpad, then run `node "<printed path>" <set> --in "<that file>"`. Never pipe or heredoc the JSON through the shell: summary text must never reach the shell.
- **Ids** match `[A-Za-z0-9_.-]{1,64}`.
- **Summaries.** One redacted English line per item: at most 600 plain-ASCII characters, no newlines or tabs; for a Spanish project it doubles as the translation. Never include names of projects, clients, companies or people, file names, paths, URLs, identifiers, credentials, data values, code or quoted text.
- **Single writer (D-007).** Only the orchestrating context calls decide.js; cycles inside /soch-fleet never do.
- **Notice.** A non-null top-level `notice` is printed as your own `## Jev decision layer` section says: once per command, never per task, never mid-run.

## Clarity consult (D-021)

Used by /soch-cycle step 1 and by /soch-fleet before fan-out. First run your own sketch and note its result as the `floor`: `clarify` if any of the four tests fails, else `ready`. Then write one summary of the phase: paraphrase what the phase entry says it delivers, keeping its vagueness and adding none of your own interpretation; say what a user will be able to see or do afterwards, and how done is checked, only if the entry says so; end with `Decisions already recorded: <kinds of choices, no content>. Still undecided: <kinds of choices, or nothing>.` Input `{"tasks":[{"id":"P1","summary":"...","floor":"ready"}]}`; run `node "<printed path>" clarity-gate --in "<that file>"`. Act on the result's `action`, which decide.js never sets below your `floor`: `clarify` → run `/soch-clarify`, naming the tests Jev flagged (`flags`: results_missing, scope_open, done_unclear, choice_open) next to your own; `ready` → plan. Jev can only add caution: it never skips your own gate — when your sketch says `clarify`, you clarify whatever Jev returns. Record `clarity → <action> (session <floor>, jev <status>)` in state.md's Current focus.

In /soch-fleet: one call before fan-out with one item per candidate phase, each with its own `floor`; a phase whose `action` is `clarify` gets `/soch-clarify` before fan-out.

## First pass: task routing (D-019)

Used by /soch-cycle step 2, /soch-fleet and soch-orchestrator, before scoring. Write one summary per task describing the shape of the work: what kind of change it is, how many files it creates or touches (count `files_modified`), whether an existing pattern covers it or it is new design, what breaks and how far if it goes wrong (easily reversed / shared across files / security, money or data), and whether a downstream check catches mistakes. Send all of the phase's tasks in ONE call before the first wave: input `{"tasks":[{"id":"T1","summary":"..."}]}`; run `node "<printed path>" task-routing --in "<that file>"`. Per result: `decided` → its `total` and `signals` are the task's score; record `T1 → 4.4 (1.1/0.9/1.4/1.0) jev`. You may raise the band (never lower it) with a reason: `T1 → 5 (1/2/1/1) session, raised over jev 4.4: <reason>`. `low-confidence`, `fallback` or `shadow` → score as your own routing step describes; Jev's numbers, when present, are one more input next to the planner's; record `T1 → 4 (1/1/1/1) session [jev <status>: <reason>]`. `redaction-guard` → rewrite that summary once; a repeat counts as `fallback`. If `flags` holds `security`, suggest soch-security-auditor for that task in ONE line (D-018 opt-in, never automatic). If it holds `debug`, suggest taking the task through `/soch-debug` in ONE line.

In /soch-fleet: from the orchestrating context, one call per wave covering every task of every phase in it.

## Escalation consult (D-021)

Used by /soch-cycle step 3, /soch-fleet (every per-phase FAIL and the integration FAIL) and soch-orchestrator's failure handling, before acting on a FAIL. For each failed task, the `floor` is what your own ladder prescribes: in /soch-cycle and /soch-fleet, `redelegate` (a first FAIL), `escalate` (a repeat failure on the same task) or `checkpoint` (two consecutive FAILs on the same blocker, or a repeat failure already at deep); in soch-orchestrator, `escalate`, or `checkpoint` at deep. Write one summary per failed task: the kind of problem and the level where it failed (exists / substantive / wired / data flows), whether the executor completed every step or skipped some (did not read a file, did not run the tests), whether this task failed before and whether with the same problem, and whether the problem traces to the plan or requirements rather than the execution. Never include the verifier's own words. Input `{"tasks":[{"id":"T1","summary":"...","floor":"redelegate"}]}`; run `node "<printed path>" verify-escalation --in "<that file>"` once per verification round. Act on each result's `action`, which decide.js never sets below the `floor`: `redelegate` → as your ladder says; `escalate` → one rung up (at deep: checkpoint); `checkpoint` → stop and checkpoint the user with the verifier's report. Jev can only add caution: it never lowers the rung your ladder prescribes. Record `T1 FAIL → <action> (ladder <floor>, jev <status>)` in state.md's Current focus.

## Checkpoint triage (D-021)

Used by /soch-cycle, /soch-fleet, /soch-debug (one item per oracle question, one call after the answers) and soch-orchestrator.

<!-- D-021 triage:start -->
Ships in shadow mode: the user is still asked every time, exactly as without Jev; Jev's verdict is only logged next to the user's actual answer, to calibrate a later go-live. Eligible: `decision` checkpoints only — a planner bounce that reaches the user, a Rule-4 stop that does not touch a locked decision, a debug oracle question, or a stop after two consecutive FAILs on the same blocker. `human-verify` and `human-action` checkpoints are never triaged, and neither are a checkpoint that a Jev verdict raised above the session's own floor, an interview (kickoff, clarify) or a curate verdict.

1. **Guardrail first, before any call.** If any option would push, publish, deploy, delete, or send a message outside this session; touches security, credentials or access; changes a locked decision in `docs/decisions.md`; or spends money not already approved — or if you cannot name one sensible, reversible default — ask the user as today and never send this checkpoint to decide.js.
2. **Summary before asking.** Write one summary of the checkpoint — the kind of fork, the options in general terms, the default you would take and why, how that default could be undone and at what cost, what each option affects (uncommitted local files, shared files, or anything outside the project), and whether choosing needs something only the user has (a preference, a priority, private knowledge), said explicitly either way. Input `{"tasks":[{"id":"C1","summary":"..."}]}`.
3. **Ask exactly as without Jev.**
4. **Log the pair.** Only when step 2 wrote a summary (otherwise stop here, silently): after the answer, add `"actual"` to the item — `default` (the user took your stated default), `other` (another listed option) or `redirect` (new information or a different direction) — and run `node "<printed path>" checkpoint-triage --in "<that file>"`. That single call logs Jev's verdict and the user's actual answer as one pair in `docs/decision-log.jsonl`; `actual` is never sent to Jev.
5. **Never act on it.** In shadow mode the result's `verdict` and `action` are always `null`; a `guardrail` flag is logged for review. Proceed with the user's answer. Going live — proceeding on the stated default and listing every auto-resolved checkpoint in the closing summary (D-021) — takes a new decision entry that flips the set's `policy.mode` and amends this block.
<!-- D-021 triage:end -->

## Handoff triage (D-022)

Used by /soch-progress (portfolio block) and /soch-close (check 7). Eligible rows — in /soch-progress: the ledger rows whose State is `emitted` or `received`, any destination; in /soch-close: the ledger rows whose destination is this repo's code (from its CLAUDE.md ritual, or the `./` row of `docs/portfolio.md`) and whose State is `emitted` or `received`.

<!-- D-022 handoff-triage:start -->
For each eligible row, oldest first and at most 20, read sections 1 and 4 of its handoff file and write one summary: what the file asks the receiving project to do, or what the sending project has already changed and whether the receiving project reads or relies on it, or what future change or ongoing risk it warns about; whether anything is asked, and by when; and whether the receiving project has already acted. Never state the row's declared type. A row whose file you cannot read gets no item. Input `{"tasks":[{"id":"H-012","summary":"...","ref":{"kind":"request"}}]}` — `ref.kind` is the row's Type (`request`, `diff` or `notice`), logged next to Jev's reading and never sent — and run `node "<printed path>" handoff-triage --in "<that file>"` once for all items. Use a result only when its `firm` is non-null: `firm.needs_action` true means Jev reads the handoff as needing action from its destination; a `firm.kind` that differs from the row's Type means Jev reads it as another type; a null value means Jev was unsure. Jev only flags and orders: it never hides a row, never advances a handoff's state and never writes the ledger (D-020).
<!-- D-022 handoff-triage:end -->

In /soch-progress, a row whose `firm.needs_action` is true is listed first within its destination, with ` · needs action (jev)` appended; a differing `firm.kind` appends ` · reads as <kind> (jev)`. Every other row is listed exactly as without Jev.

In /soch-close, for a row whose `firm.needs_action` is true and whose id does not appear in state.md's Next action, mark check 7 `⚠` and add one Next action line: `H-NNN needs action (jev): <what it asks, one line>`. A differing `firm.kind` → one `⚠` line, reported only. Receiving the handoff still needs its own evidence (D-020).

## Rubric consult (D-022)

Used by /soch-curate step 2, after you have scored every candidate in the queue and run the veto check yourself. Write one summary per candidate, from the issue body and your knowledge of the core, in this shape: `Proposal: <what it changes>. Smallest version: <what it adds: kinds of parts and rough size>. Applies to <which projects>. Evidence: <how many cases, measured or not, the problem before and what changed after>. Workflow parts that do similar things: <what they do, or none>. Already done by the host tool or the assistant: <what, or nothing>. Core rules relaxed: <which, or none>.` Describe facts; never copy the issue's own scoring, and never your scores or verdict. Input `{"tasks":[{"id":"I8","summary":"...","ref":{"simplicity":2,"universality":1,"value":2,"already_provided":false,"duplicates":false,"weakens_contract":false}}]}` — `ref` is your own scoring (0-2 per criterion, each veto true or false), logged next to Jev's and never sent — and run `node "<printed path>" curate-score --in "<that file>"` once for the queue. Use a result only when its `firm` is non-null; a null value means Jev was unsure. Jev can only add caution: where Jev's score, rounded to the nearest level, is lower than yours, re-read that criterion's evidence and say in one line which score stands and why; a veto in `flags` that you did not raise must be addressed in the verdict. Jev never accepts or rejects a candidate: the verdict follows the constitution and the merge gates (D-024). Jev's numbers go into your report (the close-out table) and are never posted to the issue.
~~~~

**Consumer edits (T1).** "Line" means the whole line or paragraph in BASE. A deleted section runs from its `## ` heading to the line before the next `## ` heading (or to EOF), and takes its trailing blank line with it.

- **soch-cycle**
  - C1: insert PRE-R as a new section between `## Preconditions`'s paragraph and `## The loop`.
  - C2: the line starting `   **Jev clarity consult (D-021) — optional;` → `   **Jev clarity consult (D-021):** with Jev on, run the Jev guide's `## Clarity consult (D-021)` before planning.`
  - C3: the span from the line starting `   **Jev first pass (D-019) — optional;` through the paragraph ending `(the first non-null one wins).` (the sh block included) → `   **Jev first pass (D-019):** with Jev on, run the Jev guide's `## First pass: task routing (D-019)` before scoring.` Keep one blank line before `**Project profile (D-023):**`.
  - C4: the line starting `   **Jev escalation consult (D-021) — optional;` → `   **Jev escalation consult (D-021):** with Jev on, run the Jev guide's `## Escalation consult (D-021)` before acting on a FAIL.`
  - C5: `A Rule-4 stop that does not touch a locked decision, a planner bounce that reaches the user, and a stop after two consecutive FAILs go through `## Checkpoint triage (D-021)` first.` → `With Jev on, a `decision` checkpoint first goes through the Jev guide's `## Checkpoint triage (D-021)`.`
  - C6: delete the `## Checkpoint triage (D-021)` section.
  - Measured result: 11,237 bytes.
- **soch-fleet**
  - F1: delete the two paragraphs from `**Jev first pass (D-019):** exactly as soch-cycle` through `…the whole fleet prints at most one notice line.` (the sh block included). Put in their place: `With Jev on (`## Jev decision layer (D-019)`), the Jev guide's `## First pass: task routing (D-019)` runs from this orchestrating context before fan-out, and every per-phase FAIL and the integration FAIL go through the Jev guide's `## Escalation consult (D-021)`.`
  - F2: insert PRE-R as a new section between `## Routing (D-018)` and `## The run`, with three changes:
    - `Once per invocation, before step 1 (or before scoring when the planner is skipped),` → `Once per fleet run, from this orchestrating context before step 1,`
    - `keep its `notice` only if this invocation reaches step 2` → `keep its `notice``
    - `ONCE in the closing summary, right above the context gauge line.` → `ONCE in the fleet's closing report, right above the context gauge line — at most one notice line for the whole fleet.`
  - F3: after `so per the single-scribe rule it never runs inside a cycle.` insert ` With Jev on, run the Jev guide's `## Clarity consult (D-021)` here, one item per candidate phase.`
  - F4: `A Rule-4 decision that does not touch a locked decision goes through `## Checkpoint triage (D-021)` before you present it.` → `With Jev on, a Rule-4 decision that does not touch a locked decision goes through the Jev guide's `## Checkpoint triage (D-021)` before you present it.`
  - F5: delete the `## Checkpoint triage (D-021)` section.
- **soch-debug**
  - D1: `Each question is a `decision` checkpoint: run `## Checkpoint triage (D-021)` for it (one item per question, one call after the answers).` → `With Jev on, each question is a `decision` checkpoint: run the Jev guide's `## Checkpoint triage (D-021)` for it (one item per question, one call after the answers).`
  - D2: the body of `## Jev decision layer (D-019, D-021)` → PRE-S.
  - D3: delete the `## Checkpoint triage (D-021)` section.
- **soch-orchestrator**
  - O1: `A `decision` checkpoint first goes through `## Checkpoint triage (D-021)` below.` → `With Jev on, a `decision` checkpoint first goes through the Jev guide's `## Checkpoint triage (D-021)`.`
  - O2: the line starting `   **Jev first pass (D-019):** with the decision layer on` → `   **Jev first pass (D-019):** with Jev on (`## Jev decision layer (D-019, D-021)`), run the Jev guide's `## First pass: task routing (D-019)` before scoring, one call per phase.`
  - O3: the body of `## Jev decision layer (D-019, D-021)` → PRE-S.
  - O4: the line starting `**Jev escalation consult (D-021):** with the decision layer on` → `**Jev escalation consult (D-021):** with Jev on, a verifier FAIL goes through the Jev guide's `## Escalation consult (D-021)` before you act; your ladder's floor is `escalate`, or `checkpoint` at deep.`
  - O5: delete the `## Checkpoint triage (D-021)` section (it runs to EOF; keep a final newline).
  - Line 10, the Write-tool sentence, is untouched.
- **soch-progress**
  - P1: `With the Jev decision layer on, `## Jev handoff triage (D-022)` flags and orders these rows.` → `**Jev handoff triage (D-022):** with Jev on, the Jev guide's `## Handoff triage (D-022)` flags and orders these rows.`
  - P2: delete the `## Jev handoff triage (D-022)` section.
  - P3: the body of `## Jev decision layer (D-019, D-022)` → PRE-S.
  - The report template line keeps its `(jev)` markers.
- **soch-close**
  - K1: `With the Jev decision layer on, also run `## Jev handoff triage (D-022)` below for the incoming rows.` → `**Jev handoff triage (D-022):** with Jev on, also run the Jev guide's `## Handoff triage (D-022)` for the incoming rows.`
  - K2: delete the `## Jev handoff triage (D-022)` section.
  - K3: the body of `## Jev decision layer (D-019, D-022)` → PRE-S.
- **soch-curate**
  - U1: the line starting `   - **Jev rubric consult (D-022)** — optional;` → `   - **Jev rubric consult (D-022)** — optional; with Jev off, this step is unchanged. With Jev on (`## Jev decision layer (D-019, D-022)`), after you have scored every candidate and run the veto check yourself, run the Jev guide's `## Rubric consult (D-022)`; Jev never decides a verdict.`
  - U2: the body of `## Jev decision layer (D-019, D-022)` → PRE-S.
  - Step 4's "Jev column" sentence is untouched.

**V8 — verify.js check 8 (T1).** Same failure-line style as today ("`<rel>: …`").

- **Constants.**
  - `GUIDE = 'decisions/jev.md'`
  - `GUIDE_POINTER = 'replaced by `decisions/jev.md`'`
  - `RULES_POINTER = "the Jev guide's `## Rules for every call`"`
  - `SET_CALLS = ['task-routing --in','clarity-gate --in','verify-escalation --in','checkpoint-triage --in','handoff-triage --in','curate-score --in']`
  - `GUIDE_POINTERS` (rel → required headings):
    - cycle and fleet: [`Clarity consult (D-021)`, `First pass: task routing (D-019)`, `Escalation consult (D-021)`, `Checkpoint triage (D-021)`];
    - debug: [`Checkpoint triage (D-021)`];
    - orchestrator: [`First pass: task routing (D-019)`, `Escalation consult (D-021)`, `Checkpoint triage (D-021)`];
    - progress and close: [`Handoff triage (D-022)`];
    - curate: [`Rubric consult (D-022)`].
- **NEEDLES**, replacing today's table.
  - cycle: `Jev first pass (D-019)`, `Jev clarity consult (D-021)`, `Jev escalation consult (D-021)`, `<printed path>" --status`, `right above the context gauge line`, `Empty output → no global copy`, `the global copy is the only copy ever run`, `only if this invocation reaches step 2`.
  - fleet: `<printed path>" --status`, `right above the context gauge line`, `Empty output → no global copy`, `the global copy is the only copy ever run`.
  - debug: `Jev decision layer (D-019, D-021)`, KEYLESS_QUIET.
  - orchestrator: `Jev first pass (D-019)`, `exists only for the Jev input files`, KEYLESS_QUIET.
  - progress and close: `Jev decision layer (D-019, D-022)`, `Jev handoff triage (D-022)`, KEYLESS_QUIET.
  - curate: `Jev decision layer (D-019, D-022)`, `Jev rubric consult (D-022)`, KEYLESS_QUIET.
  - Every consumer also needs GUIDE_POINTER, RULES_POINTER, and `` `## <h>` `` for each of its GUIDE_POINTERS headings.
- **Guide checks.**
  - The file exists.
  - It contains every one of:
    - `## Rules for every call`, `with the Write tool`, `never reach the shell`, `cycles inside /soch-fleet never do`;
    - all SET_CALLS;
    - RAISE_GATE, RAISE_LADDER;
    - FENCE_HANDOFF, `logged next to Jev's reading and never sent`, `Never state the row's declared type`;
    - FENCE_CURATE, `never posted`;
    - `D-019`, `D-021`, `D-022`.
  - Every GUIDE_POINTERS heading is a line `## <h>` in the guide (line-anchored).
  - Every `## ` heading in the guide except `Rules for every call` is required by at least one consumer.
  - It does not contain `realpathSync` (LOCATE lives only in consumers).
  - The heredoc regex and the `.claude[\\/]soch-decide` regex apply to it.
- **Blocks.**
  - TRIAGE_START/END: exactly one ordered pair in the guide. Today's seven block needles and the guardrail-before-`checkpoint-triage --in` order check, retargeted to the guide.
  - HANDOFF_START/END: exactly one ordered pair in the guide, with today's four block needles.
  - Delete the 4-way triage sync, the 2-way handoff sync and the "curate must not carry the block" check; single-copy replaces them.
- **Single copy.** Walk agents/ and skills/. A file that contains TRIAGE_START, TRIAGE_END, HANDOFF_START, HANDOFF_END or any SET_CALLS string fails with `<rel>: carries Jev consult text that lives only in decisions/jev.md (D-025): '<needle>'`.
- **Unchanged.**
  - LOCATE verbatim, the D-019 citation, the heredoc and project-path regexes in all seven consumers;
  - the decide.js scope fence;
  - the orchestrator Write/no-Edit check;
  - the D-021 citation in the 4 TRIAGE_CONSUMERS and the D-022 citation in progress/close/curate;
  - the D-020 ritual check;
  - 8a-8d, 8g-8j.
- **8e.** The top-level `wantFiles` becomes the six sets + `jev.md` (message: `only <list>`); set parsing still reads only `.json`.

**Negative tests N1-N7.** For each: plant, run, expect FAIL naming the file, restore from the scratch copy.

- N1: append TRIAGE_START to soch-debug.
- N2: delete GUIDE_POINTER from soch-curate.
- N3: rename `## Escalation consult (D-021)` in the guide.
- N4: delete the RAISE_LADDER sentence from the guide.
- N5: add `task-routing --in` to soch-orchestrator.
- N6: paste the LOCATE line into the guide.
- N7 (T3): add `` `/soch-retro` `` to README.md.

**IR — installer (T2).**

- **Header comment.** A paragraph after the "Decision layer" one: `Retired core items (D-025): an install or update (global or --project) also removes the core items a release retired, listed in RETIRED, so a stale copy cannot keep answering its old triggers. Only soch-* names; never a current core item; never a local-layer item named in ./.soch; never through a link. --local never removes one; --uninstall already removes every soch-* entry.`
- **The list.** `const RETIRED = ['skills/soch-retro'];` with a one-line comment. At startup, every entry must match `^(skills/soch-[a-z0-9-]+|agents/soch-[a-z0-9-]+\.md)$`; otherwise exit 1 with `bug: bad RETIRED entry`.
- **`planRetired()`.** It runs only when `!flags.uninstall && !flags.local`, after `planLocal()`, so the overlay is known. For each entry, it skips:
  - when the repo core still ships that name;
  - in project mode, when `.soch/skills.local/<name>` or `.soch/agents.local/<name>.md` exists;
  - when `<targetRoot>/<entry>` does not exist (checked with lstat, so a link is found and then refused by the guard).

  Otherwise it pushes `{action:'remove', to, dir: entry starts with 'skills/', retired: true}`.
- **Output.**
  - The step prints `  - <rel>  (retired)`.
  - The "Done: N item(s) … installed" count excludes retired steps.
  - When at least one ran, it is followed by `<n> retired core item(s) removed.`, or `<n> retired core item(s) would be removed.` on a dry run.
- **No other behaviour changes.**

**IT — tests (T2).** Every case uses withEnv, `--no-archify` and tree() comparisons.

- **IT-26, global and --project update.** Seed the target with:
  - `skills/soch-retro/SKILL.md` ('old');
  - `skills/soch-mine/SKILL.md`;
  - `skills/other/SKILL.md`;
  - `agents/other.md`;
  - `agents/soch-mine.md`.

  Then run. Expect:
  - exit 0, and the Done count equals CORE_ITEMS;
  - soch-mine, other and agents/* are byte-identical;
  - if the repo has no `skills/soch-retro`: it is gone from the target, and the output has `- skills/soch-retro  (retired)` and `1 retired core item(s) removed.`;
  - otherwise: it equals the core copy, and there is no `(retired)` line.
- **IT-27, the local layer wins.** `.soch/skills.local/soch-retro/SKILL.md` = SKILL('soch-retro'), with a stale `.claude/skills/soch-retro/SKILL.md`.
  - `--project`: the installed file equals the local one, there is no `(retired)` line, and `.soch` is unchanged.
  - `--local`: no `(retired)` line in any case.
- **IT-28, dry run and link.**
  - A seeded retired item plus `--dry-run`: still present, and the output says `would be removed`.
  - A junction at global `skills/soch-retro` pointing outside: refused, and the outside tree is unchanged.
- **IT-29, static and shipping.**
  - The installer source has a `RETIRED` line, and every quoted entry matches the IR regex.
  - After `--project`, every file under the repo's `decisions/` (recursively) exists under `.claude/soch-decide/decisions/` with the same bytes.

**SD — doc sentences (T2).** Append each to the named bullet.

- SECURITY.md EN, 'What the installer writes': ` On an install or update it also removes the core items a release retired (a fixed list in the installer), never a local-layer item and never anything outside the `soch-` namespace.`
- SECURITY.md ES, 'Qué escribe el instalador': ` Al instalar o actualizar también borra los elementos del núcleo que un release retiró (una lista fija en el instalador), nunca un elemento de la capa local ni nada fuera del espacio de nombres `soch-`.`
- CUSTOMIZING.md EN, after `Installs replace them.`: ` Updates also remove the ones a release retired.`
- CUSTOMIZING.md ES, after `Las instalaciones las reemplazan.`: ` Las actualizaciones también borran las que un release retiró.`

**CL — merged soch-close (T3).** Start from the T1 version of the file.

- **Frontmatter description**, replaced by:
  `Session close-out and retro - verify state accuracy, capture deferred scope, track operational steps, and when it is due compare outcome vs goal, extract lessons into learnings.md and propose concrete improvements to CLAUDE.md, skills or agents. Use before ending work or to look back on it - "close the session", "I'm done for today", "wrap up before I leave", "safe to exit?", "run the retro", "close this session", "what did we learn", "wrap up". ES - cerrar la sesión, terminar por hoy, ya me voy, dejar todo listo antes de salir, checklist de cierre, hacer la retro, qué aprendimos, cerrar el día, retrospectiva.`
- **Intro paragraph**, replaced by: `Preventive close-out: run 7 checks BEFORE the user leaves so the next session (fresh context) loses nothing, and, when it is due, the retro: the learning loop that makes the system better project over project. The checks prevent bad state; `/soch-progress`'s integrity pass detects it after the fact. Detect the user's language (English or Spanish) and reply in it.`
- **New section after the model gate:** `## When the retro runs` / `Run `## Retro` first, then the 7 checks, when the user asked for a retro ("run the retro", "what did we learn", "hacer la retro", "qué aprendimos") or this close ends a milestone (its last phase is verified). Otherwise run the 7 checks; check 5 may offer the retro. A routine close skips it.`
- **Check 1:** after `Append this session's completed work to `Done`.` add ` In a long session, spawn soch-scribe for this.`
- **Check 4:** after `— never re-author it silently.` add ` If `## Retro` already offered soch-architect in this run, report the `⚠` line without a second offer (one suggestion per invocation).`
- **Check 5:** `If yes, offer to run `/soch-retro` (full treatment: lessons + proposed system diffs).` → `If yes and `## Retro` has not run, offer it in one line and run it on yes.`
- **New section `## Retro`** between `## The 7 checks` and `## Verdict`, built from BASE soch-retro's Flow:
  - Step 1 verbatim, with its D-017 milestone paragraph.
  - Step 2 verbatim, with its three candidate bullets.
  - Step 3 becomes `3. **Write.** APPEND lessons to `docs/learnings.md` (dated, in the session's language). A retro with zero lessons is valid — say so; don't invent filler.`
  - Old 3b becomes step 4, verbatim.
  - Old 4 becomes step 5, verbatim.
  - Dropped: old step 5 "Track maturity" (OQ-3), and the old `## Rules` (covered by checks 1-2 and the new step 3). The old Model gate and Context gauge are not copied (close has both).
- **`## Verdict`:** add a last line: `When `## Retro` ran, add its outcome line and its lessons and proposals under the verdict, one line each.`
- **Untouched:** T1's Jev section, the K1 pointer, check 7's D-020 heading line, and the context gauge.
- **Measured: about 11,150 bytes.**

**RS — reference sweep (T3)**, verbatim replacements.

- **soch-progress**
  - `→ {the exact command: /soch-cycle, /soch-kickoff, /soch-retro, or the concrete next_action}` → `→ {the exact command: /soch-cycle, /soch-kickoff, /soch-close, or the concrete next_action}`
  - `- All milestones done → `/soch-retro` then propose the next milestone with the user` → `- All milestones done → `/soch-close` (its retro runs at a milestone close), then propose the next milestone with the user`
- **soch-context:** `(cycle, fleet, progress, close, retro, debug, kickoff, migrate)` → `(cycle, fleet, progress, close, debug, kickoff, migrate)`
- **soch-forge:** `the deferred backlog fed by retro/close` → `the deferred backlog fed by /soch-close`
- **soch-kickoff:** `(deferred improvement backlog fed by retro/close)` → `(deferred improvement backlog fed by /soch-close)`
- **Kickoff templates**
  - handoffs.md: `(state.md, soch-retro)` → `(state.md, soch-close)`
  - learnings.md: `Written by soch-retro at session close.` → `Written by soch-close (its retro) at session close.` and `Escrito por soch-retro al cerrar sesión.` → `Escrito por soch-close (su retro) al cerrar sesión.`
  - suggestions.md: `retro/close APPEND entries` → `close APPENDs entries` and `retro/close AÑADEN entradas` → `close AÑADE entradas`
- **docs/learnings.md** header line: `Captured by soch-retro at session close.` → `Captured by soch-close (its retro) at session close.` and `Capturados por soch-retro al cerrar sesión.` → `Capturados por soch-close (su retro) al cerrar sesión.` Entries are untouched.
- **docs/suggestions.md** header comments: `Fed by retro/close` → `Fed by close` and `Alimentado por retro/close` → `Alimentado por close`.
- **README.md**
  - Delete the EN `- **`/soch-retro`** — …` line and the ES one.
  - EN close line: after `cross-project handoffs)` insert `, plus the retro when it is due: lessons from the session and proposed improvements to the system itself`.
  - ES close line: after `handoffs entre proyectos)` insert `, más la retro cuando corresponde: lecciones de la sesión y mejoras propuestas al propio sistema`.
  - `thirteen skills` → `twelve skills`; `trece skills` → `doce skills`.
  - `progress, retro and close suggest it` → `progress and close suggest it`; `progress, retro y close la sugieren` → `progress y close la sugieren`.
- **.claude-plugin/marketplace.json:** `kickoff/cycle/forge/retro skills` → `kickoff/cycle/forge/close skills`; `arranque, ciclo, forja y retro` → `arranque, ciclo, forja y cierre`.
- **.claude/agents/soch-steward.md** example: `"slug": "retro-recurrence-check", "subject": "fix: soch-retro checks for a repeated lesson"` → `"slug": "close-recurrence-check", "subject": "fix: soch-close checks for a repeated lesson"`.
- **Left as is:** the word "retro" used as a concept (soch-architect lines 37/44, soch-fleet's drift line). The retro still exists, as a section of /soch-close.

**V2B — verify.js check 2b (T3).**

- **Scope.** agents/*.md, skills/**/*.md, decisions/jev.md, README.md, CUSTOMIZING.md, CONTRIBUTING.md, SECURITY.md and .claude-plugin/*.json.
- **Rule.** Every match of `/(?<![\w./-])\/soch-([a-z0-9-]+)/g` needs `skills/soch-<m>/SKILL.md` to exist. Otherwise it fails with `<rel>: names /soch-<m>, which is not a skill in skills/ (D-025)`.
- **Header.** Add one line, `2b. every /soch-<name> command named in shipped text is an existing skill.`

**CH — CHANGELOG.md (T3)**, inserted above `## [0.17.0]`:

~~~~
## [1.0.0] — unreleased

A smaller core. Jev's optional text moves out of the skills into one guide that only a session with Jev on reads, and soch-retro merges into soch-close. / Un núcleo más pequeño. El texto opcional de Jev sale de las skills a una sola guía que solo lee una sesión con Jev encendido, y soch-retro se une a soch-close.

### Changed
- **Jev guide (D-025)** — the clarity, first-pass, escalation, checkpoint-triage, handoff-triage and rubric consults, and the rules every call shares, live once in `decisions/jev.md`, shipped with `scripts/decide.js` in `soch-decide/`. soch-cycle, soch-fleet, soch-debug, soch-progress, soch-close, soch-curate and soch-orchestrator keep the locate command, `--status` and one-line pointers, and read the guide only when `--status` says Jev is on, from that same global copy. The checkpoint-triage block had four copies and the handoff-triage block two; each now has one. Behaviour is unchanged with Jev off and with Jev on, except that every summary follows one redaction list (task-routing, clarity and escalation summaries now also leave out code and quoted text). soch-cycle goes from 18,995 to <n> bytes and soch-orchestrator from 13,157 to <n>; the shipped core from 350,402 to <n>. Update the global install too: the skills read the guide from the global `soch-decide/`, and without it Jev stays off.
- **soch-close** — also runs the retro (outcome vs goal, lessons into `learnings.md`, deferred suggestions, system changes proposed as diffs for approval) when you ask for one, when the close ends a milestone, or when check 5 finds a correction or a notable pattern and you accept. Its description carries the trigger phrases of both skills.
- **Installer** — an install or update removes core items a release retired (a fixed list in `bin/install.js`; this release: `soch-retro`). It never removes a current core item, a local-layer item named in `.soch/`, anything outside the `soch-` namespace, or anything through a link. `scripts/install.test.js` covers it.
- **verify.js** — checks the guide instead of per-consumer copies, fails if consult text reappears in an agent or a skill, and checks that every `/soch-…` command named in the shipped text is an existing skill.
- **Budgets** — `max_skills` 13 → 12.

### Removed
- **soch-retro** — merged into soch-close; an existing install loses its copy on the next update. Its "track maturity" step (a reminder to freeze v1.0 after five retro-driven improvements) is not carried over: v1.0 is this release.
~~~~

**D25 — docs/decisions.md (T3)**, appended after D-024. The date is the day T3 runs.

~~~~
## D-025 — Slim core: one Jev guide shipped with decide.js; soch-retro merged into soch-close; retired core items removed on update (<YYYY-MM-DD>)

**Decision:**
- **One Jev guide.** The text of every Jev consult (clarity, task-routing first pass, escalation, checkpoint triage, handoff triage, rubric) and the rules every call shares live once, in `decisions/jev.md`. The installer copies `decisions/` into `<config>/soch-decide/`, so the guide always carries the same version as the script it describes. Each consumer (soch-cycle, soch-fleet, soch-debug, soch-progress, soch-close, soch-curate, soch-orchestrator) keeps only its `## Jev decision layer` section (the verbatim locate one-liner, `--status`, its notice rule) and one-line pointers of the form "the Jev guide's `## <section>`". A consumer reads the guide only after `--status` says `"enabled": true`, and only at the located global copy: the printed path with its trailing `scripts/decide.js` replaced by `decisions/jev.md`. A missing guide means Jev is off. With Jev off, no consult text is loaded.
- **soch-retro merges into soch-close.** One skill runs the 7 checks and, when it is due (the user asks for a retro, the close ends a milestone, or check 5 finds a correction or a notable pattern and the user accepts), the retro: outcome vs goal, lessons into `learnings.md`, deferred suggestions, system changes proposed as diffs for approval. The description carries both skills' trigger phrases. The roster is 12 skills; seven session-scale skills carry the D-015 gate and the D-014 gauge.
- **Retired core items.** An install or update (global or `--project`) removes the core items listed as retired in `bin/install.js` (`skills/soch-retro`), so a stale copy cannot keep answering its old triggers: only `soch-` names, never a current core item, never a local-layer item named in `.soch/` (D-023), never through a link; `--local` never removes one.

**Reason:** soch-cycle sat at its 19,000-byte ceiling and soch-orchestrator 43 bytes under its 13,200. Most of that was optional Jev text that a session without a key never uses, and the checkpoint-triage block existed in four identical copies. Simplicity comes first in the constitution, and the next phases need room under the budgets.
- *Why the guide lives with decide.js, not in a skill folder:* it is decide.js's contract (set names, fields, floors), so it versions with it, and it is read from the same realpath-checked, out-of-tree copy as the script that runs with the key. A skill-folder copy would be found by a path the session works out, and a global skill could end up reading a repository's copy, which reopens the fence D-019 closes; an agent has no skill folder to look in. Plugin and project-only installs have no usable global decide.js, so Jev is off there and the guide is not needed.
- *Why the locate one-liner stays in every consumer:* it decides whether anything else is read at all. Reading it from a file would put a path lookup in front of the fence and load Jev text into sessions where Jev is off. verify.js keeps pinning it verbatim in all seven.
- *Why merge retro into close:* the same moment and overlapping steps (the state update, the learnings line), and the two descriptions competed for the same phrases ("close the session", "wrap up", "cerrar la sesión").

**Amends:** D-006 (its rejected alternative is resolved the other way: the retro is a section of close that runs only when due, which keeps D-006's point that it runs less often than the checks); D-014 and D-015 (the eight session-scale skills are now seven); D-017 (the retro and close suggestions live in one skill; still one suggestion per invocation); D-021 and D-022 (the consumer text their acceptance criteria name is now the guide plus each consumer's pointers; verify.js asserts the phrases there and fails if a consult's text reappears in an agent or a skill).
**Alternatives:** `skills/soch-cycle/jev.md` read by every consumer (rejected — the path-trust and agent problems above); a `--guide` flag in decide.js (rejected — it changes the engine for a text move); a reference file per skill (rejected — keeps the duplication); a manifest of installed items to compute stale ones (rejected — installs from 0.17.0 have no manifest, so a list is needed anyway, and one list is reviewable in a line); deleting every unknown `soch-*` entry on update (rejected — it could delete a user's own soch-named item).
~~~~

### Tasks, scores, waves

| Task | Scope | Score (s/a/b/r) | D-018 executor | Files | Wave |
|---|---|---|---|---|---|
| — | S0: BASE + scores into state.md; OQ-8 | — | orchestrating context | — | before 1 |
| 5.1-T1 | GJ, the 7 consumer slims, V8 + N1-N6 | 5 (2/1/1/1) | soch-executor (opus/medium) | 9 | 1 |
| 5.1-T2 | IR, IT-26..29, SD | 5 (1/1/2/1) | soch-executor (opus/medium) | 4 | 1 |
| 5.1-T3 | CL, RS, V2B + N7, budgets, CH, D25 | 4 (2/1/1/0) | soch-executor (opus/medium) | 18 | 2 |

**Shared files.** T1 and T3 both edit soch-close, soch-progress and verify.js, in separate waves. T2 shares no file.

**Verifier.** soch-code-verifier (sonnet/high), on T-1..T-10. It:

- diffs every moved span against `git show BASE:` (GJ blocks and CL retro steps);
- re-runs all six gates;
- re-runs at least N1, N3, N5 and N7;
- reads IT-26..IT-29 for the branch logic;
- greps `git diff BASE` for confidential strings (T-10).

### Locked decisions traced

- **D-019:**
  - LOCATE stays verbatim in all seven consumers;
  - only the global copy is run, and the guide is read from it;
  - keyless behaviour: one reminder in cycle/fleet, silence elsewhere;
  - the summary never reaches the shell (Rules);
  - the scope fence and 8a-8d are unchanged;
  - decide.js and decide.test.js are untouched.
- **D-021:**
  - shadow mode, the guardrail-first block and decision-type-only eligibility move verbatim (T1);
  - raise-only phrases are pinned in the guide (V8);
  - AC-4/5/6 consumer-text location restated in D25.
- **D-022:**
  - the fences (handoff never advances or writes the ledger; curate never decides or posts) stay in the guide, pinned;
  - no Jev text in the D-020 ritual (check unchanged).
- **D-020:** close check 7 heading and evidence rule kept; progress portfolio read-only kept.
- **D-023:**
  - the installer never writes under `.soch/`, and a local-layer soch-retro wins (IT-27);
  - IT-5's byte-identical `.soch` invariant still runs;
  - the project-profile paragraphs stay in cycle and the orchestrator.
- **D-024 / constitution:**
  - simplicity first (net −13 KB, −1 skill);
  - budgets lowered only where asked (max_skills);
  - the guide is outside the steward allowlist (Jev layer is an exception);
  - installer and Jev changes are maintainer-led in this phase.
- **D-018:** routing tables untouched (5.2's scope); task scores per the D-011 rubric.
- **D-017:** milestone retro hook kept, and one suggestion per invocation kept (CL check 4).
- **D-015/D-014:** gate and gauge kept in all seven remaining session-scale skills; their sections are untouched.
- **D-013:** new invariants go into verify.js (V8 single copy, V2B), not hooks.
- **D-007/D-005:**
  - single writer restated in Rules;
  - executors never touch state.md;
  - learnings and suggestions are APPEND-only, and only their header lines change.
- **D-006:** amended by D25.
- **D-003 / docs/language.md:**
  - descriptions EN + ES;
  - the guide body is English-only (rule 3);
  - README, SECURITY and CUSTOMIZING change in both sections;
  - this plan is EN + ES.
- **Learnings applied:**
  - negative tests prove the verifier (2026-07-18);
  - user-facing install steps are executed (2026-07-18, 2026-08-30);
  - executors never commit, and negative tests restore from a copy (2026-09-30);
  - Edit over generated scripts for doc text (2026-09-30);
  - vocabulary collision: "handoff" in templates/handoffs.md now points at soch-close (2026-09-30).

### Out of scope (with reason)

- **Model gate and context-gauge text, repeated in 7 skills.** Each runs before or after everything else in its skill, and neither is Jev or retro text. Deduplicating them is a separate design question, not part of this goal.
- **Band table B, repeated in cycle and the orchestrator.** Phase 5.2 rebuilds the executor and verifier routing.
- **Per-file budget for reference files.** OQ-7: a constitution change, recorded as a suggestion.
- **A live `evals/run.js --run`.** Not among this phase's gates, and it costs money. Phase 5.4 rebuilds the suite; run it before the 5.5 release.
- **Version bump and manifest versions.** Phase 5.5.
- **decide.js, decision sets, calibration fixtures.** No change is needed: the guide is inert to decide.js.

### Riskiest assumption

The plan assumes that with Jev on, a session reliably derives the guide path from the printed path and reads the named section before acting. If it skips the read, or works out a wrong path, that session behaves as Jev-off: it scores, gates and asks exactly as without Jev. Because every consult is raise-only or shadow, that failure is safe but silent. verify.js can pin the text but not the reading. Human-verify step (3) is the check, and it also shows whether reading a file in the global config folder asks the user for permission.

The second risk is transcription in T1: about 12 KB of moved text. The canonical GJ block, the needles and the verifier's diff against BASE cover it.

---

## Español

**Objetivo:** fase 5.1 de M5, núcleo liviano. El núcleo que se entrega queda claramente más pequeño, sin cambiar lo que hace.
- **(a) Una sola guía de Jev.** Todo el texto de las consultas a Jev (claridad, primera pasada de ruteo, escalamiento, triaje de checkpoints, triaje de handoffs, rúbrica) y las reglas comunes salen de los siete consumidores a una sola guía, `decisions/jev.md`. La guía viaja con `decide.js` en `soch-decide/`, y una sesión la lee solo cuando `--status` dice que Jev está encendido. soch-cycle baja de 18.995 a ≤ 11.264 bytes.
- **(b) soch-retro se une a soch-close.** Una sola skill para el cierre y la retro. Quedan 12 skills, y al actualizar desde 0.17.0 el instalador borra la copia vieja de soch-retro sin tocar la capa local ni nada fuera de `soch-`.

No hay cambio de versión: las entradas van en `## [1.0.0] — unreleased` del CHANGELOG.

**Hallazgos que cambian el alcance:**
- **Texto de Jev duplicado.** El comando de localización está en 7 archivos. El bloque de triaje D-021 está idéntico en 4 (cycle, fleet, debug, orchestrator) y el de handoffs D-022 en 2 (progress, close). Las reglas de redacción de resúmenes se repiten 8 veces, con 3 variantes. soch-clarify no tiene texto de Jev.
- **El orquestador también está en su techo:** 13.157 de 13.200 bytes.
- **El instalador hoy no borra nada que el núcleo deje de entregar.** Un usuario de 0.17.0 que actualiza se queda con soch-retro, que sigue disparándose con "cerrar la sesión".

**Dónde vive la copia compartida (OQ-1):** en `decisions/jev.md`, instalada en `<config>/soch-decide/decisions/jev.md`. Cada consumidor la ubica a partir de la ruta que imprime su propio comando de localización. Así se lee desde la misma copia global, verificada con realpath y fuera del repo, que el script que corre con la clave (D-019). Una copia en la carpeta de una skill se encontraría por una ruta que arma la sesión, y podría terminar leyendo la copia de un repositorio. Además, el agente orquestador no tiene carpeta de skill. Las instalaciones de proyecto o de plugin no tienen un decide.js global usable: allí Jev está apagado y nunca necesitan la guía.

**El comando de localización se queda en cada consumidor (OQ-2).** Es la compuerta que decide si se lee algo más; cycle y fleet lo corren siempre porque imprimen el recordatorio sin clave. Todo lo demás se comparte.

**Tareas:**
- **Ola 1, en paralelo:**
  - 5.1-T1 (5, soch-executor): la guía, los siete consumidores reducidos a preámbulo + punteros, y la reescritura del chequeo 8 de verify.js con pruebas negativas.
  - 5.1-T2 (5, soch-executor): el instalador borra los elementos retirados (lista fija, solo `soch-`, nunca un elemento actual del núcleo ni de la capa local, nunca a través de un enlace), las pruebas IT-26 a IT-29, y notas en SECURITY y CUSTOMIZING (EN/ES).
- **Ola 2:** 5.1-T3 (4, soch-executor): la retro dentro de soch-close, el barrido de referencias, un chequeo nuevo de verify (todo `/soch-…` nombrado debe ser una skill), max_skills 12, README y marketplace, CHANGELOG y D-025.
- **Verificación:** soch-code-verifier (sonnet/high). soch-security-auditor es opcional, sobre T1 + T2.
- **Commits:** uno por tarea, en m5, sin push, con la línea `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

**Tamaños medidos en un ensayo:**

| Archivo | Antes | Después |
|---|---|---|
| soch-cycle | 18.995 | 11.237 |
| soch-orchestrator | 13.157 | 9.283 |
| soch-debug | 12.111 | 9.358 |
| soch-fleet | 12.361 | 8.863 |
| soch-progress | 10.278 | 8.166 |
| soch-curate | 7.888 | 6.090 |
| soch-close (con la retro) | 9.616 | ≈ 11.150 |
| guía (nueva) | — | 12.112 |
| núcleo entregado | 350.402 | ≈ 337.400 |

**Preguntas abiertas (ninguna bloqueante; se planifica con la lectura indicada):**
- OQ-1: guía en `decisions/`.
- OQ-2: el comando de localización queda en línea.
- OQ-3: se elimina "Track maturity", porque apuntaba al hito M4 del propio núcleo.
- OQ-4: un cierre de hito corre la retro sin preguntar.
- OQ-5: se registra D-025.
- OQ-6: una sola lista de redacción, más estricta para tres conjuntos.
- OQ-7: tope por archivo para archivos de referencia; es un cambio a la constitución y queda como sugerencia.
- OQ-8: las consultas a Jev de este mismo ciclo escribirían en el registro vacío del repo público; decide el mantenedor.

**Supuesto más riesgoso:** que con Jev encendido la sesión arme bien la ruta de la guía y la lea antes de actuar. Si no lo hace, se comporta como con Jev apagado, que es seguro porque todo es solo-subir o en sombra, pero silencioso. La verificación humana (paso 3) lo comprueba, y también si leer un archivo de la configuración global pide permiso.
