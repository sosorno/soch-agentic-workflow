---
name: soch-debug
description: Systematic debugging with a persistent session file, hypothesis falsification, and a mandatory reasoning gate before any fix. Use for "debug this", "there's a bug in X", "why is this failing", "investigate this error". ES - depurar esto, hay un bug en, por qué falla, investigar el error, encontrar la causa.
---

# soch-debug

Scientific-method debugging that survives context resets: the session file is the brain, the conversation is scratch paper. Detect the user's language (English or Spanish) and reply in it.

## Model gate (D-015) — before anything else

soch assumes a fable-tier session: agents that omit `model` (planner, orchestrator, code-verifier) INHERIT the session model, so a weaker session model silently downgrades exactly the agents that must be strongest. Check the session model (you know your own identity; deterministic check: `node "$HOME/.claude/skills/soch-context/gauge.js" --model`). If it is NOT fable- or opus-tier AND the user has not already confirmed the model earlier in THIS session, stop and ask via AskUserQuestion: continue on the current model, or switch — switching means the user runs `/model`, then re-invokes this command. ONE confirmation covers the whole session; never re-ask. Fable/opus sessions pass silently — the gate costs nothing on the intended profile.

## Session file: `docs/debug/<slug>.md`

Create it BEFORE investigating. Section write disciplines (violating them corrupts resumption):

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

Update the file BEFORE each action, not after. A fresh context resumes from `next_action` alone.

## Inquiry first (before touching code)

1. **The reporter's diagnosis is a hypothesis, not a fact.** If the bug came with a theory ("it's the cache"), design the test that would FALSIFY it first. Reporters are right about symptoms and often wrong about causes.
2. **Read the symptom's exact shape.** Off-by-one, wrong sign, empty vs null, always-vs-sometimes — the precise shape eliminates whole hypothesis families for free.
3. **Generalize scope.** One reported case ≠ one affected case. Ask: what population shares the code path? Check at least one sibling case before declaring scope.
4. Ask the user (domain oracle) only what the code cannot tell you — expected behavior, when it last worked, what changed.
5. **Structural hypotheses get a picture offer (D-017, advisory).** When the surviving hypothesis is about ordering, timing, ownership, or a boundary (race, double write, wrong caller, stale cache across services), say in ONE line: *"This smells like a sequence problem — a sequence diagram of the failing path would let us falsify it faster. Want one?"* / *"Esto huele a un problema de secuencia — un diagrama de secuencia del camino que falla nos deja falsarlo más rápido. ¿Lo hago?"* Yes → spawn `soch-architect` in `align` mode with the session file's Symptoms + Current focus; link the rendered path from the session file's Evidence. No → continue; don't offer again in this session.

## The reasoning gate (mandatory before ANY fix)

Write into the session file, all five concretely filled:

```yaml
hypothesis:            # the root cause, one sentence
confirming_evidence:   # observations ONLY this hypothesis explains
falsification_test:    # what you ran that would have disproved it — and didn't
fix_rationale:         # why this fix addresses cause, not symptom
blind_spots:           # what could still prove this wrong
```

Can't fill all five → you don't have a root cause → back to investigation. No exceptions, including "obvious" one-liners.

## Fix and validate

- Small fix: apply directly. Bounded-but-larger fix: hand to `soch-executor` with the session file as context.
- Validate against ground truth: the ORIGINAL repro from Symptoms must pass, plus one sibling case from your scope check. For core-value/financial bugs, show the user the validation output before committing.
- 3 failed fix attempts → stop, update the session file honestly, present the strongest surviving hypotheses.

## Resolve

Set `status: resolved`. APPEND one line to `docs/learnings.md`: symptom shape → root cause → the rule that would have prevented it. Future debug sessions read learnings.md first — that's the knowledge loop.

## Context gauge

End the closing summary with the context bar: run soch-context's `gauge.js` (global: `node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"`; project: `.claude/skills/...`) and print its line verbatim. On `warning`/`critical`, add the one-line recommendation from `skills/soch-context` in the user's language. Script errors or `(gauge unavailable …)` → skip this footer silently.
