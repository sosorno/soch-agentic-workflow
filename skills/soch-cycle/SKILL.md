---
name: soch-cycle
description: Run one plan-act-verify-document cycle on the current milestone phase using the soch agents. Use when the user says "run the next phase", "work the plan", "continue the milestone", "execute the cycle". ES - correr la siguiente fase, trabajar el plan, continuar el hito, ejecutar el ciclo, avanzar el proyecto.
---

# soch-cycle

One milestone phase, end to end: plan → act → verify → document. Fresh context per stage — state travels through files, not the conversation. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

This skill's gates, scoring and routing run in the session itself and assume an opus-tier model (fable passes too). Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed it in THIS session, stop and ask via AskUserQuestion: continue on it, or switch — the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; opus and fable pass silently.

## Preconditions

Read `docs/state.md` and `docs/roadmap.md`. If they don't exist, stop and point the user to `/soch-kickoff`. The phase to run is `state.md`'s Next action unless the user names one.

## Jev decision layer (D-019)

Optional: with Jev off, every step runs exactly as written. Once per invocation, before step 1 (or before scoring when the planner is skipped), run this exact command, verbatim, from the project root; the global copy is the only copy ever run (an in-tree install or config would run repo code with the key in env):

```sh
node -e 'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}'
```

Empty output → no global copy: Jev is off, silently. Otherwise run `node "<printed path>" --status`. A script error → off, silently; `"enabled": false` → off, and keep its `notice` only if this invocation reaches step 2; `"enabled": true` → on: read the Jev guide, the printed path with its trailing `scripts/decide.js` replaced by `decisions/jev.md` (no such file → off, silently), and follow the Jev guide's `## Rules for every call` and the section each step names. Print the first non-null `notice` kept or returned ONCE in the closing summary, right above the context gauge line.

## The loop

1. **Plan.** Spawn `soch-planner` with: the phase goal, `docs/project.md`, `docs/decisions.md`, and (if present) `docs/codebase-map.md` and `docs/ui-contract.md`. In an unfamiliar or fresh repo, spawn `soch-mapper` first.
   **Clarity gate (before everything):** attempt a goal-backward sketch of the phase from its entry + decisions.md. Run `/soch-clarify` (interactive, main context) instead of planning if ANY of these fail: you can't derive 2-3 user-observable truths without guessing; ≥2 materially different scope interpretations exist; a hostile verifier reading only the phase text wouldn't know what to check; the phase rests on a load-bearing choice (data model, UX flow, integration) that decisions.md doesn't cover. A sharp phase skips this gate silently — it costs nothing when the phase is already plan-ready. The planner may also bounce a phase back here; two bounces on the same phase → checkpoint the user directly (Jev on: the Jev guide's `## Decisions (D-027)` first).
   **Jev clarity consult (D-021):** with Jev on, run the Jev guide's `## Clarity consult (D-021)` before planning.
   **Architecture suggestion (D-017, advisory — never automatic):** if the clarity sketch surfaces a load-bearing structural choice, or `docs/architecture/M<n>.planned.architecture.json` exists and this phase's deliverable crosses one of its boundaries (new service/worker, new external integration, a seam between two components), say in ONE line: *"This phase touches the seam between X and Y — I suggest reviewing it against the planned architecture before we plan."* / *"Esta fase toca la costura entre X y Y — sugiero revisarla contra la arquitectura planeada antes de planificar."* Yes → spawn `soch-architect` (`align` for the seam, or `plan` if no baseline exists yet) and hand its output to the planner alongside `decisions.md`. No → note `architect declined for M<n>` in state.md's Done and stay silent for the rest of the milestone. Single-module phases and UI-only phases never trigger this — the anti-signals in `soch-architect` apply.
   **UI gate:** before the planner, judge whether the phase delivers anything a user sees — screens, pages, components, forms, dashboards. Keywords are hints, not the test: judge by the deliverable, not the wording. If it does and `docs/ui-contract.md` is missing or lacks a section for this phase, spawn `soch-ui-researcher` first (if it returns `needs-answers`, ask its questions in ONE AskUserQuestion round and re-spawn it with the answers); the contract then feeds the planner at the same rank as `decisions.md`. Skipping the gate on a frontend phase requires the user's explicit say-so, noted in state.md.
   The plan lands in `docs/planning.md` with goal-backward `must_haves` and 2-3 bounded tasks.
