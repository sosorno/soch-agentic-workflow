# Session State / Estado de Sesión

<!-- Write discipline: "Current focus" and "Next action" are OVERWRITE (replace on every update, BEFORE acting). "Done" is APPEND-only. See docs/decisions.md D-005. -->
<!-- Disciplina de escritura: "Current focus" y "Next action" se SOBRESCRIBEN (antes de actuar). "Done" es solo-AÑADIR. Ver docs/decisions.md D-005. -->

## Current focus

v1.0.0 released (milestone M5 closed). No phase in progress.

## Done

- v0.1.0 – v0.16.3: see CHANGELOG.md.
- M5 5.1 Slim core (commits 304cac1, 83214af, 5dcc4a0): Jev consult text lives once in decisions/jev.md and is read only when Jev is on; soch-cycle 18,995 → 11,238 bytes; soch-retro merged into soch-close (12 skills); the installer removes retired core items; shipped core 350,402 → 339,373 bytes. Verified PASS: verify, budget, install (30), redact (61), decide (69), evals --validate.
- M5 5.2 One executor and one verifier (37fd107, ce77148, e61e83a; D-026): the band sets model and effort per call; profile keys `routing.bands`; `profiles/no-fable.json`; 15 → 11 agents. Verified PASS.
- M5 5.3 Jev decision layer (D-027 and its amendments): `option-pick` replaces `checkpoint-triage`; the session lists options, Jev scores them; autonomy ships off by default and a project opts in; off switches in the profile chain, the environment and the user config; community candidates get a Jev pre-score label. Five review rounds (security auditor + verifier); the enforcement held in the last one.
- M5 5.4 Evaluation suite (D-028): pass rates over repeated runs with a stated noise rule, seeded-defect verifier cases, band arms, spending caps; baseline measured (105 valid runs). Verified PASS.
- M5 budgets (D-029): two shipped-size ceilings, text 189,000 and code 203,000 bytes.
- M5 5.5 Release 1.0.0 (2026-12-07).

## Next action

1. Maintainer: on GitHub, create the environment `jev` (deployment branches: main only) with the secret `TYPESAFE_API_KEY`; add the secret `CLAUDE_CODE_OAUTH_TOKEN`; run the steward once by hand (`gh workflow run steward`, dry-run) before setting the variable `STEWARD_MODE` to `live`.
2. Maintainer: replay `decisions/calibration/option-pick.fixtures.json` against the live model (S-004) and opt a real project in (`"autonomy": true`) to gather `--review` evidence for the 1.1 default.
3. Open suggestions: docs/suggestions.md.
