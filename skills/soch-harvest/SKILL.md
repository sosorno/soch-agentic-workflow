---
name: soch-harvest
description: Distill a proven project-local improvement into a candidate issue on the core soch repo, scored against the promotion criteria. Use for "harvest this suggestion", "propose this for the core repo", "this skill should be in soch itself". ES - cosechar esta sugerencia, proponer esto para el repo central, esto debería estar en soch, subir esta mejora al núcleo.
---

# soch-harvest

Carries proven project-local value home to the core repo — automatically shaped, scored, redacted, and filed as a GitHub issue for evaluation with the `/soch-curate` rubric. **The core repo is public: a candidate issue is read by anyone.** Detect the user's language (English or Spanish) and reply in it.

## What qualifies (the promotion criteria — score honestly before filing)

A candidate must be **simple AND universal** (works in any project, any stack, no project-specific assumptions), and add real value on at least one axis:

1. **Workflow** — removes steps or friction from the daily loop
2. **Cost** — reduces tokens/model-tier spend for the same outcome
3. **Quality** — catches more defects or produces better output
4. **Context awareness** — improves what a fresh context can know or resume

Self-veto before filing: Does the harness or model already do this? Does it complicate the core more than the value it adds? Is it really universal, or does it smell like this project? A harvest that shouldn't be filed, isn't — say why instead.

## Sources

- `docs/suggestions.md` entries (status `new`/`iterating`) that meet the criteria
- Project-local forged artifacts (`.soch/skills.local/`, `.soch/agents.local/`) that proved themselves in use
- A lesson in `docs/learnings.md` whose rule is universal

## Redaction — mandatory, before anything leaves the machine (D-023)

1. **Deny-list.** `.soch/redact.txt` (project root) lists this project's client, company, project and people names, one per line. Missing → ask the user for them — never guess; write `# none` only if the user says there is nothing to protect.
2. **Draft.** With the Write tool, write a temp file: line 1 `# [candidate] <name>`, a blank line, the body (shape below).
3. **Rewrite title and body to generic placeholders:** names → `client-a`, `project-x`, `a teammate`; remove paths, URLs, hostnames, emails, ids, amounts and exact figures (say "dozens", "about a week"); keep dates, soch ids (D-012, S-004) and the lesson.
4. **Check:** `node "<path>/redact.js" <draft>` (`<path>` = `$HOME/.claude/skills/soch-harvest`, or `.claude/skills/soch-harvest` per project). Exit 1 → fix every reported line, run again. **File nothing until it prints `redact: clean`.** If the script cannot run, stop and tell the user — never file unchecked text.

## Filing

Only through the script, which files exactly what it checked — never call `gh issue create` yourself:

```bash
node "<path>/redact.js" <draft> --file
```

It prints the issue URL. Exit 3 = `gh` missing or failing: the checked draft is saved in `docs/harvest-outbox/`; tell the user to run the same command on it later.

Structured body (this shape is soch-curate's input — keep it):

```
## Proposal          — what it is, smallest useful version
## Source evidence   — kind of project (never its name), dates, how often the need occurred, what changed after
## Criteria scoring  — simple? universal? + the value axes it moves, each with one line of justification
## Draft             — the artifact itself (SKILL.md/agent body/rule diff) if it exists locally
## Risks             — what could make this wrong for core
```

## After filing

Mark the source suggestion `harvested` with the issue URL. One-line APPEND to `docs/learnings.md`. Filing is NOT acceptance — soch-steward evaluates it in the core repo against `docs/constitution.md` with the `/soch-curate` rubric (D-024); the candidate may come back with iteration requests. Only candidates filed by the core maintainer's account are acted on automatically; anyone else's go to the maintainer's queue.
