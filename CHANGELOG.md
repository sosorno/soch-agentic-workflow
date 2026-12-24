# Changelog

Semver. Every agent or skill change bumps the version. Entries stay in the language they were written in. / Semver. Cada cambio de agente o skill sube la versión. Las entradas quedan en su idioma original.

## [1.1.0] — 2026-12-24

### Added
- **Persistent agents (D-031).** Ask `/soch-forge` for an agent that runs unattended for hours or weeks and it works through a specification with you: a card, nine questions on deployment, permissions and observability that score the candidate platforms and then the agent, all saved to `docs/agents/<name>.md`. Everything irreversible needs a person's approval. `soch-planner` plans from that card and `soch-security-auditor` checks it against the code. / Pídele a `/soch-forge` un agente que trabaje solo durante horas o semanas y arma contigo su especificación: ficha, nueve preguntas que puntúan las plataformas candidatas y luego el agente, en `docs/agents/<nombre>.md`. Todo lo irreversible requiere la aprobación de una persona. `soch-planner` planifica desde esa ficha y `soch-security-auditor` la compara con el código.
- **Three evaluation cases:** a skipped test, an issue with hidden instructions, and a seeded server-side request forgery. / Tres casos de evaluación: un test omitido, un issue con instrucciones ocultas y una falsificación de solicitudes del lado del servidor.
- `/soch-cycle` suggests a security review after a phase that touched a sensitive surface, and `/soch-kickoff` offers `permissions.deny` rules; neither acts without your yes. / `/soch-cycle` sugiere una revisión de seguridad tras una fase sensible y `/soch-kickoff` ofrece reglas `permissions.deny`; ninguna actúa sin tu sí.

### Changed
- **Agent hardening (D-032).** The executor takes no destructive or outward-facing action its task does not name and never weakens a test to pass; the verifier reads the diff for it; the executor, verifier, debugger and researcher treat text from pages, issues, logs and tool output as data, not instructions, and the UI researcher does so for pages and snippets; the debugger leaves a regression test; data migrations have a rollback; the auditor names SSRF, XSS, deserialization, uploads, webhooks and simultaneous requests; the UI contract sets minimum accessibility and mobile values; the codebase map carries its commit. / Endurecimiento de agentes: límites a acciones reales, tests honestos, cuatro agentes tratan el texto de páginas, issues, logs y salidas como dato y no como instrucción, y el investigador de UI el de páginas y fragmentos, y más chequeos de seguridad.
- **D-019's scope is narrowed (D-031):** soch's Jev layer stays out of the applications you build, but an application may use Jev on its own. / La capa Jev de soch sigue fuera de tus aplicaciones, pero una aplicación puede usar Jev por su cuenta.
- **The installer fetches archify at a pinned commit (v3.4.0)** instead of its latest state. / El instalador trae archify en un commit fijo (v3.4.0).
- The D-020 ritual lives in one file, and the model gate and the context-gauge footer are shorter, with the same rule. / El ritual D-020 vive en un solo archivo, y la compuerta de modelo y el cierre con el medidor de contexto son más cortos, con la misma regla.

## [1.0.2] — 2026-12-23

### Fixed
- **Executors no longer overwrite shared docs or a sibling's commit (D-030).** `soch-executor` leaves `state.md`, `roadmap.md`, `learnings.md` and `decisions.md` to the session, stages by explicit path, and in a parallel wave does not commit: the session commits each task. In /soch-debug, the skill commits a routed fix after the debugger validates it. / El ejecutor deja los docs compartidos a la sesión, agrega archivos por ruta explícita y en una ola paralela no hace commit: lo hace la sesión.
- **/soch-fleet worktrees start from the right commit (D-030).** Claude Code starts them from the remote's default branch, so a later wave could miss an earlier one; each executor and verifier in a worktree now gets the commit to start from, also for a fix after a FAIL. If a worktree is refused, the phases run one at a time. / Los worktrees de /soch-fleet parten del commit correcto; si Claude Code rechaza uno, las fases corren de a una.
- **Agents that cannot ask no longer pretend to (D-030).** `soch-ui-researcher` returns `needs-answers` with its questions and the session asks them; `soch-orchestrator`, when spawned, returns its checkpoint. / Los agentes que no pueden preguntar devuelven sus preguntas a la sesión.
- **`soch-orchestrator` may write `state.md` and `learnings.md`**, as its own rules required, and **`soch-researcher` has the Write tool** for the report it was told to write. / El orquestador puede escribir `state.md` y `learnings.md`; el investigador tiene Write para su reporte.
- **verify.js** checks all of the above. / verify.js revisa todo lo anterior.

## [1.0.1] — 2026-12-09

### Fixed
- **soch-context gauge never prints a guessed window as fact.** A 1M session was reported as `42% · ~84k/200k` while the statusline showed `8% · ~85k/1000k`: the transcript and the environment's model id (`claude-opus-5-5`) both lack `[1m]`, so the gauge fell back to 200k silently. Now, when no `SOCH_CONTEXT_WINDOW` and no 1M signal state the window, the line ends in `(window assumed 200k, not reported — set SOCH_CONTEXT_WINDOW in settings.json env)`. SKILL.md names `SOCH_CONTEXT_WINDOW` in settings.json `env` as the reliable source and says the statusline wins on disagreement. / El gauge de contexto ya no muestra una ventana adivinada como dato: si nada la declara, lo marca como supuesta; la fuente confiable es `SOCH_CONTEXT_WINDOW` en el `env` de settings.json.

## [1.0.0] — 2026-12-07

A smaller core. Jev's optional text moves out of the skills into one guide that only a session with Jev on reads, and soch-retro merges into soch-close. / Un núcleo más pequeño. El texto opcional de Jev sale de las skills a una sola guía que solo lee una sesión con Jev encendido, y soch-retro se une a soch-close.

