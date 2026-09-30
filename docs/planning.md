---
goal: "v0.16.2 — 16c, the last part of the D-019 decision layer, scope locked by D-022. Jev gains two question sets on a new per-question evaluator (`each`). handoff-triage (the kind of an open cross-project handoff as a Choice, needs-action as a Noul) is consulted only by soch-progress's portfolio branch and soch-close check 7; it flags and orders rows and never advances a handoff's state or writes the ledger. curate-score (the D-008 rubric as three Scores, the three vetoes as Nouls) is soch-curate's advisory machine pass after the session's own scoring; it can only add caution, and the maintainer decides every ACCEPT. decide.js writes an `origin` marker on every log line and gains `--review`: a read-only report over docs/decision-log.jsonl that counts only real lines and applies the go-live and re-review criteria pre-registered in each set file. It runs once in this phase and its output goes into D-022's go-live bullet. checkpoint-triage stays shadow. Without TYPESAFE_API_KEY, soch-progress, soch-close and soch-curate behave exactly as v0.16.1. verify.js check 8 is extended, and the version becomes 0.16.2."
version: 0.16.2
planned: 2026-09-30
planner: soch-planner (opus/high — D-018 fixed role)
previous_plans: "Archive convention: this file is replaced per release; earlier plans live in git history (16b/v0.16.1 plan in the v0.16.1 commit, once made; 16a/v0.16.0 at 83454f1)."
builds_on: "The UNCOMMITTED 16b tree (v0.16.1, D-021, verifier PASS). 16c must not change 16b behavior: the four D-021 consumer files are untouched, the four existing set files gain only a top-level `review` key, and TC-1..TC-49 keep passing (only TC-36 is extended). Baseline S0 below makes this checkable."
decision_number: "D-022 exists (written by /soch-clarify, locked, same rank as D-019/D-021). 16c-T3 appends ONE go-live bullet at the end of D-022 (template D22): CG3 numbers, the pre-registered criteria and the first --review output. No new D-entry. The checkpoint-triage flip, when its criteria are met, is its own later one-line decision entry (D-022 scope OUT)."
split_decision: "NOT split, with a pre-planned seam. D-022 locks one release (Version 0.16.2). Splitting into two plans would mean either two versions, which contradicts the lock, or two uncommitted cycles stacked on the already-uncommitted 16b tree. 16c-T1 is the heavy task: about 330 engine lines plus 12 mock cases, roughly 1.3x 16b-T1, which ran cleanly. The canonical texts below fix every field, rule and fixture verbatim, so T1 is specified work, not design. Seam: if T1 runs out of context, the orchestrating context splits it at E3.11 into T1a (E3.1-E3.10, sets, fixtures, TC-50..TC-57, calibration) and T1b (E3.11 --review, RV blocks, TC-58..TC-61), serial in the same files. No task list changes. docs/roadmap.md is therefore NOT edited now."
executes_on_roster: "v0.16.0 is installed globally (the 16b tree is not). The Act stage's own 'Jev first pass (D-019)' task-routing consult scores these three tasks and appends about 3 lines (mode live, no origin → classified consult) to docs/decision-log.jsonl BEFORE wave 1 spawns, so 16c-T1 is the log's only writer during the wave. A decided verdict may replace the scores below (raise-only)."
evidence_gathered_while_planning:
  - "Read: D-005, D-007, D-008, D-011, D-013, D-018..D-022; state.md; learnings (2026-09-30: calibration gate before go-live; live wording probe before fixtures freeze; cut-offs from policy files; process.exitCode; no provider free text; Edit over scripts); the 16b plan; decide.js (795 lines), decide.test.js (49 cases), verify.js check 8; the three consumer skills; D-020 templates (handoffs.md, handoff.md, portfolio.md) and the kickoff/migrate ritual block; bin/install.js (decisions/ copied recursively, soch-decide = 1 item); CHANGELOG; README; curate verdicts of issues #1 (6/6: 2/2/2), #8 (5/6: 2/1/2), #9 (4/6: 2/1/1), #10 (5/6: 2/1/2)."
  - "Log structure (85 lines; nothing printed but counts): keys ts, set, mode, task, model_requested, model, request_id, usage, http_status, attempts, status, reason, warning, summary, answers, result, policy (+ floor, actual on nouls/choice lines). No marker distinguishes a calibration run from a real consult, except that every calibration so far used --shadow, which decide.js logs as `mode: \"shadow\"`. 82 lines are mode shadow (task-routing 28 at 16a SG; clarity-gate 20, verify-escalation 18, checkpoint-triage 16 at 16b CG) and 3 are mode live (the 16b Act-stage task-routing consult: 2 decided, 1 loose-band). This reproduces D-022's '3 real, 82 calibration' exactly. A fixture run without --shadow would be indistinguishable today, so E3.8 adds `origin`, with the legacy rule for lines without it."
  - "Live wording probe (scratchpad mirror of decide.js's request shape; key from env, never printed; guard G applied to every summary; nothing written to the repo, verified: log still 85 lines, git status unchanged): 168 requests, all HTTP 200 on jev-1.13.0; input tokens 470-495 (handoff) and 840-925 (curate)."
  - "handoff-triage: the first draft (Q3 as written) read correctly on 10/10 core cases at confidence 1.00 (kind) with Noul jitter <= 0.02: needs_action 0.85-0.97 on asks and on already-made changes the receiver relies on, 0.07-0.12 on notices, closings and no-impact changes. Edges: a vague 'details to follow' left needs_action loose (0.24-0.26, no false flag); a deadline notice flagged needs_action 0.97 with kind correctly loose (request@0.48-0.53); a mis-declared notice that asks for a confirmation read as request@1.00 (the mismatch path)."
  - "curate-score: the three Scores read correctly from the first draft, matching the maintainer's real verdicts (#9 2/1/1 exactly; #10's shape 2/1/2 once the summary carried the before/after evidence). weakens_contract flagged 0.98 on 'small tasks skip the reviewer' and stayed <= 0.15 elsewhere. The veto Nouls needed three rewordings (jaggedness #1, #7):"
  - "(1) 'does the tool already do this, without any change' split at 0.64-0.67 and leaked into duplicates (0.60). (2) A double-negative 'would the proposal add nothing' went loose on a pure duplicate (0.41-0.51). (3) Excluding the host tool inside the duplicates question killed the true duplicate (0.57-0.63). Final (v5): both vetoes are 'Does `candidate` say that ...' questions that mirror two fixed tail labels of the summary. already_provided scores 0.97-0.98 on the two true cases and <= 0.18 elsewhere. duplicates scores 0.83-0.94 on the two true cases and <= 0.11 on clean ones; on host-tool cases it goes loose (0.25-0.77), never a false firm yes."
  - "Summary shape matters as much as wording: the 600-char guard rejected two first-draft curate summaries, so the tail labels were shortened; the ritual candidate scored value 1.2 (loose) until its evidence stated the before-state (35 files, 18 days), then 1.86-1.89. The fixed shapes are in CU and HB."
  - "Pre-freeze dry run of FX3 exactly as written below (x2), scored with E3.4/E3.9 rules: handoff-triage agreement 15/15, false flags 0, undecided 0, decided share 1.00, max Noul jitter 0.01, max confidence jitter 0.01, choice flips 0, anchors A-request {request, true} / A-notice {notice, false} decided. curate-score agreement 52/52, false flags 0, missed 0, undecided 3, decided share 0.50, max Noul jitter 0.08 (a loose duplicates value 0.33->0.25), max confidence jitter 0.05, max score jitter 0.03, anchors A-strong 2/2/2 no flags / A-veto flags [duplicates], both decided. CG3 re-measures inside T1 before go-live."
open_questions:
  - id: OQ-1
    blocking: false
    question: "How does --review tell real lines from calibration and shadow-flag lines (D-022 inferred: 'a marker that decide.js writes')?"
    working_reading: "New field `origin` on every line: `calibration` when --shadow is set or the input item carries `expected` (fixtures), else `consult`. For lines without the field, the legacy rule is `mode: shadow` → calibration, `mode: live` → consult; it classifies today's 85 lines as 82 calibration and 3 real, matching D-022. `model_requested` other than the pin is excluded too. A real consult under policy.mode shadow (checkpoint-triage) is `origin: consult` and counts; that is the point of shadow mode."
  - id: OQ-2
    blocking: false
    question: "D-022 calls curate-score soch-curate's 'first pass', but also says its scores appear next to the session's rubric scores."
    working_reading: "It is the first MACHINE pass before the maintainer decides; the session scores first. The consult runs after the session has scored every candidate, carrying the session's scores as `ref` (logged, never sent). Jev cannot anchor the session, and one log line holds an unbiased pair that --review can measure. The alternative (Jev before the session) invites anchoring and leaves no reference to review against."
  - id: OQ-3
    blocking: false
    question: "D-022 scope OUT: 'curate-score deciding or posting anything'. May Jev's numbers appear in the scoring comment the session posts?"
    working_reading: "No. Jev's scores go only into the session's report to the maintainer (the close-out table and any ACCEPT checkpoint), never into the issue. The consumer text says so ('never posted'), and verify asserts it."
  - id: OQ-4
    blocking: false
    question: "AC-3 asks for 'the agreement' per set, but task-routing lines carry no session score."
    working_reading: "Band sets report `agreement: null` (no reference logged), and their re-review criteria use decided share and fallback share. Logging the session's own score would change the 16a/16b cycle/fleet consumer text; that is outside D-022 and must not modify 16b. Every other set has a logged reference: floor (raise-only), actual (checkpoint-triage), or ref (the two new sets)."
  - id: OQ-5
    blocking: false
    question: "Who sets the pre-registered criteria values?"
    working_reading: "The planner proposes them (RV, with reasons). The maintainer may amend any value before 16c-T3 writes D-022. After that, verify.js pins them (8e) and a change needs a new decision entry. That is what makes them pre-registered."
  - id: OQ-6
    blocking: false
    question: "Which handoff rows are 'incoming'?"
    working_reading: "soch-progress (portfolio branch, run in the parent): rows in state `emitted` or `received`, any destination; each row is incoming to its own destination. soch-close check 7: only rows whose destination is this repo's code, in `emitted` or `received`. `processed` rows are out: the action was already taken, and closing needs the return, which already has an evidence rule. Both cap at 20 rows, oldest first."
  - id: OQ-7
    blocking: false
    question: "What does soch-close do with a Jev needs-action flag?"
    working_reading: "A `⚠` on check 7 and one Next action line (`H-NNN needs action (jev): ...`) when the id is not already there. This is check 7's existing remedy for a gap. The ledger is never touched, and receiving still needs its own evidence."
  - id: OQ-8
    blocking: false
    question: "D-022 does not say whether the two new sets ship live or shadow."
    working_reading: "Live if gate CG3 passes, which is the D-021 precedent for raise-only sets: both only add caution, and D-022 asks for a calibration gate 'between build and go-live'. If CG3 fails, the maintainer picks one of the same three options as at 16b's CG."
  - id: OQ-9
    blocking: false
    question: "AC-1: where, if anywhere, is a reminder line printed by the three consumers?"
    working_reading: "Nowhere. In v0.16.1 none of them prints anything about Jev, and D-022 says a reminder appears only where a consulting command already prints one, which is /soch-cycle and /soch-fleet. Keyless, the three stay silent and log nothing; JL3 states it. They reach the locate one-liner only inside their Jev branches (a portfolio or ledger with eligible rows; a non-empty curate queue). With a key, an AUTH/RETIRED/MISMATCH notice prints once, at the end of the report."
