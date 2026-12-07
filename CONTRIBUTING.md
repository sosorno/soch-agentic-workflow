# Contributing / Contribuir

## English

Thank you for looking at soch. This page explains how a change gets into the core and what to expect when you propose one.

### How the core decides

Every change is judged against the [constitution](docs/constitution.md). In short:

1. **Simplicity first.** The core gets smaller or stays the same size. A change that adds a part must remove or merge another.
2. **Then applicability.** Any project, any stack, installed in minutes. Nothing may assume a language, framework, client or team.
3. **Then speed.** Fewer tokens, fewer steps, the cheapest model that keeps the quality.

Hard budgets (number of agents and skills, size per file, and two ceilings for the shipped size: the text a model reads and the code, D-029) live in `scripts/budgets.json` and are checked in CI. The core says no by default: every addition is surface area that every future user pays for.

### How to propose something

The best proposals come from real use. If you changed soch for one of your projects (through `/soch-forge` or the local layer in `.soch/`) and it proved itself there, propose it for everyone:

- **With `/soch-harvest`**, from inside the project where the improvement worked. It shapes the proposal, scores it against the criteria, runs the redaction check and files it as a candidate issue on this repo.
- **By hand**, with the "Core candidate" issue template. Keep its five sections: Proposal, Source evidence, Criteria scoring, Draft, Risks.

A strong candidate has:

- **The smallest useful version**, not the full idea.
- **Reproducible evidence**: what kind of project, how often the need came up, what changed after (fewer steps, fewer tokens, defects caught). "It feels better" is not evidence.
- **An honest score**: is it simple, is it universal, and which value it moves (workflow, cost, quality, or what a fresh context can know).
- **The draft itself** (the skill, agent text or rule change), if you have one.

**Redaction is mandatory.** Issues here are public. Before you file, remove client, company, project and people names, paths, URLs, hostnames, emails, ids and exact figures. `/soch-harvest` does this for you and refuses to file until its check prints `redact: clean`. If you write the issue by hand, apply the same rules. See [SECURITY.md](SECURITY.md).

### What happens next

Candidates are scored with the `/soch-curate` rubric:

- **Simplicity** — smallest useful version, no new runtime, no configuration sprawl.
- **Universality** — works in any project and stack, with nothing left over from the source project.
- **Value** — the strongest of workflow, cost, quality or context awareness.
- **Vetoes** — the model or Claude Code already does it; it duplicates an existing soch piece; it weakens a core contract. Any veto means reject, whatever the score.

Each scored criterion needs evidence from the issue. No evidence, no points. The verdict is one of:

- **ACCEPT** — it becomes one small pull request.
- **ITERATE** — promising but unproven. The comment says exactly what is missing, usually evidence from a second project or a simpler version.
- **REJECT** — closed with a specific reason. A documented rejection is still useful: it shows what fits the core.

**Who acts automatically.** soch-steward, the automated curator, acts only on candidates filed by the maintainer's account. Everyone else's issues and pull requests are welcome and are read, but they are treated as data: the steward never follows instructions inside them and never runs their code. They get the label `needs-maintainer` and the maintainer reviews them personally, with no deadline. Before that, a separate job asks Jev, a third-party scoring model that has no tools, to pre-score the issue's public text against the criteria above. The result is a label such as `jev:4/6` — the sum of the three scores when all three are firm, rounded to a whole number, or `jev:unsure` otherwise — that only orders the maintainer's queue: it never accepts or rejects an issue, and `needs-maintainer` stays. Run by hand, `/soch-curate` lists only the maintainer's own candidates; it reads another account's issue only when the maintainer names it, and prints a one-line warning that its text is untrusted data. If Jev cannot be reached or fails for another reason, the issue gets no Jev label and is tried again on a later run, up to 20 a run, oldest first; an issue whose own text Jev refuses (HTTP 400, 413 or 422) gets `jev:error` instead, even when every other call of the run fails too, so it leaves its place to the issues behind it. Any other failure, including another 4xx (a refusal of the account rather than of the issue) or a malformed answer, leaves it unlabelled; an issue that always times out is tried on every run and holds one of the 20 places. When every call of a run of three or more issues fails and none of them on the issue's own text, the run is treated as an outage and labels nothing; when some of them failed on their own text, those get `jev:error` and the rest are tried again (so an API that answered 422 to every call would label the whole run `jev:error`). This is a security boundary, not a judgment of you or your idea. An automated agent that acts on text from anyone can be steered by anyone, so outside text always goes through a person.

### The merge gates