### Added
- **Jev autonomy (D-027)** — at a `decision` checkpoint in /soch-cycle, /soch-fleet, /soch-debug and soch-orchestrator, the session lists two to four options and its own pick in a fixed summary shape, and one Jev call scores them (`decisions/option-pick.json`). **Off by default in 1.0:** the session asks every time, adds one line with Jev's recommendation and margin, and logs your answer, so `decide.js --review` measures how often Jev's pick matched yours. A project opts in with `"autonomy": true` in its own `.soch/profile.json`; there `decide.js` returns `"action": "proceed"` only when Jev's pick is firm, among the listed options, the same as the session's, at least 0.40 ahead of every other label, with complete probabilities, every option judged reversible, not the owner's call and outside the guardrail, and its log line written; the session then goes ahead, records it in `state.md` and lists it in the closing summary (`Decided without asking (Jev, D-027): …`). Anything that pushes, publishes, deploys, deletes data, sends a message, touches security, credentials or access, spends unapproved money or changes a locked decision is still asked: the session is instructed never to send it to `decide.js`, whose word backstop catches named slips only, and Claude Code permission settings remain the real block. No live calibration has run yet; default-on is reconsidered for 1.1 with `--review` data from projects that opted in. / La autonomía viene apagada por defecto en 1.0: la sesión pregunta y muestra la recomendación de Jev; un proyecto la activa con `"autonomy": true` en su propio `.soch/profile.json`.
- **Profile key `autonomy`** — absent: off (the 1.0 default); `true` in the project's own profile: on; `false`: off, and it wins from any directory above. `decide.js` enforces it, and the installer accepts only `true` or `false`.
- **`decide.js <set> --outcome`** — appends the user's answer to a decision, or a later override of one taken without asking, to `docs/decision-log.jsonl` without a request. `--review` reports the override rate, the agreement with the session's pick and the proceed share against criteria pre-registered in D-027.
- **Ranking improvements** — /soch-close's retro and /soch-forge order two to four competing proposals with the same scoring; a diff to `CLAUDE.md`, a skill, an agent or `.soch/` still needs your OK. /soch-forge gains the Jev locate preamble (silent without a key).
- **Community pre-score (D-027)** — on the core repository, the steward workflow's new `prescore` job (read-only, no model, the key only there) scores each new candidate issue filed by someone other than the maintainer against the curation rubric with Jev; the publisher adds `jev:<n>/6` (or `jev:unsure`, and `jev:veto` when a veto is flagged) next to `needs-maintainer`, and the weekly summary lists the queue in that order. Jev never accepts or rejects. `decide.js --public` (only for `curate-score`, which sets `policy.public`) sends public text normalized and capped at 4,000 characters, skips the redaction guard and never writes a log.

### Changed
- **Jev guide (D-025)** — the clarity, first-pass, escalation, checkpoint-triage, handoff-triage and rubric consults, and the rules every call shares, live once in `decisions/jev.md`, shipped with `scripts/decide.js` in `soch-decide/`. soch-cycle, soch-fleet, soch-debug, soch-progress, soch-close, soch-curate and soch-orchestrator keep the locate command, `--status` and one-line pointers, and read the guide only when `--status` says Jev is on, from that same global copy. The checkpoint-triage block had four copies and the handoff-triage block two; each now has one. Behaviour is unchanged with Jev off and with Jev on, except that every summary follows one redaction list (task-routing, clarity and escalation summaries now also leave out code and quoted text). soch-cycle goes from 18,995 to 11,238 bytes and soch-orchestrator from 13,157 to 9,282; the shipped core from 350,402 to 339,373 bytes in phase 5.1 (the release total is in `node scripts/budget.js`). Update the global install too: the skills read the guide from the global `soch-decide/`, and without it Jev stays off.
- **soch-close** — also runs the retro (outcome vs goal, lessons into `learnings.md`, deferred suggestions, system changes proposed as diffs for approval) when you ask for one, when the close ends a milestone, or when check 5 finds a correction or a notable pattern and you accept. Its description carries the trigger phrases of both skills.
- **Installer** — an install or update removes core items a release retired (a fixed list in `bin/install.js`; this release: `soch-retro`). It never removes a current core item, a local-layer item named in `.soch/`, anything outside the `soch-` namespace, or anything through a link. `scripts/install.test.js` covers it.
- **verify.js** — checks the guide instead of per-consumer copies, fails if consult text reappears in an agent or a skill, and checks that every `/soch-…` command named in the shipped text is an existing skill.
- **Budgets** — `max_skills` 13 → 12.
- **One executor and one verifier (D-026)** — `soch-executor` and `soch-code-verifier` serve every difficulty band: the session sets `model` and `effort` on each Agent call from the band table, now data in `scripts/routing.json` and checked against the routing text by `verify.js`. Same cut-offs (3, 7.5) and the same model/effort per band as D-018. Per-call effort needs Claude Code 2.1.292 or later; an earlier version runs the standard band's effort (the deep-band executor at medium). The verifier names its model on its first line, and a report from another model tier than the band's is void. The routing session may raise a task's band, never lower it, with a one-line reason. /soch-fleet and /soch-debug now read the project profile's cut-offs and bands too. This change took the shipped core from 339,373 to 331,959 bytes.
- **Project profile** — new keys `routing.bands.<lite|standard|deep>.<executor|verifier>.{model,effort}`, read at run time by the routing steps. **Breaking:** `agents.soch-executor`, `agents.soch-code-verifier` and the four retired variant names are install errors that name the key to use. `profiles/no-fable.json` is a ready, tested profile for accounts without the `fable` tier.
- **verify.js** — variant body sync is replaced by checks that the band-table text matches `routing.json`, that the two banded agents default to the standard band, that every routing text carries the per-call rule, and that no shipped text names a retired item.
- **Budgets** — `max_agents` 15 → 11.
- **Budgets (D-029)** — two ceilings replace the one for everything shipped (351,000 bytes): `text` (every shipped Markdown file, what a model reads) at 189,000 bytes and `code` (every other shipped file) at 203,000 bytes, each the measured size (179,671 and 193,098 bytes) plus 5%, rounded up to 500 bytes. `scripts/budget.js` prints both, and the steward gates apply the growth rule to each. **Breaking** (for tools that read them): `scripts/budgets.json` drops `shipped_max_bytes` for `shipped_text_max_bytes` and `shipped_code_max_bytes`, and `budget.js --json` reports `shipped: {text, code}` instead of `shippedBytes`. / Dos techos reemplazan el único para todo lo entregado (`shipped_max_bytes` sale de `scripts/budgets.json`, y `budget.js --json` informa `shipped: {text, code}` en vez de `shippedBytes`): `text` (cada archivo Markdown entregado, lo que lee un modelo) y `code` (cada otro archivo entregado).
- **Jev guide** — `## Checkpoint triage (D-021)` becomes `## Decisions (D-027)`: the call comes before the question instead of after the answer.
- **Steward workflow** — the model job downloads only its own artifacts (`steward-in`, `steward-sweep`), by name.
- **Evaluation suite (D-028)** — every case reports a pass rate over repeated runs (`--repeat`), and `--compare` decides regression with a stated noise rule instead of one run: a case regresses only when its pass rate drops by more than a third, an arm when its mean drops by more than ten points; runs lost to API or setup errors do not count, and an inconclusive comparison fails the pull-request gate without triggering the steward's revert. The gate (`--gate`, set in `suite.json`) runs every session case once on opus and every agent case once at the standard band, re-runs a failing case to three runs, and stops at a hard cap for the whole run. Seven verifier cases on one invented project, five with one planted defect each across the four ladder levels and two with correct work, measure the verifier's false passes and false fails; three executor cases score 1, 3 and 5. `--bands` runs the executor and verifier cases at each D-018 band — the band's model and effort are written into the throwaway copy's installed agent and passed as `--model`/`--effort`, the model is proven from the run's usage, the effort cannot be observed — and `--report` prints success, time and cost per band and per case difficulty (the cut-offs are unchanged). Results are format 2, written after every run and resumable (`--resume`); `--plan` prints a run's size and projected cost offline. The 1.0.0 baseline (`evals/baseline.json`, format 2, three runs per case, 105 valid runs): opus 93.3% of the session cases ($9.86), band lite 100% ($2.00), band standard 96.7% ($3.22), band deep 100% ($11.34).
- **`evals/run.js --pin-subagents`** — also sets `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` (Claude Code 2.1.257 or later): without it the variable loses to every soch agent's frontmatter model, so it pinned no soch agent. Effort is still not pinned (`CLAUDE_CODE_EFFORT_LEVEL` is never set).

