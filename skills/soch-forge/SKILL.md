---
name: soch-forge
description: Generate a new project-specific skill, agent, or workflow loop that follows soch conventions - bilingual triggers, declared model tier, built-in verification. Use when the user says "create a skill for X", "we need an agent that does Y", "forge a loop for Z", or when a need repeats across sessions. ES - crear una skill para, necesitamos un agente que, generar un ciclo de trabajo, forjar una herramienta nueva.
---

# soch-forge

The meta-skill: it generates skills, agents, and loops — it does not do the underlying work itself. Detect the user's language (English or Spanish) and reply in it.

## Sources

Besides direct requests, check `docs/suggestions.md` for `new`/`iterating` entries — the deferred backlog fed by retro/close is your work queue when the user has slack. When forging from an entry, iterate on its sketch with the user first if it's marked `iterating`, and set its status to `forged` when done.

## Before generating (the veto questions)

1. **Does the model or harness already do this?** Fable 5 plans, reviews, and writes docs natively; the harness has /code-review, plan mode, and the Workflow tool. If yes → tell the user, generate nothing. (This veto is the #1 lesson from the GSD audit — see `docs/learnings.md`.)
2. **Has the need occurred more than once?** One-off needs get done directly, not tooled.
3. **Skill, agent, or loop?** Skill = a repeatable procedure for the main context. Agent = work needing isolation, a different model tier, or restricted tools. Loop = a multi-stage sequence with verification gates (like soch-cycle).

## Generation contract

Read `docs/` and enough code to ground the new artifact in THIS project's domain. Then produce, following repo conventions exactly:

- **For a skill:** a folder under `.claude/skills/<name>/` with SKILL.md — frontmatter `name` + pushy bilingual `description` (EN and ES trigger phrases; test phrases a real user would type), body in English with detect-and-reply-in-user's-language.
- **For an agent:** `.claude/agents/<name>.md` — frontmatter `name`, bilingual `description`, minimal `tools`, declared `model` (+ `effort` if not default) with a one-line reason comment. Route by tier (D-018): orchestration/planning/research/execution → opus by difficulty band, debugging/security/top-band verification → fable, mechanical → sonnet/haiku, verification tiered sonnet→fable by band.
- **For a loop:** a skill whose body sequences existing agents with a verification gate. A loop with no gate is not a loop, it's a hope.

Every generated artifact MUST include a **verification section**: how to check it works (for skills: a trigger test in both languages + expected behavior; for agents: a sample delegation with expected output shape).

## After generating

1. Run the verification you defined; show the evidence.
2. Log to `docs/decisions.md` (what was created, why, model tier rationale) and `docs/learnings.md` (the need pattern that triggered it).
3. If this artifact seems useful beyond this project, note it as a candidate for the soch-agentic-workflow repo (milestone M3 optional bundles).
