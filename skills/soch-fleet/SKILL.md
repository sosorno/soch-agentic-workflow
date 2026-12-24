---
name: soch-fleet
description: Run multiple independent milestone phases as parallel plan-act-verify cycles under one orchestrator, with an integration gate at the end. Use for "run the whole milestone", "parallelize these phases", "fleet the remaining work". ES - correr todo el hito, paralelizar las fases, ejecutar varias fases a la vez, lanzar la flota.
---

# soch-fleet

One orchestrator, N parallel cycles — a whole milestone instead of one phase. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

This skill's gates, scoring and routing run in the session itself and assume an opus-tier model (fable passes too). Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed it in THIS session, stop and ask via AskUserQuestion: continue on it, or switch — the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; opus and fable pass silently.

## When NOT to fleet

Fewer than 2 genuinely independent phases → this is `/soch-cycle` with extra cost (~15x tokens buys nothing without independent threads). Check first; say so and route there.

## Routing (D-018)

Every phase routes exactly like `/soch-cycle` step 2/3 — band table B, its per-call rule, band raises and the project profile `.soch/profile.json` (`routing.cutoffs`, `routing.bands`) included — from that phase's own plan (`docs/plans/phase-<n>.md` per-task `difficulty`): each task's band sets the model and effort of its `soch-executor` (executor <3 sonnet/medium · 3–7.5 opus/medium · >7.5 opus/high), the phase's highest band sets those of its `soch-code-verifier` (verifier <3 sonnet/medium · 3–7.5 sonnet/high · >7.5 fable/high; a profile value replaces any of these, deep and integration verifiers included), and on every such Agent call you set `model` and `effort` explicitly to the band's values (D-026). The `task → score (s/a/b/r)` lines are recorded in the phase's report — and in `docs/state.md` Current focus from this orchestrating context before fan-out — so each fresh Verify context reads them instead of re-deriving. The integration verifier runs at the band of the milestone's highest phase score. A verifier below the band the score prescribes rubber-stamps.

With Jev on (`## Jev decision layer (D-019)`), the Jev guide's `## First pass: task routing (D-019)` runs from this orchestrating context before fan-out, and every per-phase FAIL and the integration FAIL go through the Jev guide's `## Escalation consult (D-021)`.

## Jev decision layer (D-019)

Optional: with Jev off, every step runs exactly as written. Once per fleet run, from this orchestrating context before step 1, run this exact command, verbatim, from the project root; the global copy is the only copy ever run (an in-tree install or config would run repo code with the key in env):

```sh
node -e 'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}'
```

Empty output → no global copy: Jev is off, silently. Otherwise run `node "<printed path>" --status`. A script error → off, silently; `"enabled": false` → off, and keep its `notice`; `"enabled": true` → on: read the Jev guide, the printed path with its trailing `scripts/decide.js` replaced by `decisions/jev.md` (no such file → off, silently), and follow the Jev guide's `## Rules for every call` and the section each step names. Print the first non-null `notice` kept or returned ONCE in the fleet's closing report, right above the context gauge line — at most one notice line for the whole fleet.

## The run

