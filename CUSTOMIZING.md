# Customizing soch / Personalizar soch

## English

How to adjust soch for one project without touching the core.

### The idea

soch has two layers:

- **The core** — this repo: agents, skills, scripts and templates. It is the same for everyone and is never edited per project.
- **The local layer** — a `.soch/` folder at your project's root. It belongs to you. The installer only reads it; it never writes, deletes or renames anything inside it.

```
.soch/
├── profile.json          language, per-agent model and effort, routing cut-offs and bands, autonomy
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
    "soch-researcher": { "effort": "high" }
  },
  "routing": {
    "cutoffs": [2.5, 7],
    "bands": {
      "lite": { "executor": { "model": "haiku" } },
      "deep": { "verifier": { "effort": "max" } }
    }
  }
}
```

Every key is optional. Unknown keys are an error.

| Key | Allowed values | Effect |
|---|---|---|
| `language` | `auto`, `en`, `es` | Read by the routing step of `/soch-cycle` and by soch-orchestrator (which `/soch-fleet` uses): `en` or `es` fixes the language they reply in, instead of detecting it from what you write. Other skills and agents keep detecting it. `auto` (or no key) keeps detection. |
| `agents.<name>.model` | `fable`, `opus`, `sonnet`, `haiku`, `inherit` | Rewrites the `model:` line of the installed copy of that agent. `<name>` must be a core agent other than `soch-executor` and `soch-code-verifier`, for example `soch-researcher`. |
| `agents.<name>.effort` | `low`, `medium`, `high`, `xhigh`, `max`, `inherit` | Rewrites the `effort:` line of the installed copy of that agent. |
| `routing.cutoffs` | two ascending numbers between 0 and 8, e.g. `[3, 7.5]` | Read by the routing steps of `/soch-cycle`, `/soch-fleet`, `/soch-debug` and soch-orchestrator: they replace the default difficulty band limits (3 and 7.5) that pick each task's band. A Jev score is re-banded with them too. |
| `routing.bands.<band>.<role>.model` | `fable`, `opus`, `sonnet`, `haiku` | `<band>` is `lite`, `standard` or `deep`; `<role>` is `executor` or `verifier`. Replaces that cell of the band table: the same routing steps read it when they run and pass it on each Agent call to `soch-executor` or `soch-code-verifier`. Nothing is written into the installed agent files. |
| `routing.bands.<band>.<role>.effort` | `low`, `medium`, `high`, `xhigh`, `max` | Same, for effort. Needs Claude Code 2.1.292 or later (see below). |
| `autonomy` | `true`, `false` | Read by `scripts/decide.js` when Jev is on (D-027). Absent (the 1.0 default): off — every decision is asked; when Jev would have settled it (the result asks only with `autonomy-not-enabled`), one line shows Jev's recommendation and your answer is logged so `--review` can compare the two. `true`: a reversible decision that Jev scores confidently may proceed without asking, and is listed in the closing summary; it counts only in the project's own profile, the one in the directory that holds its decision log (below). `false`: off, and it wins from any directory above the working directory, so a portfolio folder with `false` keeps every project below it asking whatever their own profiles say. Either way Jev's pick is logged for review. A profile below the working directory, such as a project inside a portfolio folder you started the session in, is not read. Autonomy is also off with `SOCH_AUTONOMY=off` in the environment (any value but `on`, `true` or `1`, trimmed, in any case; no value turns it on); with a file named `soch-autonomy-off` in `CLAUDE_CONFIG_DIR`, `~/.claude` or the `.claude` folder of the home directory the operating system reports, which no environment variable moves; and when any `.soch` in the working directory or in any directory above it, on the path as given (and as the shell's `PWD` gives it, when that resolves to the same directory), with links and junctions resolved, or above the target of any link on the way, up to the filesystem root, says off or is ambiguous: not a directory, a file in it whose name starts with `profile` but is not exactly `profile.json`, or a `profile.json` that is a link (symbolic, junction or hard) or not a JSON object of the installer's keys with `autonomy` only at the top level and absent or `true` (so `"autonomy": false` is off, and so is an `autonomy` key at any other depth). Off at any level wins; a profile below the working directory is never read, so run decide.js from the project's own folder or below. The result's `autonomy_off` and `--status` name the switch: `default` (no opt-in), `env`, `user-file`, `realpath` (a link it cannot follow) or the profile's directory, such as `../..`, ending ` (PWD)`, ` (real path)` or ` (link target)` when it was found that way. Only the project's own `"autonomy": true` turns autonomy on, and the switch file in your real home directory wins over any environment; a project's own Claude Code settings are trusted configuration you accepted (they can set environment variables and run hooks), outside this layer's protection. The profile is a committed file and travels with the repository: with your key set, sessions in a clone whose `.soch/profile.json` says `"autonomy": true` decide reversible forks without asking. Check with `node ~/.claude/soch-decide/scripts/decide.js --status` (it shows `autonomy: {on, source}`); `SOCH_AUTONOMY=off` in your environment or the `soch-autonomy-off` file in your Claude config directory overrides any project. The decision log is `docs/decision-log.jsonl` in the nearest directory holding `.soch/` or `docs/`, from the working directory's real path up to the nearest one holding `.git` (a folder or a file; with no `.git`, the working directory only); with no `docs/` there, or the log a link, a junction or a hard link, nothing is logged and every decision is asked. |

