# Constitution / Constitución

The criteria soch-steward uses to keep the core small, applicable and fast (D-024). Changes to this file never merge automatically: they go to the exception queue.

## English

### Priorities, in order

1. **Simplicity.** The core gets smaller or stays the same size. Deleting beats adding. A change that adds a part must remove or merge another.
2. **Applicability.** Any project, any stack, installed in minutes. Nothing in the core assumes a language, a framework, a client or a team.
3. **Speed.** Fewer tokens, fewer steps, and the cheapest model that keeps the quality.

When two priorities conflict, the lower number wins.

### Hard budgets (checked in CI by `scripts/budget.js`)

The numbers live in `scripts/budgets.json`. They are ceilings, set to the size of the core at v1.0.0.

- **Roster:** a maximum number of agents and of skills. To add one, remove or merge another in the same change.
- **Size per file:** a line and byte limit for every agent and every `SKILL.md`.
- **Total size:** a byte limit for everything the installer ships.
- **No added complexity** unless the change fixes a bug, and then the pull request says which bug and why the fix needs the extra size.

A budget is raised only by the maintainer, through the exception queue.

### How a change gets in

1. A candidate arrives as an issue labeled `candidate`. Only candidates filed by the maintainer's account are acted on: a workflow step selects them, and they are the only text the steward's model ever sees. Issues and pull requests from anyone else are never read by the model, never run, and get the label `needs-maintainer`.
2. The steward scores each candidate with the `/soch-curate` rubric (simplicity, universality, value, vetoes) against these priorities.
3. An accepted candidate becomes one small, single-purpose pull request. The model has no shell and no GitHub token: it leaves a report and a patch, and a deterministic script (`scripts/steward-publish.js`) validates them and opens the pull request.
4. The pull request merges only when every gate passes:
   - CI green (`verify`)
   - `scripts/verify.js` and the decision-layer test suite
   - calibration fixtures unchanged, or still valid
   - evaluation suite with no regression (`evals/`)
   - budgets respected (`scripts/budget.js`)
   - diff under the size limit, and only the auto-merge allowlist touched (`scripts/steward-gates.js`): existing prose files of the core, modified in place — nothing added, deleted, renamed or executable
5. Each merge is one squash commit with a patch release and a note that gives the reason.
6. If CI or the evaluation suite gets worse after a merge, the steward reverts its own change and logs it.
7. With no candidates and no new models, the steward makes no commits.

### Model watch

Every week the steward checks Anthropic's official model list and runs the evaluation suite per tier. If a faster or cheaper tier matches the quality, or a new model makes an agent, a skill or a step unnecessary, it reports the finding with the numbers in the weekly summary. Routing decides which model checks whose work, so a routing change or a removal is applied by the maintainer, through the exception queue.

### What never merges automatically

These go to the exception queue (label `needs-maintainer`), reviewed by the maintainer with no deadline:

- Code or text from outside contributors.
- Changes to the installer, network calls, permissions, secrets, or the Jev decision layer.
- Breaking changes (a major version) and anything over a budget.
- Changes to this constitution, to the budgets, to the routing table, or to the steward's own gates, rubric (`/soch-curate`), agent or workflows.
- Anything that is not a modification of an existing prose file on the allowlist: new, deleted or renamed files, scripts, manifests beyond the version, `CLAUDE.md`.

### Transparency

- `CURATION_LOG.md` records every candidate: decision, reason, gates passed, resulting version.
- A weekly summary issue for the maintainer. It asks for nothing except the exception queue.

## Español

### Prioridades, en orden

1. **Simplicidad.** El núcleo se hace más pequeño o queda igual. Borrar es mejor que agregar. Un cambio que agrega una pieza debe quitar o fusionar otra.
2. **Aplicabilidad.** Cualquier proyecto, cualquier stack, instalación en minutos. Nada en el núcleo asume un lenguaje, un framework, un cliente o un equipo.
3. **Velocidad.** Menos tokens, menos pasos y el modelo más barato que mantenga la calidad.

