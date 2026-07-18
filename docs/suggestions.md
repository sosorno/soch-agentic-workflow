# Suggestions / Sugerencias

<!-- Deferred improvement backlog for the soch core itself. Fed by retro/close, surfaced by progress, consumed by forge/cycle. Entries APPEND-only; status field OVERWRITE. Same format as the project template. -->
<!-- Backlog diferido de mejoras del propio núcleo soch. Alimentado por retro/close, mostrado por progress, consumido por forge/cycle. -->

## S-001 — Decide public distribution channel (2026-07-18)
status: new
type: rule
trigger: README's npx-from-npm instruction was unshippable (repo private, package unpublished) — caught at close-out. Distribution today requires git access.
sketch: When M2's external half lands, decide: publish to npm (public package name reserved?), make the GitHub repo public, or both. Until then the npx github: form is the documented path. Ties into task #9 (release channel).

## S-002 — GSD uninstall helper (2026-07-18)
status: new
type: skill
trigger: Transition period runs gsd-* and soch-* side by side; once all projects migrate, ~70 gsd skills/agents remain as trigger noise.
sketch: Small script or soch-forge job: after the last GSD project migrates, remove gsd-* from ~/.claude (a private archive repo already preserves everything for restore). Low urgency — namespaces coexist safely.
