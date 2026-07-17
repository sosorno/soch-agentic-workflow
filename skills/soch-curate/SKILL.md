---
name: soch-curate
description: Internal evaluation system for candidate issues on the core soch repo - score, verdict, and queue accepted candidates, keeping the core minimal. Use in the core repo for "curate the candidates", "review the candidate issues", "triage proposals". ES - curar los candidatos, revisar las propuestas, evaluar los issues candidatos, triaje de mejoras.
---

# soch-curate

The gate that keeps the core simple while letting it evolve. Runs IN the core soch-agentic-workflow repo, against issues labeled `candidate` (filed by `/soch-harvest` from working projects, or by contributors). Detect the user's language (English or Spanish) and reply in it.

**Stance: the core says no by default.** Every accepted candidate is permanent surface area every future user pays for. The candidate must prove itself against the rubric; you are not here to be nice to it.

## The run

1. `gh issue list --label candidate --state open` — present the queue, oldest first.
2. Per candidate, score against the rubric (each 0-2, with one line of evidence from the issue body — no evidence, no points):
   - **Simplicity** — smallest useful version; no new runtime, no config sprawl
   - **Universality** — works in any project/stack; zero source-project smell
   - **Value axes** — workflow / cost / quality / context-awareness (score the strongest axis claimed)
   - **Veto check** — harness/model already does it? duplicates an existing soch piece? weakens a core contract (verification ladder, write disciplines, single-scribe)? Any veto → REJECT regardless of score.
3. Verdicts:
   - **ACCEPT** (no vetoes, strong scores) — comment the scoring, label `accepted`. Implementation goes through the normal loop: a `/soch-cycle` phase in the core repo, version bump, CHANGELOG credit to the source project.
   - **ITERATE** (promising, unproven) — comment exactly what's missing (usually: evidence from a second context, or a simpler version), label `iterating`, leave open. Auto-escalate to full review when new evidence lands.
   - **REJECT** (veto or weak) — close with the reason, kindly and specifically. A documented rejection is a contribution too: it teaches what core-worthy means.
4. Close-out: summary table (candidate | score | verdict), and APPEND notable rubric precedents to the core repo's `docs/learnings.md` — the rubric itself learns.

## Rules

- **You recommend; the maintainer decides.** ACCEPT verdicts are presented as a checkpoint with your scored recommendation — never merged autonomously.
- Scoring evidence comes from the issue body and, when the draft is included, from reading the draft critically — not from sympathy with the idea.
- If the queue is empty, say so and stop. Never lower the bar to have something to accept.
