# Customizing soch / Personalizar soch

## English

How to adjust soch for one project without touching the core.

### The idea

soch has two layers:

- **The core** — this repo: agents, skills, scripts and templates. It is the same for everyone and is never edited per project.
- **The local layer** — a `.soch/` folder at your project's root. It belongs to you. The installer only reads it; it never writes, deletes or renames anything inside it.

```
.soch/
├── profile.json          language, per-agent model and effort, routing cut-offs
├── agents.local/
│   └── <name>.md         a new agent, or a replacement for a core agent of the same name
├── skills.local/
│   └── <name>/SKILL.md   a new skill, or a replacement for a core skill of the same name
└── redact.txt            terms /soch-harvest must never send (one per line)
```

All files are optional. Create only what you need.

### `profile.json`

A complete example:

```json
{
  "language": "es",
  "agents": {
    "soch-executor": { "model": "sonnet", "effort": "medium" },
    "soch-researcher": { "effort": "high" }
  },
  "routing": { "cutoffs": [2.5, 7] }
}
```

Every key is optional. Unknown keys are an error.

| Key | Allowed values | Effect |
|---|---|---|
| `language` | `auto`, `en`, `es` | Read by the routing step of `/soch-cycle` and by soch-orchestrator (which `/soch-fleet` uses): `en` or `es` fixes the language they reply in, instead of detecting it from what you write. Other skills and agents keep detecting it. `auto` (or no key) keeps detection. |
| `agents.<name>.model` | `fable`, `opus`, `sonnet`, `haiku`, `inherit` | Rewrites the `model:` line of the installed copy of that agent. `<name>` must be a core agent, for example `soch-executor`. |
| `agents.<name>.effort` | `low`, `medium`, `high`, `xhigh`, `max`, `inherit` | Rewrites the `effort:` line of the installed copy of that agent. |
| `routing.cutoffs` | two ascending numbers between 0 and 8, e.g. `[3, 7.5]` | Read by the routing step of `/soch-cycle` and by soch-orchestrator (which `/soch-fleet` uses): they replace the default difficulty band limits (3 and 7.5) that pick the executor and verifier for each task. A Jev score is re-banded with them too. |

Each entry under `agents` must set `model`, `effort`, or both. If the layer has any error, the installer prints every problem and stops before writing anything.

### Applying your changes

The installer copies the local layer into the project's `.claude/` folder, which is what Claude Code reads. Run it from the project root:

```bash
npx github:sosorno/soch-agentic-workflow --project
```

Use `--project` when soch is installed in this project only. It copies the core and then applies the layer on top.

```bash
npx github:sosorno/soch-agentic-workflow --local
```

Use `--local` when soch is installed globally. It applies only the layer; the core keeps coming from your global install. A global install on its own ignores `.soch/`.

Add `--dry-run` to either command to see what would change without writing anything.

Two rules:

1. **Re-run after every change** to `.soch/`. Claude Code reads `.claude/`, not `.soch/`.
2. **Restart the Claude Code session** afterwards, so agents and skills reload.

### Overriding a core agent

1. Copy the agent file from the core repo's `agents/` folder (for example `agents/soch-executor.md`) into `.soch/agents.local/`, keeping the same file name.
2. Edit your copy.
3. Apply with `--project` or `--local`, then restart the session.

Your file replaces the core agent in this project. A `profile.json` entry for the same agent is then not applied; the installer says so. Set the model and effort in your file's frontmatter instead.

### Creating your own skills and agents with `/soch-forge`

Ask in plain words, for example "create a skill for our release checklist" or "we need an agent that reviews database migrations". `/soch-forge` first asks three veto questions:

1. Does the model or Claude Code already do this? If yes, it generates nothing.
2. Has the need come up more than once? One-off needs are done directly, not turned into tools.
3. Should it be a skill, an agent, or a loop?

It then writes the new skill to `.soch/skills.local/<name>/SKILL.md`, or the new agent to `.soch/agents.local/<name>.md`, with trigger phrases in English and Spanish and a declared model tier. Every generated file includes a verification section that says how to check it works, and `/soch-forge` runs that check before it finishes. It never writes into the core or straight into `.claude/`. Apply with `--local` (or `--project`) and restart the session.

### Overriding a core skill

Put a folder with the same name as the core skill in `.soch/skills.local/` (for example `.soch/skills.local/soch-close/SKILL.md`) and apply.

One caveat. For skills, Claude Code prefers a personal copy in `~/.claude/skills` over a project copy with the same name. So if soch is also installed globally, the global skill wins and your override is ignored. The installer warns when this happens. Either give your skill a new name, or install soch per project (`--project`) without the global copy. Agents work the other way around: the project copy wins.

### The harvest deny-list: `.soch/redact.txt`