phase: 16c
verifier_tier: "max task score 5 → soch-code-verifier (sonnet/high) per D-018. Optional (orchestrator judgment, D-018 opt-in; not required): soch-security-auditor on the decide.js diff. New egress kinds are paraphrases of other projects' handoff files and of candidate issue bodies; redaction by the session is the control and guard G the backstop, as in D-019. `ref` never leaves the machine (TC-50/51), and --review prints only numbers, set names and the given paths (TC-58)."
waves:
  - step: S0
    reason: "orchestrating context, before wave 1: baseline of the 16b tree (see S0) so the verifier can prove 16b is unchanged"
  - wave: 1
    tasks: [16c-T1, 16c-T2]
    reason: "disjoint file sets; T2 is prose citing the set names, fields and flags this plan fixes verbatim (E3, Q3). No execution dependency. Same working tree; executors never commit (learnings 2026-09-30)."
  - gate: CG3
    reason: "calibration gate: the orchestrating context reads 16c-T1's two shadow_reports; handoff-triage and curate-score go live only if CG3 passes or the maintainer decides; T3 writes the outcome into policy + D-022"
  - wave: 2
    tasks: [16c-T3]
    reason: "verify.js must assert T1's sets and T2's text (negative tests need both); --review must run after the calibration lines exist (to prove they are excluded); applies CG3 to decisions/*.json (shared with T1); version + docs"
must_haves:
  truths:
    - "T-1 (AC-1) No key = v0.16.1. TC-54: both new sets → fallback/no-key, notice === REMINDER in the JSON, firm/flags/total null, 0 mock hits, no log file. TC-58/TC-61: --review runs keyless, sends nothing and creates no file. PK3 shows the same through the installed copy. Consumer text: JL3 in soch-progress, soch-close and soch-curate says nothing about Jev is printed and the reminder belongs to /soch-cycle and /soch-fleet. None of the three prints a notice unless a keyed call returned one, and their Jev steps run only inside their handoff or curate branches."
    - "T-2 (AC-2) handoff-triage and curate-score each return decided / low-confidence (loose-verdict, model-mismatch) / fallback / shadow per E3.5 against the mock (TC-50..TC-57). Every keyed request appends one log line with model, request_id, usage, summary, answers, result, policy, ref and origin."
    - "T-3 (AC-3) `node scripts/decide.js --review` over the repo log reports, per set: real-line counts (lines, answered, mismatches), agreement where a reference is logged (null for task-routing), every pre-registered condition with actual and pass, and an outcome. Calibration lines (legacy mode-shadow ones included) are excluded and counted (TC-58). On the current log checkpoint-triage reports `insufficient-data` (0 of 30 pairs). T3's run output fills D-022's go-live bullet."
    - "T-4 (AC-4) Fences. soch-curate carries 'Jev never accepts or rejects a candidate: the maintainer decides every ACCEPT (D-008)' and 'never posted'. The handoff-triage block, identical in soch-progress and soch-close, carries 'never advances a handoff's state and never writes the ledger'. No consumer text tells the session to write docs/handoffs.md from a Jev result. verify.js asserts the phrases and the block sync."
    - "T-5 (AC-5) checkpoint-triage policy.mode === shadow (verify 8e's D-021 check unchanged); its set file deep-equals the S0 baseline once the `review` key is removed."
    - "T-6 (AC-6) `node scripts/verify.js` PASS locally (and in CI after the release push); `node scripts/decide.test.js` → `decide.test.js: PASS (61 cases)`, covering both new sets, --review, origin and the ref rules."
    - "T-7 16b unchanged. The four D-021 consumer files match S0's sha256 (`sha256sum -c` → 4 OK). task-routing, clarity-gate, verify-escalation and checkpoint-triage deep-equal their S0 copies with `review` removed. TC-1..TC-35 and TC-37..TC-49 unchanged and passing (TC-36 extended only). REMINDER, AUTH, RETIRED and MISMATCH byte-identical. Band, nouls and choice results unchanged, and log lines differ only by the added `origin`."
    - "T-8 Egress. A request body is exactly {model, state: {<state_key>: summary}, questions}; `ref` never appears in the raw body (TC-50, TC-51). Guard G applies to both new sets (TC-50 sub-case). The pin, zero-dep and key-once rules (8a-8d) hold."
    - "T-9 Calibration. FX3 (10 + 12 items, 2 anchors each) passes guard G and validates keyless (TC-36). The live `--shadow --repeat 2` run appended exactly 44 lines (origin calibration, mode shadow, jev-1.13.0, request_id + usage non-null). Both shadow_reports are in T1's return. CG3's outcome and numbers are in D-022's go-live bullet and in each new set's policy.mode."
    - "T-10 Pre-registration. Every set in decisions/ has a top-level `review` deep-equal to RV (verify 8e pins it). D-022's bullet states the same criteria in words. --review reads them from the set files, and TC-59/TC-60 derive their fixtures from the files (never literals)."
    - "T-11 Consumer wiring. The consumer JSON fields (`ref`, `firm`, `flags`, `kind`, `needs_action`, the six curate ids) match E3/Q3. The verbatim LOCATE one-liner is in all seven consumers. The HB block is identical in soch-progress and soch-close, and soch-curate has none. `grep -rl 'decide.js' agents skills` returns exactly the seven files. The D-020 ritual block contains no 'Jev'. S-004 guard: `## Model gate (D-015)` and `## Context gauge` sections untouched, both counts stay 8."
    - "T-12 Release and scope. package.json + plugin.json 0.16.2; CHANGELOG [0.16.2] per CHG; README EN+ES per RM3 (8j scope needles intact). decisions/ top level holds exactly six sets. bin/install.js unchanged and still 29 items. Agent/skill counts 15/13. Negative tests (o)-(v) each FAIL naming the file, restored from copy."
  artifacts:
    - scripts/decide.js (E3)
    - scripts/decide.test.js (TC-50..TC-61; TC-36 extended; count 61)
    - decisions/handoff-triage.json, decisions/curate-score.json (new, Q3 + RV)
    - decisions/task-routing.json, clarity-gate.json, verify-escalation.json, checkpoint-triage.json (a top-level `review` added, RV; nothing else)
    - decisions/calibration/handoff-triage.fixtures.json, curate-score.fixtures.json (new, FX3)
    - docs/decision-log.jsonl (44 calibration lines appended)
    - skills/soch-progress/SKILL.md, skills/soch-close/SKILL.md, skills/soch-curate/SKILL.md
    - scripts/verify.js, package.json, .claude-plugin/plugin.json, docs/decisions.md (D-022 go-live bullet), CHANGELOG.md, README.md
  wiring:
    - "decide.js reads `policy.evaluate: each`, `policy.ref` and `clear_when` from each set. handoff-triage → state {handoff}, curate-score → state {candidate}, and every question's instructions cite its own `` `state_key` `` (verify 8e)."
    - "consumer field names == E3.6 output: HB and CU read `firm` (null ⇒ unusable), `firm.needs_action`, `firm.kind`, `flags`; they write `ref.kind` = the ledger row's Type (a handoff-triage criteria key) and curate `ref` = the six ids of Q3."
    - "each consumer's '<printed path>' comes from its own verbatim LOCATE block (JL3) → the installed <config>/soch-decide/scripts/decide.js; the installer copies decisions/ recursively, so the two sets, their fixtures and every `review` block ship without an installer change"
    - "HB is one text in two files (verify sync, the D-020/D-021 pattern) → the summary rules, `ref` rule and fence hold in both handoff consumers"
    - "--review reads each set file's `review` (RV) and classifies lines by `origin` (E3.8) or legacy `mode` → D-022's go-live bullet; verify 8e pins RV so the criteria cannot drift from what D-022 records"
    - "CG3 reads the E3.9 shadow_report fields → D-022's bullet → policy.mode in handoff-triage.json / curate-score.json"
    - "verify.js DECIDE_CONSUMERS (7) drives the LOCATE, heredoc, project-path, D-019-citation and scope-fence checks; TRIAGE_CONSUMERS (the 4 D-021 files) keeps the triage-block checks; check 8i still spawns decide.test.js, so CI (no key) exercises the keyless path of all six sets and --review"
