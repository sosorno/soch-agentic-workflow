<!-- D-020 ritual:start -->
**Child ritual (D-020).** Write into this project's `CLAUDE.md` — under `## English` / `## Español` when the file has both sections, otherwise in the project's language — filling `{ledger}` (relative path to the parent's `docs/handoffs.md`), `{code}` and `{inbox}`:

> **Cross-project handoffs (D-020).** Ledger: `{ledger}` · this project's code: `{code}` · inbox: `{inbox}`.
> 1. **On session open**, before the Next action: list `{inbox}/H-*-to-{code}-*.md` and the ledger rows whose destination is `{code}` and whose state is not `closed`. Anything not yet registered in `docs/state.md` is read and decided (action, or a written non-action) before continuing.
> 2. **On closing a task with an effect outside this repo** (data, contracts, credentials, or configuration another project reads): emit the cross-project handoff in the same step — fill soch-kickoff's `templates/handoff.md`; soch-scribe assigns the id from the ledger, writes the file to the destination's inbox and appends the row.

> **Handoffs entre proyectos (D-020).** Libro: `{ledger}` · código de este proyecto: `{code}` · bandeja: `{inbox}`.
> 1. **Al abrir sesión**, antes del Next action: listar `{inbox}/H-*-to-{code}-*.md` y las filas del libro con destino `{code}` y estado distinto de `closed`. Lo que no esté registrado en `docs/state.md` se lee y se decide (acción, o no-acción escrita) antes de seguir.
> 2. **Al cerrar una tarea con efecto fuera del repo** (datos, contratos, credenciales o configuración que otro proyecto lee): emitir el handoff entre proyectos en el mismo paso — llenar `templates/handoff.md` de soch-kickoff; soch-scribe asigna el id desde el libro, escribe el archivo en la bandeja del destino y agrega la fila.

**Permission check (field lesson) — warn, never edit settings.** Read `permissions.additionalDirectories` from `.claude/settings.local.json`, `.claude/settings.json` and `~/.claude/settings.json`. If no entry (resolved against this project's root) equals or contains the parent directory that holds `docs/handoffs.md`, warn in ONE line, in the user's language: *"This project must read and write the parent's ledger, but no settings file lists `{parent}` in `permissions.additionalDirectories` — with `blockReadsOutsideWorkingDirectories` the harness blocks it even in bypass mode (field lesson). Add `\"additionalDirectories\": [\"{parent}\"]` under `permissions` in `.claude/settings.local.json`, or start sessions with `--add-dir {parent}`. I won't edit settings."* This check never writes a settings file.
<!-- D-020 ritual:end -->
