# Cross-project Handoff Ledger / Libro de Handoffs entre Proyectos

<!-- D-020. One row per cross-project handoff between the projects in docs/portfolio.md (codes live there).
     Written ONLY via soch-scribe. Rows APPEND-only (never delete a row or rewrite ID, Date, From → To, Type, Topic, File).
     State: OVERWRITE, forward-only, one step at a time, each step with its evidence (table below) — no evidence, the row does not move.
     Evidence: APPEND inside the cell as `<state>: <ref> (YYYY-MM-DD)`, separated by ` · `.
     Next id = highest H-NNN in the rows below + 1, read at write time — never from memory or a state file. Re-read before appending;
     if a parallel session took the id, take the next one and rename the file.
     One destination per handoff. Commit with explicit paths: the handoff file in the destination's repo, this file in this repo
     (never `git add -A`; a nested repo is never added to its parent).
     Not ledger material: session-to-session continuity inside one repo (state.md, soch-close), subagent delegation prompts
     (soch-orchestrator rule 6), deliverables to external parties.
     Libro de handoffs entre proyectos (D-020). Solo lo escribe soch-scribe. Filas solo-AÑADIR; Estado se SOBRESCRIBE hacia adelante,
     un paso a la vez y con su evidencia — sin evidencia la fila no se mueve. Próximo id = mayor H-NNN + 1, leído del libro al escribir.
     No entran: continuidad entre sesiones de un mismo repo, prompts de delegación a subagentes, entregables a terceros. -->

## States and evidence / Estados y evidencia

| State / Estado | Evidence required to enter it / Evidencia para entrar | Set by / Lo pone |
|---|---|---|
| `emitted` | the handoff file in the destination's inbox + this row / archivo en la bandeja del destino + esta fila | origin / origen |
| `received` | where the destination registered it (state, backlog or decisions file + section or id); having read it does not count / dónde quedó registrado en el destino; leído no cuenta | destination / destino |
| `processed` | the action's id (phase, task, suggestion) or a written, justified non-action / id de la acción o no-acción justificada por escrito | destination / destino |
| `closed` | the return delivered (return handoff id or where the data is), or "nothing asked" / retorno entregado, o no pedía nada | destination, or origin on receiving the return / destino, u origen al recibir el retorno |

Types / Tipos: `request` (the destination must do something / el destino debe hacer algo) · `diff` (the origin already changed something the destination reads or assumes — before → after / el origen ya cambió algo que el destino lee o asume) · `notice` (a future change or live risk, no immediate action; closes via a closing handoff when it takes effect / cambio futuro o riesgo vivo; se cierra con un handoff de cierre cuando rige).

## Ledger / Libro

| ID | Date | From → To | Type | Topic | File | State | Evidence |
|---|---|---|---|---|---|---|---|