`/soch-harvest` sends improvements to the public core repo. Before anything is filed, its redaction check reads `.soch/redact.txt`: one term per line (client, company, project and people names, internal code names). Lines starting with `#` are comments. The file is required: without it `/soch-harvest` files nothing. A project with nothing to protect states so with a file whose only line is `# none`. Any draft that contains a listed term (also with other spacing, case, accents or punctuation) is blocked until it is rewritten.

### What updates touch

- **Never** `.soch/`. Your layer survives every install, update and uninstall.
- `.claude/agents/soch-*`, `.claude/skills/soch-*` and `.claude/soch-decide/` are generated copies. Installs replace them. Updates also remove the ones a release retired. Do not edit them; edit `.soch/` and re-apply.

### Uninstalling

Remove soch and the layer's items from a per-project install:

```bash
npx github:sosorno/soch-agentic-workflow --project --uninstall
```

Remove only what the layer added, keeping a global install:

```bash
npx github:sosorno/soch-agentic-workflow --local --uninstall
```

`--local --uninstall` removes only the agents and skills named in `.soch/agents.local/` and `.soch/skills.local/`. Core agents that `profile.json` rewrote stay in `.claude/agents/` with the profile values (the installer lists them) until the next `--project` install or `--project --uninstall`.

Neither command touches `.soch/` itself.

### Should `.soch/` be committed?

Yes. It is the project's configuration, and teammates get the same setup. `.claude/soch-*` can be committed too, or regenerated by anyone with the install command.

---

## Español

Cómo ajustar soch para un proyecto sin tocar el núcleo.

### La idea

soch tiene dos capas:

- **El núcleo** — este repo: agentes, skills, scripts y plantillas. Es igual para todos y nunca se edita por proyecto.
- **La capa local** — una carpeta `.soch/` en la raíz de tu proyecto. Es tuya. El instalador solo la lee; nunca escribe, borra ni renombra nada adentro.

```
.soch/
├── profile.json          idioma, modelo y esfuerzo por agente, cortes del ruteo
├── agents.local/
│   └── <name>.md         un agente nuevo, o el reemplazo de un agente del núcleo con el mismo nombre
├── skills.local/
│   └── <name>/SKILL.md   una skill nueva, o el reemplazo de una skill del núcleo con el mismo nombre
└── redact.txt            términos que /soch-harvest nunca debe enviar (uno por línea)
```

Todos los archivos son opcionales. Crea solo lo que necesites.

### `profile.json`

Un ejemplo completo:

```json
{
  "language": "es",
  "agents": {
    "soch-executor": { "model": "sonnet", "effort": "medium" },
    "soch-researcher": { "effort": "high" }
  },
  "routing": { "cutoffs": [2.5, 7] }
}
```

Todas las claves son opcionales. Una clave desconocida es un error.

| Clave | Valores permitidos | Efecto |
|---|---|---|
| `language` | `auto`, `en`, `es` | Lo leen el paso de ruteo de `/soch-cycle` y soch-orchestrator (que usa `/soch-fleet`): `en` o `es` fija el idioma en que responden, en vez de detectarlo por lo que escribes. Las demás skills y agentes siguen detectándolo. `auto` (o sin clave) mantiene la detección. |
| `agents.<name>.model` | `fable`, `opus`, `sonnet`, `haiku`, `inherit` | Reescribe la línea `model:` de la copia instalada de ese agente. `<name>` debe ser un agente del núcleo, por ejemplo `soch-executor`. |
| `agents.<name>.effort` | `low`, `medium`, `high`, `xhigh`, `max`, `inherit` | Reescribe la línea `effort:` de la copia instalada de ese agente. |
| `routing.cutoffs` | dos números ascendentes entre 0 y 8, p. ej. `[3, 7.5]` | Los leen el paso de ruteo de `/soch-cycle` y soch-orchestrator (que usa `/soch-fleet`): reemplazan los límites de banda de dificultad por defecto (3 y 7.5) que eligen ejecutor y verificador de cada tarea. Un puntaje de Jev también se reubica con ellos. |

Cada entrada bajo `agents` debe definir `model`, `effort` o ambos. Si la capa tiene algún error, el instalador muestra todos los problemas y se detiene antes de escribir nada.

### Aplicar tus cambios

El instalador copia la capa local en la carpeta `.claude/` del proyecto, que es lo que lee Claude Code. Córrelo desde la raíz del proyecto:

```bash
npx github:sosorno/soch-agentic-workflow --project
```

Usa `--project` cuando soch está instalado solo en este proyecto. Copia el núcleo y luego aplica la capa encima.

```bash
npx github:sosorno/soch-agentic-workflow --local
```

