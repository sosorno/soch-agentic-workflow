# Session State / Estado de Sesión

<!-- Write discipline: "Current focus" and "Next action" are OVERWRITE (replace on every update, BEFORE acting). "Done" is APPEND-only. See docs/decisions.md D-005. -->
<!-- Disciplina de escritura: "Current focus" y "Next action" se SOBRESCRIBEN (antes de actuar). "Done" es solo-AÑADIR. Ver docs/decisions.md D-005. -->

## Current focus

v1.0.2 (D-030, agent contradictions) is released; it includes v1.0.1, which has no tag of its own. v1.1.0 (D-031 persistent agents, D-032 agent hardening) is released (2026-12-24).

## Done

- v0.1.0 – v0.16.3: see CHANGELOG.md.
- M5 5.1 Slim core (commits 304cac1, 83214af, 5dcc4a0): Jev consult text lives once in decisions/jev.md and is read only when Jev is on; soch-cycle 18,995 → 11,238 bytes; soch-retro merged into soch-close (12 skills); the installer removes retired core items; shipped core 350,402 → 339,373 bytes. Verified PASS: verify, budget, install (30), redact (61), decide (69), evals --validate.
- M5 5.2 One executor and one verifier (37fd107, ce77148, e61e83a; D-026): the band sets model and effort per call; profile keys `routing.bands`; `profiles/no-fable.json`; 15 → 11 agents. Verified PASS.
- M5 5.3 Jev decision layer (D-027 and its amendments): `option-pick` replaces `checkpoint-triage`; the session lists options, Jev scores them; autonomy ships off by default and a project opts in; off switches in the profile chain, the environment and the user config; community candidates get a Jev pre-score label. Five review rounds (security auditor + verifier); the enforcement held in the last one.
- M5 5.4 Evaluation suite (D-028): pass rates over repeated runs with a stated noise rule, seeded-defect verifier cases, band arms, spending caps; baseline measured (105 valid runs). Verified PASS.
- M5 budgets (D-029): two shipped-size ceilings, text 189,000 and code 203,000 bytes.
- M5 5.5 Release 1.0.0 (2026-12-07).
- 2026-12-09: researched Juice-1 (MagicPath design model) as a designer step for soch; deferred by the maintainer as a nice to have, logged as S-005 in docs/suggestions.md. Nothing built.
- 2026-12-09: v1.0.1 soch-context fix: the close-out gauge showed 42%/200k on a 1M session (statusline: 8%/1000k); the gauge now flags an assumed window, SKILL.md points to SOCH_CONTEXT_WINDOW in settings.json env (set on this machine). Installed copy synced from the repo (it had a hand patch forcing 1M by default).
- 2026-12-23: v1.0.2 / D-030: reviewed the 11 agents and removed six contradictions (shared docs, commits in a parallel wave, fleet worktree start point, agents that cannot ask, orchestrator and researcher writes). An independent verifier failed the first draft (4 blockers) and passed the second.
- 2026-12-24: v1.1.0 / D-031, D-032: the persistent-agent method in soch-forge, agent hardening, three evaluation cases. An independent verifier failed both first drafts and passed the second ones; the full gate passed 18/18 on the release text.

## Next action

1. Maintainer: on GitHub, create the environment `jev` (deployment branches: main only) with the secret `TYPESAFE_API_KEY`; add the secret `CLAUDE_CODE_OAUTH_TOKEN`; run the steward once by hand (`gh workflow run steward`, dry-run) before setting the variable `STEWARD_MODE` to `live`.
2. Maintainer: replay `decisions/calibration/option-pick.fixtures.json` against the live model (S-004) and opt a real project in (`"autonomy": true`) to gather `--review` evidence before default-on is considered. 1.1.0 keeps it off.
3. Open suggestions: docs/suggestions.md.
4. Next session first: revisit S-005 (Juice-1). Re-check https://tryjuice.ai/platform/docs for changes (design-system input, page editing, terms, price); if still worth it, maintainer creates the Juice account and API key, then soch-forge it as a local opt-in skill in one frontend project.
5. Maintainer: re-measure `evals/baseline.json`. It was taken on Opus 5.5 and Sonnet 5.5; on Opus 5.6 and Sonnet 5.6 v1.0.0 itself costs about 20% more in the cycle and debug cases, so `--compare` reports a cost regression that is mostly the models.
6. The shipped text is 8 bytes under its ceiling: the next addition needs a cut or a new ceiling (D-029), the maintainer's call.
