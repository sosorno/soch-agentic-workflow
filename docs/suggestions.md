# Suggestions / Sugerencias

<!-- Deferred improvement backlog for the soch core itself. Fed by retro/close, surfaced by progress, consumed by forge/cycle. Entries APPEND-only; status field OVERWRITE. Same format as the project template. -->
<!-- Backlog diferido de mejoras del propio núcleo soch. Alimentado por retro/close, mostrado por progress, consumido por forge/cycle. -->

## S-001 — Decide public distribution channel (2026-07-18)
status: new
type: rule
trigger: README's npx-from-npm instruction was unshippable (repo private, package unpublished) — caught at close-out. Distribution today requires git access.
sketch: When M2's external half lands, decide: publish to npm (public package name reserved?), make the GitHub repo public, or both. Until then the npx github: form is the documented path. Ties into task #9 (release channel).

## S-002 — GSD uninstall helper (2026-07-18)
status: done
type: skill
trigger: Transition period runs gsd-* and soch-* side by side; once all projects migrate, ~70 gsd skills/agents remain as trigger noise.
sketch: Small script or soch-forge job: after the last GSD project migrates, remove gsd-* from ~/.claude (a private archive repo already preserves everything for restore). Low urgency — namespaces coexist safely.
- 2026-09-30 — resolved: GSD fully uninstalled 2026-08-03 (archived in a private archive repo, restorable via sync.ps1 -Mode restore).

## S-003 — Watch effort-routing granularity; Workflow per-call effort is the fallback (2026-07-27)
status: done
type: rule
trigger: v0.7.0 shipped two executor effort tiers (medium / deep-high) because Claude Code can't override effort per Agent call. Two tiers may prove too coarse, and the ≥5 rubric threshold is uncalibrated — no live task has been scored yet.
sketch: After a few project-x cycles, check learnings for rubric surprises (tasks mis-tiered in either direction). If two tiers are too coarse, the rejected D-011 alternative — Workflow scripts, where agent(prompt, {effort}) is per-call — becomes the upgrade path for cycle/fleet. Also watch whether the deep variant's duplicated body drifts from soch-executor (sync comment is the only guard; verify.js could diff the bodies).
resolution: 2026-09-30 — resolved by v0.14.0 (D-018): three executor tiers, verify.js body-sync check

## S-004 — verify.js invariant: session-scale skills carry the shared sections (2026-08-06)
status: new
type: check
trigger: v0.9.0 and v0.11.0 each hand-edited the same 8 SKILL.md files to add a shared section (context-gauge footer, model gate). Nothing guards against a 9th session-scale skill shipping without them, or an edit dropping one.
sketch: verify.js already walks skills/; add a check that the session-scale set (cycle, fleet, kickoff, migrate, debug, retro, progress, close) contains both "## Model gate (D-015)" and "## Context gauge" sections. List lives in verify.js next to the check.
update 2026-08-12: third occurrence — v0.12.0 hand-edited the same 8 footers again (`--hint` plumbing, D-016). Trigger strengthening; the check could also assert the footer invocation carries `--hint`.

- 2026-08-30 — fourth occurrence: D-017 added the same-shaped advisory block by hand to 8 SKILL.md files (kickoff, clarify, cycle, debug, fleet, progress, retro, close). Each block is skill-specific prose, so a verbatim-shared-section check would not cover it — but a verify.js invariant "every skill that mentions `soch-architect` cites D-017 and the words *advisory* / *never automatic*" would catch a hook that drifts into auto-triggering.
## S-005 — Curate/harvest label bootstrap (2026-08-12)
status: new
type: check
trigger: /soch-curate's first ACCEPT verdict failed mid-run — the `accepted` label didn't exist in the core repo (only `candidate` was ever created, back in v0.4.0); the curator created it ad hoc. `iterating` presumably doesn't exist either.
sketch: Bootstrap the full label set (`candidate`, `accepted`, `iterating`) somewhere deterministic — repo setup docs, a verify.js-adjacent script, or make curate/harvest self-heal with `gh label create --force` before labeling. One-time cost; removes a guaranteed first-run failure in every fresh core fork.

## S-006 — Execute from the parent: drive child-repo cycles from a portfolio repo (2026-09-30)
status: new
type: agent
trigger: the maintainer runs several dev projects at once (client-a portfolio) that need coordination, and wants two modes: work inside a nested repo trusting everything is communicated (v0.15.0 / D-020 covers this — ledger, child ritual, close check 7), AND execute from the parent repo. v0.15.0 gives the parent only a read-only snapshot (soch-progress portfolio branch); the orchestrator portfolio mode was dropped at curate for lack of issue evidence.
sketch: Collect evidence first — during the client-a pilot of the D-020 ledger (migrate its `legacy-handoffs/` + Spanish states to `docs/handoffs.md` + English state tokens), log every moment the user wanted to run a child's cycle from the parent. If it recurs: soch-orchestrator portfolio mode — reads `docs/portfolio.md`, runs child cycles (per-child plan/act/verify in the child's own docs, needs `additionalDirectories` — kickoff already warns), cross-project handoffs as the ONLY channel between children, integration gate at the parent. Candidate to ship alongside the ITERATE'd soch-handoff skill (#8) via harvest → curate.

## S-007 — Fuzz the decide.js response parser (2026-09-30)
status: new
type: script
trigger: the 2026-09-30 security audit found B1 (inherited property names in API answers copied free text into the log), pre-existing since v0.16.0 and missed by 36→61 hand-written mock cases; the auditor noted a fuzzer over validAnswers/rebuild would have caught it.
sketch: a zero-dep property-based fuzz in decide.test.js (or a separate verify.js check) that mutates valid 200 bodies per set kind (prototype names, arrays-for-objects, numeric-string keys, oversized labels, key-window strings) and asserts the log line holds only the set's question ids and no API free text.

## S-008 — One source of truth for the context window across gauge.js and statusline.js (2026-10-01)
status: new
type: script
trigger: v0.16.3 made statusline.js trust the harness's context_window_size, but gauge.js (/soch-context and every skill footer) has no stdin and still infers 1M/200k from the model name — the two can disagree on the same session (profile-b with model `opus`).
sketch: have statusline.js cache the last reported window per transcript (a tiny sidecar keyed by transcript path) that gauge.js reads first — weigh against D-014's "no state written anywhere" amendment; alternative: document `opus[1m]` / SOCH_CONTEXT_WINDOW as the required profile setting.
