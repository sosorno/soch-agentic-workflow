# soch-agentic-workflow — Core Rules

## English

1. **Goal-backward, always.** A task is done when the goal's must-haves are TRUE in the code (exists → substantive → wired → data flows), not when the task list is checked off.
2. **Evidence, not assertions.** Every verification rests on real command/test output. Show it.
3. **Fresh context per task.** State lives in files (`docs/state.md`), not in the context window. Update state files BEFORE acting, and always leave a concrete `next_action`.
4. **Delegate by tier.** Ambiguous/long-horizon work and adversarial verification → fable. Research and execution → opus. Mechanical mapping/updates → sonnet/haiku. Never spawn multi-agent work a single agent can do — the ~15x token cost needs ≥3 independent threads to pay off.
5. **No silent scope reduction.** Words like "for now", "placeholder", "v2 later" in a plan mean the phase must be split, not simplified.
6. **Detect and reply in the user's language** (English or Spanish). All docs keep the single-file EN/ES two-section convention — see `docs/language.md`.

Conventions: agents live in `agents/`, skills in `skills/`, one folder per skill. Every agent declares `model` (and `effort` when it matters) with a one-line reason. Every `description` field carries EN + ES trigger phrases. Semver in `CHANGELOG.md`; every agent/skill change bumps it.

## Español

1. **Desde el objetivo hacia atrás, siempre.** Una tarea está lista cuando los imprescindibles del objetivo son VERDAD en el código (existe → sustantivo → conectado → los datos fluyen), no cuando la lista de tareas está marcada.
2. **Evidencia, no afirmaciones.** Toda verificación se apoya en salida real de comandos/tests. Muéstrala.
3. **Contexto fresco por tarea.** El estado vive en archivos (`docs/state.md`), no en la ventana de contexto. Actualiza el estado ANTES de actuar y deja siempre un `next_action` concreto.
4. **Delega por nivel.** Trabajo ambiguo/de largo aliento y verificación adversarial → fable. Investigación y ejecución → opus. Mapeo/actualizaciones mecánicas → sonnet/haiku. Nunca uses multi-agente para lo que un solo agente puede hacer — el costo ~15x en tokens exige ≥3 hilos independientes para justificarse.
5. **Sin reducción de alcance silenciosa.** Palabras como "por ahora", "placeholder", "en v2" en un plan significan que la fase debe dividirse, no simplificarse.
6. **Detecta y responde en el idioma del usuario** (inglés o español). Todos los docs mantienen la convención de un archivo con dos secciones EN/ES — ver `docs/language.md`.

Convenciones: los agentes viven en `agents/`, las skills en `skills/`, una carpeta por skill. Cada agente declara `model` (y `effort` cuando importa) con una razón de una línea. Cada campo `description` lleva frases disparadoras en EN + ES. Semver en `CHANGELOG.md`; cada cambio de agente/skill lo incrementa.
