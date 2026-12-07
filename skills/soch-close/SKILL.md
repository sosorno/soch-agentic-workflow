---
name: soch-close
description: Session close-out and retro - verify state accuracy, capture deferred scope, track operational steps, and when it is due compare outcome vs goal, extract lessons into learnings.md and propose concrete improvements to CLAUDE.md, skills or agents. Use before ending work or to look back on it - "close the session", "I'm done for today", "wrap up before I leave", "safe to exit?", "run the retro", "close this session", "what did we learn", "wrap up". ES - cerrar la sesión, terminar por hoy, ya me voy, dejar todo listo antes de salir, checklist de cierre, hacer la retro, qué aprendimos, cerrar el día, retrospectiva.
---

# soch-close

Preventive close-out: run 7 checks BEFORE the user leaves so the next session (fresh context) loses nothing, and, when it is due, the retro: the learning loop that makes the system better project over project. The checks prevent bad state; `/soch-progress`'s integrity pass detects it after the fact. Detect the user's language (English or Spanish) and reply in it.

If `docs/state.md` doesn't exist, say there's nothing to close and stop.

## Model gate (D-015) — before anything else

soch's intended session profile is opus-tier (fable passes too): the session context itself runs this skill's gates, difficulty scoring, and routing, and the D-018 routing table assumes that judgment runs on at least opus. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Opus/fable sessions pass silently — the gate costs nothing on the intended profile.

## When the retro runs

Run `## Retro` first, then the 7 checks, when the user asked for a retro ("run the retro", "what did we learn", "hacer la retro", "qué aprendimos") or this close ends a milestone (its last phase is verified). Otherwise run the 7 checks; check 5 may offer the retro. A routine close skips it.

## The 7 checks

Present each as `✓` (pass) or `⚠` (found + what you did about it). Fix what's fixable immediately — don't just report.

1. **State accuracy.** Based on what happened in THIS conversation (plans run, commits made, bugs found, decisions taken): are `Current focus` and `Next action` in `docs/state.md` still true? If stale, rewrite them now (OVERWRITE discipline; Next action must be concrete). Append this session's completed work to `Done`. In a long session, spawn soch-scribe for this.