2. **Act — in waves.** Compute waves from the plan's per-task `files_modified`: tasks whose file sets are disjoint form a wave and run as PARALLEL fresh executor spawns (single message, multiple Agent calls); tasks that overlap any file serialize into the next wave. **Effort routing (D-018):** score each task 0–2 on each of the 4 signals — steps, ambiguity, blast radius, retry cost (total 0–8). The planner's per-task `difficulty` is the input; you may override it when the plan under- or over-rates a task, and the final value is what counts. Route by band table B: each task's band gives the model and effort of its `soch-executor`; the phase's highest band gives those of its `soch-code-verifier`.

   | Task score (0–8, four 0–2 signals: steps · ambiguity · blast radius · retry cost) | Band | soch-executor | soch-code-verifier |
   |---|---|---|---|
   | < 3 | lite | sonnet/medium | sonnet/medium |
   | 3 – 7.5 | standard | opus/medium | sonnet/high |
   | > 7.5 | deep | opus/high | fable/high |

   **Per call (D-026):** one `soch-executor` and one `soch-code-verifier` serve every band. On every Agent call that spawns either, set `model` and `effort` explicitly to the band's values — the tool applies `effort` only when you set it. On a Claude Code without an `effort` argument (before 2.1.292), omit `effort` and keep `model`: the agent then runs at its frontmatter effort, the standard band's.

   You may route a task above its score's band, never below, with a one-line reason (for example security or irreversibility): write it on the task's line as `T3 → 6 (2/1/2/1) band deep: <reason>`. The score stays as measured.

   **Jev first pass (D-019):** with Jev on, run the Jev guide's `## First pass: task routing (D-019)` before scoring.

   **Project profile (D-023):** if `.soch/profile.json` exists, read it before scoring. Its `routing.cutoffs` replace 3 and 7.5 in this table (a Jev `total` is re-banded with them); each `routing.bands.<band>.<executor|verifier>` value replaces that cell's model or effort, and the call passes the replaced value (D-026); its `language` (`en` or `es`) fixes the reply language instead of detecting it. The other agents' model and effort overrides are already written into their installed files — never pass those per call.

   A phase's verifier band = its highest task band, raised bands included. BEFORE spawning the wave, set `docs/state.md`'s Next action to this wave and write one `task → score (s/a/b/r)` line per task (e.g. `T2 → 4 (1/1/1/1)`) into its Current focus — Verify runs in a fresh context and reads the scores from there, so executors never write shared docs (D-030). Each executor gets only: its task, done-when criteria, relevant decisions, its file list, and — for frontend tasks — its phase's `ui-contract.md` sections. When in doubt about overlap (shared config, generated files, lockfiles), serialize — a lost minute beats a silent conflict. **Commits (D-030):** an executor alone in the tree commits its own task. In a wave of two or more, add the line `Parallel wave: siblings share this tree` to each prompt; when all have returned, commit each finished task yourself (`git add -- <its files>`, message with the task ID) before the next wave and before Verify; a blocked task's files stay uncommitted, and no later task touches them, until it is resolved. A changed file no task lists → find out whose it is before committing it. Executors apply deviation rules autonomously and STOP on Rule 4 (architectural change) — surface those to the user immediately; two Rule-4 stops from one wave get presented together, since they may interact. With Jev on, a `decision` checkpoint first goes through the Jev guide's `## Decisions (D-027)`.
3. **Verify — the gate.** Spawn `soch-code-verifier` with the verifier cell of the phase's highest band in table B, `model` and `effort` set on the call — read the scores and any raised band from state.md, never re-derive them. A verifier below the band the score prescribes rubber-stamps, so a report whose first line (`Verifier model: …`) names another model tier than the cell's is void: re-spawn with the cell's model. Give it the plan's `must_haves` — plus `docs/ui-contract.md` for frontend phases, so UI must-haves verify against the contract's declared values, not taste. It did not do the work; it tries to disprove it up the four-level ladder (exists → substantive → wired → data flows).
   - **FAIL:** re-delegate the blockers to a fresh executor with the verifier's evidence (a repeat failure on the same task moves it one band up — lite → standard → deep — for its executor and the re-verification: the same agents with the next band's model and effort). Two consecutive FAILs on the same blocker → stop and checkpoint the user with both reports (Jev on: the Jev guide's `## Decisions (D-027)` first).
   **Jev escalation consult (D-021):** with Jev on, run the Jev guide's `## Escalation consult (D-021)` before acting on a FAIL.
   - **PASS:** proceed. If the phase touched login, permissions, payments, personal data, uploads, webhooks or a persistent agent, the closing summary adds one line: the user can ask for a `soch-security-auditor` review of that diff. Suggest it once; never spawn it yourself (D-018).
4. **Document.** Spawn `soch-scribe`: mark the phase in `roadmap.md`, append Done entries and set the next concrete action in `state.md`, log any Rule-1/2/3 deviations and unrelated issues from the executors' reports worth remembering into `learnings.md`.

## Rules

- **Verification is not skippable**, even for "trivial" phases — the executor's own report never closes a phase.
- **UI feedback never edits the contract directly (D-012).** When the user's review of a frontend phase produces visual or copy corrections, route them as an amendment: one `AM-NNN` entry appended to `docs/ui-amendments.md` plus same-act consolidation of the new values into `docs/ui-contract.md` (marked `(AM-NNN)`) — `soch-scribe` for value swaps, `soch-ui-researcher` for `## System` or structural changes (tell it what the user approved; `needs-answers` as at the UI gate) — then re-delegate the implementation to a fresh executor against the consolidated contract. The contract stays current-truth-only; history lives in the log.
- One phase per invocation. If the plan reveals the phase is too big (>3 tasks), have the planner split it and update `roadmap.md` before executing anything.
- Surface the verifier's evidence (not the executor's claims) in your closing summary, plus the exact next command.
- Orchestration overhead is real: if the phase is a single bounded task in a known codebase, you may run executor + verifier only, skipping the planner — the single task is still scored (step 2) and its `task → score (s/a/b/r)` line written to state.md, which picks both bands; note the shortcut in state.md.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. On an error or `(gauge unavailable …)`, print nothing.
