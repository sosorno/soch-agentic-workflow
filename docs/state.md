# Session State / Estado de Sesión

<!-- Write discipline: "Current focus" and "Next action" are OVERWRITE (replace on every update, BEFORE acting). "Done" is APPEND-only. See docs/decisions.md D-005. -->
<!-- Disciplina de escritura: "Current focus" y "Next action" se SOBRESCRIBEN (antes de actuar). "Done" es solo-AÑADIR. Ver docs/decisions.md D-005. -->

## Current focus

Public core preparation. Earlier session notes were reset when the core went public; the release history lives in CHANGELOG.md and docs/decisions.md.

## Done

- v0.1.0 – v0.16.3: see CHANGELOG.md.

## Next action

Publish v1.0.0, then let soch-steward run its first dry-run cycle (`gh workflow run steward`) before setting the repository variable `STEWARD_MODE` to `live`.