1. **Gates first, serially.** *Clarity:* sketch each candidate phase goal-backward; any phase failing the plan-readiness tests (see soch-cycle's clarity gate) gets `/soch-clarify` with the user BEFORE fan-out — clarify is interactive and writes shared docs (`decisions.md`), so per the single-scribe rule it never runs inside a cycle. With Jev on, run the Jev guide's `## Clarity consult (D-021)` here, one item per candidate phase. *UI:* if any candidate phase is frontend (judge by deliverable — screens, pages, components) and `docs/ui-contract.md` doesn't cover it, run ONE `soch-ui-researcher` covering all such phases before fan-out (`needs-answers` → one AskUserQuestion round, then re-spawn it with the answers). The contract is a shared doc: per the single-scribe rule, nothing inside a cycle may write it. Same for `docs/ui-amendments.md` (D-012): UI feedback consolidation — AM entry + in-place contract update — runs in the orchestrating context between waves, never inside a cycle.
2. **Plan all candidates in parallel.** One `soch-planner` per pending phase, spawned in a single message — planners are read-only, N of them cannot conflict. Each plan lands in `docs/plans/phase-<n>.md` with per-task `files_modified`.
3. **Compute independence — deterministic, not judged.** Phase A ∥ Phase B iff (a) roadmap declares no dependency between them AND (b) the union of their `files_modified` sets is disjoint. Overlap or dependency → later wave. Present the schedule (wave 1: phases X,Y; wave 2: phase Z) before executing.
4. **Fan out cycles, isolated.** Per phase in the wave: executors routed per task by band table B (wave logic from soch-cycle applies within each) then that phase's own `soch-code-verifier` at the band of its highest task score — with `docs/ui-contract.md` for frontend phases. Executors and the phase's verifier run with worktree isolation (`isolation: "worktree"`) so even a wrong footprint declaration can't corrupt a sibling cycle; merge only after that phase's verifier passes. A phase stopped after two consecutive FAILs on one blocker: the Jev guide's `## Decisions (D-027)` first (Jev on).
   **Base commit (D-030):** Claude Code starts those worktrees from the remote's default branch, not from your HEAD, and without uncommitted work — a later wave would not see an earlier one. Commit pending work before each fan-out, then put the start point in every prompt. The start point is the phase's newest commits — each one that no other contains, failed work included when the task fixes it — or your current HEAD while the phase has none; add your HEAD too if you committed since the phase started (a UI amendment). *Executor:* `Base: fleet/p<n>-<task>-<try> <commit> …`; every re-spawn takes the next `<try>`, because the old branch still exists. It commits in its own worktree, so `Parallel wave` does not apply here. *Verifier:* `First run git switch --detach <commit>, then, only if there are others, git merge --no-edit <the others>; this worktree is disposable; any failure is a BLOCKER`. After PASS, merge the phase's newest commits into your branch, and read HEAD again for the next wave. If Claude Code refuses to create a worktree, do not work around it: run the phases one at a time as `/soch-cycle` does.
5. **Rule-4 escalation.** Cycles never checkpoint the user directly. Architectural stops route to YOU (the orchestrating context); collect simultaneous Rule-4s, check whether they interact, and present ONE coherent decision. With Jev on, a Rule-4 decision that does not touch a locked decision goes through the Jev guide's `## Decisions (D-027)` before you present it.
6. **Integration gate.** After all cycles merge, spawn one final `soch-code-verifier` at the band of the milestone's highest phase score with the milestone's cross-phase must-haves: do the phases work TOGETHER — an E2E flow that crosses the seams, contracts between the pieces honored. Per-cycle verifiers cannot see this by construction. FAIL here → fix task to a fresh executor in your own tree (no worktree, no `Base:`), re-verify integration only.
   **Drift suggestion (D-017, advisory):** when the integration verdict is PASS and `docs/architecture/M<n>.planned.architecture.json` exists, say in ONE line: *"Before marking M<n> done, I suggest comparing as-built vs planned architecture — unexplained drift goes to retro."* / *"Antes de marcar M<n> como hecho, sugiero comparar la arquitectura construida contra la planeada — el desvío sin explicación va a la retro."* Yes → spawn `soch-architect` in `verify` mode; its drift list goes into the scribe's fold (intentional items: confirm the cited D-entry; unexplained items: a `learnings.md` line and, if they break a must-have, a fix task before close). No baseline → stay silent.
7. **Single scribe, last.** Parallel cycles NEVER write `docs/state.md`, `roadmap.md`, or `learnings.md` — each returns a structured report (phase, commits, verifier verdict + evidence, deviations, unrelated issues, deferred items). Exactly one `soch-scribe` folds all reports into the shared docs at the end. This rule is absolute: shared-state corruption poisons every future session.

## Reporting

Close with: schedule as executed, per-phase verifier verdicts (their evidence, not executor claims), integration verdict, total deviations, and the exact next command. If Claude Code's Workflow tool is available and the user has opted in (ultracode), you may use it as the pipelining harness for steps 1-6 — it removes barriers between phases; the contract above stays identical.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. On an error or `(gauge unavailable …)`, print nothing.
