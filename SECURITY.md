# Security / Seguridad

## English

### Reporting a vulnerability

Use GitHub's private vulnerability reporting on this repository: open the **Security** tab and choose **Report a vulnerability**. The report is visible only to the maintainer.

Do not open a public issue or pull request for a vulnerability.

Please include:

- What the problem is and what an attacker could do with it.
- The affected file or command, and the soch version (from `package.json` or `CHANGELOG.md`).
- The smallest steps to reproduce it.
- Your install type (global, `--project`, or plugin), operating system and Claude Code version, if they matter.

soch has one maintainer. Reports are handled on a best-effort basis; there is no guaranteed response time. You will get a reply in the report thread.

### What must never be uploaded

This repository is public. Issues, pull requests, candidate drafts and commits must never contain:

- Client or company names.
- People's names or contact details.
- Private paths, hostnames or URLs.
- Credentials and tokens, including `TYPESAFE_API_KEY`.
- Business figures (amounts, volumes, prices).
- The contents of a project's `docs/decision-log.jsonl`, or session transcripts from client work.

`/soch-harvest` runs a redaction check (`redact.js`) before it files anything and refuses to file until the draft is clean. Add your own project's sensitive terms to `.soch/redact.txt`, one per line, so the check catches them too. If you write an issue by hand, apply the same rules yourself. `/soch-harvest` files candidates only through `redact.js --file`, which files exactly the text it checked, and requires the deny-list `.soch/redact.txt` (a project with nothing to protect writes just `# none`).

If you uploaded something by mistake, use private vulnerability reporting to ask for it to be removed, rather than drawing attention to it in public.

### Scope notes