Each entry under `agents`, and each `<role>` under `routing.bands`, must set `model`, `effort`, or both. `soch-executor` and `soch-code-verifier` get their model and effort from the band of each task, so an `agents` entry for either of them, or for one of the four variant agents that 1.0.0 retired, is an error whose message names the `routing.bands` key to use. If the layer has any error, the installer prints every problem and stops before writing anything.

**Claude Code version.** The band's effort is passed on each call, which needs Claude Code 2.1.292 or later. An earlier version ignores it and runs both agents at the effort in their files, the standard band's: the executor at `medium` (so a deep-band task loses its `high` effort) and the verifier at `high`. The band's model still applies. `effort` values under `routing.bands` are not applied there either.

### Without the top model tier

If your account cannot use `fable`, start from [`profiles/no-fable.json`](profiles/no-fable.json) in the core repo: copy it to `.soch/profile.json` (or merge its keys into the profile you have) and apply with `--project` or `--local`. It moves every `fable` slot to opus: soch-debugger, soch-security-auditor and soch-architect to opus/high, and the deep band's verifier to opus/xhigh, one effort step above the opus/high executor it checks. A global install ignores `.soch/`, so apply it in each project.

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

Your file replaces the core agent in this project. A `profile.json` entry for the same agent is then not applied; the installer says so. Set the model and effort in your file's frontmatter instead. For `soch-executor` and `soch-code-verifier`, the band's model and effort are passed on every call and win over your file's frontmatter; set them under `routing.bands`.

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
├── profile.json          idioma, modelo y esfuerzo por agente, cortes y bandas del ruteo, autonomía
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
    "soch-researcher": { "effort": "high" }
  },
  "routing": {
    "cutoffs": [2.5, 7],
    "bands": {
      "lite": { "executor": { "model": "haiku" } },
      "deep": { "verifier": { "effort": "max" } }
    }
  }
}
```

Todas las claves son opcionales. Una clave desconocida es un error.

| Clave | Valores permitidos | Efecto |
|---|---|---|
| `language` | `auto`, `en`, `es` | Lo leen el paso de ruteo de `/soch-cycle` y soch-orchestrator (que usa `/soch-fleet`): `en` o `es` fija el idioma en que responden, en vez de detectarlo por lo que escribes. Las demás skills y agentes siguen detectándolo. `auto` (o sin clave) mantiene la detección. |
| `agents.<name>.model` | `fable`, `opus`, `sonnet`, `haiku`, `inherit` | Reescribe la línea `model:` de la copia instalada de ese agente. `<name>` debe ser un agente del núcleo distinto de `soch-executor` y `soch-code-verifier`, por ejemplo `soch-researcher`. |
| `agents.<name>.effort` | `low`, `medium`, `high`, `xhigh`, `max`, `inherit` | Reescribe la línea `effort:` de la copia instalada de ese agente. |
| `routing.cutoffs` | dos números ascendentes entre 0 y 8, p. ej. `[3, 7.5]` | Los leen los pasos de ruteo de `/soch-cycle`, `/soch-fleet`, `/soch-debug` y soch-orchestrator: reemplazan los límites de banda de dificultad por defecto (3 y 7.5) que eligen la banda de cada tarea. Un puntaje de Jev también se reubica con ellos. |
| `routing.bands.<band>.<role>.model` | `fable`, `opus`, `sonnet`, `haiku` | `<band>` es `lite`, `standard` o `deep`; `<role>` es `executor` o `verifier`. Reemplaza esa celda de la tabla de bandas: los mismos pasos de ruteo la leen al correr y la pasan en cada llamada Agent a `soch-executor` o `soch-code-verifier`. No se escribe nada en los archivos instalados de los agentes. |
| `routing.bands.<band>.<role>.effort` | `low`, `medium`, `high`, `xhigh`, `max` | Igual, para el esfuerzo. Requiere Claude Code 2.1.292 o posterior (ver abajo). |
| `autonomy` | `true`, `false` | Lo lee `scripts/decide.js` cuando Jev está encendido (D-027). Ausente (lo de 1.0 por defecto): apagada — toda decisión se pregunta; cuando Jev la habría resuelto (el resultado pregunta solo con `autonomy-not-enabled`), una línea muestra la recomendación de Jev y tu respuesta se registra para que `--review` compare ambas. `true`: una decisión reversible que Jev puntúa con confianza puede seguir sin preguntar, y aparece en el resumen de cierre; cuenta solo en el perfil del propio proyecto, el de la carpeta que tiene su registro de decisiones (abajo). `false`: apagada, y gana desde cualquier carpeta por encima de la de trabajo, así una carpeta de portafolio con `false` mantiene preguntando a todos los proyectos de abajo digan lo que digan sus perfiles. En ambos casos la elección de Jev se registra para revisión. Un perfil por debajo de la carpeta de trabajo, como un proyecto dentro de una carpeta de portafolio donde iniciaste la sesión, no se lee. La autonomía también se apaga con `SOCH_AUTONOMY=off` en el entorno (cualquier valor salvo `on`, `true` o `1`, sin espacios a los lados y sin importar mayúsculas; ningún valor la enciende); con un archivo llamado `soch-autonomy-off` en `CLAUDE_CONFIG_DIR`, en `~/.claude` o en la carpeta `.claude` de la carpeta personal que informa el sistema operativo, que ninguna variable de entorno mueve; y cuando cualquier `.soch` en la carpeta de trabajo o en cualquier carpeta por encima, en la ruta tal como se da (y como la da el `PWD` de la shell, cuando resuelve a la misma carpeta), con enlaces y junctions resueltos, o por encima del destino de cualquier enlace en el camino, hasta la raíz del sistema de archivos, la apaga o es ambiguo: no es una carpeta, tiene un archivo cuyo nombre empieza con `profile` pero no es exactamente `profile.json`, o tiene un `profile.json` que es un enlace (simbólico, junction o duro) o no es un objeto JSON con las claves del instalador y `autonomy` solo en el nivel superior, ausente o `true` (así `"autonomy": false` la apaga, y también una clave `autonomy` en cualquier otro nivel). Apagada en cualquier nivel gana; un perfil por debajo de la carpeta de trabajo nunca se lee, así que corre decide.js desde la carpeta del propio proyecto o más abajo. El `autonomy_off` del resultado y `--status` nombran el interruptor: `default` (sin activar), `env`, `user-file`, `realpath` (un enlace que no puede seguir) o la carpeta del perfil, como `../..`, terminada en ` (PWD)`, ` (real path)` o ` (link target)` cuando se encontró así. Solo el `"autonomy": true` del propio proyecto enciende la autonomía, y el archivo interruptor en tu carpeta personal real gana sobre cualquier entorno; la configuración de Claude Code del propio proyecto es configuración de confianza que aceptaste (puede definir variables de entorno y correr hooks), fuera de la protección de esta capa. El perfil es un archivo versionado y viaja con el repositorio: con tu clave definida, las sesiones en un clon cuyo `.soch/profile.json` dice `"autonomy": true` deciden bifurcaciones reversibles sin preguntar. Revísalo con `node ~/.claude/soch-decide/scripts/decide.js --status` (muestra `autonomy: {on, source}`); `SOCH_AUTONOMY=off` en tu entorno o el archivo `soch-autonomy-off` en tu carpeta de configuración de Claude se impone a cualquier proyecto. El registro de decisiones es `docs/decision-log.jsonl` en la carpeta más cercana que tenga `.soch/` o `docs/`, desde la ruta real de la carpeta de trabajo hasta la más cercana que tenga `.git` (carpeta o archivo; sin `.git`, solo la carpeta de trabajo); si ahí no hay `docs/`, o el registro es un enlace, un junction o un enlace duro, no se registra nada y toda decisión se pregunta. |

Cada entrada bajo `agents`, y cada `<role>` bajo `routing.bands`, debe definir `model`, `effort` o ambos. `soch-executor` y `soch-code-verifier` toman su modelo y esfuerzo de la banda de cada tarea, así que una entrada de `agents` para cualquiera de ellos, o para uno de los cuatro agentes variantes que retiró la 1.0.0, es un error cuyo mensaje nombra la clave de `routing.bands` que corresponde. Si la capa tiene algún error, el instalador muestra todos los problemas y se detiene antes de escribir nada.

**Versión de Claude Code.** El esfuerzo de la banda se pasa en cada llamada, lo que requiere Claude Code 2.1.292 o posterior. Una versión anterior lo ignora y corre ambos agentes con el esfuerzo de sus archivos, el de la banda estándar: el ejecutor en `medium` (así una tarea de banda profunda pierde su esfuerzo `high`) y el verificador en `high`. El modelo de la banda sí se aplica. Los valores `effort` bajo `routing.bands` tampoco se aplican allí.

### Sin el nivel de modelo más alto

Si tu cuenta no puede usar `fable`, parte de [`profiles/no-fable.json`](profiles/no-fable.json) del repo central: cópialo a `.soch/profile.json` (o une sus claves al perfil que ya tienes) y aplícalo con `--project` o `--local`. Mueve cada puesto de `fable` a opus: soch-debugger, soch-security-auditor y soch-architect a opus/high, y el verificador de la banda profunda a opus/xhigh, un paso de esfuerzo por encima del ejecutor opus/high que revisa. Una instalación global ignora `.soch/`, así que aplícalo en cada proyecto.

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

Tu archivo reemplaza al agente del núcleo en este proyecto. Una entrada de `profile.json` para ese mismo agente ya no se aplica; el instalador lo avisa. Define el modelo y el esfuerzo en el frontmatter de tu archivo. Para `soch-executor` y `soch-code-verifier`, el modelo y el esfuerzo de la banda se pasan en cada llamada y ganan sobre el frontmatter de tu archivo; defínelos bajo `routing.bands`.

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
