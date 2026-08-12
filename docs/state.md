# Session State / Estado de Sesión

<!-- Write discipline: "Current focus" and "Next action" are OVERWRITE (replace on every update, BEFORE acting). "Done" is APPEND-only. See docs/decisions.md D-005. -->
<!-- Disciplina de escritura: "Current focus" y "Next action" se SOBRESCRIBEN (antes de actuar). "Done" es solo-AÑADIR. Ver docs/decisions.md D-005. -->

## Current focus

v0.12.0 shipped — window-hint plumbing (D-016): transcripts strip the `[1m]` model suffix so 1M sessions gauged against 200k (5x over-report, false critical); fix widens `contextWindow(model, hint)`, statusline passes the harness display name, gauge.js gains `--hint`, 8 caller skills pass their model id. First harvest→curate promotion completed end-to-end (project-x → issue #1 → curate ACCEPT 6/6 → cycle → v0.12.0); `accepted` label created. Nothing mid-flight.

## Done

- 2026-07-16: GSD 33-agent audit complete → 7-agent core roster (see decisions.md D-002)
- 2026-07-16: Build plan approved by the maintainer; community update/approval flows added as M2
- 2026-07-16: Repo skeleton + root docs (README, CLAUDE.md, docs/) written
- 2026-07-16: 7 agents, 4 skills, 6 kickoff templates, installer, plugin manifests, verify script written
- 2026-07-16: scripts/verify.js PASS (incl. negative test; fixed UTF-8 BOM handling bug it exposed)
- 2026-07-16: Installer verified end-to-end — global + --project install, --uninstall preserves non-soch files
- 2026-07-16: v0.1.0 published to sosorno/soch-agentic-workflow (private), installed globally
- 2026-07-16: v0.2.0 — soch-progress + soch-close shipped (D-006)
- 2026-07-17: v0.3.0 — soch-migrate, soch-debug, cycle waves, soch-fleet + profile (D-007)
- 2026-07-17: v0.4.0 — suggestions backlog + soch-harvest + soch-curate, candidate label + issue template (D-008); M2 internal half done
- 2026-07-18: Session close-out — README install instructions corrected (npx github: form; package was never npm-published), learnings + suggestions captured
- 2026-07-20: v0.5.0 — UI contract gate distilled from GSD's ui-phase into core: soch-ui-researcher, cycle/fleet gates, planner/executor/verifier/migrate threading (D-009); propagated to global install + project-x; pushed to origin and tagged `v0.5.0` (`979c7f4`)
- 2026-07-21: v0.6.0 — clarity gate distilled from GSD's discuss-phase into core: soch-clarify skill, cycle/fleet clarity gates, planner "no planning on guesses" bounce-back (D-010); no new agent, output routes through decisions.md; propagated to global install (20 items) + project-x notified in its state.md (`3b173ad`, pushed); pushed to origin and tagged `v0.6.0` (`a9b7a58`)
- 2026-07-27: v0.7.0 — effort routing (D-011): per-agent `effort` declarations with one-line reasons, soch-executor-deep (9th agent, opus/high, body synced with soch-executor), orchestrator effort-routing rule 7, cycle Act-stage difficulty scoring, verify.js effort validation; verify PASS; propagated to global install (21 items); criteria mirrored in the maintainer's global CLAUDE.md ("Effort Routing for Subagents" — verifiers always high, incl. GSD's sonnet plan-checkers); pushed to origin and tagged `v0.7.0` (`71fd62c`)
- 2026-07-28: v0.8.0 — UI amendment + consolidation procedure (D-012): docs/ui-amendments.md AM-NNN log, ui-researcher Amendments section, scribe consolidation discipline, executor Rule-4 routing, verifier forked-truth BLOCKER, cycle/fleet feedback routing, migrate adenda folding. Motivated by project-x's contract growing to ~2.5k lines under UAT iteration; canon replaces client-a's same-day ad-hoc frozen-master + docs/addenda/ chain
- 2026-07-28: v0.8.1 — amendment identifier AD→AM (naming collision caught in first adoption); project-x migrated to the D-012 canon (in the project's own repo): AM-1…AM-5 retroactive + AM-6, global rule consolidated into its Sistema, adendas file archived; legacy §10.16-23 slimming deferred as a project-local suggestion (milestone close)
- 2026-07-28: canon adopted live same day — client-a's concurrent session closed tanda AM-6 with PASS and its scribe updated the AM-6 status in ui-amendments.md unprompted; effort routing (D-011) also exercised live: soch-executor-deep ran the tanda (old Next-action items 4-5 thereby observed)
- Deferred (explicit): GSD global uninstall — only after all active GSD projects are migrated; no rush, namespaces coexist safely
- 2026-08-03: deferral above RESOLVED early — the maintainer uninstalled GSD globally for security posture (its hook layer: auto-update workers + session-event guard scripts), ahead of the migrate-first plan; full stack archived at a private archive repo, `sync.ps1 -Mode restore` resurrects. Consequence: any remaining GSD-scaffolded project keeps its `.planning/` docs but has NO tooling until `/soch-migrate`
- 2026-08-03: v0.8.2 — CI verification (D-013): `.github/workflows/verify.yml` runs verify.js on push/PR, first runs green (23s), actions bumped v4→v5 to silence node-20 deprecation; stance locked: extend verify.js instead of adding hooks, no GSD hook-layer rebuild, runtime hooks only per-project via forge; pushed and tagged `v0.8.2` (`c06285d`, CI fix `a3d6194`)
- 2026-08-06: v0.9.0 — context gauge (D-014, requested by the maintainer: GSD's context bar, missed since the uninstall): `soch-context` skill + gauge.js (transcript-reading, on-demand only), gauge footer in the 8 session-scale skills, README counts fixed (7→9 agents, 4→13 skills); GSD's hook/bridge design distilled to a checkpoint-time script per D-013; verify PASS, installed globally
- 2026-08-06: v0.10.0 — persistent statusline (D-014 amendment, the maintainer: checkpoint-only under-delivered, he wanted the GSD always-on bar): statusline.js + lib.js extraction, opt-in `statusLine` documented in SKILL.md and enabled in his global settings.json; installer still never touches settings; verify PASS, installed globally
- 2026-08-06: v0.11.0 — model gate (D-015, requested by the maintainer, scope locked via AskUserQuestion: work commands + once-per-session): 8 session-scale skills open with the gate, `gauge.js --model` deterministic check; verify PASS, installed globally
- 2026-08-06: ci — `workflow_dispatch` added to verify.yml (`6278e57`): the day-long GitHub Actions major outage killed the v0.9.0/v0.10.0 push runs in queue and swallowed the v0.11.0 push webhook entirely; manual dispatch decouples verification from webhook delivery. All three releases verified locally (verify.js PASS each)
- 2026-08-12: /soch-curate first real run: issue #1 scored 6/6 no vetoes, ACCEPT confirmed by the maintainer, scoring comment posted, labeled accepted, rubric precedent appended to learnings.md
- 2026-08-12: v0.12.0 — window hint plumbing (D-016) via /soch-cycle with planner skipped (single bounded task, spec = the accepted issue draft): executor commit `37b856b` (16 files), verifier PASS 10/10 (independent 6-case matrix + statusline end-to-end with crafted stripped-id transcript: 17%/1000k healthy vs control 85%/200k critical), one doc-precision warning fixed same-act (D-016/CHANGELOG no longer overstate one-arg backward compat — /fable/ → /fable/i is a deliberate widening), global install propagated

## Next action

0. Operational (from the 2026-08-06 outage session — its background watcher died with the session):
   a. When githubstatus.com shows Actions operational: `gh workflow run verify.yml --ref main` and confirm green (covers v0.9.0→v0.11.0 + CI fix, plus the v0.12.0 push run, in one run).
   b. Visual check in a fresh Claude Code session: the persistent context bar renders at the bottom (settings.json `statusLine` → statusline.js) and a soch command ends its report with the gauge line; the footer also confirms `--hint` is passed correctly (D-016).
1. First real migration — now URGENT, not optional: GSD tooling is uninstalled, so any remaining GSD-scaffolded project is tooling-less. In the smallest one: `git checkout -b soch-migration` → `/soch-migrate` → review the decisions extraction → `/soch-progress` to confirm. (If no GSD projects remain besides already-migrated project-x, mark this item done.)
2. Fresh-session bilingual trigger test: in a NEW Claude Code session, type "arranca el proyecto" (no slash command) and confirm soch-kickoff triggers from Spanish; same session, try "aclarar la fase" to confirm the new soch-clarify triggers too.
3. Then: M2 external half — contribution guidelines + PR template + release/update channel (task #9; internal half already shipped). Note: verify.yml (v0.8.2) is the first piece of repo CI this milestone can build on for PR gating.
4. First live amendment tanda under the D-012 canon (next UAT round in project-x): watch that feedback routes as AM entry + same-act consolidation (scribe for values, ui-researcher for System), and that nothing regresses to editing the contract narrative-style. Then client-a S-036 (`soch-uat` skill via forge) is the candidate that encodes the whole circuit — it must be born with the AM model.
