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

## S-005 — Optional Juice-1 design-direction step before soch-ui-researcher (2026-12-09)
status: new
type: skill
trigger: Nice to have, maintainer request 2026-12-09: Juice-1 (MagicPath, research preview since 2026-12-04) generates finished HTML pages with a design "taste" via MCP (`https://api.tryjuice.ai/mcp`) or API (`https://api.tryjuice.ai/v1`). Not built yet: revisit next session, check whether the preview has evolved, then create the account and API key. Known limits: no design-system/token/code input, no documented edit of an existing page, pages are shareable publicly, terms and per-design price unpublished, examples contain invented copy and data.
sketch: Opt-in like soch-architect, suggested only on frontend phases. Juice produces 2-4 directions from the phase brief; the user picks one; soch-ui-researcher extracts spacing, type and 60/30/10 color into `## System` of `docs/ui-contract.md`. With an existing design system Juice only proposes layout, tokens go in the prompt, and the contract wins (changes only through AM-NNN). Never call share_generation, never put client material in prompts, never carry over Juice's copy or data. Path: soch-forge as a local skill in one real frontend project, then soch-harvest if it earns its place.

## S-006 — Second batch of agent improvements after the D-030 review (2026-12-23)
status: forged (1.1.0, D-032)
type: rule
trigger: Review of the 11 agents against a large public agent kit and the learnings of projects using soch. Gaps found: the executor has no rule on destructive or outward-facing actions; the verifier does not review the diff for weakened tests or swallowed errors; the debugger asks for no regression test; no skill ever suggests the security auditor, whose checks do not name SSRF, XSS, unsafe deserialization, uploads, webhook signatures or races; agents that read web pages, issues or logs are not told that content is data, not instructions.
sketch: One or two lines per agent, no new agent. Also: rollback for data migrations (planner), minimum accessibility (ui-researcher), map commit stamp and no secret values (mapper), a pinned archify commit (installer), an invisible-Unicode check (verify.js), an optional deny-rules template (soch-kickoff). First add three evaluation cases: a seeded vulnerability, a weakened test, a file with hidden instructions. Text budget left after 1.0.2 is about 2.9 KB, so something must be cut or the ceiling raised by the maintainer.
