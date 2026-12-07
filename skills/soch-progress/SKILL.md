---
name: soch-progress
description: Show where the project stands - milestone progress, recent work, current position - and route to the exact next command. Use for "where are we", "what's the status", "check progress", "what's next", "continue where we left off". ES - dónde vamos, en qué quedamos, cómo va el proyecto, estado del proyecto, qué sigue, retomar el trabajo.
---

# soch-progress

Situational awareness before touching anything: where the project stands, what just happened, and the ONE next action. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

soch's intended session profile is opus-tier (fable passes too): the session context itself runs this skill's gates, difficulty scoring, and routing, and the D-018 routing table assumes that judgment runs on at least opus. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Opus/fable sessions pass silently — the gate costs nothing on the intended profile.

## Sources of truth (in this order)

`docs/state.md` (position), `docs/roadmap.md` (milestones), `docs/planning.md` (active plan), `git log --oneline -15` (what actually happened). The project's CLAUDE.md is config, NOT a progress source — it may be stale. If `docs/state.md` doesn't exist, stop and route to `/soch-kickoff`.

## Portfolio (D-020) — only if `docs/portfolio.md` exists

- **Portfolio.** If `docs/portfolio.md` exists here, first report per project (Current focus, Next action, uncommitted count, last commit) and open handoffs by destination with the evidence each needs to advance, then this repo's own status. Read-only; report ledger/state conflicts, never fix them.

How, cheaply:
- Per registry row: read only the `## Current focus` and `## Next action` sections of its Live state file — never the whole file. A Live state file without those headings is reported as `non-soch state — see <file>`. Git: `git -C <Path> status --short` (count the lines) and `git -C <Path> log -1 --oneline`; if `git -C <Path> rev-parse --show-toplevel` is this repo, say `shares this repo`. Uncommitted changes in a child flag a possibly open parallel session.
- Open handoffs: the rows of `docs/handoffs.md` whose State is not `closed`, grouped by destination, each with the evidence its next state needs (the ledger's header table) and who provides it. No ledger → skip this part silently. **Jev handoff triage (D-022):** with Jev on, the Jev guide's `## Handoff triage (D-022)` flags and orders these rows.
- End the block with one line: which repo to open the next session in, and why.
- No `docs/portfolio.md` → this section does nothing; the rest of this skill is unchanged.

## Report (keep it to one screen)

```
## Portfolio                                   ← only if docs/portfolio.md exists; this repo's report follows
- {code}: {Current focus, one line} → {Next action, one line} · git: {n} uncommitted, {last commit}
- Open → {destination}: H-{nnn} {type} "{topic}" {state} — needs {evidence} from {who}{ · needs action (jev)}{ · reads as <kind> (jev)}
- Next session in: {repo} — {why}

# {project} — M{n}: {milestone name}
Progress: {done}/{total} phases  {▓▓▓░░ bar}

## Recent
- {last 2-3 Done entries from state.md, cross-checked against git log}

## Position
{Current focus from state.md}

## Next
→ {the exact command: /soch-cycle, /soch-kickoff, /soch-close, or the concrete next_action}

## Suggestions (deferred)                       ← only if docs/suggestions.md has `new` entries
- S-{n}: {title} — {one-line sketch}           ← max 2, oldest first
  (pick up with /soch-forge when there's slack — not part of Next)
```

## Cross-check before routing (cheap integrity pass)

1. **State vs git:** does `state.md`'s last Done entry appear in `git log`? Uncommitted changes in the working tree while state says "phase done"? Flag it.
2. **Roadmap vs state:** does roadmap's "in progress" milestone match state's Current focus? Flag mismatches.
3. **Stale next action:** if Next action references a file/phase that no longer exists, flag it.

Flags don't block the report — list them under `## Integrity` and offer to fix via soch-scribe. If ≥2 flags, recommend running `/soch-close` checks before continuing work.
Portfolio discrepancies (a ledger row that contradicts a project's state, e.g. a `received` row whose destination already names a task id for it) are listed here marked "(portfolio — reported only)" and are never offered for fixing: the owning project's session advances the row via soch-scribe.

## Routing rules

- Next action names a phase → `/soch-cycle`
- No milestone in progress, roadmap has pending → propose starting the next milestone (update roadmap, then `/soch-cycle`)
- Last phase of a milestone verified but the milestone not yet marked done, and `docs/architecture/M<n>.planned.architecture.json` exists with no `M<n>.delta.receipt.json` beside it → add ONE advisory line (D-017): *"M<n> has a planned architecture and no drift check yet — I suggest running `soch-architect` (verify) before closing it."* / *"M<n> tiene arquitectura planeada y aún sin chequeo de desvío — sugiero correr `soch-architect` (verify) antes de cerrarlo."* Then route as usual; the user decides.
- All milestones done → `/soch-close` (its retro runs at a milestone close), then propose the next milestone with the user
- Mid-flight work detected (uncommitted diff, plan without verifier PASS) → finish the gate first: resume `/soch-cycle` at the verify step
- User gave freeform intent with the invocation → match it to the closest soch skill/agent, confirm the match in one line, then hand off. Never do the work inside this skill.

## Jev decision layer (D-019, D-022)

Optional: with Jev off, nothing here changes and nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet). The first time a step needs Jev, and at most once per run, run this exact command, verbatim, from the project root; the global copy is the only copy ever run:

```sh
node -e 'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}'
```

Empty output or a script error → Jev is off, silently. Otherwise run `node "<printed path>" --status`; `"enabled": false` → off, silently; `"enabled": true` → on: read the Jev guide, the printed path with its trailing `scripts/decide.js` replaced by `decisions/jev.md` (no such file → off, silently), and follow the Jev guide's `## Rules for every call` and the section the step names. Print the first non-null `notice` from a call ONCE at the end of your report, right above the context gauge line when there is one — never more than one notice line per run.

With Jev on, list the decisions taken without asking that are still pending (the Jev guide's `## Decisions (D-027)`, step 4, `--pending`), each id with its summary; if the user reverses one, log it as that step says.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
