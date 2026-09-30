---
name: soch-debug
description: Systematic debugging with a persistent session file, hypothesis falsification, and a mandatory reasoning gate before any fix - the skill routes the investigation to the soch-debugger agent and owns the user and the shared docs. Use for "debug this", "there's a bug in X", "why is this failing", "investigate this error". ES - depurar esto, hay un bug en, por qué falla, investigar el error, encontrar la causa.
---

# soch-debug

Scientific-method debugging that survives context resets: the session file is the brain, the conversation is scratch paper. This skill runs in the main context as a **router** (protocol C): it owns the user, the shared docs (`docs/learnings.md`), and every routing decision; `soch-debugger` (fable/high, fresh context) owns the investigation and the session file. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

soch's intended session profile is opus-tier (fable passes too): the session context itself runs this skill's gates, difficulty scoring, and routing, and the D-018 routing table assumes that judgment runs on at least opus. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Opus/fable sessions pass silently — the gate costs nothing on the intended profile.

## Session file: `docs/debug/<slug>.md`

Create it BEFORE investigating (or resume it if it exists). Section write disciplines (violating them corrupts resumption):

```
---
status: investigating | fix-proposed | resolved     # OVERWRITE
next_action: <concrete: "add logging at api.ts:47"> # OVERWRITE — never "continue investigating"
---
## Symptoms          # IMMUTABLE — what was reported, verbatim, plus exact repro
## Eliminated        # APPEND-only — hypotheses ruled out, with the evidence that killed each
## Evidence          # APPEND-only — dated observations: command → output
## Current focus     # OVERWRITE before every action — active hypothesis + the test in flight
```

Update the file BEFORE each action, not after. A fresh context resumes from `next_action` alone. This block is the contract both sides follow: the skill writes Symptoms (verbatim, once) and appends oracle answers to Evidence; `soch-debugger` owns every other write. The frontmatter `status` never leaves the three values above — `needs-oracle` and `blocked` exist only in the debugger's returned report (the file stays `investigating` and `next_action` names what is pending).

## Flow (protocol C)

1. **Gate** (above).
2. **Session file.** Read `docs/learnings.md` for past symptom → cause → rule matches. New bug → create `docs/debug/<slug>.md` with Symptoms verbatim (what was reported + exact repro), `status: investigating`, a concrete `next_action`. Existing file → resume it; never rewrite Symptoms.
3. **Spawn `soch-debugger`** with the session-file path and the user's language (plus, on a re-spawn, what changed: oracle answers appended, executor finished a bounded fix, or a diagram path). Do not investigate or edit code in the main context — the debugger does.
4. **Switch on the debugger's RETURNED report `status`** — never on the session file's frontmatter, which cannot carry `needs-oracle` or `blocked`:
   - **`needs-oracle`** — ask the listed questions (≤3) in ONE AskUserQuestion round; APPEND the answers, dated, to Evidence; re-spawn the debugger. At most one oracle round per spawn — the user is the domain oracle, not the investigator. Each question is a `decision` checkpoint: run `## Checkpoint triage (D-021)` for it (one item per question, one call after the answers).
   - **`fix-proposed` + `fix_size: small`** — the debugger already applied and validated it. Show the validation output (original repro + sibling case + module tests). Core-value/financial bugs: the user sees that output before you commit.
   - **`fix-proposed` + `fix_size: bounded`** — score the fix as a task per D-018 (four 0–2 signals: steps · ambiguity · blast radius · retry cost) and spawn the matching executor with the session file as context: `<3 soch-executor-lite` · `3–7.5 soch-executor` · `>7.5 soch-executor-deep`. Pass the debugger's exact change and validation commands. When it returns, re-spawn `soch-debugger` to validate against the original repro + one sibling case; route its new report through this switch.
   - **`blocked`** — three fix attempts are spent. Present the surviving hypotheses (each with its best evidence and what would falsify it) and stop; the user decides the next move.
   - **`resolved`** — the skill APPENDS the debugger's one-line lesson to `docs/learnings.md` (see Resolve). The debugger never writes shared docs.
   - **`investigating`** — the debugger's context ended mid-investigation; re-spawn it on the same file.
5. **Resume rule:** if this skill is re-invoked without a debugger report in context (lost context, new session), re-spawn `soch-debugger` on the existing session file and let it re-report — its `next_action` disambiguates what is pending.

## Structural hypotheses — the D-017 offer (advisory)

