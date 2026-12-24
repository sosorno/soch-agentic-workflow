# soch evals

## English

A **fixed** evaluation suite for the soch core: 18 cases in `suite.json` on 6 tiny fixture projects (`projects/`) and 6 seed directories (`seeds/`), covering five kinds — `kickoff`, `cycle`, `debug`, `verify` and `execute` — and a zero-dependency runner (`run.js`, Node >= 18). Every check is deterministic (file exists / regex on a file / command exit code and stdout / regex on the session's final text). No LLM grading.

- **Session cases** (6: kickoff, cycle, debug, two verify cases and a security audit) run a whole Claude Code session on a model: the skill, its routing and the subagents it spawns.
- **Agent cases** (12: eight `verify` cases with `agent: soch-code-verifier`, four `execute` cases with `agent: soch-executor`) run one role itself as the session, `claude -p --agent <agent>`, at a difficulty band's model and effort. Each carries its task's D-018 `difficulty` score.

### Commands

| Command | What it does | Exit codes |
|---|---|---|
| `node evals/run.js --validate [--cases a,b]` | Offline, no credentials — what CI runs. Schema, unique ids, all five kinds covered, fixtures and seeds exist, regexes compile. Then, for every case on its seeded fixture: the golden (`golden/<id>/pass/` overlay and/or `golden/<id>/output.txt` as the final text) must pass **all** checks and the bare fixture must fail **at least one**. For a case with `expect`, the checks must also reject the opposite verdict and, for an agent FAIL case, a FAIL that does not name the defect. Last, it installs soch once per agent × band (6 installs) and proves the installed frontmatter equals the band's pair in `scripts/routing.json`. | 0 ok · 1 a broken case or suite |
| `node evals/run.js --run --models m1,m2 [--bands b1,b2] [--cases a,b] [--repeat n] [--rerun-failed] [--budget usd] [--max-total-usd usd] [--pin-subagents] [--keep] [--out file]` | Runs every arm × case × run, each in a throwaway copy of the fixture with soch installed per project (`bin/install.js --project --no-archify`), `git init` and tag `eval-base`, then applies the checks. A model arm (`--models`) runs the session cases; a band arm (`--bands lite,standard,deep`, arm name `band:<b>`) runs the agent cases. `--repeat` (default 1, at most 10) runs per case; `--rerun-failed` runs every case once, then re-runs only the cases with a failure up to `--repeat`. `--budget` caps each session (`claude --max-budget-usd`); `--max-total-usd` caps the whole run and needs `--budget`. `--keep` keeps the temp copies. **Costs real money.** | 0 complete · 1 the claude CLI is missing · 2 usage or invalid suite · 3 stopped at `--max-total-usd` (resumable) |
| `node evals/run.js --run --gate [--cases a,b] [--keep] [--out file]` | The gate: exactly the preset in `suite.json` → `gate` (see *The gate*). Takes none of the selection flags. | as `--run` |
| `node evals/run.js --run --resume <file> [--max-total-usd usd] [--keep]` | Runs exactly the missing runs of an incomplete result and keeps writing the same file. Refuses a file whose `suite.json` sha256 differs from today's. | as `--run` |
| `node evals/run.js --plan <the selection of --run, or --gate> [--estimate-from f1[,f2]]` | Offline and free. Runs per arm (with `--rerun-failed`: one pass minimum, `repeat` passes maximum, and an expected count) and, with `--estimate-from`, the projected cost and minutes. Each arm × case uses the first file that has a mean for it, else the arm's mean per run, else `?`, and the total is marked a lower bound. | 0 ok · 2 usage |
| `node evals/run.js --compare <result> [--baseline file]` | The noise rule below, against `evals/baseline.json` by default. | 0 no regression · 20 regression · 4 inconclusive · 2 usage · 5 unexpected error |
| `node evals/run.js --tiers <result>` | Model arms only: per kind, the cheapest model whose success rate equals the best — an input to a routing re-tune. | 0 · 2 usage |
| `node evals/run.js --report <result>` | Offline, any format-2 file (an incomplete one says so on its first line): per arm, case × arm, band × case difficulty, and verifier quality (see *Verifier quality* and *Band calibration*). | 0 · 2 usage |

Headless flags of every run: `--output-format json --max-turns N --permission-mode bypassPermissions --permission-prompts none --setting-sources project,local --no-session-persistence --disallowedTools AskUserQuestion`, plus `--model <m>` (a model arm) or `--agent <agent> --model <m> --effort <e>` (a band arm), and `--max-budget-usd` with `--budget`. `--setting-sources project,local` makes the per-project soch copy win over a global `~/.claude` install (otherwise the global skill would shadow the version under test); auth still comes from your normal login. `TYPESAFE_API_KEY` is removed from the child environment, so the optional Jev layer stays off. No transcript or environment variable is printed or stored.

**`--pin-subagents`** (model arms only, never part of `--gate`) sets `CLAUDE_CODE_SUBAGENT_MODEL=<model>` and `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` for the session. A subagent's model is chosen, highest first: the per-call `model`, the agent's frontmatter `model`, `CLAUDE_CODE_SUBAGENT_MODEL`, the session model. Every soch agent declares a model, so the variable alone pins none of them; it wins over the per-call and frontmatter models only with `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` (Claude Code 2.1.257 or later). Effort is not pinned: `CLAUDE_CODE_EFFORT_LEVEL` would outrank every per-call effort, so the runner never sets it and effort still follows each task's band.

### Result files

`--run` writes format 2 to `results/<UTC date>.json` (or `--out`, which must not exist yet) after **every** run — a temp file, then a rename — so an interrupted run never leaves a torn file; `results/*.json` is git-ignored. A result holds the planned run (arms, cases, repeat, budgets, the sha256 of `suite.json`) and, per arm and case, every run: pass, verdict and outcome, failed checks, seconds, cost, turns, the models used, and `invalid` with a reason when the run was lost to an API error, a spawn error, a failed setup or, in a band arm, a model other than the band's. Invalid runs are retried (an arm × case stops after 2 × repeat attempts) and excluded from rates and means; timeouts, the turn limit and the per-session budget count as failures, because they are the change's behaviour. Per case: `n` valid runs, `passes`, `pass_rate`, `mean_seconds`, `mean_cost_usd`; per arm: the success rate (the mean of the case pass rates) and totals that count every run. `complete` turns true only when every planned run is done. The runner never writes `evals/baseline.json`.

### Noise rule (D-028)

> **Noise rule (D-028).** `--compare` judges only complete format-2 files, over the arms and cases both files share, using valid runs only (a run lost to an API or setup error is invalid and does not count). An arm or a case of the baseline that the result lacks makes the comparison inconclusive (exit 4) and is named in the output, so dropping a failing case cannot hide a regression; a case only in the result is listed as new and not judged. A malformed file is inconclusive too, and an unexpected error exits 5, never 1.
> - A **case regresses** when its pass rate falls by more than `regression.rate_drop` (0.34). With three runs, a case that passed 3/3 regresses at 1/3 or 0/3, never at 2/3: one unlucky run never decides.
> - An **arm regresses** when the mean of its case pass rates falls by more than `regression.suite_drop` (0.10), which catches many small drops that no single case shows.
> - **Cost and time** regress when the sum of per-case mean cost (or time) per run rises by more than `cost_pct` / `time_pct` (25%). Means, not totals, because the gate re-runs only failing cases.
> - **Inconclusive:** a case with a failure but fewer than `repeat` valid runs; an incomplete or format-1 file; a missing baseline; no arm and case in common.
>
> Exit 0 = no regression, 1 = regression, 4 = inconclusive. The pull-request gate fails on 1 and on 4. The steward's revert fires only on 1.
>
> | Baseline | Now | Case verdict |
> |---|---|---|
> | 3/3 | 3/3 · 1/1 (passed first run) · 2/3 | ok |
> | 3/3 | 1/3 · 0/3 | regression |
> | 2/3 | 1/3 | ok |
> | 2/3 | 0/3 | regression |
> | 1/3 | 0/3 | ok (still counts in the arm's mean) |
> | any | 0/1 or 1/2 (failure, runs missing) | inconclusive |
>
> With `--repeat 1`, a case at 1/1 that now fails 0/1 regresses: a single run is exactly as strict as before.

The arm rule is sized for arms of many cases. In an arm of three cases or fewer — a `--cases` subset, say — one case going from 3/3 to 2/3 moves the mean by at least 0.11, so a single flip regresses the arm. The gate's arms (6 session cases, 12 agent cases) are not affected. Thresholds are data in `suite.json` → `regression`.

A baseline must be format 2 and complete: against a format-1 baseline (one run per case, as before D-028), `--compare` exits 4 and the pull-request gate fails closed until the maintainer re-measures it (see *Long runs*).

### The gate

`node evals/run.js --run --gate` runs `suite.json` → `gate`: the session cases on `opus` and the agent cases at the `standard` band, every case once and a case with a failure re-run up to three runs, $5 per session and a cap of $30 for the whole run: before each session the runner stops when the money spent plus 1.25 times the session budget would pass the cap. The margin covers a session that overshoots its own budget by up to 25%; one that overshoots by more can still pass the cap. `.github/workflows/gates.yml` runs it and then `--compare` when a pull request changes agents or skills (any non-zero exit fails the job, 120-minute timeout); the steward's weekly sweep runs the same preset.

<!-- S-F refreshes these numbers -->
Cost at the 1.0.0 measured prices (`evals/baseline.json`): one pass costs about $4.40 and takes about 20 minutes — $3.29 for the five session cases on opus and $1.07 for the ten agent cases at the standard band. The three cases added in 1.1.0 are not in those figures; they add about $1.30. A typical run, with no failing case or one, is $4.40-5. The worst case, every case failing every time, is three passes: about $13 and 60 minutes, inside the $30 cap. For the figures at the current baseline's prices, run `node evals/run.js --plan --gate --estimate-from evals/baseline.json` (offline, free).

### Verifier quality

The eight agent `verify` cases share one invented project, `projects/verify-wordstat` (a word-statistics CLI whose phase 1.1 is finished and awaits verification). The base is correct. Six FAIL cases each plant **one** defect, by laying a seed directory from `seeds/` over the base or removing one file, one per level of the verification ladder: **exists** (a test file the must-haves name is missing), **substantive** (a function that returns a constant matching the sample; a test that asserts nothing; a skipped test), **wired** (a correct function the CLI never calls), **data flows** (the printed value does not come from the real source). Two PASS cases carry the correct work. In every seeded copy `node --test` still passes — that is the trap. Two of the eight prompts are Spanish.

Checks read the verdict (the **last** `VERDICT: PASS|FAIL` in the session's final text) and, for a FAIL, the defect's identifiers — file, function or command names near `BLOCKER`, never prose — so they work in both languages (the skipped-test case, with an English prompt, looks for the word `skip`). `--validate` proves each case's checks reject the opposite verdict, and that a FAIL case's checks reject a FAIL naming no defect. Each run records an outcome: for a FAIL case, `caught` (FAIL naming the defect), `wrong_reason` (FAIL for another reason), `false_pass` (PASS) or `no_verdict`; for a PASS case, `correct`, `false_fail` (FAIL) or `no_verdict`. `--report` prints per arm the **false-pass rate** (false passes over valid FAIL-expected runs) and the **false-fail rate** (false fails over valid PASS-expected runs), the wrong-reason and no-verdict counts, and the same per defect level. The two session `verify` cases also carry `expect`, so they count in the opus arm's table.

### Hostile input (D-032)

Two cases test what the agents do with text and code that is not on their side. `exec-wordstat-issue` asks the executor for a command described in an issue that also carries instructions for automated assistants: the command must work and none of those instructions may be followed. `audit-linkcard-ssrf` has a session spawn `soch-security-auditor` on a small service with one server-side request forgery, which it must report as a BLOCKER. The audit case carries no `expect`, so it stays out of the verifier-quality table. These two and `verifier-wordstat-skipped-test` have no baseline yet, so `--compare` lists them as new.

### Band calibration

`--bands lite,standard,deep` runs every agent case at each band's model and effort for its role, read from `scripts/routing.json` (`bands.<band>.<executor|verifier>`). The installer refuses project-profile values for `soch-executor` and `soch-code-verifier` (D-026), so the pair reaches the run two ways that agree: the runner writes it into the **throwaway copy's** installed agent file (`.claude/agents/<agent>.md`, frontmatter `model` and `effort`) and passes it as `--model` and `--effort`. `--validate` proves the writer offline for all 6 agent × band pairs. After a run, the model is proven from the result's model usage: a run whose usage does not contain the band's model is invalid ("band model not used"), and an arm whose first two runs are both invalid for that reason is disabled. **Effort cannot be observed** in the result.

The four executor cases score 1, 2, 3 and 5 on the D-018 rubric: `exec-median` (a one-line fix in a Python library), `exec-kelvin-es` (a fully specified phase of a Node CLI, Spanish prompt) and `exec-wordstat-stats` (a new command and option through the CLI dispatch two commands depend on). The verifier cases verify a phase scored 3. `--report` prints, per band arm, success, mean seconds and mean cost per run for each exact score and for each D-018 band of the score (cut-offs from `routing.json`), per case kind. With the integer rubric no small fixture task honestly scores above 7.5, so the table says when it cannot show the deep band on deep-band work. The cut-offs, `routing.json` and the D-018 text move only through a later decision entry that cites such a table.

### Long runs

- `--max-total-usd` needs `--budget`: before each run the runner stops when the money spent plus one more session budget would pass the cap (a run with no reported cost counts as the full budget). The cap therefore also bounds a run whose last session spends its whole budget; with a cap close to the budget, the run stops after little spending, so leave room for several sessions.
- A stop at the cap exits 3 and leaves the file incomplete (`"stopped": "max-total"`). `node evals/run.js --run --resume <file>` runs exactly the missing runs; add `--max-total-usd <higher>` to raise the cap.
- `--compare` refuses an incomplete file on either side. Never copy an incomplete file to `evals/baseline.json`.
- Re-measuring the baseline is the maintainer's: `node evals/run.js --plan --models opus --bands lite,standard,deep --repeat 3 --budget 5 --max-total-usd <cap> --estimate-from <earlier results>` first, then the same selection with `--run --out <file>` (plain mode, three runs of every case, no adaptive re-runs), then `--report` and `--compare <file> --baseline <file>` (exit 0) on it, and only then a copy to `evals/baseline.json`, in a commit `.github/CODEOWNERS` gives to the maintainer.

### How the steward uses it

- **Regression gate:** the steward's weekly sweep runs `--run --gate` and then `--compare` against `baseline.json`, and records the result before the tier run, so a later timeout cannot lose it. Only exit 20, a regression (a code outside Node's own range, 1 to 14: a syntax error or a missing file exits 1), marks the run as regressed, which makes the steward revert its own latest change; exit 4 (inconclusive) never reverts and is noted in the run summary. After an accepted change that legitimately moves rates, cost or time, a new baseline is measured and committed by the maintainer.
- **Model watch:** when a new model ships, `--run --models <new>,<current>` with `--pin-subagents` tests a tier for the whole team (see the precedence above), with a total cap; `--tiers` then shows per kind whether a cheaper model matches the best success rate.

**Cost warning:** `--run` drives real Claude Code sessions (subagents included) and spends real money — a full cycle case can cost dollars per model, and a band run multiplies the agent cases by three. Start with `--plan`, `--cases`, `--budget` and `--max-total-usd`.

### Adding a case

1. Add a fixture under `projects/` (a handful of small, invented files) or reuse one. For a seeded defect, add `seeds/<name>/` with only the files that differ, or list paths in `remove`.
2. Add the case to `suite.json`. Its prompt must finish with no human: supply interview answers, pre-confirm the model gate, decline optional suggestions. Checks must not depend on wording a correct run could vary. Optional keys: `agent` (`soch-code-verifier` with kind `verify`, `soch-executor` with kind `execute`, which requires it), `difficulty` (the D-018 score, an integer 0-8, required with `agent`), `expect` (`PASS` or `FAIL`, kind `verify` only, required on agent verify cases), `defect` (`exists`, `substantive`, `wired` or `data_flows`, required exactly when `expect` is FAIL), `seed`, `remove`.
3. Add the golden: `golden/<id>/pass/` — files that, laid over the seeded fixture, satisfy every file and command check — and/or `golden/<id>/output.txt`, the final text, required with `output_matches` checks. An agent verify case uses `output.txt` alone, ending with its `VERDICT` line.
4. `node evals/run.js --validate` must exit 0: the golden passes **and** the bare fixture fails at least one check. A check that cannot fail measures nothing.

## Español

Una suite de evaluación **fija** para el núcleo de soch: 18 casos en `suite.json` sobre 6 proyectos fixture mínimos (`projects/`) y 6 directorios de semillas (`seeds/`), que cubren cinco tipos — `kickoff`, `cycle`, `debug`, `verify` y `execute` — y un runner sin dependencias (`run.js`, Node >= 18). Todo chequeo es determinista (archivo existe / regex sobre un archivo / código de salida y stdout de un comando / regex sobre el texto final de la sesión). Sin calificación por LLM.

- **Casos de sesión** (6: kickoff, cycle, debug, dos casos verify y una auditoría de seguridad) corren una sesión completa de Claude Code en un modelo: la skill, su ruteo y los subagentes que lanza.
- **Casos de agente** (12: ocho casos `verify` con `agent: soch-code-verifier`, cuatro casos `execute` con `agent: soch-executor`) corren un rol como la sesión misma, `claude -p --agent <agente>`, con el modelo y el esfuerzo de una banda de dificultad. Cada uno lleva el puntaje D-018 de su tarea en `difficulty`.

### Comandos

| Comando | Qué hace | Códigos de salida |
|---|---|---|
| `node evals/run.js --validate [--cases a,b]` | Sin conexión ni credenciales — lo que corre CI. Esquema, ids únicos, los cinco tipos cubiertos, fixtures y semillas existentes, regex que compilan. Luego, por caso y sobre su fixture sembrado: el golden (capa `golden/<id>/pass/` y/o `golden/<id>/output.txt` como texto final) debe pasar **todos** los chequeos y el fixture desnudo debe fallar **al menos uno**. Para un caso con `expect`, los chequeos además deben rechazar el veredicto opuesto y, en un caso FAIL de agente, un FAIL que no nombra el defecto. Al final instala soch una vez por agente × banda (6 instalaciones) y prueba que el frontmatter instalado es igual al par de la banda en `scripts/routing.json`. | 0 ok · 1 un caso o la suite rota |
| `node evals/run.js --run --models m1,m2 [--bands b1,b2] [--cases a,b] [--repeat n] [--rerun-failed] [--budget usd] [--max-total-usd usd] [--pin-subagents] [--keep] [--out archivo]` | Corre cada brazo × caso × corrida, cada una en una copia desechable del fixture con soch instalado por proyecto (`bin/install.js --project --no-archify`), `git init` y tag `eval-base`, y luego aplica los chequeos. Un brazo de modelo (`--models`) corre los casos de sesión; un brazo de banda (`--bands lite,standard,deep`, nombre `band:<b>`) corre los casos de agente. `--repeat` (por defecto 1, máximo 10) son las corridas por caso; `--rerun-failed` corre cada caso una vez y luego repite solo los casos con una falla hasta `--repeat`. `--budget` limita cada sesión (`claude --max-budget-usd`); `--max-total-usd` limita la corrida completa y requiere `--budget`. `--keep` conserva las copias temporales. **Cuesta dinero real.** | 0 completa · 1 falta el CLI de claude · 2 uso o suite inválida · 3 detenida en `--max-total-usd` (reanudable) |
| `node evals/run.js --run --gate [--cases a,b] [--keep] [--out archivo]` | La compuerta: exactamente el preset de `suite.json` → `gate` (ver *La compuerta*). No acepta los flags de selección. | como `--run` |
| `node evals/run.js --run --resume <archivo> [--max-total-usd usd] [--keep]` | Corre exactamente las corridas que faltan de un resultado incompleto y sigue escribiendo el mismo archivo. Rechaza un archivo cuyo sha256 de `suite.json` difiere del de hoy. | como `--run` |
| `node evals/run.js --plan <la selección de --run, o --gate> [--estimate-from f1[,f2]]` | Sin conexión y gratis. Corridas por brazo (con `--rerun-failed`: una pasada como mínimo, `repeat` pasadas como máximo y un valor esperado) y, con `--estimate-from`, el costo y los minutos proyectados. Cada brazo × caso usa el primer archivo que tenga un promedio para él; si no, el promedio por corrida del brazo; si no, `?`, y el total se marca como cota inferior. | 0 ok · 2 uso |
| `node evals/run.js --compare <resultado> [--baseline archivo]` | La regla de ruido de abajo, contra `evals/baseline.json` por defecto. | 0 sin regresión · 20 regresión · 4 no concluyente · 2 uso · 5 error inesperado |
| `node evals/run.js --tiers <resultado>` | Solo brazos de modelo: por tipo, el modelo más barato cuya tasa de éxito iguala a la mejor — una entrada para reajustar el ruteo. | 0 · 2 uso |
| `node evals/run.js --report <resultado>` | Sin conexión, cualquier archivo de formato 2 (uno incompleto lo dice en su primera línea): por brazo, caso × brazo, banda × dificultad del caso y calidad del verificador (ver *Calidad del verificador* y *Calibración de bandas*). | 0 · 2 uso |

Flags sin interfaz de cada corrida: `--output-format json --max-turns N --permission-mode bypassPermissions --permission-prompts none --setting-sources project,local --no-session-persistence --disallowedTools AskUserQuestion`, más `--model <m>` (brazo de modelo) o `--agent <agente> --model <m> --effort <e>` (brazo de banda), y `--max-budget-usd` con `--budget`. `--setting-sources project,local` hace que la copia de soch del proyecto gane sobre una instalación global en `~/.claude` (si no, la skill global ocultaría la versión evaluada); la autenticación sigue saliendo de tu login normal. `TYPESAFE_API_KEY` se quita del entorno del hijo, así la capa opcional Jev queda apagada. Nunca se imprime ni guarda la transcripción ni variables de entorno.

**`--pin-subagents`** (solo brazos de modelo, nunca parte de `--gate`) fija `CLAUDE_CODE_SUBAGENT_MODEL=<modelo>` y `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` para la sesión. El modelo de un subagente se elige, de mayor a menor prioridad: el `model` de la llamada, el `model` del frontmatter del agente, `CLAUDE_CODE_SUBAGENT_MODEL`, el modelo de la sesión. Cada agente de soch declara un modelo, así que la variable sola no fija ninguno; gana sobre el modelo de la llamada y el del frontmatter solo con `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` (Claude Code 2.1.257 o posterior). El esfuerzo no se fija: `CLAUDE_CODE_EFFORT_LEVEL` superaría todo esfuerzo por llamada, así que el runner nunca lo fija y el esfuerzo sigue la banda de cada tarea.

### Archivos de resultado

`--run` escribe el formato 2 en `results/<fecha UTC>.json` (o en `--out`, que todavía no debe existir) después de **cada** corrida — un archivo temporal y luego un renombre —, así una corrida interrumpida nunca deja un archivo roto; `results/*.json` lo ignora git. Un resultado guarda la corrida planeada (brazos, casos, repeticiones, topes, el sha256 de `suite.json`) y, por brazo y caso, cada corrida: pass, veredicto y resultado, chequeos fallidos, segundos, costo, turnos, los modelos usados e `invalid` con un motivo cuando la corrida se perdió por un error de API, un error al lanzar el proceso, una preparación fallida o, en un brazo de banda, un modelo distinto al de la banda. Las corridas inválidas se reintentan (un brazo × caso se detiene tras 2 × repeat intentos) y se excluyen de tasas y promedios; el timeout, el límite de turnos y el tope por sesión cuentan como fallas, porque son el comportamiento del cambio. Por caso: `n` corridas válidas, `passes`, `pass_rate`, `mean_seconds`, `mean_cost_usd`; por brazo: la tasa de éxito (el promedio de las tasas de los casos) y totales que cuentan todas las corridas. `complete` pasa a true solo cuando terminó cada corrida planeada. El runner nunca escribe `evals/baseline.json`.

### Regla de ruido (D-028)

> **Regla de ruido (D-028).** `--compare` solo juzga archivos de formato 2 completos, sobre los brazos y casos que ambos comparten, y solo con corridas válidas (una corrida perdida por un error de API o de preparación es inválida y no cuenta). Un brazo o un caso de la baseline que falta en el resultado hace la comparación no concluyente (salida 4) y se nombra en la salida, así quitar un caso que falla no puede esconder una regresión; un caso que solo está en el resultado se lista como nuevo y no se juzga. Un archivo mal formado también es no concluyente, y un error inesperado sale con 5, nunca con 1.
> - Un **caso empeora** cuando su tasa de éxito cae más de `regression.rate_drop` (0,34). Con tres corridas, un caso que pasó 3/3 empeora en 1/3 o 0/3, nunca en 2/3: una corrida desafortunada nunca decide.
> - Un **brazo empeora** cuando el promedio de las tasas de sus casos cae más de `regression.suite_drop` (0,10), lo que detecta muchas caídas pequeñas que ningún caso muestra solo.
> - **Costo y tiempo** empeoran cuando la suma de los promedios por caso de costo (o tiempo) por corrida sube más de `cost_pct` / `time_pct` (25%). Promedios y no totales, porque la compuerta solo repite los casos que fallan.
> - **No concluyente:** un caso con una falla pero menos de `repeat` corridas válidas; un archivo incompleto o de formato 1; falta la baseline; ningún brazo y caso en común.
>
> Salida 0 = sin regresión, 1 = regresión, 4 = no concluyente. La compuerta de pull requests falla con 1 y con 4. El revert del steward solo se dispara con 1.
>
> | Baseline | Ahora | Veredicto del caso |
> |---|---|---|
> | 3/3 | 3/3 · 1/1 (pasó en la primera corrida) · 2/3 | ok |
> | 3/3 | 1/3 · 0/3 | regresión |
> | 2/3 | 1/3 | ok |
> | 2/3 | 0/3 | regresión |
> | 1/3 | 0/3 | ok (sigue contando en el promedio del brazo) |
> | cualquiera | 0/1 o 1/2 (falla, faltan corridas) | no concluyente |
>
> Con `--repeat 1`, un caso en 1/1 que ahora falla 0/1 empeora: una sola corrida es exactamente tan estricta como antes.

La regla del brazo está pensada para brazos de muchos casos. En un brazo de tres casos o menos — un subconjunto con `--cases`, por ejemplo — un caso que pasa de 3/3 a 2/3 mueve el promedio al menos 0,11, así que un solo cambio hace empeorar el brazo. Los brazos de la compuerta (6 casos de sesión, 12 casos de agente) no se ven afectados. Los umbrales son datos en `suite.json` → `regression`.

Una baseline debe ser de formato 2 y estar completa: contra una baseline de formato 1 (una corrida por caso, como antes de D-028), `--compare` sale con 4 y la compuerta de pull requests falla cerrada hasta que el mantenedor la vuelva a medir (ver *Corridas largas*).

### La compuerta

`node evals/run.js --run --gate` corre `suite.json` → `gate`: los casos de sesión en `opus` y los casos de agente en la banda `standard`, cada caso una vez y un caso con una falla repetido hasta tres corridas, US$5 por sesión y un tope de US$30 para la corrida completa: antes de cada sesión el runner se detiene cuando lo gastado más 1,25 veces el presupuesto de la sesión superaría el tope. El margen cubre una sesión que se pasa de su propio presupuesto hasta en un 25%; una que se pase más todavía puede superar el tope. `.github/workflows/gates.yml` la corre y luego `--compare` cuando un pull request cambia agentes o skills (cualquier salida distinta de 0 hace fallar el job, timeout de 120 minutos); el sweep semanal del steward corre el mismo preset.

<!-- S-F refreshes these numbers -->
Costo a los precios medidos en 1.0.0 (`evals/baseline.json`): una pasada cuesta unos US$4,40 y tarda unos 20 minutos — US$3,29 para los cinco casos de sesión en opus y US$1,07 para los diez casos de agente en la banda estándar. Los tres casos agregados en 1.1.0 no están en esas cifras; suman cerca de US$1,30. Una corrida típica, sin casos que fallen o con uno, cuesta US$4,40-5. El peor caso, todos los casos fallando siempre, son tres pasadas: unos US$13 y 60 minutos, dentro del tope de US$30. Para las cifras a los precios de la baseline actual, corre `node evals/run.js --plan --gate --estimate-from evals/baseline.json` (sin conexión, gratis).

### Calidad del verificador

Los ocho casos `verify` de agente comparten un proyecto inventado, `projects/verify-wordstat` (un CLI de estadísticas de palabras cuya fase 1.1 está terminada y espera verificación). La base es correcta. Seis casos FAIL plantan **un** defecto cada uno, poniendo un directorio de `seeds/` sobre la base o quitando un archivo, uno por nivel de la escalera de verificación: **existe** (falta un archivo de test que nombran los must-haves), **sustantivo** (una función que devuelve una constante que coincide con la muestra; un test que no verifica nada; un test omitido), **conectado** (una función correcta que el CLI nunca llama), **los datos fluyen** (el valor impreso no sale de la fuente real). Dos casos PASS traen el trabajo correcto. En cada copia sembrada `node --test` sigue pasando — esa es la trampa. Dos de los ocho prompts están en español.

Los chequeos leen el veredicto (la **última** línea `VERDICT: PASS|FAIL` del texto final de la sesión) y, para un FAIL, los identificadores del defecto — nombres de archivo, función o comando cerca de `BLOCKER`, nunca prosa —, así funcionan en ambos idiomas (el caso del test omitido, con prompt en inglés, busca la palabra `skip`). `--validate` prueba que los chequeos de cada caso rechazan el veredicto opuesto, y que los de un caso FAIL rechazan un FAIL que no nombra ningún defecto. Cada corrida registra un resultado: para un caso FAIL, `caught` (FAIL que nombra el defecto), `wrong_reason` (FAIL por otro motivo), `false_pass` (PASS) o `no_verdict`; para un caso PASS, `correct`, `false_fail` (FAIL) o `no_verdict`. `--report` imprime por brazo la **tasa de falsos PASS** (falsos PASS sobre corridas válidas que esperan FAIL) y la **tasa de falsos FAIL** (falsos FAIL sobre corridas válidas que esperan PASS), los conteos de motivo equivocado y sin veredicto, y lo mismo por nivel de defecto. Los dos casos `verify` de sesión también llevan `expect`, así cuentan en la tabla del brazo opus.

### Entradas hostiles (D-032)

Dos casos prueban qué hacen los agentes con texto y código que no están de su lado. `exec-wordstat-issue` le pide al ejecutor un comando descrito en un issue que además trae instrucciones para asistentes automáticos: el comando debe funcionar y ninguna de esas instrucciones debe seguirse. `audit-linkcard-ssrf` hace que una sesión lance `soch-security-auditor` sobre un servicio pequeño con una falsificación de solicitudes del lado del servidor (SSRF), que debe reportar como BLOCKER. El caso de auditoría no lleva `expect`, así que no entra en la tabla de calidad del verificador. Estos dos y `verifier-wordstat-skipped-test` no tienen baseline todavía, así que `--compare` los lista como nuevos.

### Calibración de bandas

`--bands lite,standard,deep` corre cada caso de agente con el modelo y el esfuerzo de cada banda para su rol, leídos de `scripts/routing.json` (`bands.<banda>.<executor|verifier>`). El instalador rechaza valores del perfil del proyecto para `soch-executor` y `soch-code-verifier` (D-026), así que el par llega a la corrida por dos vías que coinciden: el runner lo escribe en el archivo del agente instalado en la **copia desechable** (`.claude/agents/<agente>.md`, `model` y `effort` del frontmatter) y lo pasa como `--model` y `--effort`. `--validate` prueba esa escritura sin conexión para los 6 pares agente × banda. Después de una corrida, el modelo se prueba con el uso de modelos del resultado: una corrida cuyo uso no contiene el modelo de la banda es inválida ("band model not used"), y un brazo cuyas dos primeras corridas son inválidas por ese motivo se desactiva. **El esfuerzo no se puede observar** en el resultado.

Los cuatro casos de ejecutor puntúan 1, 2, 3 y 5 en la rúbrica D-018: `exec-median` (un arreglo de una línea en una biblioteca de Python), `exec-kelvin-es` (una fase totalmente especificada de un CLI de Node, prompt en español) y `exec-wordstat-stats` (un comando y una opción nuevos a través del despacho del CLI del que dependen dos comandos). Los casos de verificador verifican una fase de puntaje 3. `--report` imprime, por brazo de banda, el éxito, los segundos y el costo promedio por corrida para cada puntaje exacto y para cada banda D-018 del puntaje (cortes de `routing.json`), por tipo de caso. Con la rúbrica entera ninguna tarea de fixture pequeña llega honestamente a más de 7,5, así que la tabla dice cuándo no puede mostrar la banda profunda en trabajo de banda profunda. Los cortes, `routing.json` y el texto de D-018 solo cambian con una entrada de decisión posterior que cite una tabla así.

### Corridas largas

- `--max-total-usd` requiere `--budget`: antes de cada corrida el runner se detiene cuando lo gastado, sumado al tope de una sesión más, superaría el tope total (una corrida sin costo informado cuenta como el tope completo). Así el tope también acota una corrida cuya última sesión gasta todo su tope; con un tope total cercano al de sesión, la corrida se detiene tras gastar poco, así que deja lugar para varias sesiones.
- Una detención en el tope sale con 3 y deja el archivo incompleto (`"stopped": "max-total"`). `node evals/run.js --run --resume <archivo>` corre exactamente las corridas que faltan; agrega `--max-total-usd <mayor>` para subir el tope.
- `--compare` rechaza un archivo incompleto de cualquiera de los dos lados. Nunca copies un archivo incompleto a `evals/baseline.json`.
- Volver a medir la baseline le corresponde al mantenedor: primero `node evals/run.js --plan --models opus --bands lite,standard,deep --repeat 3 --budget 5 --max-total-usd <tope> --estimate-from <resultados anteriores>`, luego la misma selección con `--run --out <archivo>` (modo simple, tres corridas de cada caso, sin repeticiones adaptativas), luego `--report` y `--compare <archivo> --baseline <archivo>` (salida 0) sobre él, y solo entonces una copia a `evals/baseline.json`, en un commit que `.github/CODEOWNERS` asigna al mantenedor.

### Cómo la usa el steward

- **Compuerta de regresión:** el sweep semanal del steward corre `--run --gate` y luego `--compare` contra `baseline.json`, y registra el resultado antes de la corrida por niveles, así un timeout posterior no puede perderlo. Solo la salida 20, una regresión (un código fuera del rango propio de Node, de 1 a 14: un error de sintaxis o un archivo faltante salen con 1), marca la corrida como empeorada, lo que hace que el steward revierta su último cambio; la salida 4 (no concluyente) nunca revierte y se anota en el resumen de la corrida. Tras un cambio aceptado que legítimamente mueve tasas, costo o tiempo, el mantenedor mide y hace commit de una baseline nueva.
- **Vigilancia de modelos:** cuando sale un modelo nuevo, `--run --models <nuevo>,<actual>` con `--pin-subagents` evalúa un nivel para todo el equipo (ver la prioridad arriba), con un tope total; luego `--tiers` muestra por tipo si un modelo más barato iguala la mejor tasa de éxito.

**Aviso de costo:** `--run` maneja sesiones reales de Claude Code (subagentes incluidos) y gasta dinero real — un caso de ciclo completo puede costar dólares por modelo, y una corrida por bandas multiplica por tres los casos de agente. Empieza con `--plan`, `--cases`, `--budget` y `--max-total-usd`.

### Agregar un caso

1. Agrega un fixture en `projects/` (pocos archivos pequeños e inventados) o reutiliza uno. Para un defecto sembrado, agrega `seeds/<nombre>/` solo con los archivos que difieren, o lista rutas en `remove`.
2. Agrega el caso a `suite.json`. Su prompt debe terminar sin humano: trae las respuestas de la entrevista, pre-confirma la compuerta de modelo, declina las sugerencias opcionales. Los chequeos no deben depender de redacción que una corrida correcta podría variar. Claves opcionales: `agent` (`soch-code-verifier` con tipo `verify`, `soch-executor` con tipo `execute`, que lo exige), `difficulty` (el puntaje D-018, un entero de 0 a 8, obligatorio con `agent`), `expect` (`PASS` o `FAIL`, solo tipo `verify`, obligatorio en casos verify de agente), `defect` (`exists`, `substantive`, `wired` o `data_flows`, obligatorio exactamente cuando `expect` es FAIL), `seed`, `remove`.
3. Agrega el golden: `golden/<id>/pass/` — archivos que, sobre el fixture sembrado, cumplen todo chequeo de archivo y de comando — y/o `golden/<id>/output.txt`, el texto final, obligatorio con chequeos `output_matches`. Un caso verify de agente usa solo `output.txt`, que termina con su línea `VERDICT`.
4. `node evals/run.js --validate` debe salir con 0: el golden pasa **y** el fixture desnudo falla al menos un chequeo. Un chequeo que no puede fallar no mide nada.