- **What the installer writes.** The installer creates and removes only `soch-*` agents and skills plus the `soch-decide/` folder in your Claude Code config (or in the project's `.claude/` with `--project` or `--local`) and, in project mode, the local-layer items named in the project's own `.soch/agents.local/` and `.soch/skills.local/`. It refuses to write or delete through a symbolic link or junction and exits without writing anything. The one exception is the optional archify skill, which it clones only after you answer yes or pass `--with-archify`. It only reads a project's `.soch/` folder and never writes inside it. On an install or update it also removes the core items a release retired (a fixed list in the installer), never a local-layer item and never anything outside the `soch-` namespace.
- **Network.** At runtime the shipped core makes two kinds of network use, both optional and both started by you: the Jev request in `scripts/decide.js`, and `/soch-harvest` filing a candidate through the GitHub CLI. The Jev request is made only when `TYPESAFE_API_KEY` is set, sends only a short English summary (the session is instructed to redact it; `decide.js` blocks only shape-detectable items such as paths, file names and addresses, not names), reads the key from the environment, sends it only in the request's authorization header, and never prints or logs it. Two research agents (soch-researcher, soch-ui-researcher) can read the web when you ask them to research. The installer's only network action is the optional archify clone. With the key set, a session may also take a reversible decision without asking when Jev scores it confidently (D-027). The session is instructed to check, before any call, anything that publishes, deletes data, sends a message, touches security, credentials or access, spends money or changes a recorded decision, and to always ask it; `decide.js` sees only the session's summary; its backstop reads the summary's `Fork` and options (never `Undo` or `Owner`) and asks on a named hazard, or on a delete-like word next to data or shared state. It catches hazards that are named, not one described in other words. The guardrail is the session's instruction plus your Claude Code permission settings, the real enforcement for a push, deploy or delete. Autonomy is off with `SOCH_AUTONOMY=off` in the environment (any value but `on`, `true` or `1`, trimmed, in any case; no value turns it on); with a file named `soch-autonomy-off` in `CLAUDE_CONFIG_DIR`, `~/.claude` or the `.claude` folder of the home directory the operating system reports, which no environment variable moves; and when any `.soch` in the working directory or in any directory above it, on the path as given or with links and junctions resolved, up to the filesystem root, says off or is ambiguous: not a directory, a file in it whose name starts with `profile` but is not exactly `profile.json`, or a `profile.json` that is not a JSON object of the installer's keys with `autonomy` only at the top level and absent or `true` (so `"autonomy": false` is off, and so is an `autonomy` key at any other depth). Off at any level wins; a profile below the working directory is never read, so run decide.js from the project's own folder or below. The result's `autonomy_off` and `--status` name the switch: `env`, `user-file`, `realpath` or the profile's directory, such as `../..`. Files under `.soch/` cannot turn autonomy on, and the switch file in your real home directory wins over any environment; a project's own Claude Code settings are trusted configuration you accepted (they can set environment variables and run hooks), outside this layer's protection. The decision log is `docs/decision-log.jsonl` in the nearest directory holding `.soch/` or `docs/`, from the working directory's real path up to the nearest one holding `.git` (a folder or a file; with no `.git`, the working directory only); with no `docs/` there, or the log a link, a junction or a hard link, nothing is logged and every decision is asked. A call cut off after its log line and before it printed leaves a decision nobody acted on: it shows in `decide.js option-pick --pending`, and the session logs it as `redirect`. The decision log is local input that `--review` trusts, so its override rate is a lower bound.
- **The automated curator.** soch-steward's model sees only candidate issues filed by the maintainer's account, selected by a workflow step; text from anyone else is never shown to it. The model has file tools only: no shell and no GitHub token. A deterministic script validates its report and patch and opens the pull request. Only new rows in the curation log and the known-models list merge without a person; any change to an agent, a skill, the docs, the changelog or other text that agents follow is approved and merged by the maintainer. `.github/CODEOWNERS` enforces that on GitHub's side, and in CI the merge gates are copies taken from `main`, so a pull request cannot change the gates that judge it. Candidate issues from other accounts are pre-scored by a separate job that runs no model and has read-only permissions: it sends the issue's public title and body to TypeSafe's Jev (`decide.js --public`, which only that job uses: `decide.js` refuses it unless `GITHUB_ACTIONS` is `true`) and turns the numbers it returns into a label. Nothing it returns can change code, merge anything or reach the steward's model.
- **Supported version.** Only the latest release is supported. Fixes ship as a new release.

---

## Español

### Reportar una vulnerabilidad

Usa el reporte privado de vulnerabilidades de GitHub en este repositorio: abre la pestaña **Security** y elige **Report a vulnerability**. Solo el mantenedor puede ver el reporte.

No abras un issue ni un pull request público para una vulnerabilidad.

Incluye, por favor:

- Cuál es el problema y qué podría hacer un atacante con él.
- El archivo o comando afectado, y la versión de soch (de `package.json` o `CHANGELOG.md`).
- Los pasos mínimos para reproducirlo.
- Tu tipo de instalación (global, `--project` o plugin), sistema operativo y versión de Claude Code, si importan.

soch tiene un solo mantenedor. Los reportes se atienden según disponibilidad; no hay un tiempo de respuesta garantizado. Recibirás respuesta en el hilo del reporte.

### Lo que nunca se debe subir

Este repositorio es público. Los issues, pull requests, borradores de candidatos y commits nunca deben contener:

- Nombres de clientes o empresas.
- Nombres o datos de contacto de personas.
- Rutas, hostnames o URLs privadas.
- Credenciales y tokens, incluida `TYPESAFE_API_KEY`.
- Cifras del negocio (montos, volúmenes, precios).
- El contenido del `docs/decision-log.jsonl` de un proyecto, ni transcripciones de sesiones de trabajo con clientes.

`/soch-harvest` corre un chequeo de redacción (`redact.js`) antes de enviar cualquier cosa y no envía nada hasta que el borrador esté limpio. Agrega los términos sensibles de tu proyecto a `.soch/redact.txt`, uno por línea, para que el chequeo también los detecte. Si escribes un issue a mano, aplica tú mismo las mismas reglas. `/soch-harvest` envía candidatos solo a través de `redact.js --file`, que envía exactamente el texto que revisó, y exige la lista de exclusión `.soch/redact.txt` (un proyecto sin nada que proteger escribe solo `# none`).

Si subiste algo por error, usa el reporte privado de vulnerabilidades para pedir que se elimine, en vez de llamar la atención sobre eso en público.

### Notas de alcance

- **Qué escribe el instalador.** El instalador crea y borra solo los agentes y skills `soch-*` y la carpeta `soch-decide/` en tu configuración de Claude Code (o en el `.claude/` del proyecto con `--project` o `--local`) y, en modo proyecto, los elementos de la capa local nombrados en el propio `.soch/agents.local/` y `.soch/skills.local/` del proyecto. Se niega a escribir o borrar a través de un enlace simbólico o junction, y termina sin escribir nada. La única excepción es la skill opcional archify, que clona solo después de que respondes que sí o pasas `--with-archify`. De la carpeta `.soch/` de un proyecto solo lee; nunca escribe adentro. Al instalar o actualizar también borra los elementos del núcleo que un release retiró (una lista fija en el instalador), nunca un elemento de la capa local ni nada fuera del espacio de nombres `soch-`.
- **Red.** En ejecución, el núcleo entregado usa la red de dos formas, ambas opcionales y ambas iniciadas por ti: la solicitud a Jev en `scripts/decide.js`, y `/soch-harvest` creando un candidato con la CLI de GitHub. La solicitud a Jev se hace solo cuando `TYPESAFE_API_KEY` está definida, envía solo un resumen corto en inglés (la sesión tiene la instrucción de redactarlo; `decide.js` bloquea solo lo que tiene forma detectable, como rutas, nombres de archivo y direcciones, no los nombres), lee la clave del entorno, la envía solo en el encabezado de autorización de la solicitud, y nunca la imprime ni la registra. Dos agentes de investigación (soch-researcher, soch-ui-researcher) pueden leer la web cuando les pides investigar. La única acción de red del instalador es la clonación opcional de archify. Con la clave definida, una sesión también puede tomar una decisión reversible sin preguntar cuando Jev la puntúa con confianza (D-027). La sesión tiene la instrucción de revisar, antes de cualquier llamada, todo lo que publica, borra datos, envía un mensaje, toca seguridad, credenciales o accesos, gasta dinero o cambia una decisión registrada, y de preguntarlo siempre; `decide.js` solo ve el resumen de la sesión; su respaldo lee el `Fork` y las opciones del resumen (nunca `Undo` ni `Owner`) y pregunta ante un riesgo nombrado, o ante una palabra de borrado junto a datos o a estado compartido. Atrapa los riesgos que se nombran, no uno descrito con otras palabras. La barrera es la instrucción de la sesión más tus permisos de Claude Code, lo que de verdad impide un push, un despliegue o un borrado. La autonomía se apaga con `SOCH_AUTONOMY=off` en el entorno (cualquier valor salvo `on`, `true` o `1`, sin espacios a los lados y sin importar mayúsculas; ningún valor la enciende); con un archivo llamado `soch-autonomy-off` en `CLAUDE_CONFIG_DIR`, en `~/.claude` o en la carpeta `.claude` de la carpeta personal que informa el sistema operativo, que ninguna variable de entorno mueve; y cuando cualquier `.soch` en la carpeta de trabajo o en cualquier carpeta por encima, en la ruta tal como se da o con enlaces y junctions resueltos, hasta la raíz del sistema de archivos, la apaga o es ambiguo: no es una carpeta, tiene un archivo cuyo nombre empieza con `profile` pero no es exactamente `profile.json`, o tiene un `profile.json` que no es un objeto JSON con las claves del instalador y `autonomy` solo en el nivel superior, ausente o `true` (así `"autonomy": false` la apaga, y también una clave `autonomy` en cualquier otro nivel). Apagada en cualquier nivel gana; un perfil por debajo de la carpeta de trabajo nunca se lee, así que corre decide.js desde la carpeta del propio proyecto o más abajo. El `autonomy_off` del resultado y `--status` nombran el interruptor: `env`, `user-file`, `realpath` o la carpeta del perfil, como `../..`. Los archivos en `.soch/` no pueden encender la autonomía, y el archivo interruptor en tu carpeta personal real gana sobre cualquier entorno; la configuración de Claude Code del propio proyecto es configuración de confianza que aceptaste (puede definir variables de entorno y correr hooks), fuera de la protección de esta capa. El registro de decisiones es `docs/decision-log.jsonl` en la carpeta más cercana que tenga `.soch/` o `docs/`, desde la ruta real de la carpeta de trabajo hasta la más cercana que tenga `.git` (carpeta o archivo; sin `.git`, solo la carpeta de trabajo); si ahí no hay `docs/`, o el registro es un enlace, un junction o un enlace duro, no se registra nada y toda decisión se pregunta. Una llamada cortada después de su línea de registro y antes de imprimir deja una decisión que nadie ejecutó: aparece en `decide.js option-pick --pending`, y la sesión la registra como `redirect`. El registro de decisiones es una entrada local en la que `--review` confía, así que su tasa de reversión es una cota inferior.
- **El curador automático.** El modelo de soch-steward solo ve issues candidatos creados por la cuenta del mantenedor, seleccionados por un paso del workflow; el texto de cualquier otra persona nunca se le muestra. El modelo solo tiene herramientas de archivos: sin shell y sin token de GitHub. Un script determinista valida su reporte y su parche y abre el pull request. Solo las filas nuevas del registro de curación y la lista de modelos conocidos se fusionan sin una persona; todo cambio a un agente, una skill, los docs, el changelog u otro texto que siguen los agentes lo aprueba y lo fusiona el mantenedor. `.github/CODEOWNERS` lo exige del lado de GitHub, y en CI las compuertas de merge son copias tomadas de `main`, así un pull request no puede cambiar las compuertas que lo juzgan. Los issues candidatos de otras cuentas los puntúa por adelantado un trabajo aparte que no corre ningún modelo y tiene permisos de solo lectura: envía el título y el cuerpo públicos del issue a Jev de TypeSafe (`decide.js --public`, que solo usa ese trabajo: `decide.js` lo rechaza salvo que `GITHUB_ACTIONS` sea `true`) y convierte los números que recibe en una etiqueta. Nada de lo que devuelve puede cambiar código, fusionar algo ni llegar al modelo del steward.
- **Versión soportada.** Solo se soporta el último release. Las correcciones salen como un release nuevo.
