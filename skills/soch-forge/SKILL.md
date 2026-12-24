---
name: soch-forge
description: Generate a new project-specific skill, agent, or workflow loop that follows soch conventions - bilingual triggers, declared model tier, built-in verification. Use when the user says "create a skill for X", "we need an agent that does Y", "forge a loop for Z", "build a persistent agent", or when a need repeats across sessions. ES - crear una skill para, necesitamos un agente que, generar un ciclo de trabajo, forjar una herramienta nueva, construir un agente persistente.
---

# soch-forge

The meta-skill: it generates skills, agents, and loops — it does not do the underlying work itself. Detect the user's language (English or Spanish) and reply in it.

## Sources

Besides direct requests, check `docs/suggestions.md` for `new`/`iterating` entries — the deferred backlog fed by /soch-close is your work queue when the user has slack. When forging from an entry, iterate on its sketch with the user first if it's marked `iterating`, and set its status to `forged` when done. With Jev on (`## Jev decision layer (D-019, D-027)`) and two to four candidate entries, the Jev guide's `## Decisions (D-027)` picks the one to forge.

## Before generating (the veto questions)

1. **Does the model or harness already do this?** Fable 5 plans, reviews, and writes docs natively; the harness has /code-review, plan mode, and the Workflow tool. If yes → tell the user, generate nothing. (This veto is the #1 lesson from the GSD audit — see `docs/learnings.md`.)
2. **Has the need occurred more than once?** One-off needs get done directly, not tooled.
3. **Skill, agent, or loop?** Skill = a repeatable procedure for the main context. Agent = work needing isolation, a different model tier, or restricted tools. Loop = a multi-stage sequence with verification gates (like soch-cycle).

## Persistent agents (D-031)

An agent that runs unattended, outside a Claude Code session, on a schedule or on events, is a product, not a `.soch/` artifact: the vetoes, the generation contract and `## After generating` do not apply. Read `persistent-agents.md` in this skill's folder, only for this request, and work through it with the user: infer from `docs/` first, ask what is left in at most two rounds, plus the platform choice and the risks to accept. Write `docs/agents/<name>.md`, show the platform chosen, the agent's score and its weakest answers, add a phase that names that path to `docs/roadmap.md` (no roadmap → /soch-kickoff first), set it as the Next action, and hand over to /soch-cycle. Build nothing here.

## Generation contract

Read `docs/` and enough code to ground the new artifact in THIS project's domain. Then produce, following repo conventions exactly. Everything you generate goes into the project's local layer, `.soch/` (D-023) — never into the core's files, and never straight into `.claude/`, which is a generated copy that installs and updates overwrite:

- **For a skill:** a folder under `.soch/skills.local/<name>/` with SKILL.md — frontmatter `name` + pushy bilingual `description` (EN and ES trigger phrases; test phrases a real user would type), body in English with detect-and-reply-in-user's-language.
- **For an agent:** `.soch/agents.local/<name>.md` — frontmatter `name`, bilingual `description`, minimal `tools`, declared `model` (+ `effort` if not default) with a one-line reason comment. Route by tier (D-018): orchestration/planning/research/execution → opus by difficulty band, debugging/security/top-band verification → fable, mechanical → sonnet/haiku, verification tiered sonnet→fable by band.
- **For a loop:** a skill whose body sequences existing agents with a verification gate. A loop with no gate is not a loop, it's a hope.
- **To change a core agent or skill for this project:** never edit the core. For a model or effort change, set it in `.soch/profile.json`. For a different body, put a file with the SAME name in `.soch/agents.local/` or `.soch/skills.local/` — local wins by name.

Then materialize the layer so Claude Code loads it: `npx github:sosorno/soch-agentic-workflow --local` (it copies the local layer into `.claude/` and applies the profile; it never writes inside `.soch/`). A new agent or skill is visible after the session restarts. If the installer warns that a global skill of the same name wins, rename the local skill.

Every generated artifact MUST include a **verification section**: how to check it works (for skills: a trigger test in both languages + expected behavior; for agents: a sample delegation with expected output shape).

## After generating

1. Run the verification you defined; show the evidence.
2. Log to `docs/decisions.md` (what was created, why, model tier rationale) and `docs/learnings.md` (the need pattern that triggered it).
3. If this artifact seems useful beyond this project, note it in `docs/suggestions.md` as a `core-candidate` for `/soch-harvest`.

## Jev decision layer (D-019, D-027)

Optional: with Jev off, nothing here changes and nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet). The first time a step needs Jev, and at most once per run, run this exact command, verbatim, from the project root; the global copy is the only copy ever run:

```sh
node -e 'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}'
```

Empty output or a script error → Jev is off, silently. Otherwise run `node "<printed path>" --status`; `"enabled": false` → off, silently; `"enabled": true` → on: read the Jev guide, the printed path with its trailing `scripts/decide.js` replaced by `decisions/jev.md` (no such file → off, silently), and follow the Jev guide's `## Rules for every call` and the section the step names. Print the first non-null `notice` from a call ONCE at the end of your report, right above the context gauge line when there is one — never more than one notice line per run.
