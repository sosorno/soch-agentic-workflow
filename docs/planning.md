---
goal: "v0.16.0 — TypeSafe decision layer (D-019), split into 16a/16b/16c; this plan fully specifies 16a. 16a: soch gains an optional, pinned (jev-1.13.0), zero-dependency decision layer (scripts/decide.js + decisions/task-routing.json) that gives /soch-cycle and /soch-fleet a typed, logged first-pass difficulty score per task from a redacted English summary; band-robust verdicts route the task, everything else leaves today's scoring untouched; every request is logged to docs/decision-log.jsonl for threshold calibration; without TYPESAFE_API_KEY every soch command behaves exactly as today plus ONE bilingual reminder line per consulting command; the installer ships the layer; verify.js guards it (including a behavioral mock-server suite with the no-key path); version 0.16.0."
version: 0.16.0
planned: 2026-09-30
planner: soch-planner (opus/high — D-018 fixed role)
previous_plans: "Archive convention: this file is replaced per release; earlier plans live in git history (v0.15.0 plan at f8fcd4e, v0.14.0 at 4b9f393/3ef978a/e13c25b)."
executes_on_roster: "v0.15.0 installed roster (15 agents, D-018 live). The cycle that runs 16a does NOT consult Jev (the installed skills predate D-019) — 16a is scored by the session as today; its own scores are in the table below."
decision_number: "D-019 (reserved since 2026-09-30). decisions.md is APPEND-only, so D-019 lands after D-020 in file order."
evidence_gathered_while_planning:
  - "Read: docs.typesafe.ai models.md, model-jaggedness/jev-1.13.md (reviewed 2026-09-17), api.md, confidence.md, primitives/score.md; plugin skill typesafe:typesafe-ai 0.5.7 SKILL.md."
  - "Live probe (planner scratchpad, key from env, never printed), drafted task-routing set on jev-1.13.0: HTTP 200 every call, returned model jev-1.13.0, x-typesafe-request-id present, ~770-815 input tokens per task (~$0.00003). Run-to-run jitter on identical input: total <= 0.02, confidence <= 0.02 (inside the locked +-0.03)."
  - "Probe results (Jev total vs agent score): A-low typo 0.94 → 0.30 after rewording ambiguity level 0 (was split at confidence 0.26 — jaggedness #1 literal reading); 15-T1 3.95 vs 4 (retry_cost confidence 0.62); 14c-T2 1.29 vs 2 (same band); 14a-T3 3.12 vs 5 (four signals loose, confidences 0.18-0.63); A-high payments migration 7.93, security Noul 0.98. Reading: Jev tends to score LOWER than the agents did, and a per-signal-confidence gate would defer even the typo — hence the band-robustness policy and the shadow gate below."
open_questions:
  - id: OQ-1
    blocking: false
    question: "Distribution: bin/install.js copies only agents/ and skills/, and package.json 'files' omits scripts/ — so scripts/decide.js and decisions/ (locked paths) never reach an installed project."
    working_reading: "Installer ships a mirror layout to <config>/soch-decide/ (scripts/decide.js + decisions/) — soch-namespaced, one item (count 28 → 29), --uninstall removes it; package.json 'files' gains 'scripts/decide.js' and 'decisions'. Plugin installs do not get it and degrade silently (same pre-existing limitation as gauge.js). Alternative: move decide.js into a skill folder — contradicts the locked path."
  - id: OQ-2
    blocking: false
    amends_lock: true
    question: "The lock says 'no key → fall back and log it'; today's requirement says a keyless run differs from today ONLY by the reminder. Logging keyless runs would create a new docs/decision-log.jsonl in every keyless project."
    working_reading: "No key → no log line, no file, no network — the reminder is the record. Every other fallback (network, 4xx, 5xx, unknown model, mismatch, guard) IS logged when a key is present. The maintainer confirms; if he wants keyless logging, delta = one branch in 16a-T1 + TC-1 inverted."
  - id: OQ-3
    blocking: false
    question: "401 and 429 are excepted from the locked fallback list but their handling is not locked; 529 (overloaded) is not mentioned."
    working_reading: "429 and 529 → up to 2 retries honoring retry-after (capped 5 s; else 1 s then 2 s), then fallback (reason rate-limit / overloaded), logged, no notice. 401 → fallback (never block a command) + a one-line bilingual key-rejected notice, because a set-but-invalid key would otherwise fail silently forever."
  - id: OQ-4
    blocking: false
    question: "May the session override a confident ('decided') Jev verdict?"
    working_reading: "Upward only, with a one-phrase reason in the state.md line. Raising costs tokens; lowering would undo the calibrated verdict and pick a weaker verifier — the probe shows Jev's bias is already downward."
  - id: OQ-5
    blocking: false
    question: "What 'low confidence' means for a 6-question verdict (the lock says only 'low confidence → session decides')."
    working_reading: "Band robustness: a signal is firm when its confidence >= min_confidence + 0.03; a loose signal contributes the range of its levels with probability >= 0.10; decided only when [low - band_margin, high + band_margin] contains no D-018 cut-off. Alternative: all four confidences >= threshold — rejected by the probe (a typo fix deferred although no reading leaves the lite band). Delta: one function in 16a-T1 and TC-4..TC-7."
  - id: OQ-6
    blocking: false
    question: "The locked task-routing set includes security/debug Nouls but no policy for them."
    working_reading: "Advisory only: security flag → one-line suggestion of soch-security-auditor for that task; debug flag → one-line suggestion to take it through /soch-debug. Never automatic, never changes the band (D-018 opt-in posture, same as D-017). Alternative: a security flag floors blast_radius at 2 — changes routing silently."
  - id: OQ-7
    blocking: false
    question: "Versioning of the split. v0.14.0 bumped once at the last sub-phase; this request wants the bump in 16a."
    working_reading: "Each sub-phase is a shippable release: 16a → 0.16.0, 16b → 0.16.1, 16c → 0.16.2 — shipping 16a first starts filling docs/decision-log.jsonl, which 16b/16c thresholds need. Alternative: v0.14.0 precedent (bump at 16c only; 16a/16b committed untagged, uninstalled, collecting no data)."
  - id: OQ-8
    blocking: false
    question: "The key is a global env var, so once set every project (including client projects) sends redacted summaries."
    working_reading: "No per-project switch in 16a: the lock accepts redacted egress, and a session started without the key is the opt-out. If wanted, SOCH_DECIDE=off honored by --status is a two-line addition to 16a-T1 plus one test."
