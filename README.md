# soch-agentic-workflow

## English

A minimal, bilingual (EN/ES), stack-agnostic agentic workflow system for Claude Code, built for the Fable 5 era: give the model goal + reason + boundaries + a way to verify, and let it plan. Fifteen core agents, thirteen skills, file-based state, and goal-backward verification — no sprawl.

### What you get

- **`/soch-kickoff`** — scaffold any new coding project: interactive questioning → `docs/` with project definition, roadmap, and milestones — and, for a repo that coordinates other projects, a portfolio registry and a cross-project handoff ledger (offered, never default).
- **`/soch-cycle`** — the working loop: plan → act → verify → document, one milestone phase per cycle, fresh context per task.
- **`/soch-clarify`** — the clarity gate's discussion: when a phase is too vague to plan, a ≤2-round interview locks scope, expectations, and acceptance criteria into `decisions.md` before the planner runs.
- **`/soch-forge`** — the meta-skill: generates project-specific skills, agents, and loops that follow these conventions.
- **`/soch-retro`** — the learning loop: extracts lessons at session close and proposes improvements to the system itself.
- **`/soch-progress`** — situational awareness: where the project stands, integrity cross-check, and the exact next command, plus a read-only portfolio snapshot when `docs/portfolio.md` exists.
- **`/soch-close`** — 7-check session close-out so a fresh context loses nothing (state, mid-flight work, deferred scope, operational steps, learnings, roadmap, cross-project handoffs).
- **`/soch-fleet`** — run a whole milestone: N independent phases as parallel cycles, worktree-isolated, with a cross-phase integration gate.
- **`/soch-debug`** — persistent debug sessions with hypothesis falsification and a mandatory reasoning gate before any fix.
- **`/soch-migrate`** — convert a GSD-scaffolded project (`.planning/`) to soch, reviewed and reversible.
- **`/soch-harvest`** — send a proven project-local improvement to the core repo as a scored candidate issue.
- **`/soch-curate`** — evaluate candidate issues in the core repo (rubric + vetoes); the gate that keeps the core minimal while it evolves.
- **soch-architect** (agent, advisory) — architecture through the external [archify](https://github.com/tt-a1i/archify) skill: a planned baseline per milestone, alignment diagrams for a structural fork or a debug hypothesis, and a planned-vs-built drift check at milestone close. Never auto-triggered — kickoff, clarify, cycle, debug, fleet, progress, retro, and close *suggest* it in one line and you decide (D-017).
- **soch-debugger** (agent, fable/high) — the investigator behind `/soch-debug`: falsifies hypotheses, passes a five-field reasoning gate before any fix, applies small fixes itself and returns bounded ones with validation commands; never writes shared docs (D-018).
- **soch-security-auditor** (agent, fable/high, read-only) — assume-exploitable review of a named surface with file:line evidence and BLOCKER/WARNING findings; never fixes, opt-in only (spawned on your request, never automatically). Model-level review, not a runtime scanner (D-013, D-018).
- **Difficulty-banded routing (D-018):** each task is scored 0–8 and the score picks both the executor and its verifier — under 3 sonnet/medium, 3–7.5 opus/medium executed and sonnet/high verified, over 7.5 opus/high executed and fable/high verified; orchestration and planning run opus/high, debugging and security fable/high.
- **Jev decision layer (D-019, optional):** with `TYPESAFE_API_KEY` set, `/soch-cycle` and `/soch-fleet` ask TypeSafe's Jev model (pinned `jev-1.13.0`) for a typed first-pass difficulty score per task, from a redacted English summary. Confident verdicts route the task; uncertain ones leave scoring to the session. Every request is logged to `docs/decision-log.jsonl` for threshold calibration. Without a key everything works as before, plus one reminder line.
- **Jev judgment checks (D-021, optional):** the same layer gives the cycle's clarity gate and its failure ladder a raise-only second opinion. Jev can add a `/soch-clarify` or an escalation, never skip or lower one. In shadow mode, it also logs whether each `decision` checkpoint truly needed you, next to your actual answer. You are still asked every time. Irreversible or outward-facing actions, security, changes to locked decisions and unapproved spend are never sent at all.
- **Jev handoff triage, rubric consult and review (D-022, optional):** in a portfolio, `/soch-progress` and `/soch-close` ask Jev which open cross-project handoffs need action (listed first, marked `(jev)`) and whether one reads as a different type than declared. Jev never hides a row, advances a handoff or writes the ledger. `/soch-curate` shows Jev's rubric scores next to its own after scoring. A lower Jev score or a Jev veto flag must be addressed, and the maintainer still decides every ACCEPT. `decide.js --review` checks the logged real verdicts of every question set against criteria registered before the data, with calibration runs excluded. A set goes live, or has its thresholds re-reviewed, only through a new decision entry.
- **Scope:** Jev is a development-workflow tool: it helps soch decide how the work gets done (task routing, clarity, verification escalation, cross-project handoff triage, a curate rubric consult and — in shadow mode — checkpoint triage). It is never a component of, or a dependency for, the applications built with soch.
- **Cross-project handoffs (D-020):** a ledger (`docs/handoffs.md`) + a handoff template + the child ritual written into a project's `CLAUDE.md`, with evidence-gated states (emitted → received → processed → closed), maintained by soch-scribe; no extra command.
- **15 core agents** with declared model tiers (fable/opus/sonnet/haiku), declared reasoning effort, and minimal tools — see `agents/`. Frontend phases get a UI contract (`docs/ui-contract.md`, written by soch-ui-researcher) before planning; post-ship UI feedback flows as amendments (`docs/ui-amendments.md`) consolidated into the contract — traceable without bloating it (D-012).

### Install

Global (recommended — available in every project):

```bash
npx github:sosorno/soch-agentic-workflow     # or: node bin/install.js from a clone
```

Per-project:

```bash
npx github:sosorno/soch-agentic-workflow --project
```

(Requires git access to the repo. `npx soch-agentic-workflow` from the npm registry will work only if/when the package is published there.)

Optional dependency: after installing or updating, the installer checks for the **archify** skill (renderer behind soch-architect) and offers to clone it into `skills/archify` — answer `y`, or pass `--with-archify` / `--no-archify` for non-interactive runs. Everything else works without it; soch-architect reports the missing dependency instead of drawing.

The installer also places the decision layer (`soch-decide/`: decide.js + question sets) next to the skills; it stays inert without `TYPESAFE_API_KEY`.

As a Claude Code plugin:

```
/plugin marketplace add sosorno/soch-agentic-workflow
/plugin install soch-agentic-workflow
```

Then in any project: `/soch-kickoff` to start, `/soch-progress` to orient, `/soch-cycle` to work, `/soch-close` to leave safely.

### Versioning

Semver in `CHANGELOG.md`. Every agent or skill change bumps the version. See `docs/decisions.md` for why things are the way they are.

---

## Español

Un sistema de flujos de trabajo agénticos para Claude Code — mínimo, bilingüe (EN/ES) y agnóstico al stack — diseñado para la era de Fable 5: dale al modelo objetivo + razón + límites + una forma de verificar, y deja que planifique. Quince agentes centrales, trece skills, estado en archivos y verificación desde el objetivo hacia atrás — sin sobrecarga.

### Qué incluye

- **`/soch-kickoff`** — arranca cualquier proyecto de código: preguntas interactivas → `docs/` con definición del proyecto, roadmap e hitos — y, para un repo que coordina otros proyectos, un registro de portafolio y un libro de handoffs entre proyectos (se ofrece, nunca por defecto).
- **`/soch-cycle`** — el ciclo de trabajo: planificar → actuar → verificar → documentar, una fase del hito por ciclo, contexto fresco por tarea.
- **`/soch-clarify`** — la discusión de la compuerta de claridad: cuando una fase es demasiado vaga para planear, una entrevista de ≤2 rondas fija alcance, expectativas y criterios de aceptación en `decisions.md` antes de que corra el planner.
- **`/soch-forge`** — la meta-skill: genera skills, agentes y ciclos específicos del proyecto siguiendo estas convenciones.
- **`/soch-retro`** — el ciclo de aprendizaje: extrae lecciones al cerrar sesión y propone mejoras al propio sistema.
- **`/soch-progress`** — conciencia situacional: dónde va el proyecto, chequeo de integridad y el siguiente comando exacto, más una vista de portafolio de solo lectura cuando existe `docs/portfolio.md`.
- **`/soch-close`** — cierre de sesión con 7 verificaciones para que un contexto fresco no pierda nada (estado, trabajo a medias, alcance diferido, pasos operativos, aprendizajes, roadmap, handoffs entre proyectos).
- **`/soch-fleet`** — corre un hito completo: N fases independientes como ciclos paralelos, aislados en worktrees, con compuerta de integración entre fases.
- **`/soch-debug`** — sesiones de depuración persistentes con falsificación de hipótesis y compuerta de razonamiento obligatoria antes de cualquier fix.
- **`/soch-migrate`** — convierte un proyecto con GSD (`.planning/`) a soch, revisado y reversible.
- **`/soch-harvest`** — envía una mejora local probada al repo central como issue candidato con puntaje.
- **`/soch-curate`** — evalúa los issues candidatos en el repo central (rúbrica + vetos); la compuerta que mantiene el núcleo mínimo mientras evoluciona.
- **soch-architect** (agente, consultivo) — arquitectura a través de la skill externa [archify](https://github.com/tt-a1i/archify): línea base planeada por hito, diagramas de alineación para una bifurcación estructural o una hipótesis de depuración, y chequeo de desvío construido-vs-planeado al cerrar el hito. Nunca se dispara solo — kickoff, clarify, cycle, debug, fleet, progress, retro y close lo *sugieren* en una línea y tú decides (D-017).
- **soch-debugger** (agente, fable/high) — el investigador detrás de `/soch-debug`: falsifica hipótesis, pasa una compuerta de razonamiento de cinco campos antes de cualquier arreglo, aplica arreglos pequeños él mismo y devuelve los acotados con comandos de validación; nunca escribe docs compartidos (D-018).
- **soch-security-auditor** (agente, fable/high, solo lectura) — revisión que asume explotabilidad sobre una superficie nombrada, con evidencia archivo:línea y hallazgos BLOCKER/WARNING; nunca arregla, solo bajo pedido (se lanza cuando lo pides, nunca automáticamente). Revisión a nivel de modelo, no un escáner en ejecución (D-013, D-018).
- **Ruteo por banda de dificultad (D-018):** cada tarea recibe un puntaje 0–8 y el puntaje elige ejecutor y verificador — menos de 3 sonnet/medium, 3–7.5 ejecuta opus/medium y verifica sonnet/high, más de 7.5 ejecuta opus/high y verifica fable/high; orquestación y planificación corren en opus/high, depuración y seguridad en fable/high.
- **Capa de decisión Jev (D-019, opcional):** con `TYPESAFE_API_KEY` definida, `/soch-cycle` y `/soch-fleet` le piden al modelo Jev de TypeSafe (fijado en `jev-1.13.0`) un puntaje de dificultad tipado como primera pasada por tarea, a partir de un resumen redactado en inglés. Los veredictos confiables rutean la tarea; los inciertos dejan el puntaje a la sesión. Cada solicitud queda registrada en `docs/decision-log.jsonl` para calibrar umbrales. Sin clave todo funciona como antes, más una línea de recordatorio.
- **Chequeos de juicio de Jev (D-021, opcional):** la misma capa le da a la compuerta de claridad y a la escalera de fallas del ciclo una segunda opinión que solo sube la cautela. Jev puede agregar un `/soch-clarify` o una escalada, nunca saltarlos ni bajarlos. En modo sombra, además registra si cada checkpoint de tipo `decision` de verdad te necesitaba, junto a tu respuesta real. Se te sigue preguntando siempre. Las acciones irreversibles o externas, la seguridad, los cambios a decisiones bloqueadas y el gasto no aprobado nunca se envían.
- **Triaje de handoffs, consulta de rúbrica y revisión de Jev (D-022, opcional):** en un portafolio, `/soch-progress` y `/soch-close` le preguntan a Jev qué handoffs entre proyectos abiertos requieren acción (van primero, marcados `(jev)`) y si alguno se lee como un tipo distinto del declarado. Jev nunca oculta una fila, nunca avanza un handoff ni escribe el libro. `/soch-curate` muestra los puntajes de rúbrica de Jev junto a los propios después de puntuar. Un puntaje menor de Jev o una bandera de veto de Jev deben atenderse, y el mantenedor sigue decidiendo cada ACCEPT. `decide.js --review` compara los veredictos reales registrados de cada conjunto de preguntas con criterios registrados antes de los datos, sin contar las corridas de calibración. Un conjunto pasa a vivo, o revisa sus umbrales, solo mediante una nueva entrada de decisión.
- **Alcance:** Jev es una herramienta del flujo de desarrollo: ayuda a soch a decidir cómo se hace el trabajo (enrutamiento de tareas, claridad, escalamiento de verificación, triaje de handoffs entre proyectos, una consulta de rúbrica en curate y — en modo sombra — triaje de checkpoints). Nunca es un componente ni una dependencia de las aplicaciones construidas con soch.
- **Handoffs entre proyectos (D-020):** un libro (`docs/handoffs.md`) + una plantilla de handoff + el ritual del hijo escrito en el `CLAUDE.md` del proyecto, con estados condicionados por evidencia (emitted → received → processed → closed), mantenido por soch-scribe; sin comando extra.
- **15 agentes centrales** con nivel de modelo declarado (fable/opus/sonnet/haiku), esfuerzo de razonamiento declarado y herramientas mínimas — ver `agents/`. Las fases de frontend reciben un contrato de UI (`docs/ui-contract.md`, escrito por soch-ui-researcher) antes de planear; el feedback de UI posterior fluye como adendas (`docs/ui-amendments.md`) consolidadas en el contrato — trazable sin engordarlo (D-012).

### Instalación

Global (recomendada — disponible en todos los proyectos):

```bash
npx github:sosorno/soch-agentic-workflow     # o: node bin/install.js desde un clon
```

Por proyecto:

```bash
npx github:sosorno/soch-agentic-workflow --project
```

(Requiere acceso git al repo. `npx soch-agentic-workflow` desde el registro npm solo funcionará si/cuando el paquete se publique allí.)

Dependencia opcional: al instalar o actualizar, el instalador busca la skill **archify** (el renderizador detrás de soch-architect) y ofrece clonarla en `skills/archify` — responde `y`, o pasa `--with-archify` / `--no-archify` en corridas no interactivas. Todo lo demás funciona sin ella; soch-architect reporta la dependencia faltante en vez de dibujar.

El instalador también deja la capa de decisión (`soch-decide/`: decide.js + conjuntos de preguntas) junto a las skills; sin `TYPESAFE_API_KEY` queda inerte.

Como plugin de Claude Code:

```
/plugin marketplace add sosorno/soch-agentic-workflow
/plugin install soch-agentic-workflow
```

Luego, en cualquier proyecto: `/soch-kickoff` para empezar, `/soch-progress` para ubicarte, `/soch-cycle` para trabajar, `/soch-close` para salir sin perder nada.

### Versionado

Semver en `CHANGELOG.md`. Cada cambio de agente o skill sube la versión. Ver `docs/decisions.md` para entender el porqué de cada decisión.
