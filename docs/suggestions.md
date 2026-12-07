# Suggestions / Sugerencias

<!-- Deferred improvement backlog for the soch core itself. Fed by close, surfaced by progress, consumed by forge/cycle. Entries APPEND-only; status field OVERWRITE. Same format as the project template (skills/soch-kickoff/templates/suggestions.md). -->
<!-- Backlog diferido de mejoras del propio núcleo soch. Alimentado por close, mostrado por progress, consumido por forge/cycle. -->

<!-- Format / Formato:
## S-001 — {title} ({YYYY-MM-DD})
status: new | iterating | forged | harvested | rejected
type: skill | agent | loop | rule | core-candidate
trigger: {the repeated friction or opportunity, with evidence}
sketch: {one paragraph: what it would be, smallest useful version}
-->

## S-001 — Pin two decisions/jev.md statements in verify.js (2026-12-06)
status: new
type: rule
trigger: Phase 5.1 verification: verify.js does not pin the Notice bullet of decisions/jev.md nor the sentence "read only after status says enabled"; either could be edited away unnoticed.
sketch: Add both statements to the strings verify.js checks, so a change to either fails verification.

## S-002 — Platform-neutral guide-path rule in the seven consumers (2026-12-06)
status: new
type: rule
trigger: Phase 5.1 verification: the consumers' guide-path rule names `scripts/decide.js` with a forward slash; on Windows the locate command prints backslashes, so the literal does not match.
sketch: Reword the rule in the seven consumers so it does not depend on the path separator (for example, match on the file name only).

## S-003 — soch-close Retro lost its state-update restatement (2026-12-06)
status: new
type: skill
trigger: Phase 5.1 verification: soch-close's Retro no longer restates "update state.md's Done, Current focus and Next action"; checks 1–2 cover it.
sketch: Either say so explicitly in D-025 (covered by checks 1–2, intentional) or restore one line in the Retro.

## S-004 — Live replay of the option-pick calibration fixtures before default-on (2026-12-07)
status: new
type: rule
trigger: D-027 fourth amendment: decisions/calibration/option-pick.fixtures.json was rewritten for the round-3 summary shape without a live calibration run (no live calls were allowed in the review rounds), and autonomy ships off by default in 1.0.
sketch: Before default-on is considered for 1.1, the maintainer replays the fixtures against the live model (decide.js option-pick --shadow --in the fixtures), records the agreement with each expected answer next to the --review recommendation data from projects that opted in, and cites both in the decision entry that changes the default.