sub_phases:
  - id: 16a
    name: Jev core + task routing
    version: 0.16.0
    verifier_tier: "max task score 6 → soch-code-verifier (sonnet/high) per D-018. Recommended on top (orchestrator judgment, D-018 opt-in): soch-security-auditor on scripts/decide.js — 16a-T1 scores blast radius 2 for a security reason (API key handling, third-party egress of project-derived text)."
    waves:
      - wave: 1
        tasks: [16a-T1, 16a-T2]
        reason: "file sets disjoint; T2 is prose that cites the CLI contract C, which this plan fixes verbatim — no execution dependency"
      - gate: SG
        reason: "shadow gate — the orchestrating context reads 16a-T1's shadow report and either proceeds or checkpoints the maintainer (decision) BEFORE wave 2, because wave 2 writes the go-live policy into D-019 and task-routing.json"
      - wave: 2
        tasks: [16a-T3]
        reason: "installs T1's files, asserts T1+T2 artifacts in verify.js (negative tests need them present), applies the SG outcome to the policy, writes D-019/CHANGELOG/README"
    must_haves:
      truths:
        - "T-1 Pin and zero-dependency: scripts/decide.js has exactly one `const MODEL = 'jev-1.13.0';`, never the strings jev-latest/jev-preview; live requests always send MODEL; every require() is a Node builtin; package.json has no dependencies; the key is read only via `process.env.TYPESAFE_API_KEY` (one occurrence) and never printed or logged."
        - "T-2 Fallback matrix F holds, proven by scripts/decide.test.js against a local mock server (TC-1..TC-23 all pass): every runtime path exits 0 with exactly one JSON line on stdout; statuses/reasons/notices/log lines per table F; the fake key never appears in stdout, stderr or the log."
        - "T-3 No-key path (the maintainer's 2026-09-30 requirement): with TYPESAFE_API_KEY unset, `decide.js --status` → enabled false + notice = REMINDER (verbatim, one line, EN / ES); a task-routing batch → every result fallback/no-key, zero requests (mock hit count 0), no docs/decision-log.jsonl created, exit 0. Shown in the repo (TC-1) AND through the installed copy in an isolated CLAUDE_CONFIG_DIR (planted run PK)."
        - "T-4 Policy P: signals firm/loose per min_confidence + confidence_margin (0.03); total = sum of the four expectations computed in code; decided iff returned model == MODEL, policy.mode live, and [low - band_margin, high + band_margin] contains neither 3 nor 7.5; band/executor/verifier per D-018; flags from Nouls >= noul_threshold + 0.03. Boundary tests: confidence 0.62 loose vs 0.63 firm; total 7.6 near-cutoff vs 8.0 deep."
        - "T-5 Log: every request with a key present and <cwd>/docs/ a directory appends one JSONL line per task to <cwd>/docs/decision-log.jsonl with schema L — returned model, request_id from x-typesafe-request-id, usage, the summary as sent (withheld on guard failures), answers, result, policy snapshot, mode. The shadow run's lines are in the repo's docs/decision-log.jsonl. verify.js validates the file."
        - "T-6 Redaction guard G runs before any request: too-long (>600), non-ascii, email, url, path, file-name, token, empty → fallback redaction-guard naming the rule, zero requests, offending text never logged."
        - "T-7 Shadow and upgrade path: `--shadow [--model <id>] [--repeat n] (--in <fixtures> | --replay <log>)` never returns decided, logs mode shadow, and emits shadow_report (band agreement, downgrades, deltas, decided share, jitter, anchors). The retrospective shadow run over decisions/calibration/task-routing.fixtures.json (12 past tasks + 2 anchors, x2) ran live against jev-1.13.0 and its report is in 16a-T1's return and in D-019."
        - "T-8 Consumers are additive: soch-cycle step 2 contains paragraph J verbatim and soch-fleet's Routing section contains J-fleet verbatim; `git diff` of both files shows added lines only; the Model gate (D-015) and Context gauge sections are untouched (S-004 guard: both counts stay 8)."
        - "T-9 Reminder placement: J/J-fleet print the top-level notice ONCE per command, in the closing summary right above the context gauge line — never per task, never mid-run, and only in a command that reached the Jev consult (a cycle stopped at the clarity gate prints nothing)."
        - "T-10 Distribution: `node bin/install.js` ships <target>/soch-decide/scripts/decide.js + <target>/soch-decide/decisions/ (count 29); `--uninstall` removes soch-decide and nothing non-soch; package.json 'files' lists 'scripts/decide.js' and 'decisions'."
        - "T-11 `node scripts/verify.js` PASSes on the final tree and FAILs with a finding naming the file on each planted defect (a)-(f) of X8, including (e) the planted keyless regression."
        - "T-12 docs/decisions.md has D-019 (canonical D, SG outcome filled in); package.json and plugin.json say 0.16.0; CHANGELOG has the 0.16.0 entry (CL); README EN+ES carry RM."
        - "T-13 Scope fence: `grep -rl 'decide.js' agents skills` lists exactly skills/soch-cycle/SKILL.md and skills/soch-fleet/SKILL.md; decisions/ top level holds only task-routing.json; no hook, no settings change, no new agent or skill (counts stay 15/13)."
      artifacts:
        - scripts/decide.js (new)
        - scripts/decide.test.js (new)
        - decisions/task-routing.json (new)
        - decisions/calibration/task-routing.fixtures.json (new)
        - docs/decision-log.jsonl (new — shadow-run lines)
        - skills/soch-cycle/SKILL.md, skills/soch-fleet/SKILL.md
        - bin/install.js, package.json, .claude-plugin/plugin.json, scripts/verify.js, docs/decisions.md (D-019), CHANGELOG.md, README.md
      wiring:
        - "decide.js resolves question sets at path.join(__dirname, '..', 'decisions', `${set}.json`) — the same relative path in the repo (scripts/ → decisions/) and in the install mirror (soch-decide/scripts/ → soch-decide/decisions/)"
        - "J's invocation path `$HOME/.claude/soch-decide/scripts/decide.js` (project: `.claude/soch-decide/scripts/decide.js`) == the installer's target"
        - "J reads exactly the fields contract C emits (enabled, notice, results[].status/reason/total/signals/flags); the state.md line formats in J are the D-018 `task → score (s/a/b/r)` format with a source tag"
        - "task-routing policy.cutoffs [3, 7.5] == D-018 cut-offs; decide.js's band → executor/verifier names == verify.js ROUTING keys"
        - "verify.js check 8i spawns scripts/decide.test.js → CI (.github/workflows/verify.yml, unchanged) runs the no-key test on every push; the suite never reaches the real API (loopback mock only)"
        - "package.json 'files' → the npx-installed package contains scripts/decide.js and decisions/ for bin/install.js to copy"
    tasks:
      - id: 16a-T1
        title: "Jev engine: scripts/decide.js (contract C, fallbacks F, policy P, guard G, log L, shadow/replay), decisions/task-routing.json (Q), calibration fixtures (FX), mock-server suite (TC-1..TC-23), live retrospective shadow run"
        files_modified: [scripts/decide.js, scripts/decide.test.js, decisions/task-routing.json, decisions/calibration/task-routing.fixtures.json, docs/decision-log.jsonl]
        difficulty: {score: 6, steps: 2, ambiguity: 1, blast_radius: 2, retry_cost: 1, executor: "soch-executor (opus/medium)"}
        done_when:
          - "decide.js implements C, F, P, G, L exactly as specified below; Node >= 18 builtins only (fs, path, os, node:http in tests); global fetch with AbortController (15 s timeout); no dependency added"
          - "decisions/task-routing.json = canonical Q byte-for-byte in content (JSON formatting free); decisions/calibration/task-routing.fixtures.json = canonical FX"
          - "`node scripts/decide.test.js` → last line `decide.test.js: PASS (23 cases)`; show the full output. The suite uses a loopback mock (SOCH_DECIDE_ENDPOINT=http://127.0.0.1:<port>/...), a temp cwd per case (never the repo's docs/), and fake key `sk-test-DO-NOT-LOG-0123456789`"
          - "live retrospective shadow run from the repo root with the real key in env: `node scripts/decide.js task-routing --shadow --repeat 2 --in decisions/calibration/task-routing.fixtures.json` → 28 requests, all HTTP 200 on jev-1.13.0; docs/decision-log.jsonl gains 28 lines (mode shadow, model jev-1.13.0, request_id and usage non-null); return the shadow_report JSON verbatim plus a per-task table (id, agent score, Jev total, bands, status the live policy would give). Key absent in env → report this one step BLOCKED (human-action) and finish everything else"
          - "never print the key; `grep -c 'sk-test-DO-NOT-LOG' docs/decision-log.jsonl` → 0"
          - "do NOT touch docs/state.md (the orchestrating context writes the wave's score lines once — D-007 single writer)"
          - "`node scripts/verify.js` PASS (current script)"
      - id: 16a-T2
        title: "Consumers: paragraph J in soch-cycle step 2, J-fleet in soch-fleet's Routing (D-018) section — additive only"
        files_modified: [skills/soch-cycle/SKILL.md, skills/soch-fleet/SKILL.md]
        difficulty: {score: 2, steps: 1, ambiguity: 0, blast_radius: 1, retry_cost: 0, executor: "soch-executor-lite (sonnet/medium)"}
        done_when:
          - "cycle: J inserted verbatim as a new indented paragraph of step 2, directly after band table B and before 'A phase's verifier tier = its highest-scoring task.'; `git diff skills/soch-cycle/SKILL.md | grep -c '^-[^-]'` → 0"
          - "fleet: J-fleet appended verbatim as a new paragraph at the end of '## Routing (D-018)'; `git diff skills/soch-fleet/SKILL.md | grep -c '^-[^-]'` → 0"
          - "S-004 guard: `grep -l '^## Model gate (D-015)' skills/*/SKILL.md | wc -l` → 8 and `grep -l '^## Context gauge' skills/*/SKILL.md | wc -l` → 8; the diff touches neither section"
          - "`grep -rl 'decide.js' agents skills` → exactly the two files"
          - "do NOT touch docs/state.md"
          - "`node scripts/verify.js` PASS (current script)"
      - id: 16a-T3
        title: "Ship + guard + record: installer (I), package files + 0.16.0, verify.js check 8 (X8) with negative tests (a)-(f), planted keyless run through the installed copy (PK), SG outcome into the policy, D-019, CHANGELOG, README EN+ES"
        files_modified: [bin/install.js, package.json, .claude-plugin/plugin.json, scripts/verify.js, decisions/task-routing.json, docs/decisions.md, CHANGELOG.md, README.md]
        difficulty: {score: 5, steps: 2, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
        depends_on: [16a-T1, 16a-T2, SG]
        done_when:
          - "installer per I; isolated test: `CLAUDE_CONFIG_DIR=<tmp>/cfg node bin/install.js --no-archify` → 'Done: 29 item(s) installed'; both soch-decide files present; a sentinel non-soch file in <tmp>/cfg survives install and `--uninstall`; `--uninstall` removes <tmp>/cfg/soch-decide (show ls before/after)"
          - "planted keyless run PK, commands and output shown (key removed with `env -u TYPESAFE_API_KEY`)"
          - "package.json: version 0.16.0, 'files' gains 'scripts/decide.js' and 'decisions', nothing else changes; plugin.json: version line only; `node -e \"console.log(require('./package.json').version, require('./.claude-plugin/plugin.json').version)\"` → `0.16.0 0.16.0`"
          - "verify.js check 8 per X8; header comment lists check 8; new PASS line; negative tests (a)-(f) one at a time — save a copy, plant, run, show the FAIL line, restore from the copy (never git checkout — learnings 2026-09-30), final `node scripts/verify.js` PASS"
          - "decisions/task-routing.json policy edited ONLY as the SG outcome dictates (mode, band_margin, thresholds); if SG passed untouched, the only edit is band_margin = max(0.20, observed max total jitter rounded up to 0.05)"
          - "D-019 appended from canonical D with the SG outcome and the shadow_report numbers filled in; `grep -n '^## D-019' docs/decisions.md` shows it after D-020; decisions.md contains the string jev-1.13.0 (X8a)"
          - "CHANGELOG 0.16.0 entry from CL, same shape as 0.15.0, older entries untouched; README edits from RM in both sections; agent/skill counts unchanged (fifteen / thirteen)"
          - "do NOT touch docs/state.md or docs/roadmap.md (Document stage: scribe applies RS)"
post_step:
  operational_after_commit:
    - "orchestrating context commits (explicit paths, including docs/decision-log.jsonl — committing it is approved), then `node bin/install.js` → 'Done: 29 item(s) installed'; `CLAUDE_CONFIG_DIR=C:/Users/<profile-b>/.claude node bin/install.js` → same count"
    - "git tag v0.16.0 && git push --follow-tags; CI verify green (workflow_dispatch if the webhook is swallowed) — CI has no key, so it exercises exactly the keyless path plus the mock suite"
    - "human-verify (the maintainer, fresh session after restart): one /soch-cycle in a scratch soch project with TYPESAFE_API_KEY unset → routing identical to v0.15.0 and exactly one reminder line right above the gauge; then with the key set → state.md score lines carry `jev` / `session [jev …]` tags and docs/decision-log.jsonl gains lines"
    - "scribe applies RS (roadmap + state) at the Document stage"
---

# Active Plan / Plan Activo — v0.16.0 TypeSafe decision layer (16a of 16a/16b/16c)

## English

### Why the phase is split

Five question sets, each wired into a different consumer (cycle/fleet routing, the clarity gate, the verifier failure ladder, the D-020 child ritual/progress, soch-curate), plus the engine, installer, guards and docs, do not fit in three tasks of 10-30% context. Per the sizing rule, the phase is split rather than shrunk. 16a is the minimal core that consumes decide.js (cycle/fleet task routing). It is a complete, shippable release, and it starts filling the calibration log that 16b/16c need.

| Sub-phase | Version | Goal (one line) |
|---|---|---|
| **16a** Jev core + task routing | 0.16.0 | decide.js (pinned, zero-dep, fallbacks, guard, log, shadow/replay) + task-routing set consumed by soch-cycle/soch-fleet; no-key reminder; installer; verify.js check 8; D-019. **Fully planned below.** |
| **16b** clarity-gate + verify-escalation | 0.16.1 | The clarity gate's four plan-readiness tests as Nouls give cycle/fleet a first pass on "does this phase need /soch-clarify". verify-escalation (a Choice: re-delegate at the same tier / escalate one rung / checkpoint the user, over a redacted summary of the verifier's FAIL) feeds cycle step 3, fleet and the orchestrator's failure ladder. Orchestrator rule 7 gains the task-routing sentence. Same fallback and once-per-command notice contract; check 8 extended. |
| **16c** handoff-triage + curate-score + first calibration | 0.16.2 | handoff-triage (type + needs-action on an incoming `H-NNN`) for the D-020 child ritual and soch-progress's portfolio branch. curate-score (the D-008 rubric as Scores, vetoes as Nouls) as soch-curate's first pass, with the maintainer still deciding every ACCEPT. The first threshold review from `docs/decision-log.jsonl`, landing as a new decision entry if the data warrants it. Must also settle where the reminder shows for the ritual, which runs at session open and not inside a command. |

