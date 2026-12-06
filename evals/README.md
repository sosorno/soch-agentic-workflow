# soch evals

## English

A **fixed** evaluation suite for the soch core: 4 tiny fixture projects (`projects/`), 5 cases in `suite.json` covering the four task kinds — `kickoff`, `cycle`, `debug`, `verify` — and a zero-dependency runner (`run.js`, Node >= 18). Every check is deterministic (file exists / regex on a file / command exit code and stdout / regex on the session's final text). No LLM grading.

### Commands

| Command | What it does |
|---|---|
| `node evals/run.js --validate` | Offline, no credentials — what CI runs. Schema, unique ids, all kinds covered, fixtures exist, regexes compile; then for every case: fixture + `golden/<id>/pass/` overlay (+ `golden/<id>/output.txt` as the final text) must pass **all** checks, and the bare fixture must fail **at least one**. |
| `node evals/run.js --run --models sonnet,opus [--cases a,b] [--out f]` | Per model × case: copies the fixture to a temp dir, installs soch there (`bin/install.js --project --no-archify`), `git init` + tag `eval-base`, runs `claude -p` headless, applies the checks, and records pass, failed checks, seconds, cost and turns to `results/<UTC date>.json`. Extras: `--budget <usd>` (per-session cap), `--pin-subagents` (subagents run on the model under test too), `--keep` (keep the temp copies). |
| `node evals/run.js --compare <result> [--baseline baseline.json]` | Exit 1 if, for a model in both files, success rate dropped or total cost/time rose more than `suite.json` → `regression` (25% / 25%), over the cases both share. No baseline → says so, exit 0. |
| `node evals/run.js --tiers <result>` | Per kind, the cheapest model whose success rate equals the best — the input to a routing re-tune. |

Headless flags used by `--run`: `--output-format json --max-turns N --permission-mode bypassPermissions --permission-prompts none --setting-sources project,local --no-session-persistence --disallowedTools AskUserQuestion`. `--setting-sources project,local` makes the per-project soch copy win over a global `~/.claude` install (otherwise the global skill would shadow the version under test); auth still comes from your normal login. `TYPESAFE_API_KEY` is removed from the child environment, so the optional Jev layer stays off. No transcript or environment variable is printed or stored.

### How the steward uses it

- **Regression gate:** before merging an agent/skill change, `--run` the affected kinds and `--compare` against `baseline.json`; exit 1 blocks the merge. After an accepted change that legitimately moves cost or time, the new result becomes the baseline (by a human-approved commit).
- **Model watch:** when a new model ships, `--run --models <new>,<current>` (with `--pin-subagents` to test a tier for the whole team: it pins every subagent's model, while effort still follows each task's band), then `--tiers` shows per kind whether a cheaper model matches the best success rate.

**Cost warning:** `--run` drives real Claude Code sessions (subagents included) and spends real money — a full cycle case can cost dollars per model. Start with `--cases` and `--budget`.

### Adding a case

1. Add a fixture under `projects/` (a handful of small files) or reuse one.
2. Add the case to `suite.json`. Its prompt must finish with no human: supply interview answers, pre-confirm the model gate, decline optional suggestions. Checks must not depend on wording a correct run could vary.
3. Add `golden/<id>/pass/` — files that, laid over the fixture, satisfy every file/command check — and `golden/<id>/output.txt` if the case has `output_matches` checks.
4. `node evals/run.js --validate` must exit 0: the golden passes **and** the bare fixture fails at least one check. A check that cannot fail measures nothing.

## Español

Una suite de evaluación **fija** para el núcleo de soch: 4 proyectos fixture mínimos (`projects/`), 5 casos en `suite.json` que cubren los cuatro tipos de tarea — `kickoff`, `cycle`, `debug`, `verify` — y un runner sin dependencias (`run.js`, Node >= 18). Todo chequeo es determinista (archivo existe / regex sobre un archivo / código de salida y stdout de un comando / regex sobre el texto final de la sesión). Sin calificación por LLM.

### Comandos

| Comando | Qué hace |
|---|---|
| `node evals/run.js --validate` | Sin conexión ni credenciales — lo que corre CI. Esquema, ids únicos, todos los tipos cubiertos, fixtures existentes, regex que compilan; luego por caso: fixture + capa `golden/<id>/pass/` (+ `golden/<id>/output.txt` como texto final) debe pasar **todos** los chequeos, y el fixture desnudo debe fallar **al menos uno**. |
| `node evals/run.js --run --models sonnet,opus [--cases a,b] [--out f]` | Por modelo × caso: copia el fixture a un dir temporal, instala soch ahí (`bin/install.js --project --no-archify`), `git init` + tag `eval-base`, corre `claude -p` sin interfaz, aplica los chequeos y registra pass, chequeos fallidos, segundos, costo y turnos en `results/<fecha UTC>.json`. Extras: `--budget <usd>` (tope por sesión), `--pin-subagents` (los subagentes también corren en el modelo evaluado), `--keep` (conserva las copias temporales). |
| `node evals/run.js --compare <result> [--baseline baseline.json]` | Sale con 1 si, para un modelo presente en ambos, la tasa de éxito bajó o el costo/tiempo total subió más de lo que permite `suite.json` → `regression` (25% / 25%), sobre los casos que ambos comparten. Sin baseline → lo dice y sale con 0. |
| `node evals/run.js --tiers <result>` | Por tipo, el modelo más barato cuya tasa de éxito iguala a la mejor — la entrada para reajustar el ruteo. |

Flags sin interfaz que usa `--run`: `--output-format json --max-turns N --permission-mode bypassPermissions --permission-prompts none --setting-sources project,local --no-session-persistence --disallowedTools AskUserQuestion`. `--setting-sources project,local` hace que la copia de soch del proyecto gane sobre una instalación global en `~/.claude` (si no, la skill global ocultaría la versión evaluada); la autenticación sigue saliendo de tu login normal. `TYPESAFE_API_KEY` se quita del entorno del hijo, así la capa opcional Jev queda apagada. Nunca se imprime ni guarda la transcripción ni variables de entorno.

### Cómo la usa el steward

- **Compuerta de regresión:** antes de fusionar un cambio de agente/skill, `--run` sobre los tipos afectados y `--compare` contra `baseline.json`; salida 1 bloquea la fusión. Tras un cambio aceptado que legítimamente mueve costo o tiempo, el nuevo resultado pasa a ser la baseline (con un commit aprobado por un humano).
- **Vigilancia de modelos:** cuando sale un modelo nuevo, `--run --models <nuevo>,<actual>` (con `--pin-subagents` para evaluar un nivel para todo el equipo: fija el modelo de cada subagente, mientras el esfuerzo sigue la banda de cada tarea), luego `--tiers` muestra por tipo si un modelo más barato iguala la mejor tasa de éxito.

**Aviso de costo:** `--run` maneja sesiones reales de Claude Code (subagentes incluidos) y gasta dinero real — un caso de ciclo completo puede costar dólares por modelo. Empieza con `--cases` y `--budget`.

### Agregar un caso

1. Agrega un fixture en `projects/` (pocos archivos pequeños) o reutiliza uno.
2. Agrega el caso a `suite.json`. Su prompt debe terminar sin humano: trae las respuestas de la entrevista, pre-confirma la compuerta de modelo, declina las sugerencias opcionales. Los chequeos no deben depender de redacción que una corrida correcta podría variar.
3. Agrega `golden/<id>/pass/` — archivos que, sobre el fixture, cumplen todo chequeo de archivo/comando — y `golden/<id>/output.txt` si el caso tiene chequeos `output_matches`.
4. `node evals/run.js --validate` debe salir con 0: el golden pasa **y** el fixture desnudo falla al menos un chequeo. Un chequeo que no puede fallar no mide nada.