2. **Mid-flight work.** Signs: uncommitted changes (`git status --short`), a plan in `docs/planning.md` without a verifier PASS, a task started but not committed. If mid-flight: capture the exact stopping point in state.md (file, what works, what doesn't, the resume command) — a fresh context must resume without re-discovering.

3. **Deferred scope.** Scan the conversation for "later", "out of scope for now", "we'll handle that", acknowledged-but-unfixed bugs, discussed-but-unplanned features — and their Spanish equivalents ("después", "por ahora no", "pendiente"). Each one must land in `docs/roadmap.md` (as a milestone/phase) or state.md's Done section as an explicit deferral. Uncaptured deferred scope is how projects silently lose requirements.

4. **Operational steps.** Scan for human-world steps discussed but not done: scripts to run, keys to configure, dashboards to set up, deploys, manual tests. Each becomes a line in state.md under Next action (or a dated entry in roadmap if bigger). These evaporate hardest across sessions.
   *Architecture baseline (D-017, part of this check):* if `docs/architecture/M<n>.planned.architecture.json` exists and this session added or removed a service, worker, external integration, or transport, the baseline is stale. Report it as one `⚠` line and offer `soch-architect` (`plan` to re-baseline, or leave it and let the milestone-close `verify` surface it as drift); the user chooses — never re-author it silently. If `## Retro` already offered soch-architect in this run, report the `⚠` line without a second offer (one suggestion per invocation).

5. **Learnings & suggestion fragments.** Did the user correct you? Did a pattern fail or succeed notably? If yes and `## Retro` has not run, offer it in one line and run it on yes. If the session was routine, a one-line APPEND to `docs/learnings.md` or nothing at all — don't invent filler. Separately: if the session surfaced a half-formed improvement idea (a tool wished for, a friction noticed once), APPEND it as a small fragment to `docs/suggestions.md` (status `new`) — capturing costs one line now; rediscovering it costs a session later.

6. **Roadmap truthfulness.** Do roadmap status columns match reality (git log, verifier reports)? Fix stale statuses now via the scribe discipline (status columns are OVERWRITE).

7. **Cross-project handoffs (D-020).** Only when `docs/handoffs.md` exists in this repo or an ancestor directory; otherwise `✓ n/a`. Did any task this session have an effect outside this repo (data, contracts, credentials, or configuration another project reads) without a cross-project handoff emitted? For each one: emit it now (fill soch-kickoff's `templates/handoff.md`; soch-scribe assigns the id from the ledger and appends the row) — or, if the user declines, record the gap in `state.md` Next action. **Jev handoff triage (D-022):** with Jev on, also run the Jev guide's `## Handoff triage (D-022)` for the incoming rows.

## Retro

1. **Outcome vs goal.** Read `docs/state.md`, `docs/planning.md`, and the session's actual results (git log since session start, verifier reports). State plainly: goal achieved, partially achieved (what's missing), or missed (why). Use the verifier's evidence, never optimism.
   **Milestone-closing retro (D-017, advisory):** if this retro closes a milestone that has `docs/architecture/M<n>.planned.architecture.json`, then — when `M<n>.delta.receipt.json` exists, read its drift list into the outcome (unexplained drift is a lesson candidate: pattern → rule → the planner or clarify contract that let it through); when it does not exist, offer once: *"M<n> was planned with an architecture; want the as-built comparison before we close?"* / *"M<n> se planeó con arquitectura; ¿hacemos la comparación contra lo construido antes de cerrar?"* Yes → spawn `soch-architect` in `verify` mode and fold its result here. No → note the decline and move on.

2. **Extract lessons — pattern, not anecdote.** For each friction point or success worth keeping, write: **pattern → rule → affected skill/agent**. A lesson that doesn't imply a rule change isn't a lesson, it's a war story — leave it out. Candidates:
   - An agent repeatedly needed the same missing context → its delegation contract is wrong.
   - A verification level kept failing → the planner's must_haves or the executor's discipline needs the rule.
   - The user corrected the same behavior twice → that's a CLAUDE.md rule.

3. **Write.** APPEND lessons to `docs/learnings.md` (dated, in the session's language). A retro with zero lessons is valid — say so; don't invent filler.

4. **Suggest — deferred, never a demand.** For friction seen twice or a clear opportunity, APPEND an entry to `docs/suggestions.md` (S-NNN: status `new`, type, trigger with evidence refs, one-paragraph sketch). These are deferred by design — `/soch-progress` will surface them as fragments and `/soch-forge` consumes them when there's slack; do NOT start building them now. If an entry already meets the core promotion criteria (simple + universal + real value on workflow/cost/quality/context-awareness), offer `/soch-harvest`.

5. **Propose system changes — as diffs, for approval.** For each lesson whose rule belongs in the system: show a concrete diff to `CLAUDE.md`, a SKILL.md, or an agent definition. NEVER apply without the user's OK. With Jev on and two to four competing proposals, rank them first with the Jev guide's `## Decisions (D-027)`; a diff still needs the user's OK. On approval: apply, bump the version in `CHANGELOG.md` (patch for wording, minor for behavior), and log the change.

## Verdict

```
### Session Close-Out: CLEAN | FIXED (n issues resolved) | n OPEN ITEM(S)
```

- **CLEAN** — all 7 pass; safe to exit, context fully recoverable.
- **FIXED** — issues found and resolved during this checklist; list each fix in one line. Safe to exit.
- **OPEN ITEMS** — things only the human can resolve; list each with why. The user leaves accepting that risk, explicitly.

When `## Retro` ran, add its outcome line and its lessons and proposals under the verdict, one line each.

## Jev decision layer (D-019, D-022, D-027)

Optional: with Jev off, nothing here changes and nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet). The first time a step needs Jev, and at most once per run, run this exact command, verbatim, from the project root; the global copy is the only copy ever run:

```sh
node -e 'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}'
```

Empty output or a script error → Jev is off, silently. Otherwise run `node "<printed path>" --status`; `"enabled": false` → off, silently; `"enabled": true` → on: read the Jev guide, the printed path with its trailing `scripts/decide.js` replaced by `decisions/jev.md` (no such file → off, silently), and follow the Jev guide's `## Rules for every call` and the section the step names. Print the first non-null `notice` from a call ONCE at the end of your report, right above the context gauge line when there is one — never more than one notice line per run.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
