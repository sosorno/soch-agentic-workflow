---
name: soch-close
description: Session close-out checklist - verify state accuracy, capture deferred scope, track operational steps, update learnings before leaving. Use before ending work - "close the session", "I'm done for today", "wrap up before I leave", "safe to exit?". ES - cerrar la sesión, terminar por hoy, ya me voy, dejar todo listo antes de salir, checklist de cierre.
---

# soch-close

Preventive close-out: run 7 checks BEFORE the user leaves so the next session (fresh context) loses nothing. This prevents bad state; `/soch-progress`'s integrity pass detects it after the fact. Detect the user's language (English or Spanish) and reply in it.

If `docs/state.md` doesn't exist, say there's nothing to close and stop.

## Model gate (D-015) — before anything else

soch's intended session profile is opus-tier (fable passes too): the session context itself runs this skill's gates, difficulty scoring, and routing, and the D-018 routing table assumes that judgment runs on at least opus. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Opus/fable sessions pass silently — the gate costs nothing on the intended profile.

## The 7 checks

Present each as `✓` (pass) or `⚠` (found + what you did about it). Fix what's fixable immediately — don't just report.

1. **State accuracy.** Based on what happened in THIS conversation (plans run, commits made, bugs found, decisions taken): are `Current focus` and `Next action` in `docs/state.md` still true? If stale, rewrite them now (OVERWRITE discipline; Next action must be concrete). Append this session's completed work to `Done`.

2. **Mid-flight work.** Signs: uncommitted changes (`git status --short`), a plan in `docs/planning.md` without a verifier PASS, a task started but not committed. If mid-flight: capture the exact stopping point in state.md (file, what works, what doesn't, the resume command) — a fresh context must resume without re-discovering.

3. **Deferred scope.** Scan the conversation for "later", "out of scope for now", "we'll handle that", acknowledged-but-unfixed bugs, discussed-but-unplanned features — and their Spanish equivalents ("después", "por ahora no", "pendiente"). Each one must land in `docs/roadmap.md` (as a milestone/phase) or state.md's Done section as an explicit deferral. Uncaptured deferred scope is how projects silently lose requirements.

4. **Operational steps.** Scan for human-world steps discussed but not done: scripts to run, keys to configure, dashboards to set up, deploys, manual tests. Each becomes a line in state.md under Next action (or a dated entry in roadmap if bigger). These evaporate hardest across sessions.
   *Architecture baseline (D-017, part of this check):* if `docs/architecture/M<n>.planned.architecture.json` exists and this session added or removed a service, worker, external integration, or transport, the baseline is stale. Report it as one `⚠` line and offer `soch-architect` (`plan` to re-baseline, or leave it and let the milestone-close `verify` surface it as drift); the user chooses — never re-author it silently.

5. **Learnings & suggestion fragments.** Did the user correct you? Did a pattern fail or succeed notably? If yes, offer to run `/soch-retro` (full treatment: lessons + proposed system diffs). If the session was routine, a one-line APPEND to `docs/learnings.md` or nothing at all — don't invent filler. Separately: if the session surfaced a half-formed improvement idea (a tool wished for, a friction noticed once), APPEND it as a small fragment to `docs/suggestions.md` (status `new`) — capturing costs one line now; rediscovering it costs a session later.

6. **Roadmap truthfulness.** Do roadmap status columns match reality (git log, verifier reports)? Fix stale statuses now via the scribe discipline (status columns are OVERWRITE).

7. **Cross-project handoffs (D-020).** Only when `docs/handoffs.md` exists in this repo or an ancestor directory; otherwise `✓ n/a`. Did any task this session have an effect outside this repo (data, contracts, credentials, or configuration another project reads) without a cross-project handoff emitted? For each one: emit it now (fill soch-kickoff's `templates/handoff.md`; soch-scribe assigns the id from the ledger and appends the row) — or, if the user declines, record the gap in `state.md` Next action. With the Jev decision layer on, also run `## Jev handoff triage (D-022)` below for the incoming rows.

## Jev handoff triage (D-022)

Optional, part of check 7: with Jev off, check 7 is unchanged. Eligible: the ledger rows whose destination is this repo's code (from its CLAUDE.md ritual, or the `./` row of `docs/portfolio.md`) and whose State is `emitted` or `received`.

<!-- D-022 handoff-triage:start -->
Only when this run's Jev `--status` said `"enabled": true` (see `## Jev decision layer (D-019, D-022)`); otherwise nothing here runs. For each eligible row, oldest first and at most 20, read sections 1 and 4 of its handoff file and write one redacted English summary: what the file asks the receiving project to do, or what the sending project has already changed and whether the receiving project reads or relies on it, or what future change or ongoing risk it warns about; whether anything is asked, and by when; and whether the receiving project has already acted. Never state the row's declared type. Summary rules: one line, at most 600 plain-ASCII characters, in English (for a Spanish project it doubles as the translation); never names of projects, clients, companies or people, file names, paths, URLs, identifiers, credentials, data values, code or quoted text. A row whose file you cannot read gets no item. Write `{"tasks":[{"id":"H-012","summary":"...","ref":{"kind":"request"}}]}` with the Write tool to a temp file in your scratchpad — `ref.kind` is the row's Type (`request`, `diff` or `notice`), logged next to Jev's reading and never sent — and run `node "<printed path>" handoff-triage --in "<that file>"` once for all items. Use a result only when its `firm` is non-null: `firm.needs_action` true means Jev reads the handoff as needing action from its destination; a `firm.kind` that differs from the row's Type means Jev reads it as another type; a null value means Jev was unsure. Jev only flags and orders: it never hides a row, never advances a handoff's state and never writes the ledger (D-020).
<!-- D-022 handoff-triage:end -->

For a row whose `firm.needs_action` is true and whose id does not appear in state.md's Next action, mark check 7 `⚠` and add one Next action line: `H-NNN needs action (jev): <what it asks, one line>`. A differing `firm.kind` → one `⚠` line, reported only. Receiving the handoff still needs its own evidence (D-020).

## Verdict

```
### Session Close-Out: CLEAN | FIXED (n issues resolved) | n OPEN ITEM(S)
```

- **CLEAN** — all 7 pass; safe to exit, context fully recoverable.
- **FIXED** — issues found and resolved during this checklist; list each fix in one line. Safe to exit.
- **OPEN ITEMS** — things only the human can resolve; list each with why. The user leaves accepting that risk, explicitly.

## Jev decision layer (D-019, D-022)

Optional: with Jev off, nothing here changes and nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet). Run this only when a step of this skill needs Jev, and at most once per run: locate the script by running this exact command, verbatim, from the project root — the global copy is the only copy ever run:

```sh
node -e 'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}'
```

Empty output or a script error → Jev is off, silently. Otherwise run `node "<printed path>" --status`; `"enabled": false` → Jev is off, silently. Every Jev call passes its JSON with `--in <file>`, written with the Write tool; a summary never reaches the shell. With `"enabled": true`, a non-null `notice` from any call is printed ONCE at the end of your report (the keyless reminder from `--status` is never printed here), right above the context gauge line when there is one — never more than one notice line per run.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
