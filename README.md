# soch-agentic-workflow

## English

A minimal, bilingual (EN/ES), stack-agnostic agentic workflow system for Claude Code, built for the Fable 5 era: give the model goal + reason + boundaries + a way to verify, and let it plan. Eleven core agents, twelve skills, file-based state, and goal-backward verification. No sprawl.

**Version 1.0.0** (2026-12-07). soch was developed in a private repository from 2026-07-16 (v0.1.0) to v0.16.3; this repository is a clone of that private repository, first published as v0.17.0 on 2026-12-06 with its 20 earlier versions and its history, cleaned of private project details. 1.0.0 is the first release made in the open: a smaller core (11 agents, 12 skills), one executor and one verifier routed by difficulty band, Jev as an optional decision layer, and an evaluation suite. History: [CHANGELOG.md](CHANGELOG.md).

### Origin

SOCH is a distillation. It began as a working layer on top of the **[Get Shit Done (GSD)](https://github.com/gsd-build/get-shit-done)** command
system, which proved that structured, file-based agentic workflows could ship real software. As
newer models made heavy scaffolding unnecessary, I kept only what earned its place and rebuilt
the rest from scratch.

What remains comes from two sources. The first is years as a project manager of software and app
development for clients in the US, Australia and Latin America: milestones, verification before
delivery, clean handoffs and close-outs that let the next person (or the next context) pick up
without losing anything. The second is daily, hands-on work with frontier AI models, testing what
each new generation can do alone and removing every step it no longer needs.

The result is a system that gives the model a goal, a reason, boundaries and a way to verify,
and then gets out of the way.

### What you get

- **`/soch-kickoff`** — start any new coding project: a short interview, then `docs/` with the project definition, roadmap and milestones. For a repo that coordinates other projects, it also offers a portfolio registry and a cross-project handoff ledger (never by default).
- **`/soch-cycle`** — the working loop: plan → act → verify → document, one milestone phase per cycle, a fresh context per task.
- **`/soch-clarify`** — the clarity gate's interview: when a phase is too vague to plan, at most two rounds of questions lock scope, expectations and acceptance criteria into `decisions.md` before the planner runs.
- **`/soch-forge`** — the meta-skill: generates project-specific skills, agents and loops that follow these conventions, into the project's local layer. Ask it for a *persistent agent* (one that runs unattended for hours or weeks) and it works through a specification with you first: a card, and nine questions on deployment, permissions and observability that score the candidate platforms and then the agent.
- **`/soch-progress`** — where the project stands, an integrity cross-check, and the exact next command. Adds a read-only portfolio snapshot when `docs/portfolio.md` exists.
- **`/soch-close`** — a 7-check session close-out so a fresh context loses nothing (state, mid-flight work, deferred scope, operational steps, learnings, roadmap, cross-project handoffs), plus the retro when it is due: lessons from the session and proposed improvements to the system itself.
- **`/soch-fleet`** — run a whole milestone: independent phases as parallel cycles, each in its own worktree, with a cross-phase integration gate.
- **`/soch-debug`** — persistent debug sessions with hypothesis falsification and a mandatory reasoning gate before any fix.
- **`/soch-context`** — a one-line context gauge: how much of the session's context is used, and whether it is time to clear or close.
- **`/soch-migrate`** — convert a GSD-scaffolded project (`.planning/`) to soch, reviewed and reversible.
- **`/soch-harvest`** — send a proven project-local improvement to the core repo as a scored, redacted candidate issue.
- **`/soch-curate`** — evaluate candidate issues in the core repo (rubric + vetoes): the gate that keeps the core minimal while it evolves.
- **soch-architect** (agent, advisory) — architecture diagrams and a planned-vs-built drift check through the external archify skill. Never auto-triggered. See [Integrations](#integrations-jev-and-archify).
- **soch-debugger** (agent, fable/high) — the investigator behind `/soch-debug`: falsifies hypotheses, passes a five-field reasoning gate before any fix, applies small fixes itself and returns larger ones with validation commands. Never writes shared docs (D-018).
- **soch-security-auditor** (agent, fable/high, read-only) — an assume-exploitable review of a named surface, with file:line evidence and BLOCKER/WARNING findings. Never fixes. Runs only when you ask. It is a model-level review, not a runtime scanner (D-013, D-018).
- **Difficulty-banded routing (D-018):** each task is scored 0–8 and the score picks both the executor and its verifier. Under 3: sonnet/medium. From 3 to 7.5: opus/medium executes, sonnet/high verifies. Over 7.5: opus/high executes, fable/high verifies. Orchestration and planning run on opus/high; debugging and security on fable/high. One `soch-executor` and one `soch-code-verifier` serve every band: the session passes the band's model and effort on each call (D-026).
- **Jev autonomy layer (optional):** with a key from a third-party API, Jev scores the session's options at each decision; in a project that opts in, the session settles reversible decisions on its own and tells you afterwards (off by default in 1.0: it asks, and shows Jev's recommendation when Jev would have settled the decision). Jev also gives typed second opinions for routing, the clarity gate, escalation and handoff triage. See [Integrations](#integrations-jev-and-archify).
- **Cross-project handoffs (D-020):** a ledger (`docs/handoffs.md`), a handoff template and a short ritual written into each child project's `CLAUDE.md`, with evidence-gated states (emitted → received → processed → closed), maintained by soch-scribe. No extra command.
- **11 core agents** with declared model tiers (fable/opus/sonnet/haiku), declared reasoning effort and minimal tools; see `agents/`. Frontend phases get a UI contract (`docs/ui-contract.md`, written by soch-ui-researcher) before planning. UI feedback after shipping arrives as amendments (`docs/ui-amendments.md`) that are consolidated into the contract, so it stays traceable without growing (D-012).

### Install

Global (recommended; available in every project):

```bash
npx github:sosorno/soch-agentic-workflow
```

From a clone, the same thing is `node bin/install.js`.

Per project (installs into `./.claude` of the current folder):

```bash
npx github:sosorno/soch-agentic-workflow --project
```

As a Claude Code plugin:

```
/plugin marketplace add sosorno/soch-agentic-workflow
/plugin install soch-agentic-workflow
```

Other flags: `--dry-run` shows what would happen, `--uninstall` removes only `soch-*` files plus, in project mode, the local-layer items named in the project's own `.soch/` (it refuses to write or delete through symbolic links), `--local` applies a project's local layer (see [Customize it](#customize-it)), `--help` prints the full usage. The short form `npx soch-agentic-workflow` works only if and when the package is published to the npm registry.

- **archify (optional):** after installing, the installer offers to clone the archify skill that soch-architect draws with. Answer `y`, or pass `--with-archify` / `--no-archify`.
- **Decision layer:** the installer also places `soch-decide/` next to the skills. It does nothing until you set `TYPESAFE_API_KEY`.
- **Claude Code version:** the band's effort is passed per call, which needs Claude Code 2.1.292 or later. On an earlier version both agents run at the standard band's effort (executor medium, verifier high), so deep-band tasks execute at medium; models still follow the band. See [CUSTOMIZING.md](CUSTOMIZING.md).

### Quickstart in 5 minutes

You need Claude Code, Node.js 18 or newer, and git. Start in an empty folder.

1. **Install.** Run `npx github:sosorno/soch-agentic-workflow` once. The agents and skills land in your Claude Code config folder.
2. **Open Claude Code in the project folder.** Run `git init` first if the folder is not a repo yet.
3. **`/soch-kickoff`** — answer a few questions about the project. It writes `docs/project.md`, `docs/roadmap.md`, the first milestone's phases, `docs/state.md`, `docs/decisions.md`, plus empty `docs/learnings.md` and `docs/suggestions.md`, and points your `CLAUDE.md` at them.
4. **`/soch-progress`** — shows where the project stands and the exact next command (usually `/soch-cycle` for phase 1).
5. **`/soch-cycle`** — plans the phase (`docs/planning.md`), runs each task in a fresh agent, verifies the result against the goal, and updates `docs/roadmap.md` and `docs/state.md`.
6. **`/soch-close`** — before you stop, runs 7 checks and leaves `docs/state.md` with a concrete next action, so the next session picks up without losing anything.

soch expects an opus-tier session model or above. On a smaller model, the work commands ask once per session whether to continue or switch.

### Integrations: Jev and Archify

soch has two optional integrations. Each does one job the core should not do itself. Each can be left out, and soch still works.

#### Jev (TypeSafe) — the autonomy layer

TypeSafe's Jev "System One" model does not return free text. It returns typed judgments (a score, a yes/no with a probability, or a choice from a list) together with how confident it is. soch uses those judgments so a session can settle on its own the decisions it can settle, and keeps asking you the ones that are yours.

How soch uses it:

- **Decisions without asking (D-027).** At a decision point in `/soch-cycle`, `/soch-fleet`, `/soch-debug` or soch-orchestrator, the session lists two to four options and its own pick. Jev scores the options; it cannot invent new ones. When Jev is confident, agrees with the session's pick by a clear margin, and judges every option reversible and not a question only you can answer, the session goes ahead. Every decision taken this way is logged and listed in the closing summary, with how to undo it. Otherwise you are asked, as before. This happens only in a project that opted in (see *Your switches*): by default in 1.0 the session asks you every time; when Jev would have settled the decision (the result asks only because autonomy is not enabled), it adds one line with Jev's recommendation and its margin and logs your answer, so `decide.js --review` can measure how often Jev's pick matched yours. `/soch-close`'s retro and `/soch-forge` use the same scoring to rank improvement proposals; a change to the instructions agents follow (`CLAUDE.md`, a skill, an agent) still waits for your OK.
- **Task routing (D-019).** `/soch-cycle` and `/soch-fleet` ask Jev for a first-pass difficulty score per task. A confident verdict picks the executor and verifier; an unsure one leaves scoring to the session. The session may raise the band, never lower it.
- **Judgment checks (D-021).** Raise-only second opinions on the cycle's clarity gate and its verification failure ladder: Jev can add a `/soch-clarify` or an escalation, never skip or lower one.
- **Triage, rubric and review (D-022).** In a portfolio, `/soch-progress` and `/soch-close` ask Jev which open cross-project handoffs need action (listed first, marked `(jev)`). Jev never hides a row, advances a handoff or writes the ledger. `/soch-curate` shows Jev's rubric scores next to its own; a lower Jev score must be addressed, and Jev never accepts or rejects a candidate: the constitution and the merge gates do (D-024). `decide.js --review` checks the logged real verdicts of each question set against criteria registered before the data.
- **Community queue (D-027).** On this repository only: candidate issues from other people get a Jev pre-score label (for example `jev:4/6`) that orders the maintainer's queue. Jev never accepts or rejects; every such issue keeps `needs-maintainer`, and in the steward workflow its text never reaches a model that can act. Run by hand, `/soch-curate` lists only the maintainer's own candidates; an issue from another account is read only when you name it, after a one-line warning that its text is untrusted data.

What always stays with you:

- Anything that pushes, publishes, deploys, deletes data, sends a message outside the session, touches security, credentials or access, spends money not already approved, or changes a recorded decision. The session is instructed to check this before it calls Jev and never to send such a decision; `decide.js` only sees the session's summary. Its backstop reads the summary's `Fork` and options, never `Undo` or `Owner`, and matches whole words and listed phrases in running text, in their regular inflections and listed irregular forms; an identifier such as `sendEmail` or `drop_table` is not split (summaries carry no identifiers). These always ask, in the listed forms: words for pushing, releasing, rolling out, deploying, publishing, sending, notifying, deleting or erasing, access, roles, tokens, credentials, secrets, passwords, spending or paying, and an earlier, recorded or locked decision. The other destructive verbs (drop, remove, overwrite, migrate…) ask when those segments also name data or shared state (a table, records, a branch, users, a server…) or when the summary's `Affects` is not one of the two local values; `Affects: outside this repository` always asks. It catches hazards that are named and cannot catch one described in other words: the guardrail is the session's instruction plus your Claude Code permission settings, which are what actually block a push, deploy or delete. Keep them.
- Confirming finished work (`human-verify`), steps only you can do (`human-action`), interviews (`/soch-kickoff`, `/soch-clarify`) and curate verdicts.
- Decisions that need your preferences, priorities or knowledge.

Properties:

- **Optional, third-party, paid.** Jev is a paid API run by TypeSafe, a third party: you need your own key, and TypeSafe bills its use. Set `TYPESAFE_API_KEY` to turn it on. Without it, everything works and asks exactly as before, plus one reminder line.
- **Your switches.** Autonomy is off by default in 1.0: a project turns it on with `"autonomy": true` in its own `.soch/profile.json` (the one next to its decision log, below). Four security reviews showed the off switches hold but that a word backstop always has gaps, so 1.0 asks unless the project's profile opts in; default-on will be reconsidered for a later version with `--review` data from projects that opted in. With autonomy off, Jev's other checks still run and its pick is still logged. Autonomy is also off with `SOCH_AUTONOMY=off` in the environment (any value but `on`, `true` or `1`, trimmed, in any case; no value turns it on); with a file named `soch-autonomy-off` in `CLAUDE_CONFIG_DIR`, `~/.claude` or the `.claude` folder of the home directory the operating system reports, which no environment variable moves; and when any `.soch` in the working directory or in any directory above it, on the path as given (and as the shell's `PWD` gives it, when that resolves to the same directory), with links and junctions resolved, or above the target of any link on the way, up to the filesystem root, says off or is ambiguous: not a directory, a file in it whose name starts with `profile` but is not exactly `profile.json`, or a `profile.json` that is a link (symbolic, junction or hard) or not a JSON object of the installer's keys with `autonomy` only at the top level and absent or `true` (so `"autonomy": false` is off, and so is an `autonomy` key at any other depth). Off at any level wins; a profile below the working directory is never read, so run decide.js from the project's own folder or below. The result's `autonomy_off` and `--status` name the switch: `default` (no opt-in), `env`, `user-file`, `realpath` (a link it cannot follow) or the profile's directory, such as `../..`, ending ` (PWD)`, ` (real path)` or ` (link target)` when it was found that way. Only the project's own `"autonomy": true` turns autonomy on, and the switch file in your real home directory wins over any environment; a project's own Claude Code settings are trusted configuration you accepted (they can set environment variables and run hooks), outside this layer's protection. The profile is a committed file and travels with the repository: with your key set, sessions in a clone whose `.soch/profile.json` says `"autonomy": true` decide reversible forks without asking. Check with `node ~/.claude/soch-decide/scripts/decide.js --status` (it shows `autonomy: {on, source}`); `SOCH_AUTONOMY=off` in your environment or the `soch-autonomy-off` file in your Claude config directory overrides any project. The decision log is `docs/decision-log.jsonl` in the nearest directory holding `.soch/` or `docs/`, from the working directory's real path up to the nearest one holding `.git` (a folder or a file; with no `.git`, the working directory only); with no `docs/` there, or the log a link, a junction or a hard link, nothing is logged and every decision is asked.
- **Not calibrated yet.** Autonomy has no live calibration yet: the planned 30 real calibration pairs do not exist, and the calibration fixtures were rewritten for the current summary shape without a live replay, which the maintainer runs before default-on is considered (D-027). The thresholds are deliberately strict; `decide.js --review` reports how often Jev's recommendation matched your answer while autonomy was off, and how often you overrode a decision taken without asking: a lower bound, since a decision nobody revisits counts as kept, and the log is local input it trusts.
- **Pinned.** The model version is fixed (`jev-1.13.0`), never an alias. A new version comes in only through a new decision entry.
- **Zero dependencies.** One Node script, `scripts/decide.js`, using Node built-ins.
- **Minimal data.** From a session, only a short English summary leaves your machine. The session is instructed to leave out names, paths, code and data; `decide.js` blocks only what has a recognizable shape (paths, file names, addresses, long numbers), not names. The key is read from the environment and never logged.
- **Logged.** A consult from a session is logged to the decision log (the rule above), so thresholds are calibrated, not asserted. The log needs a `docs/` directory there: without one, a decision is asked, and the other checks return their result with nothing logged. The one exception is the steward workflow's pre-score of public issue text (`decide.js --public`), which sends that text as it is and logs nothing; `decide.js` refuses `--public` unless the `GITHUB_ACTIONS` variable is `true`, a guard against mistakes, not a security boundary.

**Scope:** Jev is a development-workflow tool: it helps soch decide how the work gets done (decisions during a cycle, task routing, clarity, verification escalation, cross-project handoff triage, ranking improvement proposals and a curate rubric consult). soch's Jev layer is never a component of, or a dependency for, the applications built with soch. An application you build, such as a persistent agent, may use Jev as its own dependency with its own key (D-031).

#### Archify — architecture you can see

[archify](https://github.com/tt-a1i/archify) is an external, open source Agent Skill. It renders validated, explorable architecture, sequence and data-flow diagrams as standalone HTML files.

The soch-architect agent draws through it (D-017):

- **Plan:** a planned architecture baseline for each milestone.
- **Align:** a diagram for one structural fork or one debug hypothesis, so you and the model look at the same picture.
- **Verify:** at milestone close, an as-built diagram compared with the planned one, giving a drift list where each change is marked intentional (with its decision) or unexplained.

It is advisory only. Kickoff, clarify, cycle, debug, fleet, progress and close suggest it in one line, and you decide. It is also optional: the installer offers to clone it (`--with-archify` / `--no-archify`). Without it, only soch-architect is unavailable; it reports the missing dependency instead of drawing.

Both stay integrations, not core, because the core stays zero-dependency and needs no third-party service. Credit and thanks to the TypeSafe and archify projects for the work they build on.

### Customize it

The core is never edited per project. Each project's own adjustments live in a `.soch/` folder at its root:

- `.soch/profile.json` — language, per-agent model and effort, routing cut-offs and band models, the autonomy switch. Without the `fable` tier, start from `profiles/no-fable.json`.
- `.soch/agents.local/` and `.soch/skills.local/` — your own agents and skills, or replacements for core ones. Local wins by name.

Installs and updates never touch `.soch/`. `/soch-forge` writes its output there. Apply the layer with `--project` (core and layer together) or `--local` (only the layer, when the core is installed globally). Full guide: [CUSTOMIZING.md](CUSTOMIZING.md).

### How the core stays small

The core follows a short [constitution](docs/constitution.md): simplicity first, then applicability, then speed. Hard budgets (number of agents and skills, size per file, shipped text and shipped code) are checked in CI by `scripts/budget.js`. Improvements flow in one direction: a project proves something works, `/soch-harvest` files it as a candidate issue, soch-steward scores it with the `/soch-curate` rubric, and an accepted candidate becomes one small pull request that must pass every gate. Only the curation log merges alone. A change to an agent or a skill is prepared and tested by the steward, then approved and merged by the maintainer, followed by a patch release: instructions that run on other people's machines are always read by a person. Every decision is recorded in `CURATION_LOG.md`. See [CONTRIBUTING.md](CONTRIBUTING.md) to propose a change and [SECURITY.md](SECURITY.md) to report a problem.

A change to agents or skills must also pass the evaluation suite: real sessions on small fixture projects, run several times per case, compared with a recorded baseline under a stated noise rule (D-028). See [evals/README.md](evals/README.md).

### Versioning

Semver in `CHANGELOG.md`. Every agent or skill change bumps the version. See `docs/decisions.md` for why things are the way they are.

### License

MIT. See [LICENSE](LICENSE).

---

## Español

Un sistema de flujos de trabajo agénticos para Claude Code, mínimo, bilingüe (EN/ES) y agnóstico al stack, diseñado para la era de Fable 5: dale al modelo objetivo + razón + límites + una forma de verificar, y deja que planifique. Once agentes centrales, doce skills, estado en archivos y verificación desde el objetivo hacia atrás. Sin sobrecarga.

**Versión 1.0.0** (2026-12-07). soch se desarrolló en un repositorio privado desde 2026-07-16 (v0.1.0) hasta la v0.16.3; este repositorio es un clon de ese repositorio privado, publicado por primera vez como v0.17.0 el 2026-12-06 con sus 20 versiones anteriores y su historial, sin los detalles de proyectos privados. La 1.0.0 es la primera versión hecha en abierto: un núcleo más pequeño (11 agentes, 12 skills), un ejecutor y un verificador enrutados por banda de dificultad, Jev como capa de decisión opcional y una suite de evaluación. Historial: [CHANGELOG.md](CHANGELOG.md).

### Origen

SOCH es un destilado. Nació como una capa de trabajo sobre el sistema de comandos **[Get Shit Done
(GSD)](https://github.com/gsd-build/get-shit-done)**, que demostró que los flujos agénticos estructurados y basados en archivos podían entregar
software real. A medida que los modelos nuevos volvieron innecesario tanto andamiaje, me quedé
solo con lo que se ganó su lugar y reconstruí el resto desde cero.

Lo que queda viene de dos fuentes. La primera son años como project manager de desarrollo de
software y aplicaciones para clientes en Estados Unidos, Australia y Latinoamérica: hitos,
verificación antes de entregar, handoffs limpios y cierres que permiten que la siguiente persona
(o el siguiente contexto) retome sin perder nada. La segunda es el trabajo diario y directo con
los modelos de IA de frontera, probando qué puede hacer sola cada generación nueva y quitando
cada paso que ya no necesita.

El resultado es un sistema que le da al modelo un objetivo, una razón, límites y una forma de
verificar, y luego se quita del camino.

### Qué incluye

- **`/soch-kickoff`** — arranca cualquier proyecto de código: una entrevista corta y luego `docs/` con la definición del proyecto, el roadmap y los hitos. Para un repo que coordina otros proyectos, también ofrece un registro de portafolio y un libro de handoffs entre proyectos (nunca por defecto).
- **`/soch-cycle`** — el ciclo de trabajo: planificar → actuar → verificar → documentar, una fase del hito por ciclo, contexto fresco por tarea.
- **`/soch-clarify`** — la entrevista de la compuerta de claridad: cuando una fase es demasiado vaga para planear, a lo sumo dos rondas de preguntas fijan alcance, expectativas y criterios de aceptación en `decisions.md` antes de que corra el planner.
- **`/soch-forge`** — la meta-skill: genera skills, agentes y ciclos específicos del proyecto que siguen estas convenciones, en la capa local del proyecto. Pídele un *agente persistente* (uno que trabaja solo durante horas o semanas) y primero arma contigo su especificación: una ficha y nueve preguntas sobre despliegue, permisos y observabilidad que puntúan las plataformas candidatas y luego el agente.
- **`/soch-progress`** — dónde va el proyecto, un chequeo de integridad y el siguiente comando exacto. Agrega una vista de portafolio de solo lectura cuando existe `docs/portfolio.md`.
- **`/soch-close`** — cierre de sesión con 7 verificaciones para que un contexto fresco no pierda nada (estado, trabajo a medias, alcance diferido, pasos operativos, aprendizajes, roadmap, handoffs entre proyectos), más la retro cuando corresponde: lecciones de la sesión y mejoras propuestas al propio sistema.
- **`/soch-fleet`** — corre un hito completo: fases independientes como ciclos paralelos, cada una en su propio worktree, con una compuerta de integración entre fases.
- **`/soch-debug`** — sesiones de depuración persistentes con falsificación de hipótesis y una compuerta de razonamiento obligatoria antes de cualquier arreglo.
- **`/soch-context`** — un indicador de contexto en una línea: cuánto contexto de la sesión se ha usado y si ya toca limpiar o cerrar.
- **`/soch-migrate`** — convierte un proyecto con GSD (`.planning/`) a soch, revisado y reversible.
- **`/soch-harvest`** — envía una mejora local probada al repo central como issue candidato, con puntaje y redactado.
- **`/soch-curate`** — evalúa los issues candidatos en el repo central (rúbrica + vetos): la compuerta que mantiene el núcleo mínimo mientras evoluciona.
- **soch-architect** (agente, consultivo) — diagramas de arquitectura y chequeo de desvío entre lo planeado y lo construido, a través de la skill externa archify. Nunca se dispara solo. Ver [Integraciones](#integraciones-jev-y-archify).
- **soch-debugger** (agente, fable/high) — el investigador detrás de `/soch-debug`: falsifica hipótesis, pasa una compuerta de razonamiento de cinco campos antes de cualquier arreglo, aplica él mismo los arreglos pequeños y devuelve los más grandes con comandos de validación. Nunca escribe docs compartidos (D-018).
- **soch-security-auditor** (agente, fable/high, solo lectura) — una revisión que asume que todo es explotable sobre una superficie nombrada, con evidencia archivo:línea y hallazgos BLOCKER/WARNING. Nunca arregla. Corre solo cuando lo pides. Es una revisión a nivel de modelo, no un escáner en ejecución (D-013, D-018).
- **Ruteo por banda de dificultad (D-018):** cada tarea recibe un puntaje de 0 a 8 y el puntaje elige el ejecutor y su verificador. Menos de 3: sonnet/medium. De 3 a 7.5: ejecuta opus/medium y verifica sonnet/high. Más de 7.5: ejecuta opus/high y verifica fable/high. La orquestación y la planificación corren en opus/high; la depuración y la seguridad, en fable/high. Un solo `soch-executor` y un solo `soch-code-verifier` sirven a todas las bandas: la sesión pasa el modelo y el esfuerzo de la banda en cada llamada (D-026).
- **Capa de autonomía Jev (opcional):** con una clave de una API de terceros, Jev puntúa las opciones de la sesión en cada decisión; en un proyecto que la activa, la sesión resuelve sola las decisiones reversibles y te lo cuenta después (apagada por defecto en 1.0: pregunta, y muestra la recomendación de Jev cuando Jev habría resuelto la decisión). Jev también da segundas opiniones tipadas para el ruteo, la compuerta de claridad, la escalada y el triaje de handoffs. Ver [Integraciones](#integraciones-jev-y-archify).
- **Handoffs entre proyectos (D-020):** un libro (`docs/handoffs.md`), una plantilla de handoff y un ritual corto escrito en el `CLAUDE.md` de cada proyecto hijo, con estados que exigen evidencia (emitted → received → processed → closed), mantenido por soch-scribe. Sin comando extra.
- **11 agentes centrales** con nivel de modelo declarado (fable/opus/sonnet/haiku), esfuerzo de razonamiento declarado y herramientas mínimas; ver `agents/`. Las fases de frontend reciben un contrato de UI (`docs/ui-contract.md`, escrito por soch-ui-researcher) antes de planear. El feedback de UI después de entregar llega como adendas (`docs/ui-amendments.md`) que se consolidan en el contrato, así queda trazable sin crecer (D-012).

### Instalación

Global (recomendada; disponible en todos los proyectos):

```bash
npx github:sosorno/soch-agentic-workflow
```

Desde un clon, lo mismo es `node bin/install.js`.

Por proyecto (instala en `./.claude` de la carpeta actual):

```bash
npx github:sosorno/soch-agentic-workflow --project
```

Como plugin de Claude Code:

```
/plugin marketplace add sosorno/soch-agentic-workflow
/plugin install soch-agentic-workflow
```

Otras opciones: `--dry-run` muestra lo que pasaría, `--uninstall` quita solo los archivos `soch-*` y, en modo proyecto, los elementos de la capa local nombrados en el propio `.soch/` del proyecto (se niega a escribir o borrar a través de enlaces simbólicos), `--local` aplica la capa local de un proyecto (ver [Personalízalo](#personalízalo)), `--help` imprime el uso completo. La forma corta `npx soch-agentic-workflow` funciona solo si el paquete llega a publicarse en el registro npm, y cuando eso pase.

- **archify (opcional):** después de instalar, el instalador ofrece clonar la skill archify con la que dibuja soch-architect. Responde `y`, o pasa `--with-archify` / `--no-archify`.
- **Capa de decisión:** el instalador también deja `soch-decide/` junto a las skills. No hace nada hasta que defines `TYPESAFE_API_KEY`.
- **Versión de Claude Code:** el esfuerzo de la banda se pasa en cada llamada, lo que requiere Claude Code 2.1.292 o posterior. En una versión anterior ambos agentes corren con el esfuerzo de la banda estándar (ejecutor medium, verificador high), así que las tareas de banda profunda se ejecutan en medium; los modelos sí siguen la banda. Ver [CUSTOMIZING.md](CUSTOMIZING.md).

### Inicio rápido en 5 minutos

Necesitas Claude Code, Node.js 18 o superior y git. Empieza en una carpeta vacía.

1. **Instala.** Corre `npx github:sosorno/soch-agentic-workflow` una vez. Los agentes y las skills quedan en la carpeta de configuración de Claude Code.
2. **Abre Claude Code en la carpeta del proyecto.** Corre `git init` antes si la carpeta todavía no es un repo.
3. **`/soch-kickoff`** — responde unas preguntas sobre el proyecto. Escribe `docs/project.md`, `docs/roadmap.md`, las fases del primer hito, `docs/state.md`, `docs/decisions.md`, más `docs/learnings.md` y `docs/suggestions.md` vacíos, y apunta tu `CLAUDE.md` hacia ellos.
4. **`/soch-progress`** — muestra dónde va el proyecto y el siguiente comando exacto (normalmente `/soch-cycle` para la fase 1).
5. **`/soch-cycle`** — planea la fase (`docs/planning.md`), corre cada tarea en un agente fresco, verifica el resultado contra el objetivo y actualiza `docs/roadmap.md` y `docs/state.md`.
6. **`/soch-close`** — antes de parar, corre 7 verificaciones y deja `docs/state.md` con una siguiente acción concreta, para que la próxima sesión retome sin perder nada.

soch espera un modelo de sesión de nivel opus o superior. Con un modelo menor, los comandos de trabajo preguntan una vez por sesión si continuar o cambiar.

### Integraciones: Jev y Archify

soch tiene dos integraciones opcionales. Cada una hace un trabajo que el núcleo no debería hacer por su cuenta. Las dos se pueden dejar afuera y soch sigue funcionando.

#### Jev (TypeSafe) — la capa de autonomía

El modelo Jev "System One" de TypeSafe no devuelve texto libre. Devuelve juicios tipados (un puntaje, un sí/no con probabilidad, o una opción de una lista) junto con su nivel de confianza. soch usa esos juicios para que una sesión resuelva por su cuenta las decisiones que puede resolver, y te siga preguntando las que son tuyas.

Cómo lo usa soch:

- **Decisiones sin preguntar (D-027).** En un punto de decisión de `/soch-cycle`, `/soch-fleet`, `/soch-debug` o soch-orchestrator, la sesión lista de dos a cuatro opciones y su propia elección. Jev puntúa las opciones; no puede inventar otras. Cuando Jev está seguro, coincide con la elección de la sesión por un margen claro y juzga que todas las opciones se pueden deshacer y que no es una pregunta que solo tú puedes responder, la sesión sigue adelante. Cada decisión tomada así queda registrada y aparece en el resumen de cierre, con cómo deshacerla. Si no, se te pregunta, como antes. Esto pasa solo en un proyecto que la activó (ver *Tus interruptores*): por defecto en 1.0 la sesión te pregunta siempre; cuando Jev habría resuelto la decisión (el resultado pregunta solo porque la autonomía no está activada), agrega una línea con la recomendación de Jev y su margen y registra tu respuesta, para que `decide.js --review` mida cuántas veces la elección de Jev coincidió con la tuya. La retro de `/soch-close` y `/soch-forge` usan el mismo puntaje para ordenar propuestas de mejora; un cambio a las instrucciones que siguen los agentes (`CLAUDE.md`, una skill, un agente) sigue esperando tu OK.
- **Ruteo de tareas (D-019).** `/soch-cycle` y `/soch-fleet` le piden a Jev un puntaje de dificultad como primera pasada por tarea. Un veredicto confiable elige ejecutor y verificador; uno inseguro deja el puntaje a la sesión. La sesión puede subir la banda, nunca bajarla.
- **Chequeos de juicio (D-021).** Segundas opiniones que solo suben la cautela en la compuerta de claridad del ciclo y en su escalera de fallas de verificación: Jev puede agregar un `/soch-clarify` o una escalada, nunca saltarlos ni bajarlos.
- **Triaje, rúbrica y revisión (D-022).** En un portafolio, `/soch-progress` y `/soch-close` le preguntan a Jev qué handoffs abiertos entre proyectos requieren acción (van primero, marcados `(jev)`). Jev nunca oculta una fila, nunca avanza un handoff ni escribe el libro. `/soch-curate` muestra los puntajes de rúbrica de Jev junto a los propios; un puntaje menor de Jev debe atenderse, y Jev nunca acepta ni rechaza un candidato: eso lo hacen la constitución y las compuertas de merge (D-024). `decide.js --review` compara los veredictos reales registrados de cada conjunto de preguntas con criterios registrados antes de los datos.
- **Cola de la comunidad (D-027).** Solo en este repositorio: los issues candidatos de otras personas reciben una etiqueta de puntaje previo de Jev (por ejemplo `jev:4/6`) que ordena la cola del mantenedor. Jev nunca acepta ni rechaza; todo issue así conserva `needs-maintainer`, y en el workflow del steward su texto nunca llega a un modelo que pueda actuar. Corrida a mano, `/soch-curate` lista solo los candidatos del propio mantenedor; un issue de otra cuenta se lee solo cuando tú lo nombras, después de una advertencia de una línea de que su texto es dato no confiable.

Lo que siempre queda contigo:

- Todo lo que hace push, publica, despliega, borra datos, envía un mensaje fuera de la sesión, toca seguridad, credenciales o accesos, gasta dinero no aprobado o cambia una decisión registrada. La sesión tiene la instrucción de revisarlo antes de llamar a Jev y de nunca enviarle esa decisión; `decide.js` solo ve el resumen de la sesión. Su respaldo lee el `Fork` y las opciones del resumen, nunca `Undo` ni `Owner`, y reconoce palabras completas y frases listadas en texto corrido, en sus flexiones regulares y formas irregulares listadas; un identificador como `sendEmail` o `drop_table` no se separa (los resúmenes no llevan identificadores). Siempre preguntan, en las formas listadas: las palabras de push, release, despliegue gradual (roll out), desplegar, publicar, enviar, notificar, borrar o eliminar, accesos, roles, tokens, credenciales, secretos, contraseñas, gastar o pagar, y una decisión anterior, registrada o bloqueada. Los demás verbos destructivos (drop, remove, overwrite, migrate…) preguntan cuando esos segmentos también nombran datos o estado compartido (una tabla, registros, una rama, usuarios, un servidor…) o cuando el `Affects` del resumen no es uno de los dos valores locales; `Affects: outside this repository` siempre pregunta. Atrapa los riesgos que se nombran y no puede atrapar uno descrito con otras palabras: la barrera es la instrucción de la sesión más tus permisos de Claude Code, que son lo que de verdad bloquea un push, un despliegue o un borrado. Mantenlos.
- Confirmar trabajo terminado (`human-verify`), los pasos que solo tú puedes hacer (`human-action`), las entrevistas (`/soch-kickoff`, `/soch-clarify`) y los veredictos de curate.
- Las decisiones que dependen de tus preferencias, prioridades o conocimiento.

Propiedades:

- **Opcional, de un tercero y de pago.** Jev es una API de pago de TypeSafe, un tercero: necesitas tu propia clave, y TypeSafe cobra por su uso. Define `TYPESAFE_API_KEY` para activarla. Sin ella todo funciona y pregunta exactamente como antes, más una línea de recordatorio.
- **Tus interruptores.** La autonomía está apagada por defecto en 1.0: un proyecto la enciende con `"autonomy": true` en su propio `.soch/profile.json` (el que está junto a su registro de decisiones, abajo). Cuatro revisiones de seguridad mostraron que los interruptores de apagado se sostienen pero que un respaldo de palabras siempre tiene huecos, así que 1.0 pregunta salvo que el perfil del proyecto active la autonomía; encenderla por defecto se reconsiderará para una versión posterior con datos de `--review` de proyectos que la activaron. Con la autonomía apagada, los demás chequeos de Jev siguen y su elección igual se registra. La autonomía también se apaga con `SOCH_AUTONOMY=off` en el entorno (cualquier valor salvo `on`, `true` o `1`, sin espacios a los lados y sin importar mayúsculas; ningún valor la enciende); con un archivo llamado `soch-autonomy-off` en `CLAUDE_CONFIG_DIR`, en `~/.claude` o en la carpeta `.claude` de la carpeta personal que informa el sistema operativo, que ninguna variable de entorno mueve; y cuando cualquier `.soch` en la carpeta de trabajo o en cualquier carpeta por encima, en la ruta tal como se da (y como la da el `PWD` de la shell, cuando resuelve a la misma carpeta), con enlaces y junctions resueltos, o por encima del destino de cualquier enlace en el camino, hasta la raíz del sistema de archivos, la apaga o es ambiguo: no es una carpeta, tiene un archivo cuyo nombre empieza con `profile` pero no es exactamente `profile.json`, o tiene un `profile.json` que es un enlace (simbólico, junction o duro) o no es un objeto JSON con las claves del instalador y `autonomy` solo en el nivel superior, ausente o `true` (así `"autonomy": false` la apaga, y también una clave `autonomy` en cualquier otro nivel). Apagada en cualquier nivel gana; un perfil por debajo de la carpeta de trabajo nunca se lee, así que corre decide.js desde la carpeta del propio proyecto o más abajo. El `autonomy_off` del resultado y `--status` nombran el interruptor: `default` (sin activar), `env`, `user-file`, `realpath` (un enlace que no puede seguir) o la carpeta del perfil, como `../..`, terminada en ` (PWD)`, ` (real path)` o ` (link target)` cuando se encontró así. Solo el `"autonomy": true` del propio proyecto enciende la autonomía, y el archivo interruptor en tu carpeta personal real gana sobre cualquier entorno; la configuración de Claude Code del propio proyecto es configuración de confianza que aceptaste (puede definir variables de entorno y correr hooks), fuera de la protección de esta capa. El perfil es un archivo versionado y viaja con el repositorio: con tu clave definida, las sesiones en un clon cuyo `.soch/profile.json` dice `"autonomy": true` deciden bifurcaciones reversibles sin preguntar. Revísalo con `node ~/.claude/soch-decide/scripts/decide.js --status` (muestra `autonomy: {on, source}`); `SOCH_AUTONOMY=off` en tu entorno o el archivo `soch-autonomy-off` en tu carpeta de configuración de Claude se impone a cualquier proyecto. El registro de decisiones es `docs/decision-log.jsonl` en la carpeta más cercana que tenga `.soch/` o `docs/`, desde la ruta real de la carpeta de trabajo hasta la más cercana que tenga `.git` (carpeta o archivo; sin `.git`, solo la carpeta de trabajo); si ahí no hay `docs/`, o el registro es un enlace, un junction o un enlace duro, no se registra nada y toda decisión se pregunta.
- **Aún sin calibrar.** La autonomía aún no tiene calibración en vivo: los 30 pares reales de calibración previstos no existen, y los fixtures de calibración se reescribieron para la forma actual del resumen sin una repetición en vivo, que el mantenedor corre antes de considerar encenderla por defecto (D-027). Los umbrales son estrictos a propósito; `decide.js --review` informa cuántas veces la recomendación de Jev coincidió con tu respuesta con la autonomía apagada, y cuántas veces cambiaste una decisión tomada sin preguntar: una cota inferior, porque una decisión que nadie revisa cuenta como mantenida, y el registro es una entrada local en la que confía.
- **Versión fija.** La versión del modelo está fijada (`jev-1.13.0`), nunca un alias. Una versión nueva entra solo con una nueva entrada de decisión.
- **Cero dependencias.** Un solo script de Node, `scripts/decide.js`, con los módulos integrados de Node.
- **Datos mínimos.** Desde una sesión, solo sale de tu máquina un resumen corto en inglés. La sesión tiene la instrucción de omitir nombres, rutas, código y datos; `decide.js` bloquea solo lo que tiene una forma reconocible (rutas, nombres de archivo, direcciones, números largos), no los nombres. La clave se lee del entorno y nunca se registra.
- **Registrada.** Una consulta desde una sesión queda en el registro de decisiones (la regla de arriba), así los umbrales se calibran en vez de afirmarse. El registro necesita ahí una carpeta `docs/`: sin ella, la decisión se pregunta, y los demás chequeos devuelven su resultado sin registrar nada. La única excepción es la puntuación previa del workflow del steward sobre texto público de issues (`decide.js --public`), que envía ese texto tal cual y no registra nada; `decide.js` rechaza `--public` salvo que la variable `GITHUB_ACTIONS` sea `true`, una protección contra errores, no una barrera de seguridad.

**Alcance:** Jev es una herramienta del flujo de desarrollo: ayuda a soch a decidir cómo se hace el trabajo (decisiones durante un ciclo, ruteo de tareas, claridad, escalada de verificación, triaje de handoffs entre proyectos, orden de propuestas de mejora y una consulta de rúbrica en curate). La capa Jev de soch nunca es un componente ni una dependencia de las aplicaciones construidas con soch. Una aplicación que construyas, como un agente persistente, puede usar Jev como dependencia propia y con su propia clave (D-031).

#### Archify — arquitectura que se puede ver

[archify](https://github.com/tt-a1i/archify) es una Agent Skill externa y de código abierto. Genera diagramas de arquitectura, de secuencia y de flujo de datos, validados y explorables, como archivos HTML independientes.

El agente soch-architect dibuja con ella (D-017):

- **Planear:** una línea base de arquitectura planeada para cada hito.
- **Alinear:** un diagrama para una bifurcación estructural o una hipótesis de depuración, para que tú y el modelo miren la misma imagen.
- **Verificar:** al cerrar el hito, un diagrama de lo construido comparado con el planeado, que da una lista de desvíos donde cada cambio queda marcado como intencional (con su decisión) o sin explicar.

Es solo consultiva. Kickoff, clarify, cycle, debug, fleet, progress y close la sugieren en una línea, y tú decides. También es opcional: el instalador ofrece clonarla (`--with-archify` / `--no-archify`). Sin ella, solo soch-architect queda sin funcionar; reporta la dependencia faltante en vez de dibujar.

Las dos siguen siendo integraciones y no parte del núcleo, porque el núcleo se mantiene sin dependencias y no necesita ningún servicio de terceros. Crédito y agradecimiento a los proyectos TypeSafe y archify por el trabajo sobre el que se apoyan.

### Personalízalo

El núcleo nunca se edita por proyecto. Los ajustes propios de cada proyecto viven en una carpeta `.soch/` en su raíz:

- `.soch/profile.json` — idioma, modelo y esfuerzo por agente, cortes y bandas del ruteo, el interruptor de autonomía. Sin el nivel `fable`, parte de `profiles/no-fable.json`.
- `.soch/agents.local/` y `.soch/skills.local/` — tus propios agentes y skills, o reemplazos de los del núcleo. Lo local gana por nombre.

Las instalaciones y actualizaciones nunca tocan `.soch/`. `/soch-forge` escribe ahí lo que genera. Aplica la capa con `--project` (núcleo y capa juntos) o `--local` (solo la capa, cuando el núcleo está instalado globalmente). Guía completa: [CUSTOMIZING.md](CUSTOMIZING.md).

### Cómo se mantiene pequeño el núcleo

El núcleo sigue una [constitución](docs/constitution.md) corta: primero simplicidad, luego aplicabilidad, luego velocidad. Presupuestos duros (cantidad de agentes y skills, tamaño por archivo, texto entregado y código entregado) se verifican en CI con `scripts/budget.js`. Las mejoras fluyen en una sola dirección: un proyecto demuestra que algo funciona, `/soch-harvest` lo envía como issue candidato, soch-steward lo puntúa con la rúbrica de `/soch-curate`, y un candidato aceptado se vuelve un pull request pequeño que debe pasar todas las compuertas. Solo el registro de curación se fusiona solo. Un cambio a un agente o a una skill lo prepara y lo prueba el steward, y luego lo aprueba y lo fusiona el mantenedor, seguido de un release patch: las instrucciones que corren en las máquinas de otras personas siempre las lee una persona. Cada decisión queda registrada en `CURATION_LOG.md`. Ver [CONTRIBUTING.md](CONTRIBUTING.md) para proponer un cambio y [SECURITY.md](SECURITY.md) para reportar un problema.

Un cambio a agentes o skills también debe pasar la suite de evaluación: sesiones reales sobre proyectos de prueba pequeños, varias corridas por caso, comparadas con una línea base registrada bajo una regla de ruido explícita (D-028). Ver [evals/README.md](evals/README.md).

### Versionado

Semver en `CHANGELOG.md`. Cada cambio de agente o skill sube la versión. Ver `docs/decisions.md` para entender el porqué de cada decisión.

### Licencia

MIT. Ver [LICENSE](LICENSE).