When the debugger's report carries `structural_hypothesis: true` (ordering, timing, ownership, or a boundary: race, double write, wrong caller, stale cache across services), say in ONE line: *"This smells like a sequence problem — a sequence diagram of the failing path would let us falsify it faster. Want one?"* / *"Esto huele a un problema de secuencia — un diagrama de secuencia del camino que falla nos deja falsarlo más rápido. ¿Lo hago?"* Yes → spawn `soch-architect` in `align` mode with the session file's Symptoms + Current focus, then re-spawn `soch-debugger` with the rendered diagram path (it links it from Evidence). No → continue; don't offer again in this session.

## The reasoning gate (enforced by the debugger, checked by the skill)

Before ANY fix the debugger writes all five fields, concretely filled, into the session file:

```yaml
hypothesis:            # the root cause, one sentence
confirming_evidence:   # observations ONLY this hypothesis explains
falsification_test:    # what you ran that would have disproved it — and didn't
fix_rationale:         # why this fix addresses cause, not symptom
blind_spots:           # what could still prove this wrong
```

A `fix-proposed` report whose session file lacks a filled gate is not a root cause — re-spawn the debugger to go back to investigation. No exceptions, including "obvious" one-liners.

## Resolve

On a `resolved` report: confirm the file says `status: resolved`, then APPEND one line to `docs/learnings.md`: symptom shape → root cause → the rule that would have prevented it (the debugger's lesson line). Future debug sessions read learnings.md first — that's the knowledge loop. Commits are the skill's too: the debugger never commits.

## Jev decision layer (D-019, D-021)

Optional: with Jev off, nothing here changes and nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet). Once per run, locate the script by running this exact command, verbatim, from the project root — the global copy is the only copy ever run:

```sh
node -e 'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}'
```

Empty output or a script error → Jev is off, silently. Otherwise run `node "<printed path>" --status`; `"enabled": false` → Jev is off, silently. Every Jev call passes its JSON with `--in <file>`, written with the Write tool; a summary never reaches the shell. A non-null `notice` from any call is printed ONCE in your closing summary, right above the context gauge line when there is one — never more than one notice line per run.

## Checkpoint triage (D-021)

<!-- D-021 triage:start -->
Ships in shadow mode: the user is still asked every time, exactly as without Jev; Jev's verdict is only logged next to the user's actual answer, to calibrate a later go-live. Eligible: `decision` checkpoints only — a planner bounce that reaches the user, a Rule-4 stop that does not touch a locked decision, a debug oracle question, or a stop after two consecutive FAILs on the same blocker. `human-verify` and `human-action` checkpoints are never triaged, and neither are a checkpoint that a Jev verdict raised above the session's own floor, an interview (kickoff, clarify) or a curate verdict.

1. **Guardrail first, before any call.** If any option would push, publish, deploy, delete, or send a message outside this session; touches security, credentials or access; changes a locked decision in `docs/decisions.md`; or spends money not already approved — or if you cannot name one sensible, reversible default — ask the user as today and never send this checkpoint to decide.js.
2. **Summary before asking.** Only when this run's Jev `--status` said `"enabled": true`: write one redacted English summary of the checkpoint — the kind of fork, the options in general terms, the default you would take and why, how that default could be undone and at what cost, what each option affects (uncommitted local files, shared files, or anything outside the project), and whether choosing needs something only the user has (a preference, a priority, private knowledge), said explicitly either way. Summary rules: one line, at most 600 plain-ASCII characters, in English (for a Spanish project it doubles as the translation); never names of projects, clients, companies or people, file names, paths, URLs, identifiers, credentials, data values, code or quoted text. Write `{"tasks":[{"id":"C1","summary":"..."}]}` (ids match `[A-Za-z0-9_.-]{1,64}`) with the Write tool to a temp file in your scratchpad; never pipe or heredoc it through the shell.
3. **Ask exactly as without Jev.**
4. **Log the pair.** Only when step 2 wrote a summary (otherwise stop here, silently): after the answer, add `"actual"` to the item — `default` (the user took your stated default), `other` (another listed option) or `redirect` (new information or a different direction) — and run `node "<printed path>" checkpoint-triage --in "<that file>"`. That single call logs Jev's verdict and the user's actual answer as one pair in `docs/decision-log.jsonl`; `actual` is never sent to Jev.
5. **Never act on it.** In shadow mode the result's `verdict` and `action` are always `null`; a `guardrail` flag is logged for review. Proceed with the user's answer. Going live — proceeding on the stated default and listing every auto-resolved checkpoint in the closing summary (D-021) — takes a new decision entry that flips the set's `policy.mode` and amends this block.
<!-- D-021 triage:end -->

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