### Security
- **Jev autonomy fails closed (D-027)** — `option-pick` asks instead of proceeding without the project's opt-in, when any off switch is set, when its log line cannot be appended (also through a link, a junction or a hard link), when the probabilities are incomplete or do not sum to 1, when there is no request id, when the summary is out of shape, or when its backstop matches. The would-be action stays in the log only. The guide, README, SECURITY and CUSTOMIZING say the guardrail is a model instruction with a word backstop, and that Claude Code permission settings are the real block for push, deploy and delete.
- **Autonomy switches (D-027)** — off with `SOCH_AUTONOMY` set to anything but `on`, `true` or `1`; with a file `soch-autonomy-off` in `CLAUDE_CONFIG_DIR`, `~/.claude` or the `.claude` folder of the home directory the operating system reports, which no variable moves (the installer never creates or deletes it); and when any `.soch` in the working directory or above it — on the path as given, as the shell's `PWD` gives it, on its real path, or above the target of any link or junction on the way, followed hop by hop — says off or is ambiguous (`"autonomy"` anywhere but as a top-level boolean, a `profile…` file other than `profile.json`, a `profile.json` that is a symbolic, junction or hard link, `.soch` not a directory). A link it cannot follow is off. No environment value turns autonomy on, and a profile below the working directory is not read. The result's `autonomy_off` and `--status` name the switch (`default`, `env`, `user-file`, `realpath` or the profile's directory, ending ` (PWD)`, ` (real path)` or ` (link target)` when found that way), and `--status` says `home: "unknown"` when the operating system reports no home directory. / La autonomía se apaga con `SOCH_AUTONOMY`, con el archivo `soch-autonomy-off` o con cualquier `.soch` que la apague por encima de la carpeta de trabajo, también a través de enlaces; ninguna variable la enciende.
- **Option-pick summary and backstop (D-027)** — the summary has fixed labels (`Fork:`, `Option A:`…, `Undo:`, `Affects:`, `Owner:`), each once, in order and in exactly that case, else `decide.js` asks (`shape`); `Undo:` and `Affects:` describe the session's pick, and `Affects:` is one of four fixed values (`outside this repository` always asks). The backstop reads `Fork:` and the options, never `Undo:` or `Owner:`, and matches whole words and listed phrases in running text, in the regular inflections and the listed irregular forms of their words (a hazard worded otherwise, or inside an identifier such as `sendEmail`, is not caught): push, release, roll out, deploy, publish, send, notify, delete, erase, access, roles, tokens, credentials, secrets, passwords, spending, paying, and an earlier, recorded or locked decision always ask; other destructive verbs (drop, remove, overwrite, migrate…) ask when the Fork or any option names data or shared state, or with `Affects:` not local. It cannot catch a hazard described in other words. The summary cap is 900 characters, and a `shape` or too-long result is rewritten once before asking. Probability on a label you did not list counts against the pick. / El resumen lleva etiquetas fijas, exactas y en orden; el respaldo lee `Fork:` y las opciones, con las flexiones regulares y las formas irregulares listadas, y pregunta ante las palabras de riesgo o ante un verbo destructivo junto a datos.
- **Repeated stops go to the user (D-027)** — a Jev `proceed` settles a two-FAIL or two-bounce stop at most once per task or phase; the next such stop is asked. / Un `proceed` de Jev resuelve una parada por dos FAIL o dos rebotes como máximo una vez por tarea o fase; la siguiente se pregunta.
- **Review needs evidence (D-027)** — `decide.js --review` reads option-pick as `healthy` only with at least 3 outcomes covering at least 20% of the decisions taken without asking; one confirmation among many silent decisions is `insufficient-data`. It also reports `recommended`, `recommendation_pairs` and `recommendation_agreement`: how often your answer matched Jev's pick while autonomy was off. / `--review` da `healthy` solo con al menos 3 resultados que cubran al menos el 20% de las decisiones tomadas sin preguntar, e informa cuántas veces tu respuesta coincidió con la recomendación de Jev.
- **Pending decisions are readable (D-027)** — `decide.js option-pick --pending` prints each pending decision's summary, `--outcome` lists ids with no decision as `unmatched` and, without the key, says the outcomes were not logged; /soch-progress lists the pending decisions. / `--pending` muestra el resumen de cada decisión pendiente, `--outcome` lista los ids sin decisión como `unmatched` y, sin la clave, dice que no se registraron; /soch-progress lista las decisiones pendientes.
- **`--public` only on GitHub Actions (D-027)** — `decide.js --public` (unredacted public issue text, no log) is refused outside the steward workflow (`GITHUB_ACTIONS=true`, a guard against mistakes, not a security boundary); README now says that its minimal-data and logging promises cover consults from a session. / `decide.js --public` se rechaza fuera del workflow del steward; el README aclara que sus promesas de datos mínimos y registro cubren las consultas desde una sesión.
- **`/soch-curate` by hand (D-027)** — lists only the repository owner's candidates; another account's issue is read only when you name it, after a one-line warning that its text is untrusted data. / Lista solo los candidatos del dueño del repositorio; el issue de otra cuenta se lee solo si lo nombras, tras una advertencia de una línea.
- **Pre-score retries (D-027)** — an external issue gets a Jev label only when Jev really answered: one call per issue with its own timeout, at most 20 a run, oldest first, and no failure stops the batch. Only an HTTP 400, 413 or 422 (the issue's own text refused) gives `jev:error`, so such an issue leaves the window even when every other call of the batch fails too (an API answering 422 to every call would label the whole batch); any other failure — another 4xx, a malformed answer, a timeout — leaves it unlabelled for the next run (an issue that always times out holds one place), and a batch of 3 or more where every call fails, none on the issue's own text, is an outage that labels nothing. The label is the sum of the three firm scores rounded to a whole number, or `jev:unsure`. / Un issue externo recibe etiqueta de Jev solo cuando Jev respondió de verdad; solo un HTTP 400, 413 o 422 da `jev:error`, y una corrida donde todo falla, sin ninguna falla del propio texto, no etiqueta nada.
- **Evaluation runner (D-028)** — `--compare` is inconclusive (exit 4) when the result lacks an arm or a case of the baseline, and names it; a malformed file is inconclusive and an unexpected error exits 5. **Breaking:** a regression is exit 20 (it was 1), a code outside Node's own range (Node uses 1 to 14; a syntax error or a missing runner exits 1), so only a real regression can trigger the steward's revert; the sweep records the flag before the tier run, which has its own timeout and cannot fail the job; arms and cases are looked up as own properties. The total cap keeps a 25% margin per session. `claude` and the checks get an allowlist of the environment, and no inherited effort or subagent pin. The verifier cases also fail on new untracked files. / `--compare` es no concluyente si al resultado le falta un brazo o caso de la baseline; una regresión sale con 20, fuera del rango propio de Node; un error inesperado sale con 5; el tope total guarda un margen del 25%; `claude` recibe una lista permitida del entorno; los casos de verificador fallan también con archivos nuevos sin seguimiento.
- **Reversals and review** — the decision records carry the request id; `decide.js option-pick --pending` lists decisions taken without asking that have no outcome yet; in `--review` the last outcome wins, `proceeds`/`with_outcome`/`without_outcome` are reported with a lower-bound note, and silence or a missing metric reads `insufficient-data`, as does option-pick with no decision taken without asking (`proceeds: 0`), whatever the recommendations say: those are reported apart. The redaction guard also blocks `Dockerfile`, `Makefile` and more file extensions. A log that is a hard link is refused for appending and for reading (`--review`, `--pending`), like a symbolic link; `--outcome` appends only outcomes for a decision it finds in the log.

### Removed
- **soch-retro** — **Breaking:** merged into soch-close (`/soch-retro` is gone; ask /soch-close for a retro); an existing install loses its copy on the next update. Its "track maturity" step (a reminder to freeze v1.0 after five retro-driven improvements) is not carried over: v1.0 is this release.
- **soch-executor-lite, soch-executor-deep, soch-code-verifier-lite, soch-code-verifier-deep** — **Breaking:** spawn `soch-executor` / `soch-code-verifier` with the band's `model` and `effort` instead. An update removes the installed copies (the installer's retired list, D-025); a local-layer agent of the same name is kept, and the installer notes that nothing routes to it.
- **Breaking: `checkpoint-triage`** — the shadow-mode set, its calibration fixtures and the call-time `actual` field (`policy.outcomes`) are replaced by `option-pick` and `--outcome`. `--review` reports old checkpoint-triage log lines as an unknown set.

## [0.17.0] — 2026-12-06

The public core. soch becomes a public repository that anyone can install and tune per project without touching the core, and that an autonomous steward keeps small. / El núcleo público. soch pasa a ser un repositorio público que cualquiera puede instalar y ajustar por proyecto sin tocar el núcleo, y que un steward autónomo mantiene pequeño.

### Added
- **Local layer `.soch/` (D-023)** — per-project `profile.json` (language, per-agent model and effort, routing cut-offs), `agents.local/` and `skills.local/` (local wins by name). The installer reads it and never writes to it: `--project` applies it after the core, the new `--local` flag applies only it. `scripts/install.test.js` pins that installs and updates never touch the layer, and that the installer refuses to write through symbolic links.
- **Redacted harvest (D-023)** — `/soch-harvest` rewrites the candidate with generic placeholders and must pass `skills/soch-harvest/redact.js`, which requires a project deny-list and files the exact text it checked, because candidate issues are public.
- **soch-steward (D-024)** — the autonomous curator of the core repo (repo tooling in `.claude/agents/`, not part of the shipped roster). Its model has file tools only — no shell, no GitHub token — and sees only candidates filed by the maintainer; `scripts/steward-publish.js` validates its report and patch and opens the pull request. `scripts/steward-gates.js` is an allowlist with two outcomes: new curation-log rows and the known-models list merge when the checks are green, and any change to an agent, a skill, the docs or other text that agents follow is a ready pull request that the maintainer approves and merges. `.github/CODEOWNERS` gives every other path to the maintainer. Also `docs/constitution.md`, `scripts/budget.js` + `scripts/budgets.json`, the `steward`, `gates` and `release` workflows (actions pinned to commits), and `CURATION_LOG.md`.
- **Evaluation suite `evals/`** — fixed sample projects and tasks for kickoff, cycle, debug and verify; measures success, time and cost per model tier; used as the no-regression gate and for model watch.
- **Docs for third parties** — README (origin, quickstart, integrations, customizing), `CUSTOMIZING.md`, `CONTRIBUTING.md`, `SECURITY.md`, a bug issue template.

### Changed
- **soch-forge** writes into `.soch/` and materializes with `--local`; never into the core or straight into `.claude/`.
- **soch-curate** is now the rubric soch-steward applies against the constitution. The rule "the maintainer decides every ACCEPT" (D-008) is replaced by deterministic merge gates plus one approval of the ready pull request for behaviour changes (D-024); the Jev rubric consult stays advisory.
- **soch-cycle / soch-orchestrator** read `.soch/profile.json` for routing cut-offs and reply language.
- **CI** — `verify` also runs the budgets and the evaluation suite's offline validation; `gates` runs the merge gates from `main`'s copy on every pull request, then the evaluation suite when agents or skills changed.
- **Session notes reset** — `docs/state.md`, `docs/suggestions.md`, `docs/planning.md` and `docs/decision-log.jsonl` start from clean templates in the public core.

## [0.16.3] — 2026-10-01

Statusline context window fix: the bar now reads the window size Claude Code reports instead of guessing it from the model name.

### Fixed
- **soch-context `statusline.js`** — uses the harness's `context_window.context_window_size` from stdin as the authoritative window. A session whose model is set to plain `opus` (no `[1m]`, so no "(1M context)" in the display name) was shown against 200k even when running 1M. `SOCH_CONTEXT_WINDOW` still wins; the name-based inference in `lib.js` stays as the fallback for harnesses that do not send the field. `/soch-context` (`gauge.js`) has no stdin and keeps the name-based inference.

## [0.16.2] — 2026-09-30

The decision-layer release, part 3 of 3 (D-022): Jev flags which open cross-project handoffs need action, gives /soch-curate a second rubric opinion, and a review tool checks every question set against criteria registered before the data.

### Added
- **`decisions/handoff-triage.json`** — kind Choice + needs_action Noul; live per gate CG3.
- **`decisions/curate-score.json`** — the D-008 rubric as three Scores, the three vetoes as Nouls; live per CG3.
- **Calibration fixtures** for both.
- **`scripts/decide.js`** — `each` evaluation (every question judged on its own: a `firm` map, `flags`, `total`); `ref` (the ledger's or the session's own answer, logged next to Jev's, never sent); `origin` on every log line (`consult` | `calibration`); `--review`, a read-only report over the log against each set's pre-registered `review` criteria, calibration runs excluded.
- **A `review` block** in all six sets.
- **`scripts/decide.test.js`** — 69 cases.

### Changed
- **soch-progress** — Jev handoff triage in the portfolio snapshot; rows needing action are listed first, marked (jev).
- **soch-close** — check 7 triages incoming handoffs; a Jev needs-action flag that is not yet in Next action lands there.
- **soch-curate** — a Jev rubric consult after the session's own scoring; a lower Jev score or a Jev veto must be addressed; never posted to the issue; the maintainer decides every ACCEPT.
- **scripts/verify.js** — check 8 extended (seven consumers, the D-022 sets, the identical handoff-triage block, the fence phrases, the pinned pre-registered criteria, no Jev in the child ritual, `origin` values).
- **README**

### Security
Security audit of `scripts/decide.js` (soch-security-auditor); regression cases TC-62..TC-66. D-019's "no API free text" invariant now holds for HTTP 200 bodies too, not only for 4xx.
- **B1 (pre-existing since v0.16.0):** answer keys with inherited names (`valueOf`, `toString`, `constructor`…) in a 200 body were copied unvalidated into the log, including free text and key fragments. The logged answers are now rebuilt only from the set's own question ids and validated fields, and probability labels are the set's own strings with the KEY_WINDOW check applied.
- **W1:** an extra or malformed answer key (for example a `__proto__` own key) no longer throws. A post-processing failure of an answered request is always logged as `bad-response` with request_id, model and usage.
- **W2:** `--review` counts a line as real only if it is well-formed: `origin: consult` (or a legacy live line), HTTP 200, a documented request id, the pinned model, and result fields valid for its set. Forged lines and unknown origins count as `malformed`.
- **W3:** a broken set file is refused with a fixed message that names the set and the failed check. Its text is never echoed (no parser message, no `policy.evaluate` value).
- **W4:** the shadow reports and `--review` read fixture, replay and log maps by own key only, so an inherited name such as `"constructor": true` no longer skews agreement.
- **Re-audit, `--review` dedupe (TC-67):** a (set, request_id) counts once among real lines; every later copy goes to a new `excluded.duplicate` counter, so one line repeated 30 times can no longer meet a set's criteria.
- **Re-audit, legacy lines (TC-68):** a line without `origin` counts as real only for task-routing, the one set older than `origin`. For any other set it is `malformed`.
- **Re-audit, `--replay` baseline (TC-69):** `baseline` is rebuilt only from result fields that pass the `--review` checks (numbers and strings the set enumerates). A result that fails them gives `baseline: null`, so free text and key fragments in a replay file no longer reach stdout.

### Decision
- **D-022** (CG3 numbers, pre-registered criteria, first review)

### Without a key / Sin clave
- /soch-progress, /soch-close and /soch-curate work exactly as in v0.16.1: nothing about Jev is printed and nothing is logged; the only reminder line stays at the end of /soch-cycle and /soch-fleet. / /soch-progress, /soch-close y /soch-curate funcionan exactamente como en v0.16.1: no muestran nada de Jev ni registran nada; la única línea de recordatorio sigue al final de /soch-cycle y /soch-fleet.

### Not included
- checkpoint-triage go-live: it stays shadow until a `--review` run meets its criteria, and then takes its own decision entry.
- Jev text in the child CLAUDE.md ritual.
- Threshold changes: no set has enough real data yet.

## [0.16.1] — 2026-09-30 (not tagged separately; released together with 0.16.2)

The decision-layer release, part 2 of 3 (D-021): Jev gives the clarity gate and the failure ladder a raise-only second opinion, and starts logging which checkpoints truly need you, in shadow mode.

### Added
- **`decisions/clarity-gate.json`** — four plan-readiness Nouls; live, raise-only.
- **`decisions/verify-escalation.json`** — one Choice (redelegate / escalate / checkpoint); live, raise-only.
- **`decisions/checkpoint-triage.json`** — `default_undoable` / `owner_only` / `guardrail` Nouls; shadow.
- **Calibration fixtures** for all three.
- **`scripts/decide.js`** — per-set evaluation (band / nouls / choice); `floor` → an `action` never below it; `actual` logged, never sent; verdicts null under shadow; shadow report and replay for Noul and Choice sets. Each set is structurally validated at load time (a malformed set is a usage error, exit 2), and `floor` is rejected on sets that are not raise-only.
- **`scripts/decide.test.js`** — 49 cases.

### Changed
- **soch-cycle** — Jev clarity consult (step 1), Jev escalation consult (step 3), a Checkpoint triage section, and at most one notice line per command.
- **soch-fleet** — the same consults from the orchestrating context; Rule-4 decisions go through triage.
- **soch-debug** — oracle questions go through checkpoint triage (shadow).
- **soch-orchestrator** — rule 7 consults task-routing; the failure ladder consults verify-escalation; `decision` checkpoints go through triage; it gains the Write tool, for Jev input files only.
- **AUTH and RETIRED notices** now say "the session decided as before".
- **scripts/verify.js** — check 8 extended (the three sets, four consumers, the identical triage block, the raise-only phrases, the guardrail-before-call order, checkpoint-triage held in shadow).
- **README**

### Decision
- **D-021** (go-live numbers from gate CG)

### Without a key / Sin clave
- Every command works as in v0.16.0: one reminder line at the end of /soch-cycle and /soch-fleet, nothing logged; /soch-debug and the orchestrator print nothing about Jev. / Todo funciona como en v0.16.0: una línea de recordatorio al final de /soch-cycle y /soch-fleet, nada registrado; /soch-debug y el orquestador no muestran nada de Jev.

### Not included
- handoff-triage, curate-score, the first threshold review, checkpoint-triage go-live (16c, v0.16.2).

## [0.16.0] — 2026-09-30

The decision-layer release (D-019), part 1 of 3: Jev (TypeSafe System One) gives task routing a typed, logged first opinion — optional, pinned, never a hook.

### Added
- **`scripts/decide.js`** — MODEL pinned `jev-1.13.0`; `--status`; batch verdicts; shadow/replay for upgrades; fallbacks; redaction guard; append-only `docs/decision-log.jsonl`.
- **`decisions/task-routing.json`** + `decisions/calibration/` fixtures.
- **`scripts/decide.test.js`** — mock-server suite (36 cases), run by verify.js.
- **Hardening (16a security audit)** — error bodies scrubbed before truncation and stripped of key-shaped tokens; redirects refused; API-returned model, request id, usage and answers validated (ids, finite in-range numbers) or dropped; task ids constrained; no parser messages echoed; wider redaction guard (control chars, drive/relative paths, hostnames, digit runs, cloud/JWT tokens, `.env`); skills pass the task JSON via `--in <file>` written with the Write tool, never a shell heredoc.
- **Final hardening** — only the global `soch-decide/` copy is ever run (no project copy; a `CLAUDE_CONFIG_DIR` inside the repo is ignored); model and request id accepted only as `jev-X.Y.Z` / `req_<32 hex>` and dropped if they share 8+ chars with the key; error bodies logged as `{error_type, scrubbed message}` or `{len, sha256}`, never raw (encoded echoes included); responses read to 64 KB, linear JWT pattern; redaction guard rebalanced to path-shaped rules, IPv4/IPv6 and LatAm ccTLDs, with a tech-name allow-list.
- **Scope + no API free text (last pass)** — D-019 and the README (EN/ES) state the scope: Jev is a development-workflow tool that helps soch decide how the work gets done, never a component of or a dependency for the applications built with soch (verify 8j). 4xx error bodies are now logged only as `{error_type, len, truncated, sha256}`, JSON or not: no message/detail text at all (supersedes the scrubbed-message logging above; `error_type` kept only as `^[a-z_]{1,40}$`); "Unknown model" is detected in memory and only the fixed notice is emitted. The skills locate the global copy with one verbatim `node -e` realpath one-liner (verify 8f).

### Changed
- **soch-cycle, soch-fleet** — "Jev first pass (D-019)": decided verdicts become the score (raise-only override), anything else leaves today's scoring, one notice line per command.
- **bin/install.js** — ships `soch-decide/`, which uninstall removes.
- **scripts/verify.js** — check 8.
- **package.json** — `files`.
- **README**

### Decision
- **D-019**

### Without a key / Sin clave
- Every command works as before; the only difference is one reminder line at the end of /soch-cycle and /soch-fleet. / Todo funciona como antes; la única diferencia es una línea de recordatorio al final de /soch-cycle y /soch-fleet.

### Not included
- clarity-gate, verify-escalation (16b, v0.16.1); handoff-triage, curate-score (16c, v0.16.2).

## [0.15.0] — 2026-09-30

The portfolio release (D-020): cross-project handoffs as a protocol — templates and the scribe, no new skill — plus a read-only portfolio snapshot and the child ritual.

### Added
- **Three templates** in `skills/soch-kickoff/templates/`: the cross-project handoff ledger (`handoffs.md`), the handoff itself (`handoff.md`), and the portfolio registry (`portfolio.md`).

### Changed
- **soch-scribe** — ledger discipline (emit + advance, ids read from the ledger at write time) + triggers.
- **soch-progress** — portfolio branch (the #9 draft verbatim), zero cost without the registry.
- **soch-kickoff** — step 3b: parent offer, child ritual, additionalDirectories warning — never edits settings; the D-020 templates are not copied by default.
- **soch-migrate** — the same ritual block.
- **soch-close** — 7 checks.
- **soch-orchestrator** — rule 6 → Delegation format, with the vocabulary distinction.
- **soch-debugger, soch-retro** — wording.
- **scripts/verify.js** — check 7 (D-020 wiring + ritual sync).
- **README** — portfolio and cross-project handoffs described.

### Fixed
- **.claude-plugin/plugin.json** — double-encoded UTF-8 in the description and author name (`agÃ©ntico` → `agéntico`, `SebastiÃ¡n` → `Sebastián`), present since v0.8.0.

### Decision
- **D-020**

### Not included
- soch-handoff skill (ITERATE, #8); orchestrator portfolio mode.

Credit: client-a (issues #8, #9, #10). / Crédito: client-a (issues #8, #9, #10).

## [0.14.0] — 2026-09-30

The routing release (D-018): a continuous difficulty score picks the executor AND the verifier tier per task; orchestration moves to opus; diagnosis and security get dedicated fable agents.

### Added
- **5 agents (15 total):** soch-executor-lite (sonnet/medium), soch-code-verifier-lite (sonnet/medium), soch-code-verifier-deep (fable/high), **soch-debugger** (fable/high — the investigator behind soch-debug), **soch-security-auditor** (fable/high, read-only, opt-in only, never auto-spawned; model-level review, not a scanner — D-013). Each variant body is identical to its standard agent.
- **Per-task difficulty from the planner** — soch-planner emits score + the four signals for every task; the cycle's Act stage may override and records the final value in state.md.

### Changed
- **Agent retiers** — soch-orchestrator and soch-planner → opus/high (explicit `model:`, not inherit); soch-code-verifier → sonnet/high; every agent declares model + effort per the D-018 table.
- **Routing bands** — score <3 lite, 3–7.5 standard, >7.5 deep (executor and verifier alike); a phase's verifier tier = its highest-scoring task; failure escalates one rung lite → standard → deep. Integer consequence: only 8/8 reaches >7.5; the cut-off anticipates the continuous scores of v0.16.0.
- **Model gate (D-015)** — intended session profile is now opus-tier (fable passes).
- **soch-cycle, soch-fleet** — bands for executor and verifier, scores written to state.md before the wave, fleet integration verifier at the milestone's highest phase score. **soch-debug** — now a router around soch-debugger.
- **Profile retired (OQ-3)** — the quality/budget profile is gone from soch-fleet, kickoff, migrate and the project template; the difficulty score is the only routing lever.
- **scripts/verify.js** — enforces the D-018 routing table and the variant body sync (closes S-003).
- **README** — fifteen agents, debugger and security-auditor listed, tiering stated.

### Decision
- **D-018** — supersedes D-001's tier table, D-007's profile clause, D-011's ≥5 threshold and its verifier-never-downgraded clause (the <3 sonnet/medium verifier is a dated exception), and D-015's inherit rationale.

## [0.13.0] — 2026-08-30

The architect release (D-017): architecture as a first-class, *advisory* participant in planning, problem-solving, and milestone close.

### Added
- **soch-architect** (10th agent, fable/high) — wraps the external **archify** skill (`tt-a1i/archify`, MIT). Three modes: `plan` (goal-backward baseline → `docs/architecture/M<n>.planned.architecture.json` + HTML), `align` (a sequence/dataflow/workflow/lifecycle picture for one fork or debug hypothesis → `docs/architecture/align/`), `verify` (as-built diagram from repository evidence with `--repo-root`, then `archify compare` planned vs built → delta HTML + receipt → a drift list: each semantic/topology change tagged `intentional (D-NNN)` or `unexplained`; geometry-only changes ignored). Never writes shared docs; never auto-triggered. Without archify it stops at `doctor` with the install hint and writes nothing.
- **Installer archify step** — after install/update, `bin/install.js` checks for archify (target and global `skills/archify`) and on a TTY asks whether to clone it; `--with-archify` / `--no-archify` for non-interactive runs. The one non-soch path the installer may create, with consent only; `--uninstall` never removes it.

### Changed
- **Advisory architecture suggestions (one line, user opts in, decline recorded per milestone in state.md)** in: **soch-kickoff** (M1 spans ≥2 runtime boundaries → lock the baseline before closing the plan), **soch-clarify** (structural fork → two small diagrams instead of prose), **soch-cycle** (phase crosses a planned seam or a load-bearing structural choice → review against the planned architecture first), **soch-debug** (ordering/timing/ownership hypothesis → sequence diagram of the failing path), **soch-fleet** (integration PASS with a baseline → drift check before marking the milestone done), **soch-progress** (baseline without drift receipt at milestone end → one advisory line), **soch-retro** (milestone-closing retro reads or offers the drift list), **soch-close** (check 4 flags a stale baseline after a boundary change).
- **soch-planner** — when handed a planned architecture, wiring truths cite its connection IDs so the verifier's "wired" level has a concrete referent; the diagram informs wiring, never adds scope.
- **soch-orchestrator** — routing table lists soch-architect with its advisory-only rule.
- **README** — 10 agents; archify listed as the optional dependency.

## [0.12.0] — 2026-08-12

The first harvest→curate promotion: a fix found in a live project (**project-x**), filed as GitHub issue #1, promoted to core.

### Fixed
- **soch-context misread 1M sessions as 200k (5x over-report)** — Claude Code transcripts log `message.model` with the `[1m]` suffix stripped (`claude-opus-5`, never `claude-opus-5[1m]`), so `contextWindow()` fell through to the 200k default on 1M-context sessions: observed live at 16% real usage rendering as `81% ~162k/200k critical → /soch-close + /clear`, pushing users to discard a warm session with most of its window unused. Fix (D-016): `contextWindow(model, hint)` takes an optional second signal; `statusline.js` passes the harness-provided model display name (`Opus 5 (1M context)`) it already receives on stdin. Backward-compatible — one-arg calls behave as before (sole deliberate widening: the fable match is now case-insensitive), and `SOCH_CONTEXT_WINDOW` still overrides everything.

### Added
- **`gauge.js --hint "<model id>"`** — the gauge reads only the transcript, but the calling agent knows its own exact model id; the flag plumbs it through. Absent, inference degrades gracefully to today's behavior. `gauge.js --model` output is unchanged (the D-015 model gate depends on it).

### Changed
- **soch-context SKILL.md + the 8 session-scale skills** (close, cycle, debug, fleet, kickoff, migrate, progress, retro) — the context-gauge footer invocation now passes `--hint "<your exact model id>"`.

Credit: project-x (issue #1). / Crédito: project-x (issue #1).

## [0.11.0] — 2026-08-06

### Added
- **Model gate (D-015)** — the 8 session-scale skills (cycle, fleet, kickoff, migrate, debug, retro, progress, close) now open by checking the session model: not fable/opus-tier → stop and ask the user (continue vs `/model` + re-invoke). One confirmation covers the session; fable/opus sessions pass silently. Rationale: inherit-tier agents (planner, orchestrator, verifier) silently downgrade when the session runs on a weaker model. Deterministic check: `gauge.js --model` prints the session model id from the transcript.

## [0.10.0] — 2026-08-06

### Added
- **soch-context statusline** (D-014 amendment) — `statusline.js` renders the persistent GSD-style bar at the bottom of the terminal (colored by state, `warning`/`critical` append the wrap-up hint), fed by the exact `transcript_path` Claude Code pipes to statusline commands. Opt-in via a one-line `statusLine` entry in settings.json; the installer never touches settings. Shared classifier extracted to `lib.js` (gauge.js and statusline.js both consume it; thresholds unchanged).

## [0.9.0] — 2026-08-06

The context-gauge release: GSD's context-consumption bar reborn D-013-compliant (D-014).

### Added
- **soch-context** (13th skill) — `gauge.js` reads the newest session transcript's last main-loop `usage` record and prints `Context: ▓▓▓▓░░░░░░ 42% · ~420k/1000k · healthy`; GSD's thresholds preserved (<60% healthy, 60–70% warning, ≥70% critical). Window inferred from the model id (1M fable/`[1m]`, 200k default; `SOCH_CONTEXT_WINDOW` overrides). On-demand only — no hooks, no statusline bridge, no /tmp state, no background monitoring. Also directly invocable (`/soch-context`) for "should I clear yet?".

### Changed
- **soch-cycle, soch-fleet, soch-progress, soch-close, soch-retro, soch-debug, soch-kickoff, soch-migrate** — closing summaries now end with the gauge line; on warning/critical they add the finish-phase → `/soch-close` → `/clear` recommendation in the user's language. Best-effort contract: gauge errors skip the footer silently, never block a report.
- **README** — agent/skill counts corrected (stale since v0.1: "seven agents, four skills" → nine agents, thirteen skills).

## [0.8.2] — 2026-08-03

### Added
- **.github/workflows/verify.yml** — CI runs `scripts/verify.js` on every push to main and every PR, so the structural invariants (agent frontmatter, bilingual triggers, manifest/version sync) hold continuously instead of only when someone remembers `npm test`. Decision context: after GSD's uninstall (its hook layer was the security liability), soch's stance is repo-time deterministic checks in CI over session-time hooks — when a new invariant appears, extend `verify.js`, don't add a hook.

## [0.8.1] — 2026-07-28

### Changed
- **Amendment identifier renamed `AD-NNN` → `AM-NNN`** across D-012, agents (ui-researcher, scribe, code-verifier), and skills (cycle, fleet, migrate) — caught before first adoption: project-x, the live project, already uses `AD-1…AD-8` for its "layout learnings" contract vocabulary, so the `(AD-N)` consolidation marker would collide inside the same file. The 0.8.0 entry below reads `AD-NNN` as written; the canonical identifier is `AM-NNN`.

## [0.8.0] — 2026-07-28

The amendment release: post-contract UI feedback becomes sealed amendments consolidated into the contract — history out of the execution path, traceability without bloat (D-012).

### Added
- **docs/ui-amendments.md** (per project, created on first amendment) — APPEND-only `AD-NNN` log: date, origin (UAT round, review, direction order), per clause `before → now`, reason, applied-status. The traceability layer; never read in the execution path. Archivable at milestone close.

### Changed
- **soch-ui-researcher** — the contract holds current truth only (no UAT logs, no correction narratives); new Amendments section: System-level/structural amendments are its job, re-auditing the design budgets before applying; consolidated values carry `(AD-NNN)` markers.
- **soch-scribe** — new write discipline: value-level amendments (tokens, copy) append the AD entry AND consolidate in the same act — never logged-but-unapplied; structural amendments bounce to soch-ui-researcher like IMMUTABLE-section requests.
- **soch-executor / soch-executor-deep** — the Rule-4 line on the contract now names the route: orchestrator → amendment procedure.
- **soch-code-verifier** — verifies against the consolidated contract; an AD entry not applied into the contract is a BLOCKER (forked truth); history narrative inside the contract is a WARNING.
- **soch-cycle** — new rule: visual/copy corrections from phase review route through the amendment procedure, then re-delegate against the consolidated contract — never direct contract edits.
- **soch-fleet** — the amendments log joins the single-writer shared docs; consolidation runs between waves in the orchestrating context, never inside a cycle.
- **soch-migrate** — adenda files and UAT-correction sections found in specs/contracts fold into `ui-amendments.md` as retroactive AD entries, values consolidated with markers; originals archived.

## [0.7.0] — 2026-07-27

The effort release: with model routing settled (D-001), reasoning effort becomes the second cost lever — every agent declares it, and hard tasks get a deep executor (D-011).

### Added
- **soch-executor-deep** (9th core agent, opus/high) — body identical to soch-executor; spawned when a task scores ≥5 on the 4-signal difficulty rubric (steps, ambiguity, blast radius, retry cost; 0-2 each). Exists because Claude Code can't override effort per Agent call — only per definition.

### Changed
- **All agents** — frontmatter now declares `effort` with a one-line reason: orchestrator/planner/code-verifier (fable) and ui-researcher → high; researcher and executor (opus) → medium; scribe/mapper → low. Principle: spend effort where errors are expensive to detect (planning, verification, contract-locking), save it where the verifier catches them cheaply (bounded execution).
- **soch-orchestrator** — new operating rule 7 (effort routing rubric); failure-handling escalation names soch-executor-deep as the "higher effort, same tier" path for executors.
- **soch-cycle** — Act stage scores each task and routes ≥5 to soch-executor-deep.
- **scripts/verify.js** — validates the `effort` field (low/medium/high/xhigh/max/inherit) when present.

## [0.6.0] — 2026-07-21

The clarity release: vague phases get a short structured discussion before planning — GSD's discuss-phase distilled into one skill and a gate, with no new agent (D-010).

### Added
- **soch-clarify** (12th skill) — main-context interactive clarification: infers everything inferable from docs and code first, asks ≤2 AskUserQuestion rounds only on genuine planning blockers (scope forks presented as options with consequences, expectations, acceptance criteria), and distills the answers into a single `decisions.md` D-entry (scope IN/OUT + acceptance criteria as proto-must_haves) that the planner's coverage audit already enforces. No new agent, no new file type; answers are LOCKED decisions.

### Changed
- **soch-cycle** — Plan stage gains the clarity gate: a goal-backward sketch before the planner; failing any plan-readiness test (underivable truths, ≥2 scope interpretations, unverifiable done-criteria, uncovered load-bearing decision) routes to `/soch-clarify`. Sharp phases skip the gate silently; two planner bounces on one phase → direct user checkpoint.
- **soch-planner** — new prohibition "No planning on guesses": irreducibly ambiguous goals return to the orchestrator with the specific unanswered questions instead of a guessed interpretation.
- **soch-fleet** — step 1 becomes "Gates first, serially": the clarity gate joins the UI gate before fan-out; clarify writes shared docs and never runs inside a cycle (D-007).

## [0.5.0] — 2026-07-20

The UI contract release: frontend phases lock their visual decisions before planning — GSD's ui-phase machinery distilled into one agent and a gate (D-009).

### Added
- **soch-ui-researcher** (8th core agent, opus) — writes `docs/ui-contract.md`: codebase-first design-system detection, then a prescriptive `## System` section (spacing ×4, 3-4 type sizes / 2 weights, 60/30/10 color with explicit accent reserved-for list) and APPEND-only per-phase sections (screens, focal point, loading/empty/error states, copy). Self-audits before writing (GSD's 6 checker dimensions folded into the agent); third-party UI code is source-viewed before entering the contract.

### Changed
- **soch-cycle** — Plan stage gains the UI gate: frontend phases (judged by deliverable, keywords as hints) require a covering `docs/ui-contract.md` before the planner runs; executors receive their phase's contract sections; the verifier receives the contract for UI must-haves.
- **soch-fleet** — UI gate runs serially before parallel planning: one researcher covers all frontend candidates; the contract is a shared doc and is never written from inside a cycle (D-007 single-writer).
- **soch-planner** — contract values rank like locked decisions; UI `must_haves` derive from them; a contract-less frontend phase bounces back to the orchestrator instead of getting invented design.
- **soch-executor** — the contract is the visual source of truth; needing to change it is Rule 4.
- **soch-code-verifier** — UI must-haves verify against contract values, not taste; drift on the locked contract is a BLOCKER.
- **soch-migrate** — GSD `*-UI-SPEC.md` files fold into `docs/ui-contract.md` (newest tokens → System, per-phase copy/states kept, conflicts reported).
- Roadmap M3 narrows to the retroactive UI audit suite (the contract half now lives in core).

## [0.4.0] — 2026-07-17

The self-improvement release: projects customize soch locally and proven value flows back to the core through an evaluation gate.

### Added
- **docs/suggestions.md** (project + core) — deferred improvement backlog: retro/close APPEND entries, progress surfaces max 2 fragments, forge consumes them when there's slack. Never interrupts active work.
- **soch-harvest** — distills a proven project-local improvement into a `[candidate]` issue on the core repo, self-scored against the promotion criteria (simple + universal; value on workflow / cost / quality / context-awareness). Falls back to `docs/harvest-outbox/` when gh is unavailable.
- **soch-curate** — the internal evaluation system, run in the core repo: rubric scoring with evidence, veto checks (harness-native? duplicate? weakens a core contract?), ACCEPT/ITERATE/REJECT verdicts. Core says no by default; the maintainer decides on every ACCEPT. Delivers the internal half of milestone M2.
- **.github/ISSUE_TEMPLATE/candidate.md** + `candidate` label — the structured shape soch-curate consumes.

### Changed
- **soch-retro** — new Suggest step: repeated friction becomes an S-NNN backlog entry; criteria-meeting entries get a harvest offer.
- **soch-close** — check 5 now also captures half-formed improvement fragments into suggestions.md.
- **soch-progress** — report gains a deferred Suggestions section (max 2, explicitly not part of Next).
- **soch-forge** — treats the suggestions backlog as its work queue; marks entries forged.
- **soch-kickoff / soch-migrate** — scaffold suggestions.md; GSD improvement-idea todos migrate there.

## [0.3.0] — 2026-07-17

### Added
- **soch-migrate** — reviewed, reversible migration from GSD `.planning/` to soch `docs/` (decisions extraction requires approval; archive kept).
- **soch-debug** — file-as-brain debug sessions (`docs/debug/`), inquiry-first hypothesis falsification, mandatory 5-field reasoning gate before any fix, knowledge loop into learnings.md.
- **soch-fleet** — N parallel cycles under one orchestrator: parallel planning, deterministic independence computation (`files_modified` disjointness + roadmap deps), worktree-isolated cycles, Rule-4 escalation, cross-phase integration gate, single-scribe rule.
- **Profile** (`quality`/`budget`) in project.md — routes orchestration to fable or opus; verifiers never downgraded below fable.

### Changed
- **soch-cycle** — Act stage now runs wave-based: tasks with disjoint `files_modified` execute as parallel fresh executors; overlapping tasks serialize; simultaneous Rule-4 stops presented together.
- **soch-planner** — `files_modified` per task is now exhaustive and mandatory (wave-scheduler input).
- **soch-kickoff** — sets the model profile at interview (defaults to quality).

## [0.2.0] — 2026-07-16

### Added
- **soch-progress** — situational command: milestone progress report + cheap integrity cross-check (state vs git vs roadmap) + routing to the exact next command. Distilled from gsd-progress.
- **soch-close** — preventive 6-check session close-out (state accuracy, mid-flight work, deferred scope, operational steps, learnings, roadmap truthfulness) with CLEAN/FIXED/OPEN verdicts. Distilled from the maintainer's custom gsd-close-session; the preventive counterpart to soch-progress's detective pass.

## [0.1.0] — 2026-07-16

Initial release. Distilled from an audit of the 33-agent GSD system down to a minimal core (see `docs/decisions.md` D-002).

### Added
- 7 core agents with declared model tiers: soch-orchestrator (fable/high), soch-planner (fable), soch-code-verifier (fable), soch-executor (opus), soch-researcher (opus), soch-scribe (sonnet), soch-mapper (haiku)
- 4 skills: soch-kickoff (project bootstrap with milestones), soch-cycle (plan→act→verify→document loop), soch-forge (meta-skill that generates skills/agents/loops), soch-retro (learning loop)
- Bilingual-by-construction convention (docs/language.md): single-file EN/ES docs, bilingual trigger descriptions
- Dual distribution: npx installer (bin/install.js, soch- namespace, --project/--uninstall/--dry-run) + Claude Code plugin packaging
- Structural verification script (scripts/verify.js, wired as npm test)
- Project templates for kickoff: project, roadmap, milestone, state, decisions, learnings