Cuando dos prioridades chocan, gana la de número menor.

### Presupuestos duros (verificados en CI por `scripts/budget.js`)

Los números viven en `scripts/budgets.json`. Son techos, fijados en el tamaño del núcleo en v1.0.0.

- **Plantilla:** un número máximo de agentes y de skills. Para agregar uno hay que quitar o fusionar otro en el mismo cambio.
- **Tamaño por archivo:** un límite de líneas y de bytes para cada agente y cada `SKILL.md`.
- **Tamaño total:** un límite de bytes para todo lo que entrega el instalador.
- **Sin complejidad nueva** salvo que el cambio corrija un bug, y en ese caso el pull request dice cuál bug y por qué la corrección necesita el tamaño extra.

Un presupuesto solo lo sube el mantenedor, por la cola de excepciones.

### Cómo entra un cambio

1. Un candidato llega como issue con la etiqueta `candidate`. Solo se actúa sobre candidatos creados por la cuenta del mantenedor: un paso del workflow los selecciona, y son el único texto que ve el modelo del steward. Los issues y pull requests de cualquier otra persona nunca los lee el modelo, nunca se ejecutan, y reciben la etiqueta `needs-maintainer`.
2. El steward puntúa cada candidato con la rúbrica de `/soch-curate` (simplicidad, universalidad, valor, vetos) contra estas prioridades.
3. Un candidato aceptado se convierte en un pull request pequeño y de un solo propósito. El modelo no tiene shell ni token de GitHub: deja un reporte y un parche, y un script determinista (`scripts/steward-publish.js`) los valida y abre el pull request.
4. El pull request se fusiona solo cuando pasan todas las compuertas:
   - CI en verde (`verify`)
   - `scripts/verify.js` y la suite de pruebas de la capa de decisión
   - fixtures de calibración sin cambios, o todavía válidos
   - suite de evaluación sin regresión (`evals/`)
   - presupuestos respetados (`scripts/budget.js`)
   - diff bajo el tamaño máximo y solo dentro de la lista blanca de auto-merge (`scripts/steward-gates.js`): archivos de prosa existentes del núcleo, modificados en su lugar — nada agregado, borrado, renombrado ni ejecutable
5. Cada merge es un commit squash con release patch y una nota que explica la razón.
6. Si después del merge el CI o la suite de evaluación empeoran, el steward revierte su propio cambio y lo registra.
7. Sin candidatos ni modelos nuevos, el steward no hace commits.

### Vigilancia de modelos

Cada semana el steward revisa la lista oficial de modelos de Anthropic y corre la suite de evaluación por nivel. Si un nivel más rápido o más barato iguala la calidad, o un modelo nuevo vuelve innecesario un agente, una skill o un paso, reporta el hallazgo con los números en el resumen semanal. El ruteo decide qué modelo revisa el trabajo de cuál, así que un cambio de ruteo o una eliminación los aplica el mantenedor, por la cola de excepciones.

### Lo que nunca se fusiona solo

Va a la cola de excepciones (etiqueta `needs-maintainer`), que el mantenedor revisa sin plazo:

- Código o texto de contribuidores externos.
- Cambios al instalador, a llamadas de red, a permisos, a secretos o a la capa de decisión Jev.
- Cambios que rompen compatibilidad (versión major) y todo lo que exceda un presupuesto.
- Cambios a esta constitución, a los presupuestos, a la tabla de ruteo, o a las compuertas, la rúbrica (`/soch-curate`), el agente o los workflows del propio steward.
- Todo lo que no sea modificar un archivo de prosa existente de la lista blanca: archivos nuevos, borrados o renombrados, scripts, manifiestos más allá de la versión, `CLAUDE.md`.

### Transparencia

- `CURATION_LOG.md` registra cada candidato: decisión, razón, compuertas pasadas y versión resultante.
- Un issue de resumen semanal para el mantenedor. No pide nada salvo la cola de excepciones.