Usa `--local` cuando soch está instalado globalmente. Aplica solo la capa; el núcleo sigue viniendo de tu instalación global. Una instalación global por sí sola ignora `.soch/`.

Agrega `--dry-run` a cualquiera de los dos para ver qué cambiaría sin escribir nada.

Dos reglas:

1. **Vuelve a correrlo después de cada cambio** en `.soch/`. Claude Code lee `.claude/`, no `.soch/`.
2. **Reinicia la sesión de Claude Code** después, para que se recarguen agentes y skills.

### Reemplazar un agente del núcleo

1. Copia el archivo del agente desde la carpeta `agents/` del repo central (por ejemplo `agents/soch-executor.md`) a `.soch/agents.local/`, con el mismo nombre de archivo.
2. Edita tu copia.
3. Aplica con `--project` o `--local` y reinicia la sesión.

Tu archivo reemplaza al agente del núcleo en este proyecto. Una entrada de `profile.json` para ese mismo agente ya no se aplica; el instalador lo avisa. Define el modelo y el esfuerzo en el frontmatter de tu archivo.

### Crear tus propias skills y agentes con `/soch-forge`

Pídelo con palabras simples, por ejemplo "crear una skill para nuestro checklist de releases" o "necesitamos un agente que revise las migraciones de base de datos". `/soch-forge` primero hace tres preguntas de veto:

1. ¿El modelo o Claude Code ya hacen esto? Si es así, no genera nada.
2. ¿La necesidad apareció más de una vez? Lo que pasa una sola vez se hace directo, no se convierte en herramienta.
3. ¿Debe ser una skill, un agente o un ciclo?

Luego escribe la skill nueva en `.soch/skills.local/<name>/SKILL.md`, o el agente nuevo en `.soch/agents.local/<name>.md`, con frases disparadoras en inglés y español y un nivel de modelo declarado. Cada archivo generado incluye una sección de verificación que dice cómo comprobar que funciona, y `/soch-forge` corre esa verificación antes de terminar. Nunca escribe en el núcleo ni directo en `.claude/`. Aplica con `--local` (o `--project`) y reinicia la sesión.

### Reemplazar una skill del núcleo

Pon una carpeta con el mismo nombre de la skill del núcleo en `.soch/skills.local/` (por ejemplo `.soch/skills.local/soch-close/SKILL.md`) y aplica.

Una advertencia. Para las skills, Claude Code prefiere una copia personal en `~/.claude/skills` sobre una copia del proyecto con el mismo nombre. Si soch también está instalado globalmente, gana la skill global y tu reemplazo se ignora. El instalador avisa cuando pasa esto. Dale a tu skill un nombre nuevo, o instala soch por proyecto (`--project`) sin la copia global. Los agentes funcionan al revés: gana la copia del proyecto.

### La lista de exclusión de harvest: `.soch/redact.txt`

`/soch-harvest` envía mejoras al repo central, que es público. Antes de enviar nada, su chequeo de redacción lee `.soch/redact.txt`: un término por línea (nombres de clientes, empresas, proyectos y personas, nombres clave internos). Las líneas que empiezan con `#` son comentarios. El archivo es obligatorio: sin él `/soch-harvest` no envía nada. Un proyecto sin nada que proteger lo declara con un archivo cuya única línea es `# none`. Cualquier borrador que contenga un término de la lista (también con otros espacios, mayúsculas, tildes o puntuación) queda bloqueado hasta que se reescriba.

### Qué tocan las actualizaciones

- **Nunca** `.soch/`. Tu capa sobrevive a cada instalación, actualización y desinstalación.
- `.claude/agents/soch-*`, `.claude/skills/soch-*` y `.claude/soch-decide/` son copias generadas. Las instalaciones las reemplazan. Las actualizaciones también borran las que un release retiró. No las edites; edita `.soch/` y vuelve a aplicar.

### Desinstalar

Quitar soch y los elementos de la capa de una instalación por proyecto:

```bash
npx github:sosorno/soch-agentic-workflow --project --uninstall
```

Quitar solo lo que agregó la capa, manteniendo una instalación global:

```bash
npx github:sosorno/soch-agentic-workflow --local --uninstall
```

`--local --uninstall` quita solo los agentes y skills nombrados en `.soch/agents.local/` y `.soch/skills.local/`. Los agentes del núcleo que `profile.json` reescribió se quedan en `.claude/agents/` con los valores del perfil (el instalador los lista) hasta la próxima instalación con `--project` o un `--project --uninstall`.

Ninguno de los dos toca la carpeta `.soch/`.

### ¿Hay que hacer commit de `.soch/`?

Sí. Es la configuración del proyecto, y así tu equipo tiene la misma configuración. `.claude/soch-*` también se puede subir, o cualquiera lo puede regenerar con el comando de instalación.
