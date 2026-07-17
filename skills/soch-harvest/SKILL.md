---
name: soch-harvest
description: Distill a proven project-local improvement into a candidate issue on the core soch repo, scored against the promotion criteria. Use for "harvest this suggestion", "propose this for the core repo", "this skill should be in soch itself". ES - cosechar esta sugerencia, proponer esto para el repo central, esto debería estar en soch, subir esta mejora al núcleo.
---

# soch-harvest

Carries proven project-local value home to the core repo — automatically shaped, scored, and filed as a GitHub issue for internal evaluation by `/soch-curate`. Detect the user's language (English or Spanish) and reply in it.

## What qualifies (the promotion criteria — score honestly before filing)

A candidate must be **simple AND universal** (works in any project, any stack, no project-specific assumptions), and add real value on at least one axis:

1. **Workflow** — removes steps or friction from the daily loop
2. **Cost** — reduces tokens/model-tier spend for the same outcome
3. **Quality** — catches more defects or produces better output
4. **Context awareness** — improves what a fresh context can know or resume

Self-veto before filing: Does the harness or model already do this? Does it complicate the core more than the value it adds? Is it really universal, or does it smell like this project? A harvest that shouldn't be filed, isn't — say why instead.

## Sources

- `docs/suggestions.md` entries (status `new`/`iterating`) that meet the criteria
- Project-local forged artifacts (`.claude/skills/`, `.claude/agents/`) that proved themselves in use
- A lesson in `docs/learnings.md` whose rule is universal

## Filing

```bash
gh issue create --repo sosorno/soch-agentic-workflow --label candidate --title "[candidate] <name>" --body-file <tmp>
```

Structured body (this shape is soch-curate's input — keep it):

```
## Proposal          — what it is, smallest useful version
## Source evidence   — project, dates, learnings/suggestions refs, how often the need occurred
## Criteria scoring  — simple? universal? + the value axes it moves, each with one line of justification
## Draft             — the artifact itself (SKILL.md/agent body/rule diff) if it exists locally
## Risks             — what could make this wrong for core
```

If `gh` is unavailable or unauthenticated: write the body to `docs/harvest-outbox/<slug>.md` and tell the user to file it later — never lose the candidate.

## After filing

Mark the source suggestion `harvested` with the issue URL. One-line APPEND to `docs/learnings.md`. Filing is NOT acceptance — `/soch-curate` evaluates in the core repo; the candidate may come back with iteration requests.