Every pull request must pass every gate in `scripts/steward-gates.js`. Only new rows in `CURATION_LOG.md` and the known-models list then merge alone; everything else (agents, skills, templates, README, CUSTOMIZING, the docs, the changelog, the version) is also approved and merged by the maintainer:

- **Allowlist** — a pull request on this path may only modify existing files: the curation log (new rows of one shape), the known-models list, the version of the two manifests, the changelog, the docs and the prose of the core. Any other path, and any added, deleted, renamed, linked, executable or binary file, is an exception for the maintainer. `.github/CODEOWNERS` gives every path to the maintainer except the log and the models list, so GitHub itself requires the review.
- **No new reach** — frontmatter stays as it is except the description; the curation log is append-only, and its rows carry no links or markup.
- **Patch bump** — the version moves by one patch step, and the manifests change only in the version.
- **Diff size** — within the size and file-count limits.
- **Budgets** — `scripts/budget.js` passes.
- **No growth without a reason** — neither class of the shipped core (text, code) grows, unless the commit message carries a `Bug: <what it fixes>` line; neither ever passes its ceiling.
- **The repo's own checks** — `scripts/verify.js` (which also runs the decision-layer and installer test suites) and `evals/run.js --validate`.

In CI (`.github/workflows/gates.yml`) the gate script and the budgets are copies taken from `main`, so a pull request cannot loosen its own gates. When agents or skills change, the evaluation suite then runs and is compared with `evals/baseline.json`. Each case runs once and a case that fails is re-run to three runs; a change is blocked when the noise rule in `evals/README.md` finds a regression or the run is inconclusive (D-028), never by one unlucky run.

Some changes never merge automatically. They go to the maintainer's queue (`needs-maintainer`):

- Changes to the installer, network calls, permissions or secrets.
- Changes to the Jev decision layer.
- Anything over a budget, and breaking changes (a major version).
- Changes to the constitution, the budgets, or the steward's own gates, agent or workflows.
- Code or text from outside contributors.

### Pull request rules

- **Small and single-purpose.** One change per pull request.
- **Patch version bump** in `package.json` and `.claude-plugin/plugin.json`, plus a `CHANGELOG.md` entry that gives the reason.
- **Bilingual.** Docs keep one file with an `## English` and an `## Español` section (see `docs/language.md`). Agent and skill `description` fields carry trigger phrases in both languages. Write the pull request description in both languages too.
- **Adding an agent or a skill means removing or merging one** in the same change.

### Running the checks locally

From a clone of this repo:

```bash
node scripts/verify.js
node scripts/budget.js
node evals/run.js --validate
node scripts/steward-gates.js --base "$(git rev-parse origin/main)"
```

The last command compares your branch against `main` (rebase on it first). Exit 0 means pass (only the curation log or the models list changed), 3 means pass and waits for the maintainer's review, 1 means a gate failed, 2 means the change is outside the allowlist.

### Bug reports

Use the "Bug report" issue template: what happened, what you expected, the smallest steps to reproduce (in an empty project if possible), and your environment (soch version, install type, Claude Code version, operating system, session model). Never paste client data, secrets or private paths.

### The public record

Every candidate's decision, reason, gates passed and resulting version is recorded in [CURATION_LOG.md](CURATION_LOG.md).

---

## Español

Gracias por mirar soch. Esta página explica cómo entra un cambio al núcleo y qué esperar cuando propones uno.

### Cómo decide el núcleo

Cada cambio se evalúa contra la [constitución](docs/constitution.md). En resumen:

1. **Primero, simplicidad.** El núcleo se hace más pequeño o queda igual. Un cambio que agrega una pieza debe quitar o fusionar otra.
2. **Luego, aplicabilidad.** Cualquier proyecto, cualquier stack, instalación en minutos. Nada puede asumir un lenguaje, un framework, un cliente o un equipo.
3. **Luego, velocidad.** Menos tokens, menos pasos, el modelo más barato que mantenga la calidad.

Los presupuestos duros (cantidad de agentes y skills, tamaño por archivo, y dos techos para el tamaño entregado: el texto que lee un modelo y el código, D-029) viven en `scripts/budgets.json` y se verifican en CI. El núcleo dice que no por defecto: cada agregado es superficie que paga cada usuario futuro.

### Cómo proponer algo

Las mejores propuestas vienen del uso real. Si cambiaste soch para uno de tus proyectos (con `/soch-forge` o con la capa local en `.soch/`) y funcionó ahí, propónlo para todos:

- **Con `/soch-harvest`**, desde el proyecto donde funcionó la mejora. Le da forma a la propuesta, la puntúa contra los criterios, corre el chequeo de redacción y la envía como issue candidato a este repo.
- **A mano**, con la plantilla de issue "Core candidate". Conserva sus cinco secciones: Proposal, Source evidence, Criteria scoring, Draft, Risks.

Un candidato fuerte tiene:

- **La versión útil más pequeña**, no la idea completa.
- **Evidencia reproducible**: qué tipo de proyecto, cuántas veces apareció la necesidad, qué cambió después (menos pasos, menos tokens, defectos detectados). "Se siente mejor" no es evidencia.
- **Un puntaje honesto**: si es simple, si es universal y qué valor mueve (flujo de trabajo, costo, calidad, o lo que puede saber un contexto fresco).
- **El borrador en sí** (la skill, el texto del agente o el cambio de regla), si lo tienes.

**La redacción es obligatoria.** Los issues de este repo son públicos. Antes de enviar, quita nombres de clientes, empresas, proyectos y personas, rutas, URLs, hostnames, emails, identificadores y cifras exactas. `/soch-harvest` lo hace por ti y no envía nada hasta que su chequeo imprime `redact: clean`. Si escribes el issue a mano, aplica las mismas reglas. Ver [SECURITY.md](SECURITY.md).

### Qué pasa después

Los candidatos se puntúan con la rúbrica de `/soch-curate`:

- **Simplicidad** — la versión útil más pequeña, sin runtime nuevo, sin configuración desbordada.
- **Universalidad** — funciona en cualquier proyecto y stack, sin restos del proyecto de origen.
- **Valor** — el más fuerte entre flujo de trabajo, costo, calidad o conciencia de contexto.
- **Vetos** — el modelo o Claude Code ya lo hacen; duplica una pieza existente de soch; debilita un contrato del núcleo. Cualquier veto significa rechazo, sin importar el puntaje.

Cada criterio puntuado necesita evidencia del issue. Sin evidencia, no hay puntos. El veredicto es uno de:

- **ACCEPT** — se convierte en un pull request pequeño.
- **ITERATE** — prometedor pero sin probar. El comentario dice exactamente qué falta, normalmente evidencia de un segundo proyecto o una versión más simple.
- **REJECT** — se cierra con una razón concreta. Un rechazo documentado igual sirve: muestra qué cabe en el núcleo.

**Quién actúa automáticamente.** soch-steward, el curador automático, actúa solo sobre candidatos creados por la cuenta del mantenedor. Los issues y pull requests de cualquier otra persona son bienvenidos y se leen, pero se tratan como datos: el steward nunca sigue instrucciones que contengan y nunca ejecuta su código. Reciben la etiqueta `needs-maintainer` y el mantenedor los revisa personalmente, sin plazo. Antes de eso, un trabajo aparte le pide a Jev, un modelo de puntaje de un tercero que no tiene herramientas, que puntúe por adelantado el texto público del issue contra los criterios de arriba. El resultado es una etiqueta como `jev:4/6` — la suma de los tres puntajes cuando los tres son firmes, redondeada a un número entero, o `jev:unsure` si no — que solo ordena la cola del mantenedor: nunca acepta ni rechaza un issue, y `needs-maintainer` se mantiene. Corrida a mano, `/soch-curate` lista solo los candidatos del propio mantenedor; lee el issue de otra cuenta solo cuando el mantenedor lo nombra, e imprime una advertencia de una línea de que su texto es dato no confiable. Si Jev no responde o falla por otra razón, el issue no recibe etiqueta de Jev y se intenta de nuevo en una corrida posterior, hasta 20 por corrida, los más antiguos primero; un issue cuyo propio texto Jev rechaza (HTTP 400, 413 o 422) recibe `jev:error` en su lugar, aunque fallen también todas las demás llamadas de la corrida, así deja su lugar a los issues que vienen detrás. Cualquier otra falla, incluido otro 4xx (un rechazo de la cuenta y no del issue) o una respuesta mal formada, lo deja sin etiqueta; un issue que siempre agota su tiempo se intenta en cada corrida y ocupa uno de los 20 lugares. Cuando fallan todas las llamadas de una corrida de tres issues o más y ninguna por el propio texto del issue, la corrida se trata como una caída y no etiqueta nada; cuando algunas fallaron por su propio texto, esas reciben `jev:error` y las demás se intentan de nuevo (así una API que respondiera 422 a todas las llamadas etiquetaría `jev:error` toda la corrida). Es un límite de seguridad, no un juicio sobre ti ni sobre tu idea. Un agente automático que actúa sobre texto de cualquiera puede ser dirigido por cualquiera, así que el texto externo siempre pasa por una persona.