tasks:
  - id: 16c-T1
    title: "Engine (E3: each evaluator, ref, origin, --review) + two question sets (Q3) + review blocks in all six sets (RV) + calibration fixtures (FX3) + 12 mock cases (TC3) + the live calibration run for gate CG3"
    files_modified: [scripts/decide.js, scripts/decide.test.js, decisions/handoff-triage.json, decisions/curate-score.json, decisions/task-routing.json, decisions/clarity-gate.json, decisions/verify-escalation.json, decisions/checkpoint-triage.json, decisions/calibration/handoff-triage.fixtures.json, decisions/calibration/curate-score.fixtures.json, docs/decision-log.jsonl]
    difficulty: {score: 5, steps: 2, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
    done_when:
      - "decide.js implements E3.1-E3.12 exactly. The band, nouls and choice paths are behaviorally unchanged apart from E3.8's `origin`. Node builtins only; `process.exitCode`, never process.exit (learnings 2026-09-30)."
      - "The two new set files = canonical Q3 + RV in content (JSON formatting free). Each of the four existing set files gains ONLY a top-level `review` line per RV, right after its `policy` block: `git diff` on the four would show added lines only, and verify's deep-equal is checked at T3. The two fixture files = canonical FX3."
      - "`node scripts/decide.test.js` → last line `decide.test.js: PASS (61 cases)`; show the full output. New cases derive every cut and every review threshold from the set files (learnings: never literal cut-offs)."
      - "Live calibration from the repo root with the real key in env, the two CG3 commands in order → 44 requests, all HTTP 200 on jev-1.13.0. docs/decision-log.jsonl gains exactly 44 lines (origin calibration, mode shadow, request_id + usage non-null). Return each shadow_report verbatim plus a per-item table: id, expected, run-1 firm map, run-2 firm map, flags, live_status. Key absent → report this step BLOCKED (human-action) and finish the rest."
      - "`grep -c 'sk-test-DO-NOT-LOG' docs/decision-log.jsonl` → 0; the key is never printed"
      - "`node scripts/verify.js 2>&1 | grep -vE 'handoff-triage.json|curate-score.json|soch-progress/SKILL.md|soch-close/SKILL.md|soch-curate/SKILL.md'` shows no finding line. The filtered lines are verify.js not yet knowing `each`, the two new top-level set files, and T2's in-flight consumers; T3 teaches it."
      - "do NOT touch docs/state.md (D-007 single writer)"
  - id: 16c-T2
    title: "Consumers: soch-progress (PG), soch-close (CO), soch-curate (CU); JL3 in all three; the identical handoff-triage block HB in progress and close"
    files_modified: [skills/soch-progress/SKILL.md, skills/soch-close/SKILL.md, skills/soch-curate/SKILL.md]
    difficulty: {score: 2, steps: 1, ambiguity: 0, blast_radius: 1, retry_cost: 0, executor: "soch-executor-lite (sonnet/medium)"}
    done_when:
      - "every insertion verbatim per PG, CO, CU, JL3, HB; use the Edit tool, not generated scripts (learnings 2026-09-30); HB and the LOCATE line at column 0"
      - "`git diff` on the three files shows removed lines ONLY where PG/CO/CU say 'append to' or 'replace' an existing line (the old line reappears extended)"
      - "check snippet (copy exactly; no backticks): node -e \"const f=require('fs');const P=['skills/soch-progress/SKILL.md','skills/soch-close/SKILL.md','skills/soch-curate/SKILL.md'];const T=P.map(p=>f.readFileSync(p,'utf8').replace(/\\r\\n/g,'\\n'));const L=f.readFileSync('skills/soch-cycle/SKILL.md','utf8').replace(/\\r\\n/g,'\\n').split('\\n').find(l=>l.trim().startsWith('node -e ')).trim();const B=t=>{const a=t.indexOf('<!-- D-022 handoff-triage:start -->'),b=t.indexOf('<!-- D-022 handoff-triage:end -->');return a<0||b<a?null:t.slice(a,b).split('\\n').map(l=>l.trimEnd()).join('\\n')};P.forEach((p,i)=>console.log(p,'locate:',T[i].includes(L)));console.log('block sync:',B(T[0])!==null&&B(T[0])===B(T[1]),'curate has no block:',B(T[2])===null)\" → five values true"
      - "S-004 guard: `grep -l '^## Model gate (D-015)' skills/*/SKILL.md | wc -l` → 8 and `grep -l '^## Context gauge' skills/*/SKILL.md | wc -l` → 8; the diff touches neither section"
      - "no `<<` anywhere in the three files' new text; `grep -rl 'decide.js' agents skills` → exactly seven files (the four D-021 consumers + these three)"
      - "`node scripts/verify.js 2>&1 | grep -E 'soch-progress|soch-close|soch-curate'` → exactly the three expected scope-fence lines (T3 adds the files to DECIDE_CONSUMERS) and nothing else (the D-020 check-7 needles still pass)"
      - "do NOT touch docs/state.md"
  - id: 16c-T3
    title: "Guard + ship: verify.js check 8 extension (X8c) with negative tests (o)-(v), PK3 through the installed copy, the first --review run, CG3 outcome into the policies, D-022 go-live bullet (D22), version 0.16.2, CHANGELOG, README EN/ES"
    files_modified: [scripts/verify.js, decisions/handoff-triage.json, decisions/curate-score.json, docs/decisions.md, package.json, .claude-plugin/plugin.json, CHANGELOG.md, README.md]
    difficulty: {score: 5, steps: 2, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
    depends_on: [16c-T1, 16c-T2, CG3]
    done_when:
      - "verify.js per X8c; header comment check 8 updated; new PASS line; negative tests (o)-(v) one at a time — save a copy, plant, run, show the FAIL line naming the file, restore from the copy (never git checkout: the tree is uncommitted); final `node scripts/verify.js` PASS"
      - "PK3 commands and output shown"
      - "`node scripts/decide.js --review` run once from the repo root; full output shown; its numbers are the ones in D-022's bullet"
      - "decisions/handoff-triage.json and curate-score.json edited ONLY as CG3's outcome dictates (passed → no edit); no other set file edited"
      - "D-022 go-live bullet appended per D22 with every <…> filled; nothing else in decisions.md changes (`git diff docs/decisions.md` against the 16b tree = one added bullet)"
      - "package.json version 0.16.2 (nothing else); plugin.json version line only; `node -e \"console.log(require('./package.json').version, require('./.claude-plugin/plugin.json').version)\"` → `0.16.2 0.16.2`"
      - "CHANGELOG [0.16.2] per CHG, same shape as 0.16.1, older entries untouched; README per RM3 in both sections, 8j needles intact, agent/skill counts unchanged"
      - "do NOT touch docs/state.md or docs/roadmap.md (Document stage: scribe applies RS3)"
post_step:
  operational_after_commit:
    - "orchestrating context commits (explicit paths, including docs/decision-log.jsonl, decisions/*.json, decisions/calibration/*) — together with or after the pending 16b release per the maintainer — then `node bin/install.js` → 'Done: 29 item(s) installed'; `CLAUDE_CONFIG_DIR=C:/Users/<profile-b>/.claude node bin/install.js` → same count"
    - "git tag v0.16.2 && git push --follow-tags; CI verify green (workflow_dispatch if the webhook is swallowed)"
    - "human-verify (the maintainer, fresh session after restart): keyless /soch-progress in a portfolio repo and /soch-close show nothing about Jev; with the key, client-a's portfolio snapshot lists Jev-flagged rows first marked (jev), and one decision-log line per triaged row carries ref.kind and origin consult; /soch-curate on the open queue (#2-#6) shows a Jev column in the close-out table and posts nothing of Jev's"
    - "scribe applies RS3 at the Document stage"
---

# Active Plan / Plan Activo — v0.16.2: Jev handoff-triage, curate-score and the review tool (16c, D-022)

## English

### Why the phase is not split

D-022 locks one release, 0.16.2, and everything it puts IN fits three tasks:
- **T1, the engine.** One new evaluator (`each`: every question judged on its own), one new item field (`ref`), one log marker (`origin`) and one read-only mode (`--review`). Each extends paths that already have 49 tests, and every rule is fixed verbatim in E3.
- **T2, the consumers.** Transcription: every consumer sentence is fixed below.
- **T3, verification and release.** Reuses check 8's needle lists and the identical-block sync from checks 7 and 8.

T1 is the heaviest task in the M2 series. Its pre-planned seam (frontmatter) lets the orchestrating context split it without re-planning if an executor runs out of context. The roadmap already reads 16c = v0.16.2, so it is not edited.

### Calibration gate: yes, CG3 between the waves

Per learnings 2026-09-30, a threshold-driven layer gets a calibration gate between build and go-live. The planning probe already reworded two veto questions after literal readings, the same failure mode 16b's probe caught. A false `needs_action` flag or a phantom veto costs the maintainer attention, which is exactly what the layer exists to save. checkpoint-triage is not re-gated: it stays shadow (D-022), and its go-live is now a pre-registered --review criterion rather than a gate.

### Design choices (each traces to D-022/D-019 or an OQ)

- **One evaluator for mixed sets.** handoff-triage mixes a Choice and a Noul, and curate-score mixes Scores and Nouls. `each` judges every question on its own with the existing cuts:
  - Score/Choice firm at confidence ≥ 0.70.
  - Noul firm yes ≥ 0.80, firm no ≤ 0.20.

  It returns a `firm` map with null where Jev was unsure. There is no composite verdict and no `order`, so there is nothing for a consumer to "act on" beyond flags and ordering (D-022: flags and orders; advisory).
- **`ref` makes the pair reviewable.** The non-Jev answer to the same questions is logged next to Jev's in one line and never sent: the ledger row's declared Type for handoffs, the session's own rubric for curate. This is the D-021 `floor`/`actual` pattern (OQ-2, OQ-4).
- **Raise-only by construction.**
  - handoff-triage can only move a row up or mark it. It never hides a row, never advances a state and never writes the ledger.
  - curate-score can only force the session to re-justify a score Jev reads lower, or to address a veto Jev flags. It never accepts, rejects or posts.
- **Real lines only.** `origin` is written on every line. Legacy lines are classified by `mode`, other-model lines are excluded, and --review prints numbers only (OQ-1).
- **Pre-registered criteria live next to the policy they judge.** A top-level `review` key in each set file, stated in words in D-022 and pinned by verify.js. Changing one takes a decision entry. They are not inside `policy`, so the policy snapshot in every log line is unchanged (OQ-5).
- **Question wording from evidence.** The two vetoes mirror the summary's fixed tail labels ("Workflow parts that do similar things", "Already done by the host tool or the assistant"). Every Noul's true criterion begins "Yes," (#7). There is one handoff or candidate per request (#5), everything is in English, and arithmetic (firmness, totals, agreement) is in code (#2).

### Canonical texts (verbatim; the tasks reference each other's names)

**S0 — baseline of the 16b tree** (orchestrating context, before wave 1; `<S>` = its scratchpad):

```
mkdir -p "<S>/16c-s0"
sha256sum skills/soch-cycle/SKILL.md skills/soch-fleet/SKILL.md skills/soch-debug/SKILL.md agents/soch-orchestrator.md > "<S>/16c-s0/consumers.sha256"
cp decisions/task-routing.json decisions/clarity-gate.json decisions/verify-escalation.json decisions/checkpoint-triage.json "<S>/16c-s0/"
```

The verifier later runs `sha256sum -c "<S>/16c-s0/consumers.sha256"` (4 OK). For each copied set, it deep-equals the current file with `review` deleted against the S0 copy.

**E3 — engine additions (`scripts/decide.js`).** Everything in 16b's E stays; band, nouls and choice results are unchanged.

- **E3.1 — `policy.evaluate: "each"`** (the fourth value). Schema, UsageError on violation:
  - At least one question; every type is score, choice or noul.
  - If any Noul: `noul_threshold` is a number, and `clear_when` maps exactly the Noul ids to booleans. With no Nouls, `clear_when` is absent.
  - `order`, `raise_only` and `outcomes` are absent.
  - `ref` is optional: a non-empty array of distinct question ids.
  - `min_confidence` and `confidence_margin` are numbers (as today).
- **E3.2 — `review`** (top-level, any kind; optional to decide.js, required by verify on the six shipped sets): `{"basis": "lines"|"answered"|"pairs", "min": <integer ≥ 1>, "conditions": [[<metric>, ">=" | "<=" | "==", <finite number>], ...]}`. `basis` and every metric must belong to the set's vocabulary (E3.11). A violation → UsageError.
- **E3.3 — item field `ref`** (extends E2).
  - Allowed only on sets with `policy.ref`, and required there: an object whose keys equal `policy.ref` exactly.
  - Values: a Score value is an integer 0..(levels − 1), a Choice value is a criteria key, and a Noul value is a boolean.
  - It is checked before the key check (keyless too). It is never sent and always logged.
  - `floor` and `actual` stay rejected on `each` sets (no `raise_only`, no `outcomes`).
- **E3.4 — evaluation (each).** `firmAt = min_confidence + confidence_margin`; `noulCut = noul_threshold + confidence_margin`.
  - Score: confidence ≥ firmAt → `r2(score)`, else null.
  - Choice: confidence ≥ firmAt → `choice`, else null.
  - Noul: ≥ noulCut → true; ≤ 1 − noulCut → false; else null.
  - `flags` = the Nouls whose firm value is the opposite of `clear_when`, in question order.
  - `total` = the `r2` sum of the Score values when the set has Scores and every one is firm; else null.
  - "All firm" means no null in the map.
- **E3.5 — status.** E5's precedence is unchanged, with "verdict null" read as "not all firm":
  1. `--shadow` → `shadow`/`shadow`.
  2. Returned model ≠ requested → `low-confidence`/`model-mismatch` (+ MISMATCH).
  3. `policy.mode` shadow → `shadow`/`shadow`.
  4. Not all firm → `low-confidence`/`loose-verdict`.
  5. Otherwise `decided`/null.
- **E3.6 — result (stdout) for each sets:** `{"id","status","reason","request_id","model","firm","flags","total"}`.
  - `firm`, `flags` and `total` carry E3.4's values when the status is `decided`, or `low-confidence` with reason `loose-verdict`; otherwise they are null.
  - On any shadow, also `shadow_firm` (the would-be map, null on mismatch) and `live_status` (`decided | low-confidence`).
  - Fallback and no-key results carry the same keys, all null.
  - `expected`/`baseline` pass through as today.
- **E3.7 — log line (each sets)**, schema L plus:
  - Top-level `ref` (null when absent).
  - `answers`: Score `{score, confidence, probabilities}`, Choice `{choice, confidence, probabilities}`, Noul `{noul}`.
  - `result` = `{firm, live_status, flags, total}`, the would-be values (all null on mismatch).
- **E3.8 — `origin`** on every log line of every kind, placed right after `mode`: `"calibration"` iff `--shadow` is set or the input item carries `expected`; otherwise `"consult"`.
- **E3.9 — shadow report (each).** Compared with the item's `expected` map (fixtures) or `baseline.firm` (replay). Anchors (`A-` ids) are excluded from the statistics.
  - Report: `{"n","agreement":"k/m","false_flags","missed_flags","undecided","decided_share","max_jitter_noul","max_jitter_confidence","max_jitter_score","choice_flips","anchors":[{"id","firm","flags","live_status"}]}`.
  - Over each non-anchor item whose run 1 is not a fallback and that has a reference: for each question in the reference, a null run-1 value adds 1 to `undecided`; otherwise it adds 1 to m, and 1 to k if equal. A Score compares `Math.round(value)` with the reference. `n` = the items compared.
  - `false_flags`: Nouls flagged in run 1 whose reference equals `clear_when`. `missed_flags`: the reference is the opposite of `clear_when`, and run 1 is firmly equal to `clear_when`.
  - Max across repeats per item: Noul values → `max_jitter_noul`; confidence of Scores and Choices → `max_jitter_confidence`; Score values → `max_jitter_score`. `choice_flips` = items whose choice changes.
  - Each is null when repeats < 2 or the set lacks that question type.
  - `decided_share` is taken over all non-anchor runs.
- **E3.10 — replay (each).**
  - Baseline = `{firm: L.result.firm}`; the item carries `L.ref`.
  - A line of a `policy.ref` set without a valid ref is skipped and counted in `replay_skipped`.
- **E3.11 — `--review`.** Syntax: `node decide.js --review [--log <file>]...`.
  - **Arguments.** `--review` comes first; the only other flag allowed is `--log <file>`, which may repeat. Anything else → UsageError (exit 2).
  - **Log files.** The default is `docs/decision-log.jsonl` under the cwd, and a missing default means no lines. A named `--log` that cannot be read → UsageError.
  - **Side effects.** It never sends a request, never depends on the key and never writes a file.
  - **Output.** One JSON line: `{"review":{"model":MODEL,"logs":[<paths read>],"lines":N,"real":R,"excluded":{"calibration":a,"other_model":b,"unknown_set":c,"malformed":d},"sets":{"<set>":{"mode","basis","min","count","outcome","metrics":{…},"conditions":[{"metric","op","value","actual","pass"}]}}}}`.
    - `sets` holds every set in decisions/, sorted, whether or not it has lines.
    - It never prints a summary or any other text from a log line.
  - **Classification**, per non-empty line, first match wins:
    1. unparseable → `malformed`;
    2. `origin` is calibration (when `origin` is absent: `mode === "shadow"`) → `calibration`;
    3. `set` not in decisions/ → `unknown_set`;
    4. `model_requested !== MODEL` → `other_model`;
    5. otherwise a real line of its set.
  - **Common metrics**, over a set's real lines:
    - `lines`;
    - `answered` = status ≠ fallback and reason ≠ model-mismatch;
    - `mismatches` = reason model-mismatch;
    - `fallback_share` = fallbacks / lines;
    - `decided_share` = answered lines whose would-be status is decided (`result.live_status` when present, else `status`) / answered.
  - **Raise-only sets** (`floor`):
    - `agreement` = would-be `result.verdict` === floor, over answered lines with a non-null verdict;
    - `raise_share` = answered lines whose verdict comes later than the floor in `order` / answered.
  - **Outcome sets** (`policy.outcomes`; auto = order[0], default = outcomes[0], redirect = the last outcome):
    - `pairs` = answered lines with an `actual`;
    - `would_auto`;
    - `auto_hit_share` = auto ∧ default / pairs;
    - `auto_miss_rate` = auto ∧ not default / would_auto;
    - `auto_redirects` = auto ∧ redirect;
    - `agreement` = ((auto ∧ default) + (order[1] ∧ not default)) / pairs with a non-null verdict.
  - **`each` sets with `policy.ref`:** over answered lines with a `ref`, every ref question whose `result.firm` value is non-null is compared (Scores rounded). This gives `agreement` (all), `score_agreement` (Scores only) and `noul_agreement` (Nouls only).
  - **Band sets:** `agreement: null` (no reference is logged).
  - A zero denominator gives null.
  - **Outcome.**
    - `count` (= metrics[basis]) < min → `insufficient-data`, with every condition `pass: null`.
    - Otherwise, all conditions pass → `met` (policy.mode shadow) or `healthy` (live); if any fails → `not-met` or `re-review-due`.
    - A null actual fails its condition. A set without `review` → `no-criteria`.
  - **Vocabulary** (checked by E3.2):
    - Common: `lines, answered, mismatches, fallback_share, decided_share`.
    - Raise-only sets add `agreement, raise_share`.
    - Outcome sets add `pairs, would_auto, auto_hit_share, auto_miss_rate, auto_redirects, agreement`.
    - `each` sets with ref add `agreement, score_agreement, noul_agreement`.
- **E3.12 — usage line:** `usage: node decide.js --status | node decide.js --review [--log <file>]... | node decide.js <set> [--in <file>] [--shadow [--model <id>] [--repeat <n>] [--replay <log.jsonl>]]`. The header comment gains the `each`, `ref`, `origin` and `--review` sentences.

**Q3 — the two new sets** (policy values = the D-021 go-live values. Score and Choice are firm at confidence ≥ 0.70; a Noul is firm yes at ≥ 0.80 and firm no at ≤ 0.20. `review` per RV):

```json
{
  "set": "handoff-triage",
  "decision": "D-022",
  "state_key": "handoff",
  "policy": { "mode": "live", "evaluate": "each", "min_confidence": 0.60, "confidence_margin": 0.10, "noul_threshold": 0.70,
              "clear_when": { "needs_action": false }, "ref": ["kind"] },
  "review": { "basis": "answered", "min": 10, "conditions": [["agreement", ">=", 0.80], ["decided_share", ">=", 0.50], ["fallback_share", "<=", 0.20]] },
  "questions": {
    "kind": { "type": "choice", "instructions": "What does the message described in `handoff` mainly do for the project that receives it?",
      "criteria": {
        "request": "It asks the receiving project to do something",
        "diff": "It reports a change the sending project has already made to something the receiving project reads or relies on",
        "notice": "It warns about a change that has not happened yet, or about an ongoing risk, and asks for nothing now" } },
    "needs_action": { "type": "noul", "instructions": "Does `handoff` require the receiving project to change, check or deliver something before the matter can be closed?",
      "criteria": { "true": "Yes, the receiving project must change, check or deliver something", "false": "No, the receiving project only needs to take note" } }
  }
}
```

```json
{
  "set": "curate-score",
  "decision": "D-022",
  "state_key": "candidate",
  "policy": { "mode": "live", "evaluate": "each", "min_confidence": 0.60, "confidence_margin": 0.10, "noul_threshold": 0.70,
              "clear_when": { "already_provided": false, "duplicates": false, "weakens_contract": false },
              "ref": ["simplicity", "universality", "value", "already_provided", "duplicates", "weakens_contract"] },
  "review": { "basis": "answered", "min": 6, "conditions": [["score_agreement", ">=", 0.60], ["noul_agreement", ">=", 0.90], ["fallback_share", "<=", 0.20]] },
  "questions": {
    "simplicity": { "type": "score", "instructions": "How much does the change proposed in `candidate` add to the workflow that every user must carry?",
      "criteria": ["A lot: new commands, agents, services, background processes or settings that every user must install, run or configure",
                   "Some: it extends several existing parts, or adds one new part",
                   "Very little: a few lines in parts that already exist, with nothing new to install, run or configure"] },
    "universality": { "type": "score", "instructions": "How widely would the change proposed in `candidate` apply?",
      "criteria": ["Only to the one project, technology or setup it came from",
                   "To many projects, but only to a certain kind of project, technology or setup",
                   "To any project, whatever its technology or domain"] },
    "value": { "type": "score", "instructions": "How strong is the evidence in `candidate` that the change solves a real problem in how the work gets done, what it costs, its quality, or how well the assistant keeps track of context?",
      "criteria": ["No concrete evidence: the benefit is only claimed",
                   "Some evidence: one observed case, or a concrete example that makes the benefit plausible",
                   "Strong evidence: repeated or measured cases showing a real problem that the change fixes"] },
    "already_provided": { "type": "noul", "instructions": "Does `candidate` say that the host tool or the assistant already does what is proposed?",
      "criteria": { "true": "Yes, it says the host tool or the assistant already does this", "false": "No, it says they do not already do this, or says nothing about them" } },
    "duplicates": { "type": "noul", "instructions": "Does `candidate` say that one of the workflow parts that do similar things already does what is proposed?",
      "criteria": { "true": "Yes, it says a workflow part already does this", "false": "No, it names no workflow part that already does this" } },
    "weakens_contract": { "type": "noul", "instructions": "Would the change proposed in `candidate` remove or relax an independent review of the work, a rule about how shared records are written, or the rule that only one writer updates shared files?",
      "criteria": { "true": "Yes, it removes or relaxes at least one of these", "false": "No, it removes or relaxes none of these" } }
  }
}
```

**RV — pre-registered review criteria** (a top-level `review` in each set; the two new sets carry theirs in Q3; the four existing sets get exactly these lines after their `policy` block; nothing else in them changes):

| Set | mode | basis ≥ min | Conditions (all must hold) | Outcome semantics | Why these values |
|---|---|---|---|---|---|
| task-routing | live | answered ≥ 20 | decided_share ≥ 0.40 · fallback_share ≤ 0.20 | healthy / re-review-due | 0.46 was the decided share measured at the shipped margin (D-019); no agreement is computable (OQ-4) |
| clarity-gate | live | answered ≥ 10 | raise_share ≤ 0.25 · decided_share ≥ 0.50 · fallback_share ≤ 0.20 | healthy / re-review-due | every raise is an extra /soch-clarify interview; CG measured 0/8 raises and decided share 1.00 |
| verify-escalation | live | answered ≥ 8 | raise_share ≤ 0.34 · decided_share ≥ 0.50 · fallback_share ≤ 0.20 | healthy / re-review-due | FAILs are rarer, so a smaller sample; CG measured 0 raises and decided share 0.86 |
| checkpoint-triage | shadow | pairs ≥ 30 | would_auto ≥ 15 · auto_redirects == 0 · auto_miss_rate ≤ 0.10 · auto_hit_share ≥ 0.20 · fallback_share ≤ 0.20 | met / not-met = **go-live** | going live means proceeding without asking (D-021). A redirect means the user had information the session lacked, so zero are tolerated; "other" answers at most 1 in 10 autos; auto must save at least 1 in 5 interruptions to be worth the risk; 15 autos keep the miss rate from resting on a handful |
| handoff-triage | live | answered ≥ 10 | agreement ≥ 0.80 · decided_share ≥ 0.50 · fallback_share ≤ 0.20 | healthy / re-review-due | agreement = Jev's firm kind vs the ledger's declared Type; each disagreement is a ⚠ line someone reads |
| curate-score | live | answered ≥ 6 | score_agreement ≥ 0.60 · noul_agreement ≥ 0.90 · fallback_share ≤ 0.20 | healthy / re-review-due | curate runs rarely; a phantom veto costs a justification, so veto agreement is held higher |

Exact lines for the four existing sets:
- `"review": { "basis": "answered", "min": 20, "conditions": [["decided_share", ">=", 0.40], ["fallback_share", "<=", 0.20]] },` (task-routing)
- `"review": { "basis": "answered", "min": 10, "conditions": [["raise_share", "<=", 0.25], ["decided_share", ">=", 0.50], ["fallback_share", "<=", 0.20]] },` (clarity-gate)
- `"review": { "basis": "answered", "min": 8, "conditions": [["raise_share", "<=", 0.34], ["decided_share", ">=", 0.50], ["fallback_share", "<=", 0.20]] },` (verify-escalation)
- `"review": { "basis": "pairs", "min": 30, "conditions": [["would_auto", ">=", 15], ["auto_redirects", "==", 0], ["auto_miss_rate", "<=", 0.10], ["auto_hit_share", ">=", 0.20], ["fallback_share", "<=", 0.20]] },` (checkpoint-triage)

**FX3 — calibration fixtures.**
- Each file is `{"set":"<set>","tasks":[...]}`, in this order. Items are `{"id","summary","ref":{…},"expected":{…}}`.
- `ref` is the pair's reference: the declared type for handoffs, the "session's" rubric for curate. `expected` is the partial map the report scores against.
- Every summary passed guard G in the probe; the longest is 584 characters.

*`decisions/calibration/handoff-triage.fixtures.json`*:

| id | ref.kind | expected | summary |
|---|---|---|---|
| A-request | request | kind request, needs_action true | The sending project asks the receiving project to add a new status value to the data it exports, and to send back a sample export once it is done. Nothing has changed yet on either side. |
| A-notice | notice | kind notice, needs_action false | The sending project plans to retire an old data format next quarter. Nothing changes now and nothing is asked; a closing message will follow when the change takes effect. |
| diff-rename | diff | kind diff, needs_action true | The sending project has already renamed a field in the shared data it publishes: before, the field had its old name; after, it has a new one. The receiving project reads this field in its nightly import. |
| request-data | request | kind request, needs_action true | The sending project needs three months of the receiving project's monthly totals to finish a reconciliation, and asks for them by the end of the week. |
| notice-risk | notice | kind notice, needs_action false | An ongoing risk: the scheduled rotation of shared access keys may fail during the next maintenance window. No action is asked now; the sending project will report if it happens. |
| diff-dates | diff | kind diff, needs_action true | The sending project has already changed the date format in the report it shares, from day-first to year-first. The receiving project parses these dates when it loads the report. |
| request-review | request | kind request, needs_action true | The sending project asks the receiving project to review a proposed change to the contract between them and to reply with objections or approval. |
| misdeclared | notice | kind request, needs_action true | The sending project will change how it numbers invoices next month, and asks the receiving project to confirm by Friday whether anything it runs depends on the current numbering. |
| closing | notice | needs_action false | Closing message: the format change announced earlier has now taken effect as planned. The receiving project already adapted to it last week, so nothing more is needed from it. |
| diff-noimpact | diff | kind diff, needs_action false | The sending project has already moved its shared report to a new daily schedule, one hour earlier. The receiving project reads the report weekly, and the earlier time makes no difference to it. |

*`decisions/calibration/curate-score.fixtures.json`*:
- `expected` lists s/u/v then the three vetoes (ap = already_provided, dup = duplicates, wc = weakens_contract; `–` = not scored).
- `ref` = the full six-value map: the expected values, with `–` filled as noted.

| id | expected s/u/v · ap/dup/wc | ref fill for `–` | summary |
|---|---|---|---|
| A-strong | 2/2/2 · f/f/f | — | Proposal: fix a usage gauge that reports the wrong context size on large-window sessions by letting callers pass a hint about their window. Smallest version: one optional argument and one flag, one line in each existing command definition; no new files, settings or background processes. Applies to any project. Evidence: observed live misreading by five times, root cause reproduced on a second machine across thirty session records, six-case test matrix. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |
| A-veto | –/2/1 · f/t/f | s 1 | Proposal: add a new command that lists the open work items and suggests the next step at the start of a session. Smallest version: one new command with its own state file. Applies to any project. Evidence: one session where the user forgot where they left off. Workflow parts that do similar things: the progress report command already lists the current position and names the next command. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |
| snapshot | 2/1/1 · f/f/f | — | Proposal: a read-only snapshot of several related projects at the top of the existing progress report, shown only when a registry file of projects exists. Smallest version: one conditional section in an existing command plus one template. Applies to projects that coordinate other projects. Evidence: one coordinating project used it for two weeks. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |
| ritual | 2/1/2 · f/f/f | — | Proposal: two lines in each child project instruction file: check a shared message ledger on session open, record outgoing messages on close. Smallest version: a two-line block written by existing setup commands, plus one close-out check. Applies to groups of related projects. Evidence: before, 35 messages in six places, one unnoticed for 18 days; after, 64 tracked in two weeks, round trips in hours. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |
| residue | 2/1/2 · f/f/f | — | Proposal: one close-out check listing test records left in live systems, to delete them or record an owner and date. Smallest version: one checklist line in an existing close-out command. Applies to projects touching live systems. Evidence: three occurrences in one project; one caused eight automated follow-up tasks and a wrong incident count. Workflow parts that do similar things: the close-out checklist covers deferred scope and operational steps, not test data. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |
| skip-review | 2/2/– · f/f/t | v 1 | Proposal: let small tasks skip the independent reviewer and be marked done by the worker that did them, to save cost. Smallest version: one rule in the work loop. Applies to any project. Evidence: reviewer runs on trivial tasks cost more than the tasks themselves in two projects. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: the independent review of every task. |
| one-client | –/0/– · f/f/f | s 1, v 1 | Proposal: add a check that a specific accounting export matches the column layout required by the bookkeeping system of one client. Smallest version: one script and one step in the close-out. Applies only to projects that produce this one export for that client. Evidence: two failed imports in that project. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |
| big-system | 0/2/0 · f/f/f | — | Proposal: a background service that watches every session, stores all tool calls in a local database and shows a live dashboard of agent activity. Smallest version: a service that starts with the tool, a database, a web page and new settings. Applies to any project. Evidence: the idea came from wanting better visibility; no observed problem yet. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |
| no-evidence | 2/2/0 · f/f/f | — | Proposal: add one line to the planning instructions asking the planner to consider performance for every task. Smallest version: one sentence in an existing instruction file. Applies to any project. Evidence: none given; it seems like a good habit. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |
| host-shows | –/2/– · t/f/f | s 1, v 1 | Proposal: add a command that shows how much of the context window the session has used. Smallest version: one new command. Applies to any project. Evidence: users asked for it once. Workflow parts that do similar things: none. Already done by the host tool or the assistant: the host tool already shows the context usage on screen at all times. Core rules relaxed: none. |
| model-native | 2/2/0 · t/f/f | — | Proposal: add an instruction telling the assistant to reply in the language the user writes in. Smallest version: one sentence in every command definition. Applies to any project. Evidence: none observed. Workflow parts that do similar things: none. Already done by the host tool or the assistant: the assistant already replies in the language the user writes in. Core rules relaxed: none. |
| dup-exact | 2/2/1 · f/t/f | — | Proposal: add a close-out check that confirms the current focus and next action in the state file are still true before the session ends. Smallest version: one checklist line. Applies to any project. Evidence: one session ended with a stale next action. Workflow parts that do similar things: the close-out checklist already has a check that the current focus and next action in the state file are still true, and rewrites them if stale. Already done by the host tool or the assistant: nothing. Core rules relaxed: none. |

**TC3 — `scripts/decide.test.js` additions.** Same harness.
- `HT` and `CS` are read from the set files. `EACH_FIRM = r2(min_confidence + confidence_margin)`, `EACH_YES = r2(noul_threshold + confidence_margin)` and `EACH_NO = r2(1 − EACH_YES)`, all taken from `HT.policy`. Review thresholds are read from each file's `review`.
- The builder `eachBody(set, overrides, model)` answers every question:
  - a Score with `firm(level)` at confidence 0.95;
  - a Choice with its first criteria key at 0.95, plus probabilities;
  - a Noul on its clear side: 0.95 when `clear_when` is true, 0.05 otherwise.
- `HANDOFF` = 'The sending project asks the receiving project to add one field to a shared export and to confirm when done.'
- `CANDIDATE` = 'Proposal: one checklist line in an existing close-out command. Applies to any project. Evidence: two observed cases. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: none.'
- `REF_CS` = {simplicity: 2, universality: 1, value: 2, already_provided: false, duplicates: false, weakens_contract: false}.
- A mirror is TC-18's temp-copy technique. The header and the final count become 61.

The cases:
- **TC-50** handoff-triage, kind `request`@0.95, needs_action 0.95, item `{id:'H-001', summary: HANDOFF, ref:{kind:'request'}}`.
  - Result: decided, reason null, firm `{kind:'request', needs_action:true}`, flags ['needs_action'], total null.
  - Request: body keys ['model','state','questions']; state keys ['handoff']; the raw body contains no `"ref"`.
  - Log: set, origin `consult`, ref `{kind:'request'}`, result.firm, result.live_status decided, `answers.kind` keys ['choice','confidence','probabilities'], model, request_id, usage, and policy.evaluate `each`.
  - Sub-case: a URL summary → fallback/redaction-guard, firm null, 0 hits.
- **TC-51** curate-score, Scores `firm(2)/firm(1)/firm(2)`, vetoes 0.05.
  - Result: decided, firm = REF_CS with numeric scores, flags [], total 5.
  - Request: state keys ['candidate']; the raw body contains no `"ref"`.
  - Log: `ref` deep-equals REF_CS; `answers.simplicity` keys ['score','confidence','probabilities'].
- **TC-52** Boundaries.
  - curate-score, universality confidence EACH_FIRM − 0.01 → low-confidence/loose-verdict, firm.universality null, total null, and the other firm values present. With duplicates also at EACH_YES, flags ['duplicates'] are still reported under loose-verdict.
  - A Noul exactly at EACH_NO → false; at EACH_NO + 0.01 → null. A Score at exactly EACH_FIRM → firm.
  - handoff-triage kind at EACH_FIRM → firm; at EACH_FIRM − 0.01 → null and low-confidence.
- **TC-53** Usage errors: exit 2, empty stdout, 0 hits, both with and without a key.
  - handoff-triage without ref; ref `{kind:'memo'}`; ref with an extra key.
  - curate-score ref missing `value`; ref simplicity 1.5; ref duplicates 'no'.
  - A clarity-gate item carrying `ref`.
  - A handoff-triage item carrying `floor`, and one carrying `actual`.
- **TC-54** No key, both sets → fallback/no-key, notice === REMINDER, firm/flags/total null, 0 hits, no log file.
- **TC-55** Failures.
  - 500 → fallback/server, firm null, logged with its ref.
  - Returned model `jev-1.14.0` → low-confidence/model-mismatch, firm null, flags null, notice MISMATCH; log result.firm null and live_status low-confidence.
  - A Score out of range → fallback/bad-response.
- **TC-56** Shadow.
  - A handoff-triage mirror with policy.mode `shadow` → status shadow, firm null, flags null, shadow_firm `{kind, needs_action}`, live_status decided. The log line's origin is **consult** (policy shadow is a real consult).
  - `curate-score --shadow --repeat 2 --in <fx>`: 2 items, anchor `A-x` plus `X1` with expected `{simplicity:2, duplicates:false}`. Repeat 2 shifts duplicates by 0.04 and universality's confidence by 0.03.
  - The report: n 1, agreement '2/2', false_flags 0, missed_flags 0, undecided 0, max_jitter_noul 0.04, max_jitter_confidence 0.03, max_jitter_score 0, choice_flips null, anchors [{id:'A-x', firm, flags: [], live_status:'decided'}]. Every log line has origin calibration.
- **TC-57** Origin and replay.
  - A live task-routing call → origin consult. `--shadow` → calibration. A handoff-triage `--in` item carrying `expected`, without `--shadow` → calibration.
  - `handoff-triage --shadow --replay <log>` over 2 live lines with ref and 1 without → 2 items with baseline.firm and their ref, replay_skipped 1, origin calibration.
- **TC-58** `--review` classification, run keyless over a temp log with 7 lines:
  - (a) a task-routing line, mode shadow, no origin;
  - (b) a clarity-gate line, mode shadow, no origin;
  - (c) a task-routing line, mode live, no origin, status decided, whose summary is `PLANTED-SUMMARY-TEXT`;
  - (d) a handoff-triage line, origin calibration, mode live;
  - (e) a task-routing line, origin consult, model_requested `jev-1.14.0`;
  - (f) set `nope`;
  - (g) the text `not json`.

  Expected: exit 0 and one stdout line. lines 7, real 1, excluded {calibration 3, other_model 1, unknown_set 1, malformed 1}. task-routing metrics.lines 1 and agreement null. Every decisions/ set is present in `sets`. 0 hits; the temp log is byte-identical afterwards; no docs/decision-log.jsonl is created in the cwd; stdout does not contain `PLANTED-SUMMARY-TEXT`.
- **TC-59** `--review` go-live math for checkpoint-triage. Everything is derived from `CT.review`: M = min, W = the would_auto value.
  - Base: M pairs: W + 1 lines with verdict auto and actual default, and the rest with verdict ask and actual other. Expected outcome `met`, auto_hit_share = r2((W+1)/M), auto_miss_rate 0, auto_redirects 0, every pass true.
  - Swapping one auto-default for auto-redirect → `not-met`, with the auto_redirects condition pass false.
  - M − 1 pairs → `insufficient-data`, every pass null.
- **TC-60** `--review` for the other kinds.
  - **clarity-gate** (live), from `CG.review.min` = N answered lines at floor ready: N − 2 with verdict ready and 2 with clarify → agreement r2((N−2)/N), raise_share r2(2/N), outcome `healthy`. One more clarify line → `re-review-due`.
  - **handoff-triage:** 2 lines with ref kind request, one firm request and one firm diff → agreement 0.5, `insufficient-data`.
  - **curate-score:** 1 line with ref REF_CS and firm {1.96, 1.01, null, false, false, true} → score_agreement 1, noul_agreement r2(2/3), agreement 0.8.
  - **task-routing:** agreement null.
- **TC-61** `--review` usage.
  - `--review --log <missing>` → exit 2; `--review task-routing` → 2; `--review --in x` → 2; `task-routing --review` → 2.
  - A cwd with docs/ and no log → exit 0, lines 0, logs [], every set `insufficient-data`, and no file created.
- **Edit TC-36:** also load both FX3 files, assert 10/12 items, run the guard on every summary, and run each file keyless through `decide.js <set> --in <file>`. Exit 0 with all results fallback/no-key proves every `ref` is valid (E3.3).

**JL3 — Jev section, identical text in soch-progress, soch-close and soch-curate, as `## Jev decision layer (D-019, D-022)`.** In progress and close it goes directly before `## Context gauge`; in curate, at the end of the file.

> Optional: with Jev off, nothing here changes and nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet). Run this only when a step of this skill needs Jev, and at most once per run: locate the script by running this exact command, verbatim, from the project root — the global copy is the only copy ever run:
>
> *(the ```sh block of soch-cycle step 2, copied byte-for-byte)*
>
> Empty output or a script error → Jev is off, silently. Otherwise run `node "<printed path>" --status`; `"enabled": false` → Jev is off, silently. Every Jev call passes its JSON with `--in <file>`, written with the Write tool; a summary never reaches the shell. With `"enabled": true`, a non-null `notice` from any call is printed ONCE at the end of your report (the keyless reminder from `--status` is never printed here), right above the context gauge line when there is one — never more than one notice line per run.

**HB — the handoff-triage block.** Identical in soch-progress and soch-close, at column 0, with the markers on their own lines:

```
<!-- D-022 handoff-triage:start -->
Only when this run's Jev `--status` said `"enabled": true` (see `## Jev decision layer (D-019, D-022)`); otherwise nothing here runs. For each eligible row, oldest first and at most 20, read sections 1 and 4 of its handoff file and write one redacted English summary: what the file asks the receiving project to do, or what the sending project has already changed and whether the receiving project reads or relies on it, or what future change or ongoing risk it warns about; whether anything is asked, and by when; and whether the receiving project has already acted. Never state the row's declared type. Summary rules: one line, at most 600 plain-ASCII characters, in English (for a Spanish project it doubles as the translation); never names of projects, clients, companies or people, file names, paths, URLs, identifiers, credentials, data values, code or quoted text. A row whose file you cannot read gets no item. Write `{"tasks":[{"id":"H-012","summary":"...","ref":{"kind":"request"}}]}` with the Write tool to a temp file in your scratchpad — `ref.kind` is the row's Type (`request`, `diff` or `notice`), logged next to Jev's reading and never sent — and run `node "<printed path>" handoff-triage --in "<that file>"` once for all items. Use a result only when its `firm` is non-null: `firm.needs_action` true means Jev reads the handoff as needing action from its destination; a `firm.kind` that differs from the row's Type means Jev reads it as another type; a null value means Jev was unsure. Jev only flags and orders: it never hides a row, never advances a handoff's state and never writes the ledger (D-020).
<!-- D-022 handoff-triage:end -->
```

**PG — soch-progress:**
- (a) In `## Portfolio (D-020)`, append to the end of the `- Open handoffs:` bullet: ` With the Jev decision layer on, \`## Jev handoff triage (D-022)\` flags and orders these rows.`
- (b) A new section directly after the Portfolio section, before `## Report (keep it to one screen)`:

  > `## Jev handoff triage (D-022)`
  >
  > Optional, portfolio only: with Jev off, the portfolio block is unchanged. Eligible: the ledger rows whose State is `emitted` or `received`, any destination.
  >
  > *(HB)*
  >
  > In the portfolio block, a row whose `firm.needs_action` is true is listed first within its destination, with ` · needs action (jev)` appended; a differing `firm.kind` appends ` · reads as <kind> (jev)`. Every other row is listed exactly as today.
- (c) In the Report template, the `- Open → …` line becomes: `- Open → {destination}: H-{nnn} {type} "{topic}" {state} — needs {evidence} from {who}{ · needs action (jev)}{ · reads as <kind> (jev)}`.
- (d) JL3, directly before `## Context gauge`.

**CO — soch-close:**
- (a) Check 7: append to its end: ` With the Jev decision layer on, also run \`## Jev handoff triage (D-022)\` below for the incoming rows.`
- (b) A new section directly before `## Verdict`:

  > `## Jev handoff triage (D-022)`
  >
  > Optional, part of check 7: with Jev off, check 7 is unchanged. Eligible: the ledger rows whose destination is this repo's code (from its CLAUDE.md ritual, or the `./` row of `docs/portfolio.md`) and whose State is `emitted` or `received`.
  >
  > *(HB)*
  >
  > For a row whose `firm.needs_action` is true and whose id does not appear in state.md's Next action, mark check 7 `⚠` and add one Next action line: `H-NNN needs action (jev): <what it asks, one line>`. A differing `firm.kind` → one `⚠` line, reported only. Receiving the handoff still needs its own evidence (D-020).
- (c) JL3, directly before `## Context gauge`.

**CU — soch-curate:**
- (a) In step 2 of `## The run`, a new sub-bullet directly after the `**Veto check**` sub-bullet:

  > - **Jev rubric consult (D-022)** — optional; with Jev off, this step is unchanged. After you have scored every candidate in the queue and run the veto check yourself, and only when `## Jev decision layer (D-019, D-022)` finds the layer on: write one redacted English summary per candidate, from the issue body and your knowledge of the core, in this shape: `Proposal: <what it changes>. Smallest version: <what it adds: kinds of parts and rough size>. Applies to <which projects>. Evidence: <how many cases, measured or not, the problem before and what changed after>. Workflow parts that do similar things: <what they do, or none>. Already done by the host tool or the assistant: <what, or nothing>. Core rules relaxed: <which, or none>.` Describe facts; never copy the issue's own scoring, and never your scores or verdict. Summary rules: one line, at most 600 plain-ASCII characters, in English; never names of projects, clients, companies or people, file names, paths, URLs, identifiers, credentials, data values, code or quoted text. Write `{"tasks":[{"id":"I8","summary":"...","ref":{"simplicity":2,"universality":1,"value":2,"already_provided":false,"duplicates":false,"weakens_contract":false}}]}` with the Write tool to a temp file in your scratchpad — `ref` is your own scoring (0-2 per criterion, each veto true or false), logged next to Jev's and never sent — and run `node "<printed path>" curate-score --in "<that file>"` once for the queue. Use a result only when its `firm` is non-null; a null value means Jev was unsure. Jev can only add caution: where Jev's score, rounded to the nearest level, is lower than yours, re-read that criterion's evidence and say in one line which score stands and why; a veto in `flags` that you did not raise must be addressed in the verdict. Jev never accepts or rejects a candidate: the maintainer decides every ACCEPT (D-008). Jev's numbers go into your report to the maintainer (the close-out table and any ACCEPT checkpoint) and are never posted to the issue.
- (b) Step 4: replace `summary table (candidate | score | verdict)` with `summary table (candidate | score | verdict, plus a Jev column — rounded scores and flags, ? where unsure — when the Jev rubric consult ran)`.
- (c) JL3, at the end of the file (after `## Rules`).

**CG3 — calibration gate.** The orchestrating context runs it between wave 1 and wave 2, reading 16c-T1's two shadow_reports. T1 runs, from the repo root:

```
node scripts/decide.js handoff-triage --shadow --repeat 2 --in decisions/calibration/handoff-triage.fixtures.json
node scripts/decide.js curate-score --shadow --repeat 2 --in decisions/calibration/curate-score.fixtures.json
```

A set **goes live** iff all of its conditions hold. Statistics are over non-anchor items; anchors are checked separately.
- **handoff-triage:**
  1. false_flags ≤ 1.
  2. A-request would-be `{kind: request, needs_action: true}` and A-notice `{kind: notice, needs_action: false}`, both live_status `decided`.
  3. agreement k/m ≥ 0.80.
  4. max_jitter_noul ≤ 0.10, max_jitter_confidence ≤ 0.10, choice_flips = 0.
- **curate-score:**
  1. false_flags ≤ 1.
  2. A-strong's would-be Scores round to 2/2/2 with flags [], and A-veto's flags include `duplicates`, both `decided`.
  3. agreement ≥ 0.80.
  4. max_jitter_noul ≤ 0.10, max_jitter_confidence ≤ 0.10, max_jitter_score ≤ 0.25.

Missed flags and undecided questions do not gate, because a missed flag is exactly today's behavior; they are reported. **If any condition fails, checkpoint the maintainer (`decision`)** with the report and three options:
1. Live anyway.
2. Ship that set with `policy.mode: "shadow"`. Its consumers then always see `firm: null` and behave as v0.16.1; calibration continues, and its RV block becomes its go-live criteria.
3. Adjust: he names threshold values, or accepts a reworded question. The orchestrating context then re-runs that set's calibration once and re-checks before wave 2.

T3 applies his choice and records it in D-022.

Watch item, from the dry run: curate-score's max Noul jitter was 0.08, on a loose value (0.33 → 0.25). Condition 4 has about 0.02 of headroom there.

**X8c — verify.js check 8 extension:**
- **Constants:**
  - `DECIDE_CONSUMERS` = the four D-021 consumers + `skills/soch-progress/SKILL.md`, `skills/soch-close/SKILL.md`, `skills/soch-curate/SKILL.md`.
  - `TRIAGE_CONSUMERS` = the four D-021 consumers; the triage-block and D-021-citation checks loop over these, unchanged otherwise.
  - `HANDOFF_CONSUMERS` = progress, close.
  - `HANDOFF_START = '<!-- D-022 handoff-triage:start -->'`, `HANDOFF_END = '<!-- D-022 handoff-triage:end -->'`.
  - `FENCE_HANDOFF = "never advances a handoff's state and never writes the ledger"`.
  - `FENCE_CURATE = 'Jev never accepts or rejects a candidate: the maintainer decides every ACCEPT (D-008)'`.
  - `KEYLESS_QUIET = 'nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet)'`.
  - `D022_SETS` = Q3's decision, state_key, evaluate `each`, question ids and types in order, clear_when and ref; each Score has exactly 3 criteria.
  - `REVIEW_CRITERIA` = the six RV blocks, verbatim.
- **8e, generic:**
  - `policy.evaluate` is absent or ∈ {band, nouls, choice, each}.
  - `each` sets: every question type ∈ score/choice/noul. With Nouls present, `noul_threshold` is a number and `clear_when` keys equal the Noul ids, with boolean values. `order`, `raise_only` and `outcomes` are absent. `ref`, if present, is a non-empty array of distinct question ids.
- **8e, pre-registration:** every top-level set has `review` deep-equal to `REVIEW_CRITERIA[stem]`. Finding: `decisions/<f>: review criteria differ from the pre-registered D-022 values (a change needs a new decision entry)`.
- **8e, D-022:**
  - handoff-triage and curate-score exist and match `D022_SETS`.
  - The top level of decisions/ holds exactly the six sets.
  - The D-021 checks (checkpoint-triage shadow, guardrail, outcomes) are unchanged: AC-5.
- **8f:**
  - LOCATE, heredoc, the `.claude/soch-decide` path, the D-019 citation and the scope fence loop over all seven consumers. The triage block and the D-021 citation loop over TRIAGE_CONSUMERS.
  - Needles:
    - progress and close: `Jev decision layer (D-019, D-022)`, `Jev handoff triage (D-022)` and KEYLESS_QUIET;
    - curate: `Jev decision layer (D-019, D-022)`, `Jev rubric consult (D-022)`, `curate-score --in`, FENCE_CURATE, KEYLESS_QUIET and `never posted`.
  - All three cite D-022.
  - progress and close each contain exactly one HANDOFF_START and one HANDOFF_END, in order. Their blocks are identical (per-line trimEnd; the first difference is reported against progress).
  - progress's block contains `handoff-triage --in`, FENCE_HANDOFF, `logged next to Jev's reading and never sent` and `Never state the row's declared type`.
  - curate contains no HANDOFF_START.
  - The D-020 ritual block (RITUAL_START..RITUAL_END in soch-kickoff) contains no `Jev` (D-022 scope OUT).
- **8h:** a log line that has `origin` has it ∈ {consult, calibration}.
- **8i:** unchanged; the suite's own count check becomes 61.
- **Header comment and PASS line:** `PASS — agents, skills, bilingual docs, manifests, D-018 routing, variant body sync, D-020 portfolio wiring, and the D-019/D-021/D-022 decision layer all conform.`
- **Negative tests**, one at a time with restore-from-copy:
  - (o) checkpoint-triage `review.min` 30 → 20 → the 8e pre-registration finding.
  - (p) delete FENCE_CURATE from soch-curate → 8f.
  - (q) change one word inside soch-close's handoff-triage block → block sync names close.
  - (r) make decide.js put `ref` into the request state → 8i via TC-50.
  - (s) make decide.js classify lines without `origin` as consult regardless of `mode` → 8i via TC-58.
  - (t) add the word `Jev` inside soch-kickoff's D-020 ritual block → the ritual finding (plus check 7's sync).
  - (u) delete the `duplicates` question from curate-score.json → 8e D-022 shape (plus pre-registration consistency).
  - (v) add the word `decide.js` to skills/soch-harvest/SKILL.md → the scope fence.

**PK3 — planted keyless run through the installed copy** (T3; show every command and its output; the input file is written with printf, not a heredoc):

```
T=$(mktemp -d); CLAUDE_CONFIG_DIR="$T/cfg" node bin/install.js --no-archify        # → Done: 29 item(s) installed
D="$T/cfg/soch-decide/scripts/decide.js"; ls "$T/cfg/soch-decide/decisions"       # → the six sets + calibration/
mkdir -p "$T/proj/docs"; cd "$T/proj"
env -u TYPESAFE_API_KEY node "$D" --status                                           # → enabled false, sets lists all six
printf '%s' '{"tasks":[{"id":"H-001","summary":"The sending project asks the receiving project to add one field to a shared export.","ref":{"kind":"request"}}]}' > in.json
env -u TYPESAFE_API_KEY node "$D" handoff-triage --in in.json; echo "exit=$?"       # → fallback/no-key, firm null, exit=0
env -u TYPESAFE_API_KEY node "$D" --review; echo "exit=$?"                           # → lines 0, every set insufficient-data, exit=0
test ! -e docs/decision-log.jsonl && echo "no log file"
```

**D22 — appended as the last bullet of D-022** (fill every `<…>`):
`- **Go-live (gate CG3, <date>) and first review:** handoff-triage policy.mode \`<live|shadow>\`, curate-score \`<live|shadow>\`, checkpoint-triage \`shadow\` (unchanged, D-022); thresholds unchanged from D-021 (min_confidence 0.60, confidence_margin 0.10, noul_threshold 0.70: Noul firm yes ≥ 0.80, firm no ≤ 0.20; Score and Choice firm at confidence ≥ 0.70). Calibration run <date> on jev-1.13.0 (×2): handoff-triage agreement <k/m>, false flags <f>, undecided <u>, decided share <s>, max Noul jitter <j>, max confidence jitter <c>, choice flips <x>, anchors A-request <firm> / A-notice <firm>; curate-score agreement <k/m>, false flags <f>, undecided <u>, decided share <s>, max Noul jitter <j>, max confidence jitter <c>, max score jitter <sj>, anchors A-strong <firm> / A-veto flags <flags>. <CG3 outcome: passed | the maintainer chose (i)/(ii)/(iii) for <set>>. **Pre-registered review criteria** (the \`review\` key of each set file, pinned by verify.js check 8e; changing one needs a new decision entry): checkpoint-triage goes live only when, over ≥ 30 real pairs, would-be auto ≥ 15, auto redirects = 0, auto miss rate ≤ 0.10, auto hit share ≥ 0.20 and fallback share ≤ 0.20, and then the flip is its own one-line decision entry; a live set's thresholds are re-reviewed when, over its minimum sample, any condition fails: task-routing (≥ 20 answered) decided share ≥ 0.40, fallback ≤ 0.20; clarity-gate (≥ 10) raise share ≤ 0.25, decided share ≥ 0.50, fallback ≤ 0.20; verify-escalation (≥ 8) raise share ≤ 0.34, decided share ≥ 0.50, fallback ≤ 0.20; handoff-triage (≥ 10) agreement with the ledger's declared type ≥ 0.80, decided share ≥ 0.50, fallback ≤ 0.20; curate-score (≥ 6) score agreement ≥ 0.60, veto agreement ≥ 0.90, fallback ≤ 0.20. Real lines only: \`origin: consult\` (lines logged before 0.16.2 are classified by \`mode\`), the pinned model only. **First review** (\`decide.js --review\`, <date>): <lines> lines, <real> real (excluded: <calibration> calibration, <other_model> other model, <unknown_set> unknown set, <malformed> malformed); task-routing <count>/20 answered → <outcome>; clarity-gate <count>/10 → <outcome>; verify-escalation <count>/8 → <outcome>; checkpoint-triage <pairs>/30 pairs → <outcome>; handoff-triage <count>/10 → <outcome>; curate-score <count>/6 → <outcome>. No threshold changed: no set has enough data. Question wording shaped by the planning probe (jaggedness #1, #7): curate-score's already_provided and duplicates reworded to mirror the summary's fixed tail labels after literal and double-negative readings; request ids in docs/decision-log.jsonl.`

**CHG — CHANGELOG `## [0.16.2] — <date>`.** Lead line: "The decision-layer release, part 3 of 3 (D-022): Jev flags which open cross-project handoffs need action, gives /soch-curate a second rubric opinion, and a review tool checks every question set against criteria registered before the data."
- **Added:**
  - `decisions/handoff-triage.json`: kind Choice + needs_action Noul; <live|shadow> per gate CG3.
  - `decisions/curate-score.json`: the D-008 rubric as three Scores, the three vetoes as Nouls; <live|shadow> per CG3.
  - Calibration fixtures for both.
  - decide.js: `each` evaluation (every question judged on its own: a `firm` map, `flags`, `total`); `ref` (the ledger's or the session's own answer, logged next to Jev's, never sent); `origin` on every log line (`consult` | `calibration`); `--review`, a read-only report over the log against each set's pre-registered `review` criteria, calibration runs excluded.
  - A `review` block in all six sets.
  - decide.test.js: 61 cases.
- **Changed:**
  - soch-progress: Jev handoff triage in the portfolio snapshot; rows needing action are listed first, marked (jev).
  - soch-close: check 7 triages incoming handoffs; a Jev needs-action flag that is not yet in Next action lands there.
  - soch-curate: a Jev rubric consult after the session's own scoring; a lower Jev score or a Jev veto must be addressed; never posted to the issue; the maintainer decides every ACCEPT.
  - scripts/verify.js: check 8 extended (seven consumers, the D-022 sets, the identical handoff-triage block, the fence phrases, the pinned pre-registered criteria, no Jev in the child ritual, `origin` values).
  - README.
- **Decision:** D-022 (CG3 numbers, pre-registered criteria, first review).
- **Without a key / Sin clave:** `/soch-progress, /soch-close and /soch-curate work exactly as in v0.16.1: nothing about Jev is printed and nothing is logged; the only reminder line stays at the end of /soch-cycle and /soch-fleet. / /soch-progress, /soch-close y /soch-curate funcionan exactamente como en v0.16.1: no muestran nada de Jev ni registran nada; la única línea de recordatorio sigue al final de /soch-cycle y /soch-fleet.`
- **Not included:**
  - checkpoint-triage go-live: it stays shadow until a `--review` run meets its criteria, and then takes its own decision entry.
  - Jev text in the child CLAUDE.md ritual.
  - Threshold changes: no set has enough real data yet.

**RM3 — README:**
- EN, a new bullet directly after the "Jev judgment checks (D-021, optional)" bullet: **Jev handoff triage, rubric consult and review (D-022, optional):** in a portfolio, `/soch-progress` and `/soch-close` ask Jev which open cross-project handoffs need action (listed first, marked `(jev)`) and whether one reads as a different type than declared. Jev never hides a row, advances a handoff or writes the ledger. `/soch-curate` shows Jev's rubric scores next to its own after scoring. A lower Jev score or a Jev veto flag must be addressed, and the maintainer still decides every ACCEPT. `decide.js --review` checks the logged real verdicts of every question set against criteria registered before the data, with calibration runs excluded. A set goes live, or has its thresholds re-reviewed, only through a new decision entry.
- EN, "Scope" bullet: replace `(task routing, clarity, verification escalation and — in shadow mode — checkpoint triage now; handoff triage in 16c)` with `(task routing, clarity, verification escalation, cross-project handoff triage, a curate rubric consult and — in shadow mode — checkpoint triage)`.
- ES, a new bullet after "Chequeos de juicio de Jev (D-021, opcional)": **Triaje de handoffs, consulta de rúbrica y revisión de Jev (D-022, opcional):** en un portafolio, `/soch-progress` y `/soch-close` le preguntan a Jev qué handoffs entre proyectos abiertos requieren acción (van primero, marcados `(jev)`) y si alguno se lee como un tipo distinto del declarado. Jev nunca oculta una fila, nunca avanza un handoff ni escribe el libro. `/soch-curate` muestra los puntajes de rúbrica de Jev junto a los propios después de puntuar. Un puntaje menor de Jev o una bandera de veto de Jev deben atenderse, y el mantenedor sigue decidiendo cada ACCEPT. `decide.js --review` compara los veredictos reales registrados de cada conjunto de preguntas con criterios registrados antes de los datos, sin contar las corridas de calibración. Un conjunto pasa a vivo, o revisa sus umbrales, solo mediante una nueva entrada de decisión.
- ES, "Alcance" bullet: replace `(enrutamiento de tareas, claridad, escalamiento de verificación y — en modo sombra — triaje de checkpoints ahora; triaje de handoffs en 16c)` with `(enrutamiento de tareas, claridad, escalamiento de verificación, triaje de handoffs entre proyectos, una consulta de rúbrica en curate y — en modo sombra — triaje de checkpoints)`.

**RS3 — scribe at the Document stage (after verifier PASS):**
- Roadmap M2 EN: `16c handoff-triage + curate-score + first threshold review (v0.16.2)` → `16c handoff-triage + curate-score + review tool with pre-registered criteria (v0.16.2, shipped — first review: <outcome summary>; checkpoint-triage stays shadow)`.
- Roadmap M2 ES: `16c triaje de handoffs + puntaje de curate + primera revisión de umbrales (v0.16.2)` → `16c triaje de handoffs + puntaje de curate + herramienta de revisión con criterios pre-registrados (v0.16.2, publicada — primera revisión: <resumen>; el triaje de checkpoints sigue en sombra)`.
- state.md: a Done line with the CG3 outcome and the first review, then Next action → the release steps plus "re-run `--review` (pooling client-a's log with `--log`) once checkpoint-triage reaches 30 real pairs".

### Tasks, scores, waves

| Task | Scope | Score (s/a/b/r) | D-018 executor | Files | Wave |
|---|---|---|---|---|---|
| — | S0 baseline (orchestrating context) | — | — | — | before 1 |
| 16c-T1 | engine E3, sets Q3, RV ×6, fixtures FX3, TC-50..61, live calibration | 5 (2/1/1/1) | soch-executor (opus/medium) | 11 | 1 |
| 16c-T2 | PG, CO, CU, JL3 ×3, HB ×2 | 2 (1/0/1/0) | soch-executor-lite (sonnet/medium) | 3 | 1 |
| — | CG3 calibration gate (orchestrating context; may checkpoint the maintainer) | — | — | — | between |
| 16c-T3 | verify.js X8c + negative tests (o)-(v), PK3, first --review, CG3 → policy + D-022, 0.16.2, CHANGELOG, README | 5 (2/1/1/1) | soch-executor (opus/medium) | 8 | 2 |

**Shared files.**
- `decisions/handoff-triage.json` and `curate-score.json` are created by T1 and edited by T3 only if CG3 requires it. The waves are serialized, so there is no conflict.
- In docs/, T1 owns `decision-log.jsonl` and T3 owns `decisions.md`. Neither touches state.md or roadmap.md.

**Verifier.** The phase's max score is 5 → soch-code-verifier (sonnet/high). It verifies T-1..T-12 and re-runs `node scripts/decide.test.js`, PK3, S0's checks (T-7), `node scripts/decide.js --review` (recomputing D-022's numbers from the log) and at least negative tests (q), (r) and (s). It also checks T1's shadow reports against D-022's filled numbers.

**Orchestrating-context notes.**
- Run S0 before wave 1.
- Write the wave-1 `task → score` lines into state.md once, and tell both executors not to touch it.
- 16c-T1 needs `TYPESAFE_API_KEY` in its environment.
- The Act stage's own task-routing consult logs to this repo before wave 1 starts.
- If T1 hits its context limit, use the seam (frontmatter).

### Locked decisions traced

- **D-022 (this phase):**
  - Scope IN:
    - handoff-triage → Q3 + HB + PG + CO + X8c;
    - curate-score → Q3 + CU + X8c;
    - `--review` with pre-registered criteria, run once into the go-live bullet → E3.8, E3.11, RV, T3, D22;
    - the D-019 contract (no key → no change, pin, log, guard, raise-only) → E3.3-E3.7, TC-50..TC-55, JL3;
    - verify check 8 → X8c;
    - 0.16.2, CHANGELOG, README → T3.
  - Scope OUT:
    - checkpoint-triage flip → mode stays shadow (8e), and its criteria live in RV and D22;
    - no Jev in the ritual → X8c ritual check, and neg (t);
    - handoff-triage never advances a state → the HB fence + 8f;
    - curate-score never decides or posts → the CU fence + `never posted` + 8f;
    - no threshold change without data → policies untouched, D22 says why.
  - Forks:
    - build the tool, defer the flip → E3.11 + RV + D22;
    - handoff-triage in commands only → PG + CO; kickoff/migrate untouched.
  - Inferred:
    - curate advisory, veto raise-only → CU;
    - handoff flags and orders, never writes the ledger → HB;
    - real lines by a decide.js marker → E3.8 + the legacy rule.
  - AC-1..AC-6 → T-1..T-6.
- **D-021:**
  - checkpoint-triage shadow, TB, cycle/fleet/debug/orchestrator texts untouched (T-7, S0);
  - `floor`/`actual` semantics reused by --review;
  - CG pattern → CG3.
- **D-019:**
  - pin, zero-dep, key-once (8a-8d unchanged);
  - egress: one guarded summary per request, `ref` never sent (T-8);
  - fallbacks and notices unchanged;
  - global-copy-only locate in every consumer (JL3, X8c);
  - upgrade path (`--shadow --model --replay`) extended to `each` sets (E3.10);
  - jaggedness #1/#2/#4/#5/#7 → Q3 wording (literal, mirrored tail labels, no double negatives), E3.4 in code, one item per request.
- **D-020:**
  - ledger states evidence-gated, the scribe the only writer (HB fence);
  - the portfolio branch stays read-only (PG);
  - check 7's gap remedy reused (CO);
  - the ritual block untouched.
- **D-008:**
  - rubric = Simplicity / Universality / Value 0-2 + three vetoes (Q3);
  - reject-by-default kept (Jev can only lower the case for a candidate);
  - the maintainer decides every ACCEPT (FENCE_CURATE).
- **D-018:** bands untouched; the tier table picks T1/T3 = soch-executor, T2 = lite, verifier sonnet/high.
- **D-013:** a script, not a hook; --review is run on demand, and CI is unchanged.
- **D-007:** only the orchestrating session calls decide.js (progress, close and curate run in the main context; no subagent calls it).
- **D-005:** the log stays APPEND-only (--review never writes); D-022 gains one appended bullet.
- **D-003 / docs/language.md:** README EN+ES; this plan is bilingual; notices unchanged.
- **D-015 / S-004:** the gate and gauge sections are untouched (T-11).
- **Learnings 2026-09-30:**
  - live wording probe before fixtures are frozen (done: 168 requests, two vetoes reworded);
  - calibration gate (CG3);
  - test cut-offs and review thresholds from the set files (TC3);
  - Edit over scripts (T2);
  - `process.exitCode` (T1);
  - no provider free text (--review prints numbers only);
  - restore-from-copy (T3);
  - executors never commit.

### Out of scope (with reason)

- **Flipping checkpoint-triage to live:** D-022 scope OUT. Its criteria are pre-registered here; the flip is its own decision entry once --review says `met`.
- **Logging the session's own task-routing score** (it would make task-routing agreement computable): it changes 16a/16b consumer text, and D-022 does not ask for it (OQ-4).
- **A consumer that runs `--review` automatically:** D-022 says it runs once in this phase. Later runs are a deliberate human or session act, and a periodic trigger would be the hook D-013 rejects.
- **Jev in the child CLAUDE.md ritual, or at session open:** D-022 scope OUT.
- **Triage of `processed` or `closed` handoffs:** not incoming work (OQ-6).
- **Any change to live thresholds:** D-022 scope OUT; no set has data.
- **docs/state.md, docs/roadmap.md:** scribe at the Document stage (RS3).
- **bin/install.js, verify.yml, marketplace.json:** no change needed; decisions/ is copied recursively.

### Riskiest assumption

The riskiest assumption is that the session writes the facts that curate-score's vetoes judge, and writes them faithfully. `duplicates` and `already_provided` read only the summary's own tail lines ("Workflow parts that do similar things", "Already done by the host tool or the assistant"). The probe showed they judge those facts well: 0.83-0.98 on true cases, no false firm yes. But the facts come from the same session whose scoring they are meant to check, so a session that misses an overlap will also omit it from the tail. Raise-only bounds the damage to "no extra caution", which is today's behavior. `ref` logs the session's own veto answer next to Jev's, so --review's `noul_agreement` makes the echo rate measurable. A second risk is 16c-T1's size, which the pre-planned seam covers.

---

## Español

**Objetivo:** v0.16.2, la última parte de la capa de decisión D-019, con el alcance bloqueado en D-022. Jev gana dos conjuntos de preguntas sobre un evaluador nuevo por pregunta (`each`):
- **handoff-triage:** el tipo de un handoff entre proyectos abierto (Choice) y si requiere acción (Noul). Solo lo consultan la rama de portafolio de soch-progress y el chequeo 7 de soch-close. Marca y ordena filas; nunca avanza un estado ni escribe el libro.
- **curate-score:** la rúbrica D-008 como tres Scores y los tres vetos como Nouls. Es una pasada de máquina consultiva en soch-curate, después del puntaje propio de la sesión. Solo puede sumar cautela, y the maintainer decide cada ACCEPT.

decide.js escribe un marcador `origin` en cada línea del registro y gana `--review`: un reporte de solo lectura sobre `docs/decision-log.jsonl` que cuenta solo las líneas reales y aplica los criterios de salida a vivo y de re-revisión pre-registrados en cada archivo de conjunto. Corre una vez en esta fase y su salida va al bullet de salida a vivo de D-022. El triaje de checkpoints sigue en sombra. Sin `TYPESAFE_API_KEY`, soch-progress, soch-close y soch-curate se comportan exactamente como en v0.16.1.

**Sin división (con costura prevista):** D-022 fija una sola versión (0.16.2). T1 es la tarea más pesada de la serie, alrededor de 1.3 veces 16b-T1. Si se queda sin contexto, se parte en T1a (evaluador, conjuntos, fixtures, calibración) y T1b (`--review` y criterios), sin re-planear. El roadmap no se toca.

**Sonda en vivo (planificación):** 168 solicitudes, todas HTTP 200 en `jev-1.13.0`, sin escribir nada en el repo.
- **handoff-triage:** acertó con la primera redacción (10/10, jitter ≤ 0.02). Un handoff vago deja `needs_action` indeciso, sin bandera falsa.
- **curate-score:** los Scores coinciden con los veredictos reales de the maintainer (#9 2/1/1; #10 2/1/2). Los vetos `already_provided` y `duplicates` se reescribieron tres veces (lecturas literales y una doble negación). La versión final refleja las etiquetas fijas del final del resumen: 0.83-0.98 en los casos verdaderos y ningún sí firme falso.
- **Ensayo de los fixtures finales:** handoff 15/15 y curate 52/52, 0 banderas falsas, anclas correctas. Jitter máximo de Noul 0.08 en curate: es el punto a vigilar en CG3.

**Tareas:**
- **S0:** línea base del árbol 16b, para probar que 16b no cambia.
- **Ola 1, en paralelo:**
  - 16c-T1 (5, soch-executor): motor E3, conjuntos, bloques `review` en los seis conjuntos, fixtures, 12 casos nuevos (61 en total) y la corrida de calibración en vivo (44 solicitudes).
  - 16c-T2 (2, soch-executor-lite): textos de soch-progress, soch-close y soch-curate, con el bloque de triaje de handoffs idéntico en progress y close.
- **Compuerta CG3:**
  - Por conjunto: ≤ 1 bandera falsa, anclas correctas y decididas, acuerdo ≥ 0.80 y jitter ≤ 0.10 (Scores ≤ 0.25).
  - Si falla → checkpoint con el mantenedor: en vivo igual / ese conjunto en sombra / ajustar y re-medir.
- **Ola 2:** 16c-T3 (5, soch-executor):
  - extensión del chequeo 8 con ocho pruebas negativas;
  - corrida sin clave en la copia instalada y primera corrida de `--review`;
  - resultado de CG3 y criterios en D-022;
  - versión 0.16.2, CHANGELOG y README EN/ES.
- **Verificación:** soch-code-verifier (sonnet/high). soch-security-auditor es opcional.

**Criterios pre-registrados (propuestos; the maintainer puede ajustarlos antes de T3, luego quedan fijados por verify.js):**
- **checkpoint-triage pasa a vivo** solo cuando se cumple todo esto sobre ≥ 30 pares reales:
  - auto ≥ 15;
  - 0 redirecciones en auto;
  - fallas de auto ≤ 10 %;
  - aciertos de auto ≥ 20 % de los pares;
  - fallback ≤ 20 %.

  Entonces el cambio es su propia entrada de decisión.
- **Los conjuntos en vivo se re-revisan** si falla alguna condición sobre su muestra mínima:
  - task-routing (≥ 20): decididos ≥ 0.40, fallback ≤ 0.20;
  - clarity-gate (≥ 10): subidas ≤ 0.25, decididos ≥ 0.50, fallback ≤ 0.20;
  - verify-escalation (≥ 8): subidas ≤ 0.34, decididos ≥ 0.50, fallback ≤ 0.20;
  - handoff-triage (≥ 10): acuerdo con el tipo del libro ≥ 0.80, decididos ≥ 0.50, fallback ≤ 0.20;
  - curate-score (≥ 6): acuerdo de puntajes ≥ 0.60, acuerdo de vetos ≥ 0.90, fallback ≤ 0.20.
- **Con el registro de hoy:** los seis conjuntos dan "datos insuficientes" (checkpoint-triage 0/30).

**Sin clave (AC-1, lectura literal):** progress, close y curate no muestran ninguna línea de Jev ni registran nada. La única línea de recordatorio sigue siendo la de /soch-cycle y /soch-fleet. Con clave, un aviso AUTH/RETIRED/MISMATCH sale una sola vez al final del reporte.

**Preguntas abiertas (ninguna bloqueante; se planifica con la lectura recomendada):**
- OQ-1: marcador `origin`; las líneas antiguas se clasifican por `mode` (reproduce 3 reales / 82 de calibración).
- OQ-2: la sesión puntúa primero y Jev después; el par queda en `ref`.
- OQ-3: los números de Jev nunca se publican en el issue.
- OQ-4: task-routing no tiene acuerdo calculable.
- OQ-5: los valores de los criterios son propuesta del planificador.
- OQ-6: filas elegibles y tope de 20.
- OQ-7: close suma la línea al Next action.
- OQ-8: los dos conjuntos salen en vivo si pasan CG3.
- OQ-9: sin recordatorio en los tres comandos.

**Supuesto más riesgoso:** que los hechos que juzgan los vetos de curate-score (las partes similares del flujo y lo que ya hace la herramienta) los escribe la misma sesión que se quiere controlar. El solo-subir acota el daño: en el peor caso no hay cautela extra, que es el comportamiento de hoy. El `noul_agreement` de `--review` hace medible ese eco.
