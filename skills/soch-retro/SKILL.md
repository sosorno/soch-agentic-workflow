---
name: soch-retro
description: Close a task or session by comparing outcome vs goal, extracting lessons into learnings.md, and proposing concrete improvements to CLAUDE.md, skills, or agents. Use at session close - "run the retro", "close this session", "what did we learn", "wrap up". ES - hacer la retro, cerrar la sesión, qué aprendimos, cerrar el día, retrospectiva.
---

# soch-retro

The learning loop: the repo improves project over project, or it's just scaffolding. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

soch's intended session profile is opus-tier (fable passes too): the session context itself runs this skill's gates, difficulty scoring, and routing, and the D-018 routing table assumes that judgment runs on at least opus. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT opus- or fable-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Opus/fable sessions pass silently — the gate costs nothing on the intended profile.

## Flow

1. **Outcome vs goal.** Read `docs/state.md`, `docs/planning.md`, and the session's actual results (git log since session start, verifier reports). State plainly: goal achieved, partially achieved (what's missing), or missed (why). Use the verifier's evidence, never optimism.
   **Milestone-closing retro (D-017, advisory):** if this retro closes a milestone that has `docs/architecture/M<n>.planned.architecture.json`, then — when `M<n>.delta.receipt.json` exists, read its drift list into the outcome (unexplained drift is a lesson candidate: pattern → rule → the planner or clarify contract that let it through); when it does not exist, offer once: *"M<n> was planned with an architecture; want the as-built comparison before we close?"* / *"M<n> se planeó con arquitectura; ¿hacemos la comparación contra lo construido antes de cerrar?"* Yes → spawn `soch-architect` in `verify` mode and fold its result here. No → note the decline and move on.

2. **Extract lessons — pattern, not anecdote.** For each friction point or success worth keeping, write: **pattern → rule → affected skill/agent**. A lesson that doesn't imply a rule change isn't a lesson, it's a war story — leave it out. Candidates:
   - An agent repeatedly needed the same missing context → its delegation contract is wrong.
   - A verification level kept failing → the planner's must_haves or the executor's discipline needs the rule.
   - The user corrected the same behavior twice → that's a CLAUDE.md rule.

3. **Write.** APPEND lessons to `docs/learnings.md` (dated, in the session's language). Update `docs/state.md` for the next session: Done appended, Current focus + concrete Next action overwritten (spawn soch-scribe for this if the session is long).

3b. **Suggest — deferred, never a demand.** For friction seen twice or a clear opportunity, APPEND an entry to `docs/suggestions.md` (S-NNN: status `new`, type, trigger with evidence refs, one-paragraph sketch). These are deferred by design — `/soch-progress` will surface them as fragments and `/soch-forge` consumes them when there's slack; do NOT start building them now. If an entry already meets the core promotion criteria (simple + universal + real value on workflow/cost/quality/context-awareness), offer `/soch-harvest`.

4. **Propose system changes — as diffs, for approval.** For each lesson whose rule belongs in the system: show a concrete diff to `CLAUDE.md`, a SKILL.md, or an agent definition. NEVER apply without the user's OK. On approval: apply, bump the version in `CHANGELOG.md` (patch for wording, minor for behavior), and log the change.

5. **Track maturity.** Count accepted retro-driven improvements in CHANGELOG history. At 5 or more, remind the user the system is ready to freeze a stable v1.0 (roadmap M4).

## Rules

- A retro with zero lessons is valid — say so; don't invent filler.
- Session state must be resumable by a fresh context from files alone before you close: the retro is not done until state.md passes that test.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