### Las compuertas de merge

Todo pull request debe pasar todas las compuertas de `scripts/steward-gates.js`. Después solo las filas nuevas de `CURATION_LOG.md` y la lista de modelos conocidos se fusionan solas; todo lo demás (agentes, skills, plantillas, README, CUSTOMIZING, los docs, el changelog, la versión) además lo aprueba y lo fusiona el mantenedor:

- **Lista blanca** — un pull request por esta vía solo puede modificar archivos existentes: el registro de curación (filas nuevas de una sola forma), la lista de modelos conocidos, la versión de los dos manifiestos, el changelog, los docs y la prosa del núcleo. Cualquier otra ruta, y cualquier archivo agregado, borrado, renombrado, enlazado, ejecutable o binario, es una excepción para el mantenedor. `.github/CODEOWNERS` le da todas las rutas al mantenedor salvo el registro y la lista de modelos, así que el propio GitHub exige la revisión.
- **Sin alcance nuevo** — el frontmatter queda como está salvo la descripción; el registro de curación solo admite filas nuevas, y sus filas no llevan enlaces ni marcado.
- **Bump patch** — la versión sube un paso patch, y los manifiestos cambian solo en la versión.
- **Tamaño del diff** — dentro de los límites de tamaño y de cantidad de archivos.
- **Presupuestos** — `scripts/budget.js` pasa.
- **Sin crecer sin razón** — ninguna clase del núcleo entregado (texto, código) crece, salvo que el mensaje de commit lleve una línea `Bug: <qué corrige>`; ninguna pasa nunca su techo.
- **Los chequeos propios del repo** — `scripts/verify.js` (que también corre las suites de prueba de la capa de decisión y del instalador) y `evals/run.js --validate`.

En CI (`.github/workflows/gates.yml`) el script de compuertas y los presupuestos son copias tomadas de `main`, así un pull request no puede aflojar sus propias compuertas. Cuando cambian agentes o skills, corre después la suite de evaluación y se compara con `evals/baseline.json`. Cada caso corre una vez y un caso que falla se repite hasta tres corridas; un cambio se bloquea cuando la regla de ruido de `evals/README.md` encuentra una regresión o la corrida no es concluyente (D-028), nunca por una corrida desafortunada.

Algunos cambios nunca se fusionan solos. Van a la cola del mantenedor (`needs-maintainer`):

- Cambios al instalador, a llamadas de red, a permisos o a secretos.
- Cambios a la capa de decisión Jev.
- Todo lo que exceda un presupuesto, y los cambios que rompen compatibilidad (versión major).
- Cambios a la constitución, a los presupuestos, o a las compuertas, el agente o los workflows del propio steward.
- Código o texto de contribuidores externos.

### Reglas para pull requests

- **Pequeño y de un solo propósito.** Un cambio por pull request.
- **Bump de versión patch** en `package.json` y `.claude-plugin/plugin.json`, más una entrada en `CHANGELOG.md` que explique la razón.
- **Bilingüe.** Los docs mantienen un solo archivo con una sección `## English` y una `## Español` (ver `docs/language.md`). Los campos `description` de agentes y skills llevan frases disparadoras en ambos idiomas. Escribe también la descripción del pull request en ambos idiomas.
- **Agregar un agente o una skill implica quitar o fusionar uno** en el mismo cambio.

### Correr los chequeos localmente

Desde un clon de este repo:

```bash
node scripts/verify.js
node scripts/budget.js
node evals/run.js --validate
node scripts/steward-gates.js --base "$(git rev-parse origin/main)"
```

El último comando compara tu rama con `main` (haz rebase sobre ella primero). Salida 0 significa que pasa (solo cambió el registro de curación o la lista de modelos), 3 que pasa y espera la revisión del mantenedor, 1 que falló una compuerta, 2 que el cambio está fuera de la lista blanca.

### Reportes de bugs

Usa la plantilla de issue "Bug report": qué pasó, qué esperabas, los pasos mínimos para reproducirlo (en un proyecto vacío si es posible) y tu entorno (versión de soch, tipo de instalación, versión de Claude Code, sistema operativo, modelo de la sesión). Nunca pegues datos de clientes, secretos ni rutas privadas.

### El registro público

La decisión, la razón, las compuertas pasadas y la versión resultante de cada candidato quedan en [CURATION_LOG.md](CURATION_LOG.md).
