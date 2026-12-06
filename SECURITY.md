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

- **What the installer writes.** The installer creates and removes only `soch-*` agents and skills plus the `soch-decide/` folder in your Claude Code config (or in the project's `.claude/` with `--project` or `--local`) and, in project mode, the local-layer items named in the project's own `.soch/agents.local/` and `.soch/skills.local/`. It refuses to write or delete through a symbolic link or junction and exits without writing anything. The one exception is the optional archify skill, which it clones only after you answer yes or pass `--with-archify`. It only reads a project's `.soch/` folder and never writes inside it.
- **Network.** The only network call in the shipped core at runtime is the optional Jev request in `scripts/decide.js`. It is made only when `TYPESAFE_API_KEY` is set, sends only a short redacted English summary, reads the key from the environment, sends it only in the request's authorization header, and never prints or logs it. The installer's only network action is the optional archify clone.
- **The automated curator.** soch-steward's model sees only candidate issues filed by the maintainer's account, selected by a workflow step; text from anyone else is never shown to it. The model has file tools only: no shell and no GitHub token. A deterministic script validates its report and patch, and GitHub merges a pull request only when the required checks pass. An automatic merge can only modify existing prose files on a short allowlist; `.github/CODEOWNERS` gives every other path to the maintainer, and in CI the merge gates are copies taken from `main`, so a pull request cannot change the gates that judge it.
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

- **Qué escribe el instalador.** El instalador crea y borra solo los agentes y skills `soch-*` y la carpeta `soch-decide/` en tu configuración de Claude Code (o en el `.claude/` del proyecto con `--project` o `--local`) y, en modo proyecto, los elementos de la capa local nombrados en el propio `.soch/agents.local/` y `.soch/skills.local/` del proyecto. Se niega a escribir o borrar a través de un enlace simbólico o junction, y termina sin escribir nada. La única excepción es la skill opcional archify, que clona solo después de que respondes que sí o pasas `--with-archify`. De la carpeta `.soch/` de un proyecto solo lee; nunca escribe adentro.
- **Red.** La única llamada de red del núcleo entregado en tiempo de ejecución es la solicitud opcional a Jev en `scripts/decide.js`. Se hace solo cuando `TYPESAFE_API_KEY` está definida, envía solo un resumen corto en inglés y redactado, lee la clave del entorno, la envía solo en el encabezado de autorización de la solicitud, y nunca la imprime ni la registra. La única acción de red del instalador es la clonación opcional de archify.
- **El curador automático.** El modelo de soch-steward solo ve issues candidatos creados por la cuenta del mantenedor, seleccionados por un paso del workflow; el texto de cualquier otra persona nunca se le muestra. El modelo solo tiene herramientas de archivos: sin shell y sin token de GitHub. Un script determinista valida su reporte y su parche, y GitHub fusiona un pull request solo cuando pasan los chequeos requeridos. Un merge automático solo puede modificar archivos de prosa existentes de una lista blanca corta; `.github/CODEOWNERS` le da todas las demás rutas al mantenedor, y en CI las compuertas de merge son copias tomadas de `main`, así un pull request no puede cambiar las compuertas que lo juzgan.
- **Versión soportada.** Solo se soporta el último release. Las correcciones salen como un release nuevo.