### Shadow run: yes, in 16a

The retrospective shadow run (Jev vs the agents' own scores on the 12 v0.14.0/v0.15.0 tasks; #8-#10 became 15-T1..T3) belongs in 16a, for three reasons. It is the only evidence available for the go-live thresholds. It exercises the same `--shadow` code path that the locked upgrade procedure needs. And the planning probe already shows a downward bias worth measuring before verdicts start choosing verifiers. It runs inside 16a-T1, and its report drives gate SG.

### Design choices (within the locked decisions; each traces to a lock or an OQ)

- **One request per task** over a ≤600-char state `{"task": "<summary>"}` (jaggedness #5). The sum and the band are computed in code (#2). Score expectations are used only for threshold crossing, never to reconstruct magnitudes.
- **Band-robust policy (OQ-5).** The verdict is low-confidence when signal uncertainty could move the task across a D-018 cut-off, not whenever some signal is uncertain.
- **One consult per command.** `--status` costs one local call and no network. The redacted summaries are written only when the layer is enabled, so keyless sessions do no extra work and pay no extra tokens.
- **The session writes the summaries; decide.js enforces a backstop guard.** Redaction is judgment (the opus session), and the guard is deterministic (the script). Neither replaces the other.
- **Single writer.** Only the orchestrating context calls decide.js (fleet: before fan-out), so the append-only log has one writer (D-007, D-005). decide.js never writes state.md.
- **Thresholds live in the question set's `policy` block. MODEL lives in decide.js.** An upgrade changes both in one decision entry, and verify.js ties MODEL to decisions.md (X8a).
- **`SOCH_DECIDE_ENDPOINT` is accepted only for loopback URLs.** It exists for the mock suite; any other value falls back with no request, so the env var cannot redirect the key off-machine.

### Canonical texts (verbatim; T1, T2 and T3 reference each other's names)

**C — CLI contract (`scripts/decide.js`):**

```
node decide.js --status
node decide.js <set> [--in <file>] [--shadow [--model <id>] [--repeat <n>] [--replay <log.jsonl>]]
```
- Input: stdin (or `--in <file>`) JSON `{"tasks":[{"id":"T1","summary":"..."}]}`. Fixture items may add `"expected":{"score":4,"signals":[1,1,1,1]}` (used only by `--shadow`). `--replay <log>` (shadow only): items = the log's `mode: live` lines of `<set>`, and baseline = their logged `result`.
- `--model`, `--repeat` and `--replay` are valid only with `--shadow`. Live requests always send `MODEL`.
- Output: exactly ONE JSON line on stdout. Exit 0 on every runtime path. Exit 2 only on usage errors (unknown set, unreadable/malformed input, a shadow-only flag without `--shadow`), with the message on stderr and nothing on stdout.
- `--status` → `{"enabled":<key present>,"model":MODEL,"sets":[<decisions/*.json stems>],"notice":REMINDER|null}`. It never touches the network or the log.
- Run → `{"set","model":MODEL,"notice":string|null,"results":[{"id","status","reason","request_id","model","total","low","high","band","executor","verifier","signals":{"steps","ambiguity","blast_radius","retry_cost"},"confidence":{...},"flags":[...]}],"shadow_report"?:{...}}`. `status` ∈ `decided | low-confidence | fallback | shadow`. Numbers are rounded to 2 decimals. Fields that do not apply are `null`.
- `notice` is at most one line per invocation, picked by priority REMINDER > AUTH > RETIRED > MISMATCH.

**N — notices** (`${MODEL}` and `${returned}` are interpolated; only REMINDER is checked verbatim by verify.js):
- REMINDER: `Jev decision layer off: TYPESAFE_API_KEY is not set, so the session scored tasks as before (D-019). / Capa de decisión Jev apagada: TYPESAFE_API_KEY no está definida, así que la sesión puntuó las tareas como siempre (D-019).`
- AUTH: `Jev decision layer: TYPESAFE_API_KEY was rejected (HTTP 401), so the session scored tasks as before (D-019). / Capa de decisión Jev: TYPESAFE_API_KEY fue rechazada (HTTP 401), así que la sesión puntuó las tareas como siempre (D-019).`
- RETIRED: `Jev decision layer: the pinned model ${MODEL} was refused as unknown (retired?), so the session scored tasks as before; upgrade per D-019. / Capa de decisión Jev: el modelo fijado ${MODEL} fue rechazado como desconocido (¿retirado?), así que la sesión puntuó las tareas como siempre; actualizar según D-019.`
- MISMATCH: `Jev decision layer: answered by ${returned}, not the pinned ${MODEL}; its verdicts were not used (D-019). / Capa de decisión Jev: respondió ${returned}, no el fijado ${MODEL}; sus veredictos no se usaron (D-019).`

**F — fallback matrix** (per task result; "logged" means a key is present and `<cwd>/docs/` is a directory):

| Condition | status | reason | notice | logged |
|---|---|---|---|---|
| `TYPESAFE_API_KEY` unset or empty | fallback | `no-key` | REMINDER | **no** (OQ-2), no request |
| summary fails guard G | fallback | `redaction-guard` (+ `rule`) | — | yes, `summary: "[withheld: <rule>]"`, no request |
| `SOCH_DECIDE_ENDPOINT` set but not `http://127.0.0.1:<port>/…` or `http://localhost:<port>/…` | fallback | `bad-endpoint` | — | yes, no request |
| connection error or 15 s timeout | fallback | `network` | — | yes |
| HTTP 401 | fallback | `auth` | AUTH | yes |
| HTTP 429 / 529 | retry ≤2 (retry-after capped 5 s, else 1 s then 2 s), then fallback | `rate-limit` / `overloaded` | — | yes, one line with `attempts` |
| HTTP 400 whose body contains `Unknown model` | fallback | `unknown-model` | RETIRED | yes |
| any other 4xx | fallback | `http-4xx` | — | yes, `http_status` + body ≤200 chars |
| 5xx other than 529 | fallback | `server` | — | yes |
| 200, body unparseable or an answer missing | fallback | `bad-response` | — | yes |
| 200, returned `model` ≠ MODEL | low-confidence | `model-mismatch` | MISMATCH | yes, `warning` set |
| 200, `--shadow` or `policy.mode` = shadow | shadow | `shadow` | — | yes, `mode: "shadow"` when `--shadow` |
| 200, band not robust (P) | low-confidence | `loose-band` | — | yes |
| 200, band robust (P) | decided | null | — | yes |

**P — policy** (from the set's `policy` block):
- Signal `s` is **firm** iff `confidence ≥ min_confidence + confidence_margin`. A firm signal contributes `[score, score]`. A **loose** signal contributes `[lo, hi]`, the lowest and highest level whose probability is ≥ `range_floor`.
- `total = Σ score`; `low = Σ lower bounds`; `high = Σ upper bounds`.
- **decided** iff returned model == MODEL AND `policy.mode == "live"` AND neither cut-off in `policy.cutoffs` lies inside `[low − band_margin, high + band_margin]`.
- band(total): `< 3` lite · `3 – 7.5` standard · `> 7.5` deep → executor/verifier names per D-018 (`soch-executor-lite`/`soch-code-verifier-lite`, `soch-executor`/`soch-code-verifier`, `soch-executor-deep`/`soch-code-verifier-deep`).
- flags: `security` iff `noul ≥ noul_threshold + confidence_margin`; the same rule for `debug`.

**Q — `decisions/task-routing.json`:**

```json
{
  "set": "task-routing",
  "decision": "D-019",
  "policy": { "mode": "live", "min_confidence": 0.60, "confidence_margin": 0.03, "range_floor": 0.10, "band_margin": 0.20, "noul_threshold": 0.70, "cutoffs": [3, 7.5] },
  "questions": {
    "steps": { "type": "score", "instructions": "How much distinct work does the task described in `task` involve?",
      "criteria": ["A single small change, or up to about three closely related edits",
                   "Several coordinated edits, roughly four to ten, across a handful of files",
                   "Many edits, more than about ten, or a change that cuts across most of the codebase"] },
    "ambiguity": { "type": "score", "instructions": "How fully does `task` specify what to build?",
      "criteria": ["Fully specified: the change is trivial or stated exactly, or an existing pattern shows exactly how to do it",
                   "Mostly specified, but the person doing it must make some judgment calls",
                   "Open-ended: new design with no existing pattern to follow"] },
    "blast_radius": { "type": "score", "instructions": "If the change described in `task` were done wrong, how far would the damage reach?",
      "criteria": ["Contained and easily reversed; a later check catches it before it matters",
                   "Spread across several files or shared parts that others depend on; undoing it takes real work",
                   "Touches security, money, credentials or data in a way that is hard or impossible to undo"] },
    "retry_cost": { "type": "score", "instructions": "If the attempt at `task` failed, how costly would it be to try again?",
      "criteria": ["Cheap: simply run it again",
                   "Moderate: some rework or cleanup before retrying",
                   "Expensive: a failure wastes the whole work cycle"] },
    "security": { "type": "noul", "instructions": "Does `task` change how software handles authentication, authorization, secrets or credentials, untrusted input, or sensitive personal or financial data?",
      "criteria": { "true": "Yes, it changes at least one of these", "false": "No, it changes none of these" } },
    "debug": { "type": "noul", "instructions": "Is `task` mainly about finding the unknown cause of a failure or bug, rather than building or changing something already understood?",
      "criteria": { "true": "Yes, the cause is still unknown and must be found", "false": "No, what to change is already known" } }
  }
}
```
Request body: `{"model": MODEL, "state": {"task": "<summary>"}, "questions": <questions>}`. How the jaggedness page shaped these questions: #1, the levels are concrete situations, and ambiguity level 0 was reworded after the probe; #2, arithmetic stays in code; #5, one task per request; #7, "yes" means yes in both Nouls; #8, Noul thresholds are never reused for Scores.

**G — redaction guard** (runs in order, before any request; the first hit names the rule):
`empty` (blank after trim) · `too-long` (> 600 chars) · `non-ascii` (`/[^\x00-\x7F]/`, which also enforces the English translation) · `email` (`/[\w.+-]+@[\w-]+\.[\w.]+/`) · `url` (`/\b(?:https?|ftp):\/\/|\bwww\./i`) · `path` (`/[A-Za-z]:\\|(?:^|\s)[.~]?\/[\w.-]+\/|\\[\w.-]+\\/`) · `file-name` (`/\b[\w-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|rb|go|rs|java|cs|php|sh|ps1|sql|md|json|ya?ml|toml|html|css|csv|xlsx?|docx?|pdf|env)\b/i`) · `token` (`/[A-Za-z0-9_\-]{32,}/`).

**L — log line** (one JSON object per line, appended to `<cwd>/docs/decision-log.jsonl`):
`{"ts","set","mode":"live|shadow","task","model_requested","model","request_id","usage","http_status","attempts","status","reason","warning","summary","answers":{"<id>":{"score"|"noul","confidence","probabilities"}},"result":{"total","low","high","band","flags"},"policy":{<snapshot>}}`. Never includes headers or the key. The log is APPEND-only (D-005).

**Shadow report** (`--shadow`; items whose id starts with `A-` are anchors, reported but excluded from the statistics): `{"n","band_agreement":"k/n","downgrades","upgrades","mean_abs_delta_total","mean_abs_delta_signals":{...},"decided_share","max_jitter_total","max_jitter_confidence","anchors":[{"id","total","band"}]}`. Comparisons use `expected` (fixtures) or `baseline` (replay). Jitter is computed only when `--repeat` ≥ 2.

**FX — `decisions/calibration/task-routing.fixtures.json`** (`{"set":"task-routing","tasks":[...]}`, in this order; each summary passes G):

| id | expected (score, s/a/b/r) | summary |
|---|---|---|
| 14a-T1 | 4, 1/1/1/1 | Change the model and effort settings of two agent prompt definitions, rewrite one routing rule in one of them to a new three-band table, add a per-task difficulty field to the other's output contract, and append a new decision record. Three text files touched. The design is decided upstream but the wording needs judgment. Mistakes spread to every later task routing; a downstream verifier checks the result. |
| 14a-T2 | 2, 1/0/1/0 | Create three new agent prompt files as copies of existing ones with different model and effort settings, and update the header comments of five more, keeping the bodies byte-identical. Eight text files touched; an exact pattern exists. Errors are easy to spot by diffing and cheap to redo; a verifier checks. |
| 14a-T3 | 5, 1/2/1/1 | Write two new agent prompt definitions from scratch: a root-cause investigator with its own session-file protocol and status set, and a read-only security reviewer with a severity scheme. Two new text files; the protocols are outlined but the agents are new design. Other components will route on the statuses they define; a downstream verifier checks the result. |
| 14b-T1 | 4, 1/1/1/1 | Rewrite the routing sections of two workflow command definitions so both the implementer and the reviewer are chosen by a difficulty band, record scores before work starts, remove a retired profile table, and replace an opening gate paragraph. Two text files, several coordinated edits with some judgment calls. Every later work cycle depends on this routing; a verifier checks. |
| 14b-T2 | 4, 1/1/1/1 | Turn a debugging command definition into a router around a new investigator agent: spawn it, act on its returned statuses, and keep user questions and shared-document writes in the command. One text file, several coordinated edits, some judgment. A wrong status mapping breaks debugging sessions; a verifier checks. |
| 14b-T3 | 2, 1/0/1/0 | Paste an identical gate paragraph into five command definitions, update one tier-rule sentence in a generator command, and remove a retired profile line from two commands and one template. Eight text files; the exact text is given. Easy to verify by text search and cheap to redo. |
| 14c-T1 | 3, 1/1/1/0 | Extend the repository's structural check script with a routing-table check and a check that variant prompt files keep identical bodies, then prove each check fails on a planted defect. One script file, several additions, some judgment on parsing. It runs in continuous integration and is cheap to rerun. |
| 14c-T2 | 2, 1/0/1/0 | Bump the version in two manifest files, add a changelog entry, update the agent roster and rules in the bilingual readme and the repository rules file, and close one backlog item. About six text files; the exact content is given. Easy to check and cheap to redo. |
| 14c-T3 | 2, 0/1/1/0 | Rewrite two sections of a user's global assistant instructions file to match a new routing table. One file, two sections; the wording needs some judgment. The file affects all of that user's projects but is backed up and easy to restore. |
| 15-T1 | 4, 1/1/1/1 | Add two document templates for a cross-project message ledger, add ledger-keeping rules to a documentation agent, rename one orchestration rule to remove a vocabulary collision, adjust wording in two other prompts, and append a decision record. Seven text files; the content is specified but needs judgment. Other projects will rely on the protocol; a downstream verifier checks the result. |
| 15-T2 | 4, 1/1/1/1 | Add a portfolio registry template, a read-only portfolio report branch to a progress command, a setup step that writes a two-part ritual into child projects and warns about missing directory permissions, the same ritual block in a migration command, and a new close-out check. Five text files, several coordinated edits. The block must stay identical in two places; a verifier checks. |
| 15-T3 | 2, 1/0/1/0 | Add a check to the repository's structural check script for new templates, citations and an identical text block in two files, prove it fails on four planted defects, bump the version, add a changelog entry and update the bilingual readme. Five files; the exact content is given; cheap to redo. |
| A-low | 0, 0/0/0/0 | Fix a typo in one sentence of a help text. One file, one edit, fully specified, trivially reversed. |
| A-high | 8, 2/2/2/2 | Redesign how customer payment records are migrated between two storage systems, including a one-way data transformation, new credential handling, and changes across most services, with no existing pattern to follow. A failure corrupts financial data and cannot be undone. |

**TC — `scripts/decide.test.js`** (zero-dep. It uses `node:http` on 127.0.0.1 with an ephemeral port and scripted responses per case, counts hits and captures request headers and bodies. Every case runs in a fresh `fs.mkdtempSync` cwd with `docs/`, except TC-19. It spawns decide.js with `process.execPath` and an explicit env. Every non-usage case asserts exactly one JSON line on stdout, exit 0, and that the fake key is absent from stdout, stderr and the log. The last line is `decide.test.js: PASS (23 cases)`, or `decide.test.js: FAIL <TC-n>: <why>` with exit 1):
TC-1 no key: `--status` → enabled false, notice === REMINDER, 0 hits. Batch → every result fallback/no-key, notice REMINDER, 0 hits, `docs/decision-log.jsonl` does not exist · TC-2 key + `--status` → enabled true, notice null, 0 hits, no log · TC-3 200, all firm, total 1.29 → decided, lite, `soch-executor-lite`/`soch-code-verifier-lite`. The request carries `Authorization: Bearer <fake>` and `body.model === MODEL`. The log line has model, request_id (from the header), usage, summary and policy · TC-4 all firm, total 3.10 → low-confidence/loose-band · TC-5 ambiguity at confidence 0.62 with probabilities {0:.5,1:.4,2:.1}, the rest firm at 0 → decided lite (range [0,2]). The same case at confidence 0.63 is firm · TC-6 firm 1/0/1/0 + ambiguity loose {0:.5,1:.3,2:.2} → low-confidence (high = 4) · TC-7 all firm at 2.0 → decided deep (`soch-executor-deep`/`soch-code-verifier-deep`); firm total 7.6 → low-confidence · TC-8 returned model `jev-1.14.0` → low-confidence/model-mismatch, notice MISMATCH, log `warning` set · TC-9 400 `{"detail":"Unknown model: jev-1.13.0"}` → fallback/unknown-model, notice RETIRED · TC-10 422 → fallback/http-4xx, notice null, log http_status 422 · TC-11 401 → fallback/auth, notice AUTH · TC-12 429 (retry-after 0) then 200 → decided, attempts 2; 429 ×3 → fallback/rate-limit, 3 hits; 529 ×3 → fallback/overloaded · TC-13 500 → fallback/server · TC-14 closed port → fallback/network · TC-15 each rule of G (8 sub-cases) → fallback/redaction-guard with the rule, 0 hits; the log summary is `[withheld: <rule>]` and never contains the offending text · TC-16 security noul 0.74 → flags ["security"]; 0.72 → []; debug 0.90 → ["debug"] · TC-17 `--shadow --model jev-9.9.9` with an `expected` fixture → every result shadow, `body.model === "jev-9.9.9"`, log mode shadow, `shadow_report.band_agreement` present; `--model` without `--shadow` → exit 2, 0 hits · TC-18 `policy.mode: "shadow"` via a temp mirror (tmp/scripts/decide.js copy + tmp/decisions/task-routing.json with mode shadow) → status shadow on a 200 · TC-19 key, cwd without `docs/` → decided, no log file created · TC-20 `SOCH_DECIDE_ENDPOINT=http://example.com/v1` → fallback/bad-endpoint, 0 hits · TC-21 unknown set → exit 2, empty stdout; malformed stdin JSON → exit 2 · TC-22 `--replay` of a temp log with 2 live task-routing lines, 1 shadow line and 1 other-set line → exactly 2 items with `baseline`, and a shadow_report · TC-23 200 with `debug` missing from answers → fallback/bad-response.

**J — soch-cycle step 2, new indented paragraph directly after band table B:**

> **Jev first pass (D-019) — optional; with Jev off, nothing in this step changes.** Once per invocation, just before scoring, run `node "$HOME/.claude/soch-decide/scripts/decide.js" --status` (project install: `.claude/soch-decide/scripts/decide.js`). If the script is missing or errors, score as described in this step, silently. `"enabled": false` → score as described in this step and keep its `notice` for the end. `"enabled": true` → write one redacted English summary per task: at most 600 plain-ASCII characters describing the shape of the work. Say what kind of change it is, how many files it creates or touches (count `files_modified`), whether an existing pattern covers it or it is new design, what breaks and how far if it goes wrong (easily reversed / shared across files / security, money or data), and whether a downstream check catches mistakes. Never include names of projects, clients, companies or people, file names, paths, URLs, identifiers, credentials, data values, or quoted client text. A Spanish project's summary is written in English (it doubles as the translation). Then send all of the phase's tasks in ONE call before the first wave: `node "<same path>" task-routing <<'EOF'`, then `{"tasks":[{"id":"T1","summary":"..."}]}`, then `EOF`. Per result: `decided` → its `total` and `signals` are the task's score; record `T1 → 4.4 (1.1/0.9/1.4/1.0) jev`. You may raise the band (never lower it) with a reason: `T1 → 5 (1/2/1/1) session, raised over jev 4.4: <reason>`. `low-confidence`, `fallback` or `shadow` → score as described in this step; Jev's numbers, when present, are one more input next to the planner's; record `T1 → 4 (1/1/1/1) session [jev <status>: <reason>]`. `redaction-guard` → rewrite that summary once; a repeat counts as `fallback`. If `flags` holds `security`, suggest soch-security-auditor for that task in ONE line (D-018 opt-in, never automatic). If it holds `debug`, suggest taking the task through `/soch-debug` in ONE line. The top-level `notice`, when non-null, is printed ONCE in the closing summary, right above the context gauge line: never per task, never mid-run.

**J-fleet — soch-fleet, new paragraph at the end of `## Routing (D-018)`:**

> **Jev first pass (D-019):** exactly as soch-cycle step 2's "Jev first pass (D-019)" paragraph, run from this orchestrating context before fan-out. Run one `--status` per fleet run, and one `task-routing` call per wave covering every task of every phase in it. Cycles never call decide.js (single writer: its log is appended only from here). The `notice`, when non-null, is printed ONCE in the fleet's closing report, right above the context gauge line.

**I — installer (`bin/install.js`):**
- `planDecide()` runs when `scripts/decide.js` exists in REPO_ROOT. It plans one item, printed `+ soch-decide`: remove `<target>/soch-decide`, then copy `scripts/decide.js` → `<target>/soch-decide/scripts/decide.js` and `decisions/` (recursive) → `<target>/soch-decide/decisions/`. `--project` targets `./.claude/soch-decide/`. `--dry-run` only prints.
- `planUninstall()` also removes `<target>/soch-decide` when it exists. Nothing else changes, and archify handling stays untouched.
- Header comment paragraph: `Decision layer (D-019): ships scripts/decide.js + decisions/ to <target>/soch-decide/ (mirror layout, so decide.js finds ../decisions). Optional at runtime — without TYPESAFE_API_KEY every soch command behaves as before, plus one reminder line.`

**PK — planted keyless run through the installed copy** (T3; show every command and its output):
```
T=$(mktemp -d); CLAUDE_CONFIG_DIR="$T/cfg" node bin/install.js --no-archify        # → Done: 29 item(s) installed
D="$T/cfg/soch-decide/scripts/decide.js"; mkdir -p "$T/proj/docs"; cd "$T/proj"
env -u TYPESAFE_API_KEY node "$D" --status                                          # → enabled false + REMINDER
env -u TYPESAFE_API_KEY node "$D" task-routing <<'EOF'
{"tasks":[{"id":"T1","summary":"Fix a typo in one sentence of a help text."},{"id":"T2","summary":"Add a report section to one command definition."}]}
EOF
echo "exit=$?"; test ! -e docs/decision-log.jsonl && echo "no log file"             # → both fallback/no-key, one notice, exit=0, no log file
```

**X8 — verify.js check 8 (D-019 decision layer)** (constants: `DECIDE='scripts/decide.js'`, `DECIDE_TEST='scripts/decide.test.js'`, `REMINDER` = N's REMINDER, `DECIDE_CONSUMERS=['skills/soch-cycle/SKILL.md','skills/soch-fleet/SKILL.md']`, `TASK_ROUTING={steps:'score',ambiguity:'score',blast_radius:'score',retry_cost:'score',security:'noul',debug:'noul'}`; comment `// D-019 — decision layer`):
- 8a pin: `/const MODEL = '([^']+)';/` matches exactly once, and its value matches `/^jev-\d+\.\d+\.\d+$/`. decide.js contains neither `jev-latest` nor `jev-preview`. docs/decisions.md contains the MODEL value.
- 8b zero-dep: every `require('x')` in DECIDE and DECIDE_TEST is in `require('module').builtinModules` (after stripping `node:`). package.json has no non-empty `dependencies`, `devDependencies` or `optionalDependencies`.
- 8c key: `process.env.TYPESAFE_API_KEY` occurs exactly once in DECIDE.
- 8d reminder: DECIDE contains REMINDER verbatim.
- 8e sets: every `decisions/*.json` at the top level parses; `set` === the stem; `decision` matches `/^D-\d{3}$/`; `policy.mode` ∈ {live, shadow}; 0 < `min_confidence` < 1; `confidence_margin` ≥ 0.03; each question type ∈ {score, noul, choice} with non-empty instructions; a score has 2-10 criteria; a choice has ≥2 criteria keys. task-routing: question ids and types equal TASK_ROUTING exactly; the four Scores have exactly 3 levels; `cutoffs` deep-equals [3, 7.5]; `range_floor`, `band_margin` and `noul_threshold` are numbers.
- 8f consumers: cycle contains `Jev first pass (D-019)`, `decide.js" --status` and `right above the context gauge line`; fleet contains `Jev first pass (D-019)`. Both cite `D-019`. No other file under agents/ or skills/ contains `decide.js` (scope fence; 16b extends DECIDE_CONSUMERS).
- 8g distribution: bin/install.js contains `soch-decide`; package.json `files` includes `scripts/decide.js` and `decisions`.
- 8h log: if docs/decision-log.jsonl exists, every non-empty line parses and has `ts`, `set`, `mode`, `model_requested` and `status`. Lines with `http_status` 200 have non-null `model`, `request_id` and `usage`.
- 8i behavior: `spawnSync(process.execPath, [DECIDE_TEST], {cwd: ROOT, encoding: 'utf8', timeout: 120000})` must exit 0. Otherwise the finding is `scripts/decide.test.js: <last non-empty output line>`.
- PASS line: `PASS — agents, skills, bilingual docs, manifests, D-018 routing, variant body sync, D-020 portfolio wiring, and the D-019 decision layer all conform.`
- Negative tests, one at a time with restore-from-copy:
  - (a) MODEL → `'jev-latest'` → 8a names decide.js.
  - (b) delete `debug` from task-routing.json → 8e.
  - (c) change one word of REMINDER in decide.js → 8d + 8i.
  - (d) add `require('undici')` to decide.js → 8b.
  - (e) **planted keyless regression**: neutralize decide.js's no-key early return so it would attempt the request → 8i fails via TC-1 (hit count / status).
  - (f) add the word `decide.js` to skills/soch-debug/SKILL.md → 8f scope fence.

**SG — shadow gate** (orchestrating context, between wave 1 and wave 2, reading 16a-T1's shadow_report; statistics over the 12 past tasks, anchors checked separately). **Proceed** with `policy.mode: "live"` iff all of these hold:
1. band agreement ≥ 9/12;
2. downgrades (Jev band below the agent band) ≤ 1;
3. `max_jitter_confidence` ≤ 0.03;
4. A-low lands lite and A-high lands deep.

T3 then sets `band_margin = max(0.20, max_jitter_total rounded up to 0.05)`. **Otherwise checkpoint the maintainer (`decision`)** with the report and three options: (i) live anyway; (ii) ship with `policy.mode: "shadow"` (every verdict logs as `shadow`, the session always decides, calibration continues); (iii) adjust thresholds (he names the values). T3 applies his choice to the policy and records it in D-019. The agents' scores are the incumbent, not ground truth; the gate protects against silently changing who verifies what.

**D — D-019 entry** (heading `## D-019 — Jev decision layer: typed, logged first-pass judgments for task routing; pinned, optional, never a hook (<date>)`):
- **Decision:** soch gains an optional decision layer on TypeSafe's Jev System One model, which returns typed Score/Noul/Choice answers with probabilities and confidence. `scripts/decide.js` is zero-dependency Node ≥ 18 and pins `MODEL = 'jev-1.13.0'`, never an alias. It evaluates question sets from `decisions/<set>.json` (questions + `policy`).
  - **First set, `task-routing`:** the four D-011 rubric signals as 3-level Scores plus `security` and `debug` Nouls. One request per task, over a redacted English summary.
  - **Policy:** a signal is firm at confidence ≥ min_confidence + 0.03 (the measured ±0.03 noise); a loose signal contributes the range of its levels with probability ≥ 0.10. The verdict is `decided` only when that range, widened by band_margin, stays inside one D-018 band. Otherwise it is `low-confidence`, and the opus session scores exactly as before. Nouls raise one-line advisory suggestions only (soch-security-auditor, /soch-debug), never automatic (D-018 posture).
  - **Consumers:** soch-cycle step 2 and soch-fleet consult it once per run, from the orchestrating context, before the scores are written to state.md. A `decided` verdict is the score; the session may raise its band with a reason, never lower it. Any other verdict leaves today's scoring untouched.
  - **No key:** today's behavior, plus ONE bilingual reminder line per consulting command, printed right above the context gauge line. Nothing is logged and no request is sent.
  - **Failures with a key:** network error, 400 "Unknown model" (retired pin — with a notice), any other 4xx, 5xx and malformed responses → today's behavior + a log line. 401 → the same + a key-rejected notice. 429/529 → up to 2 retries honoring retry-after, then fallback. Returned model ≠ MODEL → warning + the low-confidence path.
  - **Log:** every request is logged to the project's `docs/decision-log.jsonl` (committed, APPEND-only): returned model, request_id (header `x-typesafe-request-id`), usage, the summary as sent, the answers, the verdict and the policy snapshot.
  - **Egress:** only a redacted English summary leaves the machine — ≤ 600 ASCII chars, no names, paths, file names, URLs, identifiers, credentials, data values or quotes. For Spanish projects it doubles as the translation. decide.js refuses summaries that trip its guard. Setting `TYPESAFE_API_KEY` is the opt-in.
  - **Distribution:** the installer ships the layer to `<config>/soch-decide/`.
  - **Upgrade:** `decide.js <set> --shadow --model <new> --replay docs/decision-log.jsonl` compares a candidate against the pin on logged states; MODEL and the thresholds then change together in ONE new decision entry.
  - **Go-live** (filled by 16a-T3): policy.mode `<live|shadow>`, min_confidence `<v>`, band_margin `<v>`, noul_threshold `<v>`. Shadow run `<date>`: band agreement `<k>/12`, downgrades `<d>`, mean |Δtotal| `<m>`, decided share `<s>`, jitter `<j>`, anchors A-low `<t>` / A-high `<t>`; request ids in docs/decision-log.jsonl. `<SG outcome: passed | the maintainer chose (i)/(ii)/(iii)>`.
- **Reason:** D-018 left the difficulty score as a single judgment by the session, with cut-offs that anticipate continuous scores. Jev adds a second, independent opinion that is typed, calibrated, cheap (~800 input tokens per task at $0.042/Mtok) and fast, and that can say "I'm not sure". Because every verdict is logged, the thresholds can be calibrated rather than asserted.
  - **Why pin:** aliases move on deploy. /v1/models lists only aliases, yet versioned ids are accepted, and unknown ids return 400 with no silent fallback (live-tested 2026-09-30).
  - **Why a script:** skills invoke it at decision time, so it is not a hook and nothing runs on session events (D-013).
  - **Why optional:** a key is an account with a third party; without one, soch must behave exactly as before (the maintainer, 2026-09-30).
  - **Jaggedness applied** (jev-1.13 page, reviewed 2026-09-17): arithmetic in code (#2); one task per request with a small state (#5); literal, concrete levels (#1 — ambiguity level 0 reworded after a live probe split a typo fix at confidence 0.26); "yes" means yes in both Nouls (#7); no threshold carried between Noul and Score (#8); English only (the models page: English is best).
- **Alternatives:**
  - a hook (rejected — D-013);
  - `jev-latest` (rejected — answers shift under tuned thresholds);
  - the TypeSafe SDK (rejected — a dependency for one POST);
  - a single Choice "which tier" question (rejected — the four-signal composite keeps the D-011 rubric and allows per-signal calibration);
  - gating on every signal's confidence (rejected after the probe — band robustness is what routing needs);
  - sending plan text (rejected — client data, and #5);
  - letting the session lower a confident verdict (rejected — Jev's measured bias is already downward, and a lower band picks a weaker verifier);
  - logging keyless runs (rejected — a keyless project must see nothing but the reminder);
  - all five question sets in one release (split — clarity-gate and verify-escalation in 16b, handoff-triage and curate-score in 16c).
- **Extends:** D-018 (it becomes the score's first source; bands and cut-offs are unchanged); D-013 (a script, not a hook; verify.js runs the behavioral suite in CI); D-007 (single writer — only the orchestrating context calls decide.js); D-005 (the log is APPEND-only); D-003 (the reminder is one bilingual line).

**CL — CHANGELOG `## [0.16.0] — <date>`:** lead line: "The decision-layer release (D-019), part 1 of 3: Jev (TypeSafe System One) gives task routing a typed, logged first opinion — optional, pinned, never a hook."
- **Added:** `scripts/decide.js` (MODEL pinned `jev-1.13.0`; `--status`; batch verdicts; shadow/replay for upgrades; fallbacks; redaction guard; append-only `docs/decision-log.jsonl`); `decisions/task-routing.json` + `decisions/calibration/` fixtures; `scripts/decide.test.js` (mock-server suite, run by verify.js).
- **Changed:**
  - soch-cycle and soch-fleet: "Jev first pass (D-019)" — decided verdicts become the score (raise-only override), anything else leaves today's scoring, one notice line per command;
  - bin/install.js: ships `soch-decide/`, which uninstall removes;
  - scripts/verify.js: check 8;
  - package.json: `files`;
  - README.
- **Decision:** D-019.
- **Without a key / Sin clave:** `Every command works as before; the only difference is one reminder line at the end of /soch-cycle and /soch-fleet. / Todo funciona como antes; la única diferencia es una línea de recordatorio al final de /soch-cycle y /soch-fleet.`
- **Not included:** clarity-gate, verify-escalation (16b, v0.16.1); handoff-triage, curate-score (16c, v0.16.2).

**RM — README (both sections, same meaning):**
- **What you get:** one new bullet after the routing bullet. **Jev decision layer (D-019, optional):** with `TYPESAFE_API_KEY` set, `/soch-cycle` and `/soch-fleet` ask TypeSafe's Jev model (pinned `jev-1.13.0`) for a typed first-pass difficulty score per task, from a redacted English summary. Confident verdicts route the task; uncertain ones leave scoring to the session. Every request is logged to `docs/decision-log.jsonl` for threshold calibration. Without a key everything works as before, plus one reminder line.
- **Español:** **Capa de decisión Jev (D-019, opcional)**, with the same content.
- **Install:** after the archify paragraph add "The installer also places the decision layer (`soch-decide/`: decide.js + question sets) next to the skills; it stays inert without `TYPESAFE_API_KEY`."
- **Instalación:** "El instalador también deja la capa de decisión (`soch-decide/`: decide.js + conjuntos de preguntas) junto a las skills; sin `TYPESAFE_API_KEY` queda inerte."

**RS — roadmap/state update for the split** (scribe, at the Document stage of 16a; also valid to apply right after this plan is accepted):
- roadmap M2 row EN: replace `v0.16.0 TypeSafe decision layer` with `v0.16.0 TypeSafe decision layer, split in three: 16a Jev core + task routing (v0.16.0), 16b clarity-gate + verify-escalation (v0.16.1), 16c handoff-triage + curate-score + first threshold review (v0.16.2)`.
- roadmap M2 row ES: `v0.16.0 capa de decisión TypeSafe, dividida en tres: 16a núcleo Jev + ruteo de tareas (v0.16.0), 16b compuerta de claridad + escalamiento de verificación (v0.16.1), 16c triaje de handoffs + puntaje de curate + primera revisión de umbrales (v0.16.2)`.
- state.md Current focus (OVERWRITE): `v0.16.0 planned as 16a/16b/16c (docs/planning.md); 16a ready for /soch-cycle — wave 1 16a-T1 → 6 (2/1/2/1) soch-executor ∥ 16a-T2 → 2 (1/0/1/0) soch-executor-lite; gate SG; wave 2 16a-T3 → 5 (2/1/1/1) soch-executor; verifier soch-code-verifier (sonnet/high); soch-security-auditor on decide.js recommended (opt-in). OQ-1..OQ-8 open, non-blocking, recommended readings planned (OQ-2 amends the lock: keyless runs log nothing).`
- state.md Next action item C (OVERWRITE): `C. Run /soch-cycle for 16a (docs/planning.md). Needs TYPESAFE_API_KEY in the executor's env for 16a-T1's shadow run; SG may checkpoint the maintainer before wave 2. Then 16b, 16c (one-line goals in planning.md). Operational (the maintainer): ask TypeSafe for their deprecation policy / end-of-life for jev-1.13.0.`

### Tasks, scores, waves

| Task | Scope | Score (s/a/b/r) | D-018 executor | Files | Wave |
|---|---|---|---|---|---|
| 16a-T1 | engine, set Q, fixtures, 23-case mock suite, live shadow run | 6 (2/1/2/1) | soch-executor (opus/medium) | 5 | 1 |
| 16a-T2 | paragraphs J + J-fleet (additive) | 2 (1/0/1/0) | soch-executor-lite (sonnet/medium) | 2 | 1 |
| — | SG shadow gate (orchestrating context; may checkpoint the maintainer) | — | — | — | between |
| 16a-T3 | installer, package/plugin 0.16.0, verify.js check 8 + 6 negative tests, PK, SG → policy, D-019, CHANGELOG, README | 5 (2/1/1/1) | soch-executor (opus/medium) | 8 | 2 |

Shared-file assignment: `decisions/task-routing.json` is created by T1 (wave 1) and edited by T3 (wave 2, SG outcome only). The waves are serialized, so there is no conflict. The docs/ split: T1 owns `docs/decision-log.jsonl` and T3 owns `docs/decisions.md`; neither touches state.md or roadmap.md. Phase verifier: max score 6 → soch-code-verifier (sonnet/high). It verifies T-1..T-13, re-runs `node scripts/decide.test.js`, PK and at least negative tests (c) and (e), and reads 16a-T1's shadow report against D-019's filled numbers. Orchestrating-context notes: write the wave-1 `task → score` lines into state.md once and tell both executors not to touch it. 16a-T1 needs `TYPESAFE_API_KEY` in its environment. Recommend `soch-security-auditor` on `scripts/decide.js` (key handling, third-party egress, the endpoint override) — this is opt-in per D-018.

### Locked decisions traced

- **D-019 (this phase):** every task.
- **TypeSafe lock bullet (state.md, 2026-09-30):**
  - not a hook, zero-dep, `MODEL='jev-1.13.0'` → T1, X8a/8b;
  - question sets in `decisions/` → T1 (task-routing), 16b/16c (the other four);
  - low confidence → session → P + J;
  - log with model/request_id/usage → L, X8h;
  - mismatch → warning + low-confidence → F, TC-8;
  - 400/4xx/no network/no key → fallback → F, TC-9/10/14/1 (401/429 per OQ-3; keyless logging per OQ-2);
  - ±0.03 → confidence_margin, SG(3);
  - upgrade → `--shadow --model --replay`, D-019;
  - redacted English summary → J rules + G;
  - doubles as translation → J, D-019;
  - read jaggedness first → done, applied in Q/D-019.
- **the maintainer 2026-09-30 no-key requirement:** T-3, TC-1, PK, J/J-fleet placement, X8 (e).
- **Shadow-run idea:** FX + SG.
- **D-018:** bands/cut-offs unchanged; the score's first source; state.md line format; security-auditor and debug stay opt-in (OQ-6).
- **D-013:** script, not hook; verify.js extended, CI unchanged.
- **D-007:** single writer (J-fleet).
- **D-005:** APPEND-only log.
- **D-003 / docs/language.md:** the bilingual REMINDER and notices; README EN+ES; this plan bilingual; history untranslated.
- **D-015 / S-004:** gate and gauge sections untouched (T-8).
- **D-017:** untouched.
- **D-020:** untouched in 16a (handoff-triage is 16c).

### Out of scope (with reason)

- **clarity-gate, verify-escalation, handoff-triage, curate-score question sets:** 16b/16c. Each needs its own consumer wiring, and they would not fit in 16a's three tasks.
- **soch-orchestrator rule 7 consulting Jev:** the agent is not on the cycle/fleet path, which runs in the main context. It lands in 16b with the failure ladder, so the agent's routing and escalation change together.
- **Plugin-install path for decide.js:** the same pre-existing limitation as gauge.js (skills reference `$HOME/.claude/...`). It degrades silently.
- **A per-project egress switch:** OQ-8.
- **Threshold tuning beyond SG:** 16c's first calibration review, with real log data, as a decision entry.
- **S-004 as a verify.js check:** still a filed suggestion. T-8 guards the sections by grep instead.
- **docs/state.md, docs/roadmap.md, learnings:** scribe at the Document stage (RS). **verify.yml, marketplace.json:** no change needed.

### Riskiest assumption

That Jev's bands agree well enough with the agents' bands to go live. The planning probe already shows a downward bias (14a-T3: Jev 3.12 vs agent 5; 14c-T2: 1.29 vs 2). A "decided" verdict that lands one band low routes the task to a weaker executor AND a weaker verifier, which is the failure D-018 was built to prevent. Three things bound it: the band-robust policy (loose signals widen the interval, so borderline tasks defer), the raise-only override, and gate SG (≤1 downgrade on 12 tasks, or the maintainer decides, including the shadow-only option).

---

## Español

**Objetivo:** v0.16.0, la capa de decisión TypeSafe (D-019), dividida en 16a/16b/16c; aquí se planifica completo 16a. 16a agrega a soch una capa de decisión opcional, fijada a `jev-1.13.0` y sin dependencias (`scripts/decide.js` + `decisions/task-routing.json`). Con ella, `/soch-cycle` y `/soch-fleet` obtienen un primer puntaje de dificultad tipado y registrado por tarea, a partir de un resumen en inglés redactado. Los veredictos robustos a la banda rutean la tarea; todo lo demás deja el puntaje de hoy intacto. Cada solicitud queda en `docs/decision-log.jsonl` para calibrar umbrales. Sin `TYPESAFE_API_KEY`, todo comando soch funciona exactamente como hoy más UNA línea de recordatorio bilingüe por comando que consulta. El instalador distribuye la capa, verify.js la protege (incluida una suite con servidor simulado que prueba el camino sin clave), y la versión pasa a 0.16.0.

**División:**
- **16a** (0.16.0): núcleo Jev + ruteo de tareas.
- **16b** (0.16.1): compuerta de claridad + escalamiento de verificación. También agrega la frase de Jev a la regla 7 del orquestador.
- **16c** (0.16.2): triaje de handoffs + puntaje de curate + primera revisión de umbrales. Debe decidir dónde sale el recordatorio en el ritual, que corre al abrir sesión y no dentro de un comando.

**Corrida en sombra:** sí va en 16a. Compara a Jev con los puntajes de los agentes en las 12 tareas de v0.14.0/v0.15.0 (#8–#10 son 15-T1..T3), más dos anclas. Es la única evidencia para los umbrales de salida a producción, usa el mismo camino `--shadow` que exige el procedimiento de actualización, y la sonda de planificación ya muestra un sesgo hacia abajo.

**Tareas:**
- **Ola 1, en paralelo:**
  - 16a-T1 (6, soch-executor): motor, conjunto de preguntas, fixtures, suite de 23 casos y la corrida en sombra en vivo.
  - 16a-T2 (2, soch-executor-lite): párrafos J y J-fleet, solo adiciones.
- **Compuerta SG:** si el acuerdo de banda es menor a 9/12, hay más de una bajada, el jitter supera 0.03 o las anclas fallan → checkpoint con el mantenedor: en vivo / solo sombra / ajustar umbrales.
- **Ola 2:** 16a-T3 (5, soch-executor): instalador, versión 0.16.0, chequeo 8 de verify.js con seis pruebas negativas (incluida la regresión sin clave plantada), la corrida plantada sin clave en la copia instalada, D-019, CHANGELOG y README EN+ES.
- **Verificación:** soch-code-verifier (sonnet/high). Se recomienda soch-security-auditor sobre decide.js (opcional, D-018).

**Recordatorio sin clave:** una sola línea bilingüe, una vez por comando que llegó a consultar a Jev, en el resumen de cierre justo encima de la línea del medidor de contexto. Nunca por tarea ni a mitad de la corrida, y sin crear archivos (OQ-2).

**Preguntas abiertas (no bloqueantes; se planifica con la lectura recomendada):**
- OQ-1: distribución vía `<config>/soch-decide/`.
- OQ-2: sin clave no se registra nada. Enmienda el lock; confirmar.
- OQ-3: 401 con aviso; 429/529 con reintentos.
- OQ-4: la sesión solo puede subir la banda.
- OQ-5: política de robustez de banda.
- OQ-6: los Nouls solo sugieren.
- OQ-7: una versión por subfase.
- OQ-8: sin interruptor por proyecto.

**Supuesto más riesgoso:** que las bandas de Jev coincidan con las de los agentes. La sonda muestra que Jev puntúa más bajo, y una banda más baja elige un verificador más débil. Lo acotan la política de robustez, la sobrescritura solo hacia arriba y la compuerta SG.
