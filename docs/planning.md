---
goal: "v0.15.0 — portfolio + cross-project handoffs, reduced scope (D-020; issues #8/#9/#10 as narrowed by the 2026-09-30 curate verdicts): a repo that coordinates other projects can keep a registry (docs/portfolio.md) and an evidence-gated ledger of cross-project handoffs (docs/handoffs.md: 3 types, 4 states, id read from the ledger, no evidence → the row does not move) maintained by soch-scribe; soch-progress shows a read-only portfolio snapshot when the registry exists and costs nothing when it does not; child projects get the two-line ritual in their CLAUDE.md from kickoff/migrate plus a settings-permission warning, and soch-close gains check 7; the word 'handoff' stops colliding with the orchestrator's delegation format; verify.js guards the new wiring; version 0.15.0."
version: 0.15.0
planned: 2026-09-30
planner: soch-planner (opus/high — D-018 fixed role)
executes_on_roster: "v0.14.0 installed roster (15 agents): D-018 routing is live, so each task runs on the executor its score prescribes."
decision_number: "D-020 (reserved in state.md; D-019 stays reserved for v0.16.0 TypeSafe). Consequence, not a reason to deviate: decisions.md is APPEND-only, so D-020 lands after D-018 and D-019 will be appended after D-020 — ids follow the reservation, file order follows append time."
open_questions:
  - id: OQ-1
    blocking: false
    question: "When does soch-kickoff OFFER the parent-side templates (portfolio.md + handoffs.md)? The verdicts put the templates 'in kickoff' but name no trigger; #8's risk says the ledger only pays off from the second cross-project handoff, which kickoff cannot observe."
    working_reading: "One-line advisory offer (D-017 pattern) when the user states the repo coordinates other projects OR ≥2 immediate subdirectories are git repos; decline recorded once in state.md; silent otherwise; a re-kickoff can run the step alone on request. Alternative: never offer, scaffold only on explicit request — delta = delete the 'or ≥2 nested repos' clause in canonical text K (task 15-T2 only); file sets unchanged."
sub_phases:
  - id: "15"
    name: portfolio + cross-project handoffs
    verifier_tier: "max task score 4 → soch-code-verifier (sonnet/high) per D-018"
    waves:
      - wave: 1
        tasks: [15-T1, 15-T2]
        reason: "file sets disjoint (both add files to skills/soch-kickoff/templates/, but different files; kickoff/migrate/progress/close SKILL.md are T2-only; retro SKILL.md is T1-only)"
      - wave: 2
        tasks: [15-T3]
        reason: "verify.js check 7 asserts T1+T2 artifacts and its negative tests need them present; CHANGELOG/README describe them. One lite spawn serialized — cheaper than a check written blind."
    must_haves:
      truths:
        - "T-1 Protocol exists as templates: skills/soch-kickoff/templates/handoffs.md is the ledger template (canonical L: D-020 header comment with the write disciplines, id rule, collision rule, commit rule and the not-ledger list; the states-and-evidence table E with exactly 4 rows emitted/received/processed/closed; the 3 types request/diff/notice; the empty table with exactly the 8 columns `ID | Date | From → To | Type | Topic | File | State | Evidence`). skills/soch-kickoff/templates/handoff.md is the per-handoff template (canonical H: header block From/To/Type/Date, Trigger, Ledger, Applies from; five numbered sections in order: ask-or-change, why, what the destination must know incl. what does NOT change, what it returns and when, closing criterion)."
        - "T-2 Ledger discipline lives in soch-scribe (canonical S): next id = highest H-NNN in the ledger rows + 1, read at write time — never from memory, state.md, or the caller; re-read before append, collision → next id + rename; emit writes the file into the destination inbox named H-NNN-<from>-to-<to>-<topic>.md and appends the row as `emitted` with its evidence; advance moves forward only, each step with its own evidence appended to the Evidence cell; no evidence → refusal naming the missing evidence (the row does not move); rows APPEND-only. The scribe description carries EN + ES triggers for emitting/advancing a cross-project handoff."
        - "T-3 Vocabulary resolved: soch-orchestrator rule 6 is titled 'Delegation format' and carries the disambiguation sentence V citing D-020; soch-debugger says 'delegation prompt' and soch-retro says 'for the next session' where they used 'handoff'; `grep -rnio 'handoffs\\?' agents skills` returns only hits that are qualified cross-project / H-NNN / D-020 contexts or the rule-6 sentence itself (verifier reviews every hit)."
        - "T-4 Portfolio snapshot (#9): soch-progress has section G — the curate-accepted draft line verbatim plus how-to bullets and the absent-registry clause — and a Portfolio block at the top of its report template; portfolio discrepancies go under ## Integrity as reported-only (never offered for fix). With no docs/portfolio.md nothing else in the skill changes: `git diff skills/soch-progress/SKILL.md` shows only added lines plus the one Integrity sentence. skills/soch-kickoff/templates/portfolio.md is canonical P (one table, 4 columns Code/Path/Live state/Inbox, bilingual headers)."
        - "T-5 Child ritual + permission warning (#10): soch-kickoff step 3 no longer copies the three D-020 templates by default; step 3b (canonical K) offers the parent templates per OQ-1 and, when an ancestor has docs/handoffs.md, writes the ritual into the child's CLAUDE.md and runs the additionalDirectories check that warns with text W and never edits settings. soch-migrate applies the same block under the same condition. The block between `<!-- D-020 ritual:start -->` and `<!-- D-020 ritual:end -->` is byte-identical in both SKILL.md files."
        - "T-6 soch-close runs 7 checks: intro, heading and verdict say 7; check 7 is canonical C7 (n/a when no docs/handoffs.md here or in an ancestor)."
        - "T-7 docs/decisions.md has D-020 (canonical D): decision / reason / alternatives, the 'Not built' list (soch-handoff skill ITERATE with its revisit trigger; orchestrator portfolio mode dropped, untraceable), and the 'Extends' list (D-005, D-006, D-007, D-003, D-013)."
        - "T-8 `node scripts/verify.js` PASSes on the final tree and FAILs with a finding naming the file on each planted defect: (a) 'D-020' removed from soch-progress, (b) templates/portfolio.md renamed, (c) one word changed inside soch-migrate's ritual block, (d) the ritual end marker removed from soch-kickoff. package.json and plugin.json say 0.15.0; CHANGELOG has the 0.15.0 entry; README EN+ES describe the portfolio/handoff features and the 7-check close."
        - "T-9 S-004 guard (do not break the shared sections): after the wave, `grep -l '^## Model gate (D-015)' skills/*/SKILL.md | wc -l` = 8, `grep -l '^## Context gauge' skills/*/SKILL.md | wc -l` = 8, and `git diff` shows no change inside any gate or gauge section of kickoff/migrate/progress/close/retro."
        - "T-10 Scope fence: no skills/soch-handoff/ directory exists; `grep -rni 'portfolio mode' agents/` is empty; state names stay English (emitted/received/processed/closed) everywhere."
      artifacts:
        - skills/soch-kickoff/templates/handoffs.md (new — ledger)
        - skills/soch-kickoff/templates/handoff.md (new — one handoff)
        - skills/soch-kickoff/templates/portfolio.md (new — registry)
        - agents/soch-scribe.md, agents/soch-orchestrator.md, agents/soch-debugger.md
        - skills/soch-progress/SKILL.md, skills/soch-kickoff/SKILL.md, skills/soch-migrate/SKILL.md, skills/soch-close/SKILL.md, skills/soch-retro/SKILL.md
        - docs/decisions.md (D-020 appended)
        - scripts/verify.js, package.json, .claude-plugin/plugin.json, CHANGELOG.md, README.md
      wiring:
        - "kickoff step 3b → templates/portfolio.md + templates/handoffs.md (file names resolve); ritual line 2 + close check 7 → templates/handoff.md + soch-scribe (names resolve)"
        - "one column vocabulary across files: portfolio columns Code/Path/Live state/Inbox are the names soch-progress, soch-scribe and kickoff step 3b read; ledger columns ID/Date/From → To/Type/Topic/File/State/Evidence are the names soch-scribe writes and soch-progress reads; table E is the single evidence definition that scribe (advance), progress (evidence each row needs) and D-020 cite"
        - "file naming: scribe writes `<Inbox>/H-NNN-<from>-to-<to>-<topic>.md`; ritual line 1 lists `<inbox>/H-*-to-<code>-*.md` — the glob matches the name"
        - "verify.js check 7 reads the templates, the D-020 citations, the progress draft line, close check 7 and the ritual markers — it runs unchanged in .github/workflows/verify.yml"
        - "bin/install.js copies skill folders wholesale (fs.cpSync recursive) — the three templates ship with soch-kickoff, no installer change"
    tasks:
      - id: 15-T1
        title: "#8 protocol: ledger + handoff templates, scribe ledger discipline, vocabulary disambiguation (orchestrator rule 6, debugger, retro), D-020"
        files_modified: [skills/soch-kickoff/templates/handoffs.md, skills/soch-kickoff/templates/handoff.md, agents/soch-scribe.md, agents/soch-orchestrator.md, agents/soch-debugger.md, skills/soch-retro/SKILL.md, docs/decisions.md]
        difficulty: {score: 4, steps: 1, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
        done_when:
          - "templates/handoffs.md = canonical L (fill nothing; it is a template): `grep -c '^| ID | Date | From → To | Type | Topic | File | State | Evidence |$' skills/soch-kickoff/templates/handoffs.md` → 1; table E present with 4 state rows; the 3 types listed; header comment cites D-020"
          - "templates/handoff.md = canonical H: `grep -c '^## [1-5]\\. ' skills/soch-kickoff/templates/handoff.md` → 5, in order 1..5; header block has From/To/Type/Date, Trigger, Ledger, Applies from"
          - "soch-scribe: bullet S appended to 'Write disciplines' verbatim; description extended with the EN + ES triggers from canonical S-desc; frontmatter model/effort untouched (sonnet/low)"
          - "soch-orchestrator: rule 6 replaced by canonical V; the soch-scribe routing-table line replaced by canonical V-scribe; frontmatter untouched"
          - "soch-debugger line 12: 'from the caller's handoff' → 'from the caller's delegation prompt'; soch-retro step 3: 'Update `docs/state.md` for handoff:' → 'Update `docs/state.md` for the next session:' — nothing else in either file changes (`git diff --stat` shows 1 line each)"
          - "`grep -rnio 'handoffs\\?' agents skills` output shown; every hit is a D-020/cross-project/H-NNN context or the rule-6 sentence (T-3)"
          - "D-020 appended to docs/decisions.md from canonical D, dated the day it is written; `grep -n '^## D-020' docs/decisions.md` shows the heading after D-018"
          - "do NOT touch docs/state.md — the orchestrating context writes the wave's Current focus once (parallel-wave single-writer, D-007)"
          - "`node scripts/verify.js` PASS (current script)"
      - id: 15-T2
        title: "#9 + #10 wiring: portfolio template + soch-progress portfolio branch; kickoff step 3b (parent offer, child ritual, additionalDirectories warning); migrate ritual; soch-close check 7"
        files_modified: [skills/soch-kickoff/templates/portfolio.md, skills/soch-progress/SKILL.md, skills/soch-kickoff/SKILL.md, skills/soch-migrate/SKILL.md, skills/soch-close/SKILL.md]
        difficulty: {score: 4, steps: 1, ambiguity: 1, blast_radius: 1, retry_cost: 1, executor: "soch-executor (opus/medium)"}
        done_when:
          - "templates/portfolio.md = canonical P"
          - "soch-progress: section G inserted after 'Sources of truth' (the draft line byte-for-byte: `grep -c 'Read-only; report ledger/state conflicts, never fix them.' skills/soch-progress/SKILL.md` → 1); the Portfolio block from canonical G-report added at the top of the report code fence; canonical G-integrity sentence appended to the Integrity paragraph; `git diff skills/soch-progress/SKILL.md` shows no removed line"
          - "soch-kickoff: canonical K-3 sentence appended to step 3; step 3b = canonical K inserted between steps 3 and 4, containing the marked block R (both marker lines present exactly once); description extended with the EN + ES triggers from K-desc; verify.js check 2 still PASS"
          - "soch-migrate: canonical M-3 sentence appended to step 3; step 4 extended with canonical M-4 followed by the marked block R; `diff <(sed -n '/D-020 ritual:start/,/D-020 ritual:end/p' skills/soch-kickoff/SKILL.md) <(sed -n '/D-020 ritual:start/,/D-020 ritual:end/p' skills/soch-migrate/SKILL.md)` → empty (show it)"
          - "soch-close: 'run 6 checks' → 'run 7 checks'; '## The 6 checks' → '## The 7 checks'; check 7 = canonical C7 after check 6; verdict line 'all 6 pass' → 'all 7 pass'"
          - "T-9 greps shown (8 and 8) and `git diff` of the four SKILL.md files touches no line inside '## Model gate (D-015)' or '## Context gauge'"
          - "do NOT touch docs/state.md (see 15-T1)"
          - "`node scripts/verify.js` PASS (current script)"
      - id: 15-T3
        title: "verify.js check 7 (D-020 wiring + ritual sync) with negative tests; version 0.15.0; CHANGELOG; README EN+ES"
        files_modified: [scripts/verify.js, package.json, .claude-plugin/plugin.json, CHANGELOG.md, README.md]
        difficulty: {score: 2, steps: 1, ambiguity: 0, blast_radius: 1, retry_cost: 0, executor: "soch-executor-lite (sonnet/medium)"}
        depends_on: [15-T1, 15-T2]
        done_when:
          - "check 7 per canonical X: D020_TEMPLATES exist; D020_CITES each contain 'D-020'; progress contains 'docs/portfolio.md' and the draft line; close contains '7. **Cross-project handoffs (D-020).**'; kickoff and migrate each contain exactly one start and one end marker and the extracted blocks are equal after CRLF→LF + trimEnd per line — mismatch finding names both files and the first differing block line"
          - "header comment lists check 7; PASS line reads 'PASS — agents, skills, bilingual docs, manifests, D-018 routing, variant body sync, and D-020 portfolio wiring all conform.'"
          - "negative tests (a)–(d) of T-8 run one at a time — plant, run, show the FAIL line, restore — then final `node scripts/verify.js` PASS (learnings 2026-07-18: a check is not verified until it has failed)"
          - "`node -e \"console.log(require('./package.json').version, require('./.claude-plugin/plugin.json').version)\"` → `0.15.0 0.15.0`; `git diff .claude-plugin/plugin.json` changes the version line only (the pre-existing mojibake in its description is out of scope — see 'Out of scope')"
          - "CHANGELOG 0.15.0 entry from canonical CL, dated, same shape as 0.14.0; older entries untouched"
          - "README EN+ES edits from canonical RM; agent/skill counts unchanged (fifteen / thirteen)"
post_step:
  operational_after_commit:
    - "orchestrating context commits (explicit paths), then: node bin/install.js → 'Done: 28 item(s) installed' (counts unchanged: 15 agents + 13 skills; the templates ride inside soch-kickoff)"
    - "CLAUDE_CONFIG_DIR=C:/Users/<profile-b>/.claude node bin/install.js → same counts"
    - "git tag v0.15.0 && git push --follow-tags; confirm the CI verify run is green (workflow_dispatch if the webhook is swallowed)"
    - "issues: close #9 and #10 with the evidence trail (commit, verifier PASS); #8 → comment with the evidence and checkpoint the maintainer: close it, or keep it open labeled `iterating` as the soch-handoff-skill track (the verdict left that half ITERATE)"
    - "one line in client-a's parent state.md (C:/Users/<profile-b>/client-a/docs/state.md): soch v0.15.0 ships the core cross-project handoff protocol (English states, ledger at docs/handoffs.md, registry docs/portfolio.md); client-a's live legacy-handoffs/ protocol stays as is until client-a decides to migrate — its children see no ritual from the core until then"
    - "restart open Claude Code sessions (skills load at launch); scribe records anything unfinished in state.md Next action"
---

# Active Plan / Plan Activo — v0.15.0 portfolio + cross-project handoffs

## English

### Scope as locked (curate verdicts, the maintainer 2026-09-30)

- **#8 accepted as protocol only:** ledger template + handoff template in `soch-kickoff/templates/`, 3 types, 4 evidence-gated states, ledger discipline in soch-scribe. The `soch-handoff` skill is ITERATE — not built. Vocabulary collision with orchestrator rule 6 resolved here.
- **#9 accepted:** the draft's portfolio branch enters soch-progress as-is, plus a `portfolio.md` template in kickoff; zero cost without `docs/portfolio.md`.
- **#10 accepted, conditioned on #8:** two-line ritual in the child CLAUDE.md via kickoff/migrate (only when a parent has `docs/handoffs.md`), soch-close check 7, kickoff checks `additionalDirectories` and warns (field lesson), never edits settings.
- **Not in scope:** soch-handoff skill; orchestrator portfolio mode.

### Disambiguation decision (vocabulary collision)

"Handoff" already meant three things in soch: orchestrator rule 6 (the delegation prompt format), soch-debugger's "caller's handoff" (the same thing), and soch-retro's "update state.md for handoff" (session-to-session continuity). Decision, recorded in D-020:
- The new concept is always **cross-project handoff** (ES **handoff entre proyectos**) on first mention in any file, identified by `H-NNN`, recorded in a portfolio's `docs/handoffs.md`. Only these enter the ledger.
- Orchestrator rule 6 is renamed **Delegation format** and says in one sentence that a delegation prompt is not a cross-project handoff (canonical V). soch-debugger and soch-retro drop the word (one phrase each), so the bare word has no second meaning left in agents/ or skills/.
- The ledger header lists what is NOT ledger material: session-to-session continuity inside one repo (state.md / soch-retro), subagent delegation prompts, deliverables to external parties (from client-a's live protocol §1).

### Design choices stated (not questions — each is within the accepted scope)

- **Paths:** ledger `docs/handoffs.md` and registry `docs/portfolio.md` in the coordinating (parent) repo, per the verdicts. Default inbox `docs/inbox/`; the registry's Inbox column is the per-project override (client-a's projects use their own folders).
- **One table, bilingual headers** for the ledger and the registry — not two `## English`/`## Español` tables: they are machine-read registries, and two copies of one table is exactly the drift D-003 exists to prevent. The handoff template uses bilingual section headings; its content is in the emitting session's language (like decisions/learnings). None of the three is added to verify.js's bilingual-section list.
- **One destination per handoff** — each destination produces its own evidence; a multi-destination change is one handoff per destination.
- **Evidence cell accumulates** (`received: <ref> (date) · processed: <ref> (date)`), State is OVERWRITE forward-only, rows APPEND-only; a reopened matter is a new handoff. This is how D-005's disciplines apply to the ledger.
- **Emission split:** the calling session authors the five sections (judgment: what changed, what does not); soch-scribe assigns the id from the ledger, names and writes the file, appends the row (mechanical). Commits are the caller's, explicit paths, the file in the destination's repo and the ledger in the parent's (field practice: a nested repo is never added to its parent).
- **Kickoff never writes the parent's files** (registry row, ledger) — it shows the row to add. It never edits settings (verdict).
- **Migrate gets the permission check too:** the ritual is what needs the permission; writing the ritual without the check re-creates the missing-permission trap at the second insertion point. Same marked block, verify.js keeps the two copies identical.
- **No script:** client-a's PowerShell snapshot (`estado-portafolio.ps1`) is not ported — soch-progress reads the files directly (D-013; the issue itself says the core does not need it).

### Canonical texts (paste verbatim — two parallel executors reference each other's names; drift between them is the failure this section prevents)

**E — types, states, evidence** (inside L; cited by S, G and D):

| State | Evidence required to enter it | Set by |
|---|---|---|
| `emitted` | the handoff file in the destination's inbox + the ledger row | origin |
| `received` | where the destination registered it — its state, backlog or decisions file + section or id (having read it does not count) | destination |
| `processed` | the id of the action (phase, task, suggestion) or a written, justified non-action | destination |
| `closed` | the return delivered (return handoff id, or where the data is), or "nothing asked" | destination, or origin on receiving the return |

Types: **request** — the destination must do something · **diff** — the origin already changed something the destination reads, consumes or assumes (before → after) · **notice** — a future change or live risk to plan around, no immediate action; it closes through a closing handoff (new id, usually a diff) when the change takes effect, and the notice's Evidence cell points to that id.

**L — `skills/soch-kickoff/templates/handoffs.md`:**

```markdown
# Cross-project Handoff Ledger / Libro de Handoffs entre Proyectos

<!-- D-020. One row per cross-project handoff between the projects in docs/portfolio.md (codes live there).
     Written ONLY via soch-scribe. Rows APPEND-only (never delete a row or rewrite ID, Date, From → To, Type, Topic, File).
     State: OVERWRITE, forward-only, one step at a time, each step with its evidence (table below) — no evidence, the row does not move.
     Evidence: APPEND inside the cell as `<state>: <ref> (YYYY-MM-DD)`, separated by ` · `.
     Next id = highest H-NNN in the rows below + 1, read at write time — never from memory or a state file. Re-read before appending;
     if a parallel session took the id, take the next one and rename the file.
     One destination per handoff. Commit with explicit paths: the handoff file in the destination's repo, this file in this repo
     (never `git add -A`; a nested repo is never added to its parent).
     Not ledger material: session-to-session continuity inside one repo (state.md, soch-retro), subagent delegation prompts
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
```

**H — `skills/soch-kickoff/templates/handoff.md`:**

```markdown
# H-NNN — {request | diff | notice}: {topic in one line}

<!-- Cross-project handoff (D-020), written FOR the destination's agents: they must be able to act without asking back.
     File: {destination Inbox from docs/portfolio.md}/H-NNN-{from}-to-{to}-{topic-kebab-ascii}.md, committed in the destination's repo.
     The id is assigned by soch-scribe from the ledger at write time — leave H-NNN for it. One destination per handoff.
     Write in the emitting session's language. / Handoff entre proyectos (D-020), escrito PARA los agentes del destino.
     El id lo asigna soch-scribe desde el libro al escribir. Un destino por handoff. Se escribe en el idioma de la sesión emisora. -->

> **From / De:** `{from}` · **To / Para:** `{to}` · **Type / Tipo:** {request | diff | notice} · **Date / Fecha:** {YYYY-MM-DD}
> **Trigger / Origen:** {the decision, task or phase that caused it, with its id — D-NNN, phase N.M}
> **Ledger / Libro:** H-NNN in `{relative path to the parent}/docs/handoffs.md` · **State at emission / Estado al emitir:** emitted
> **Applies from / Aplica desde:** {date, time and environment; "not yet" for a notice / "aún no" para un aviso}

## 1. What is asked, or what changed / Qué se pide, o qué cambió
{the concrete ask, or before → after}

## 2. Why / Por qué
{the decision or finding behind it, with its id and source}

## 3. What the destination must know / Lo que el destino debe saber
{exact names (fields, states, values), measured magnitude, risks, relation to the destination's backlog — and what does NOT change}

## 4. What the destination returns, and when / Qué devuelve el destino, y cuándo
{a return handoff, data, a confirmation — or "nothing"}

## 5. Closing criterion / Criterio de cierre
{how anyone can tell this handoff is done}
```

**P — `skills/soch-kickoff/templates/portfolio.md`:**

```markdown
# Portfolio / Portafolio

<!-- D-020. Registry of the projects this repo coordinates, including this repo itself (Path `./`). Read by soch-progress
     (read-only snapshot), by soch-kickoff / soch-migrate (a child's code and inbox for its CLAUDE.md ritual) and by
     soch-scribe (the destination Inbox when emitting). Paths are relative to this repo. Live state = the file a fresh session
     reads first (soch projects: docs/state.md; other methods: name their own file). Default Inbox: docs/inbox/.
     One table with bilingual headers — a registry agents read must have one source of truth (D-003).
     Registro de los proyectos que este repo coordina, incluido este (Ruta `./`). Rutas relativas a este repo.
     Bandeja por defecto: docs/inbox/. Una sola tabla con encabezados bilingües. -->

| Code / Código | Path / Ruta | Live state / Estado vivo | Inbox / Bandeja |
|---|---|---|---|
| `{code}` | `./` | `docs/state.md` | `docs/inbox/` |
| `{code}` | `{child}/` | `{child}/docs/state.md` | `{child}/docs/inbox/` |
```

**S — soch-scribe, bullet appended to "Write disciplines":**

> - **Cross-project handoff ledger (D-020).** The ledger is `docs/handoffs.md` in the portfolio's parent repo (path from the caller, else the nearest ancestor directory that has `docs/handoffs.md`); its header table is the evidence definition. **Emit:** the caller gives you from, to, type, topic and the five filled sections of soch-kickoff's `templates/handoff.md`. Read the ledger and take next id = the highest `H-NNN` in its rows + 1 — never from memory, `state.md`, or the caller. Write `<Inbox>/H-NNN-<from>-to-<to>-<topic-kebab>.md` (Inbox = the destination's row in the parent's `docs/portfolio.md`, default `docs/inbox/`), re-read the ledger, and append the row with State `emitted` and Evidence `emitted: <file path> (YYYY-MM-DD)`; if the id was taken meanwhile, take the next one and rename the file before appending. **Advance:** a row moves forward only (emitted → received → processed → closed); each step needs its own evidence, APPENDED to the Evidence cell as `<state>: <ref> (YYYY-MM-DD)` — several steps in one act are fine when each has its evidence. No evidence → the row does not move: refuse and report which evidence is missing. Rows are APPEND-only — never delete a row or rewrite its ID, Date, From → To, Type, Topic or File; a reopened matter is a new handoff. You do not commit: tell the caller the paths (the handoff file in the destination's repo, the ledger in the parent's).

**S-desc — soch-scribe description** (replace the trigger lists, keep the first sentence): `Use for "update the state file", "log this decision", "mark the milestone done", "emit a cross-project handoff", "advance H-012 to received". ES triggers - actualizar el estado, registrar la decisión, marcar el hito, actualizar el roadmap, emitir un handoff entre proyectos, avanzar el handoff.`

**V — soch-orchestrator rule 6 (replaces the whole rule):**

> 6. **Delegation format.** Every delegation prompt carries: the goal, why it matters, boundaries (what NOT to touch), the relevant files, and the verification criteria. Every result you accept must include evidence (command/test output or file paths), not assertions. A delegation prompt is not a *cross-project handoff*: that term (D-020) names only an `H-NNN` message between repos, recorded by soch-scribe in a portfolio's `docs/handoffs.md` — delegation prompts never enter that ledger.

**V-scribe — orchestrator routing-table line:** `- soch-scribe (sonnet/low) — mechanical doc and state updates, including the cross-project handoff ledger (D-020)`

**G — soch-progress, new section after "Sources of truth":**

> ## Portfolio (D-020) — only if `docs/portfolio.md` exists
>
> - **Portfolio.** If `docs/portfolio.md` exists here, first report per project (Current focus, Next action, uncommitted count, last commit) and open handoffs by destination with the evidence each needs to advance, then this repo's own status. Read-only; report ledger/state conflicts, never fix them.
>
> How, cheaply:
> - Per registry row: read only the `## Current focus` and `## Next action` sections of its Live state file — never the whole file. A Live state file without those headings is reported as `non-soch state — see <file>`. Git: `git -C <Path> status --short` (count the lines) and `git -C <Path> log -1 --oneline`; if `git -C <Path> rev-parse --show-toplevel` is this repo, say `shares this repo`. Uncommitted changes in a child flag a possibly open parallel session.
> - Open handoffs: the rows of `docs/handoffs.md` whose State is not `closed`, grouped by destination, each with the evidence its next state needs (the ledger's header table) and who provides it. No ledger → skip this part silently.
> - End the block with one line: which repo to open the next session in, and why.
> - No `docs/portfolio.md` → this section does nothing; the rest of this skill is unchanged.

**G-report — lines added at the top of the report code fence (before `# {project} — M{n}`):**

```
## Portfolio                                   ← only if docs/portfolio.md exists; this repo's report follows
- {code}: {Current focus, one line} → {Next action, one line} · git: {n} uncommitted, {last commit}
- Open → {destination}: H-{nnn} {type} "{topic}" {state} — needs {evidence} from {who}
- Next session in: {repo} — {why}
```

**G-integrity — sentence appended to the Integrity paragraph ("Flags don't block the report …"):** `Portfolio discrepancies (a ledger row that contradicts a project's state, e.g. a `received` row whose destination already names a task id for it) are listed here marked "(portfolio — reported only)" and are never offered for fixing: the owning project's session advances the row via soch-scribe.`

**K-3 — sentence appended to kickoff step 3:** `` `portfolio.md`, `handoffs.md` and `handoff.md` in `templates/` are NOT copied here — they belong to step 3b (D-020). ``

**K — kickoff step 3b (inserted between steps 3 and 4):**

> 3b. **Portfolio (D-020) — silent unless one of these holds.**
>    - **Parent** — the user says this repo coordinates other projects, or ≥2 immediate subdirectories are git repos (`*/.git`): offer in ONE line, in the user's language: *"This repo coordinates other projects — I suggest a portfolio registry and a cross-project handoff ledger (`docs/portfolio.md`, `docs/handoffs.md`); the ledger pays off from the second handoff between projects."* / *"Este repo coordina otros proyectos — sugiero un registro de portafolio y un libro de handoffs entre proyectos (`docs/portfolio.md`, `docs/handoffs.md`); el libro rinde desde el segundo handoff entre proyectos."* Yes → copy `portfolio.md` and `handoffs.md` from `templates/` into `docs/`, one registry row per project (this repo as `./`), default Inbox `docs/inbox/`. No → record `portfolio declined` as a dated Done line in `state.md`; never re-offer.
>    - **Child** — an ancestor directory has `docs/handoffs.md` (the nearest wins): apply the block below. Take this project's Code and Inbox from the parent's `docs/portfolio.md`; if the registry has no row for this path, show the user the row to add there — kickoff never writes the parent's files.
>    A re-kickoff (step 1) may run step 3b alone when the user asks ("join the portfolio" / "unir al portafolio").
>
> *(then the marked block R)*

**K-desc — kickoff description:** append to the EN list `"set up a project portfolio", "join the parent portfolio"` and to the ES list `montar el portafolio de proyectos, unir al portafolio`.

**R — the marked block (byte-identical in soch-kickoff step 3b and soch-migrate step 4; verify.js compares them):**

```markdown
<!-- D-020 ritual:start -->
**Child ritual (D-020).** Write into this project's `CLAUDE.md` — under `## English` / `## Español` when the file has both sections, otherwise in the project's language — filling `{ledger}` (relative path to the parent's `docs/handoffs.md`), `{code}` and `{inbox}`:

> **Cross-project handoffs (D-020).** Ledger: `{ledger}` · this project's code: `{code}` · inbox: `{inbox}`.
> 1. **On session open**, before the Next action: list `{inbox}/H-*-to-{code}-*.md` and the ledger rows whose destination is `{code}` and whose state is not `closed`. Anything not yet registered in `docs/state.md` is read and decided (action, or a written non-action) before continuing.
> 2. **On closing a task with an effect outside this repo** (data, contracts, credentials, or configuration another project reads): emit the cross-project handoff in the same step — fill soch-kickoff's `templates/handoff.md`; soch-scribe assigns the id from the ledger, writes the file to the destination's inbox and appends the row.

> **Handoffs entre proyectos (D-020).** Libro: `{ledger}` · código de este proyecto: `{code}` · bandeja: `{inbox}`.
> 1. **Al abrir sesión**, antes del Next action: listar `{inbox}/H-*-to-{code}-*.md` y las filas del libro con destino `{code}` y estado distinto de `closed`. Lo que no esté registrado en `docs/state.md` se lee y se decide (acción, o no-acción escrita) antes de seguir.
> 2. **Al cerrar una tarea con efecto fuera del repo** (datos, contratos, credenciales o configuración que otro proyecto lee): emitir el handoff entre proyectos en el mismo paso — llenar `templates/handoff.md` de soch-kickoff; soch-scribe asigna el id desde el libro, escribe el archivo en la bandeja del destino y agrega la fila.

**Permission check (field lesson) — warn, never edit settings.** Read `permissions.additionalDirectories` from `.claude/settings.local.json`, `.claude/settings.json` and `~/.claude/settings.json`. If no entry (resolved against this project's root) equals or contains the parent directory that holds `docs/handoffs.md`, warn in ONE line, in the user's language: *"This project must read and write the parent's ledger, but no settings file lists `{parent}` in `permissions.additionalDirectories` — with `blockReadsOutsideWorkingDirectories` the harness blocks it even in bypass mode (field lesson). Add `\"additionalDirectories\": [\"{parent}\"]` under `permissions` in `.claude/settings.local.json`, or start sessions with `--add-dir {parent}`. I won't edit settings."* / *"Este proyecto debe leer y escribir el libro del padre, pero ningún settings incluye `{parent}` en `permissions.additionalDirectories` — con `blockReadsOutsideWorkingDirectories` el harness lo bloquea incluso en bypass (field lesson). Agrega `\"additionalDirectories\": [\"{parent}\"]` bajo `permissions` en `.claude/settings.local.json`, o abre las sesiones con `--add-dir {parent}`. No edito settings."* Never write a settings file.
<!-- D-020 ritual:end -->
```

**M-3 — sentence appended to migrate step 3:** `` Never copy soch-kickoff's D-020 templates (`portfolio.md`, `handoffs.md`, `handoff.md`) here — a parent's portfolio is set up by `/soch-kickoff` step 3b. ``

**M-4 — appended to migrate step 4 (then the marked block R):** `` If an ancestor directory has `docs/handoffs.md` (the nearest wins), also apply this block — the same block as soch-kickoff step 3b, kept identical (verify.js checks it); take Code and Inbox from the parent's `docs/portfolio.md`, and if the registry has no row for this path show the user the row to add there (migrate never writes the parent's files): ``

**C7 — soch-close check 7 (after check 6):**

> 7. **Cross-project handoffs (D-020).** Only when `docs/handoffs.md` exists in this repo or an ancestor directory; otherwise `✓ n/a`. Did any task this session have an effect outside this repo (data, contracts, credentials, or configuration another project reads) without a cross-project handoff emitted? For each one: emit it now (fill soch-kickoff's `templates/handoff.md`; soch-scribe assigns the id from the ledger and appends the row) — or, if the user declines, record the gap in `state.md` Next action.

**D — D-020 entry (heading `## D-020 — Cross-project handoffs and the portfolio snapshot: protocol in templates and the scribe, no new skill (<date>)`):**
- **Decision:** a repo that coordinates other projects may keep `docs/portfolio.md` (registry: Code, Path, Live state, Inbox) and `docs/handoffs.md` (ledger of cross-project handoffs: `H-NNN` · Date · From → To · Type · Topic · File · State · Evidence). Three types (request / diff / notice), four states entered only with evidence (table E). Two rules: the next id is read from the ledger at write time, never from memory or a state file; no evidence, the row does not move. The file lives in the destination's inbox (default `docs/inbox/`, overridable per registry row) and is committed in the destination's repo; the ledger only indexes. soch-scribe owns ids and rows (emit + advance); the calling session authors the five sections. soch-progress reports a read-only portfolio snapshot first when `docs/portfolio.md` exists (the #9 draft line verbatim) and is unchanged otherwise. soch-kickoff step 3b offers the parent templates (OQ-1 reading) and, in a child whose ancestor has `docs/handoffs.md`, writes the two-line ritual into its CLAUDE.md and warns when `permissions.additionalDirectories` does not cover the parent — it never edits settings; soch-migrate applies the same block. soch-close gains check 7. Vocabulary: the concept is always "cross-project handoff" / "handoff entre proyectos" (`H-NNN`); orchestrator rule 6 becomes "Delegation format" with a one-sentence distinction; debugger and retro drop the word. verify.js check 7 guards templates, citations, close check 7 and the ritual-block sync.
- **Reason:** issues #8/#9/#10 from client-a's live protocol (since 2026-09-16): before it, 35 handoff files in 6 places with 3 naming conventions, 17 crossing projects with state only deducible from the destination's backlog, one 18 days emitted and in nobody's Next action; after it, 64 handoffs in 14 days (31 closed, 25 processed, 5 received, 3 emitted), round trips in hours, and the evidence rule caught an emitter's own error. The ritual moved a handoff to processed the same afternoon with no extra instruction; without it the ledger exists and nobody reads it. The ledger applies the verifier's evidence-not-assertion philosophy to coordination between projects. Curate verdicts 5/6, 4/6, 5/6, confirmed by the maintainer 2026-09-30. Protocol and tooling were scored separately (learnings 2026-09-30): the evidence proves the convention; `advance` is scribe work and `emit` is filling a template.
- **Not built:** the `soch-handoff` skill (ITERATE, D-008 — revisit when a second portfolio adopts the protocol or manual friction shows up in client-a); an orchestrator portfolio mode (dropped — no issue or dated request asked for it; learnings 2026-09-30); client-a's PowerShell snapshot script (D-013 — the core reads the files directly).
- **Extends:** D-005 (ledger disciplines: rows APPEND-only, State OVERWRITE forward-only, Evidence appended in-cell; the registry is edited in place as configuration); D-006 (soch-close now runs 7 checks); D-007 (the ledger is the one file shared across repos, written only via a scribe); D-003 (registry and ledger are one table with bilingual headers — two tables would drift); D-013 (no hook, no script).
- **Alternatives:** the soch-handoff skill now (ITERATE, above); one ledger per child (rejected — the portfolio needs one index, and each child already has its state.md); states without evidence (rejected — the 18-day case); a counter line in the ledger header for the next id (rejected — a second copy that drifts; the rows are the counter); Spanish state names as in client-a (rejected — core identifiers are English, bodies English per docs/language.md; client-a keeps its own until it migrates); kickoff editing `settings.local.json` (rejected by the verdict — warn only).

**X — verify.js check 7:** constants `D020_TEMPLATES = ['handoffs.md', 'handoff.md', 'portfolio.md']` (under `skills/soch-kickoff/templates/`, each must exist) and `D020_CITES = ['agents/soch-scribe.md', 'agents/soch-orchestrator.md', 'skills/soch-progress/SKILL.md', 'skills/soch-kickoff/SKILL.md', 'skills/soch-migrate/SKILL.md', 'skills/soch-close/SKILL.md', 'skills/soch-kickoff/templates/handoffs.md', 'skills/soch-kickoff/templates/handoff.md', 'skills/soch-kickoff/templates/portfolio.md']` (each must contain `D-020`); progress must contain `docs/portfolio.md` and `Read-only; report ledger/state conflicts, never fix them.`; close must contain `7. **Cross-project handoffs (D-020).**`; kickoff and migrate must each contain exactly one `<!-- D-020 ritual:start -->` and one `<!-- D-020 ritual:end -->`, and the text between them (CRLF→LF, trimEnd per line) must be equal — finding: `skills/soch-migrate/SKILL.md: D-020 ritual block differs from skills/soch-kickoff/SKILL.md at block line <n>`. Missing file / citation / marker findings name the file. Comment: `// D-020 — portfolio + cross-project handoff wiring`.

**CL — CHANGELOG `## [0.15.0] — <date>`:** one-line lead ("The portfolio release (D-020): cross-project handoffs as a protocol — templates and the scribe, no new skill — plus a read-only portfolio snapshot and the child ritual."). **Added:** the three templates (ledger, handoff, registry). **Changed:** soch-scribe (ledger discipline + triggers); soch-progress (portfolio branch, #9 draft verbatim, zero cost without the registry); soch-kickoff (step 3b: parent offer, child ritual, additionalDirectories warning — never edits settings; D-020 templates not copied by default); soch-migrate (same ritual block); soch-close (7 checks); soch-orchestrator (rule 6 → Delegation format, vocabulary distinction); soch-debugger + soch-retro (wording); scripts/verify.js (check 7); README. **Decision:** D-020. **Not included:** soch-handoff skill (ITERATE, #8), orchestrator portfolio mode. Credit line: `Credit: client-a (issues #8, #9, #10). / Crédito: client-a (issues #8, #9, #10).`

**RM — README (both sections, same meaning):** kickoff bullet gains "— and, for a repo that coordinates other projects, a portfolio registry and a cross-project handoff ledger (offered, never default)"; progress bullet gains "plus a read-only portfolio snapshot when `docs/portfolio.md` exists"; close bullet "6-check … roadmap)" → "7-check … roadmap, cross-project handoffs)" (ES "6 verificaciones" → "7 verificaciones", "… roadmap, handoffs entre proyectos)"); one new bullet after the routing bullet: **Cross-project handoffs (D-020)** — ledger + template + the child ritual, evidence-gated states, maintained by soch-scribe; no extra command. ES: **Handoffs entre proyectos (D-020)** with the same content.

### Tasks, scores, waves

| Task | Scope | Score (s/a/b/r) | D-018 executor | Files | Wave |
|---|---|---|---|---|---|
| 15-T1 | #8 protocol: ledger + handoff templates, scribe discipline, vocabulary (rule 6, debugger, retro), D-020 | 4 (1/1/1/1) | soch-executor (opus/medium) | 7 | 1 |
| 15-T2 | #9 + #10: portfolio template, progress branch, kickoff 3b, migrate block, close check 7 | 4 (1/1/1/1) | soch-executor (opus/medium) | 5 | 1 |
| 15-T3 | verify.js check 7 + negative tests, 0.15.0, CHANGELOG, README | 2 (1/0/1/0) | soch-executor-lite (sonnet/medium) | 5 | 2 |

Shared-file assignment: `skills/soch-kickoff/SKILL.md` (touched by all three issues) → T2 only; the kickoff templates directory → T1 creates `handoffs.md` + `handoff.md`, T2 creates `portfolio.md` (different files); `docs/decisions.md` → T1 only; CHANGELOG, README, versions, verify.js → T3 only. Phase verifier: max score 4 → soch-code-verifier (sonnet/high); it verifies all ten truths, including the grep audits (T-3, T-9, T-10) and the four negative tests (T-8). Orchestrating-context note (carried from v0.14.0): write the wave's `task → score` lines into state.md once and tell both wave-1 executors not to touch state.md.

### Locked decisions traced

D-020 (this phase) — every task. D-005 — ledger write disciplines (S, L). D-006 — close grows to 7 checks (C7). D-007 — single writer: only the scribe writes the ledger; parallel wave executors never write state.md. D-008 — soch-handoff stays ITERATE (D). D-003 / docs/language.md — bilingual descriptions (S-desc, K-desc), bilingual README and plan, one-table bilingual registries (P, L), history untranslated (CHANGELOG). D-012 — untouched (the scribe's AM bullet stays). D-013 — verify.js extended (X), no hook, no script. D-015 / S-004 — gate and gauge sections untouched (T-9). D-017 — kickoff's step 4b advisory unchanged; 3b follows its one-line/decline-once pattern. D-018 — per-task difficulty, routing, verifier tier.

### Out of scope (with reason)

- **soch-handoff skill, orchestrator portfolio mode** — locked out by the curate verdicts / untraceable (D-020 "Not built").
- **S-004 as a verify.js check** — a filed suggestion, not in the locked scope; this release protects the shared sections with truth T-9 instead. It would cost about ten lines in 15-T3 if the maintainer wants it pulled in.
- **`.claude-plugin/plugin.json` mojibake** — its description has been double-encoded UTF-8 (`agÃ©ntico`, `SebastiÃ¡n`) since v0.8.0 (`aeb65d7`). Pre-existing and not traced to #8–#10; 15-T3 changes the version line only. Flagged for the maintainer (a one-line fix or an S-entry).
- **client-a's adoption** — its live protocol lives in `legacy-handoffs/` with Spanish states and per-project inboxes; migrating it to the core paths is a client-a-side decision (post-step line).
- **A child-side progress branch** — children see their open handoffs through the ritual (#10), not through soch-progress; #9 is parent-only.
- **docs/state.md, docs/roadmap.md, learnings** — scribe/retro at the Document stage. **bin/install.js, verify.yml, marketplace.json** — no change needed (counts unchanged; templates ride inside soch-kickoff).

### Riskiest assumption

That the fixed core paths (`docs/handoffs.md`, `docs/portfolio.md`, English state names) are what a real portfolio will adopt: the only live portfolio (client-a) runs `legacy-handoffs/HANDOFFS.md` with Spanish states, so the child-ritual condition keys on a path no existing project has yet — until client-a migrates, v0.15.0's ritual and close check 7 stay inert everywhere (by design zero cost, but also zero live evidence).

---

## Español

**Objetivo:** v0.15.0 — portafolio + handoffs entre proyectos, alcance reducido (D-020; issues #8/#9/#10 según los veredictos de curate del 2026-09-30): un repo que coordina otros proyectos puede llevar un registro (`docs/portfolio.md`) y un libro de handoffs entre proyectos con estados que exigen evidencia (`docs/handoffs.md`: 3 tipos, 4 estados, id leído del libro, sin evidencia la fila no se mueve), mantenido por soch-scribe; soch-progress muestra una instantánea de solo lectura cuando existe el registro y no cuesta nada si no existe; los proyectos hijos reciben el ritual de dos líneas en su CLAUDE.md desde kickoff/migrate más un aviso de permisos (nunca edita settings), y soch-close gana el chequeo 7; "handoff" deja de chocar con el formato de delegación del orquestador; verify.js protege el cableado nuevo; versión 0.15.0.

**Desambiguación:** el concepto nuevo es siempre "handoff entre proyectos" / "cross-project handoff" (`H-NNN`, en `docs/handoffs.md`); la regla 6 del orquestador pasa a "Delegation format" con una frase que los distingue; soch-debugger y soch-retro dejan de usar la palabra. El encabezado del libro lista lo que no entra (continuidad entre sesiones del mismo repo, prompts de delegación, entregables a terceros).

**Tareas (un `/soch-cycle`, dos olas):**
- **Ola 1, en paralelo (archivos disjuntos):** 15-T1 (#8) plantillas del libro y del handoff, disciplina del libro en soch-scribe, vocabulario (regla 6, debugger, retro), D-020 — puntaje 4, soch-executor. 15-T2 (#9 + #10) plantilla del portafolio, rama de portafolio en soch-progress (el borrador tal cual), paso 3b de kickoff (oferta al padre, ritual del hijo, aviso de `additionalDirectories`), mismo bloque en migrate, chequeo 7 de soch-close — puntaje 4, soch-executor.
- **Ola 2:** 15-T3 chequeo 7 de verify.js (plantillas, citas de D-020, chequeo 7 de close, bloque del ritual idéntico en kickoff y migrate) con cuatro pruebas negativas, versión 0.15.0, CHANGELOG, README EN+ES — puntaje 2, soch-executor-lite. Va después porque verifica lo que crean T1 y T2.
- Verificador de la fase: puntaje máximo 4 → soch-code-verifier (sonnet/high).

**Archivos compartidos:** `skills/soch-kickoff/SKILL.md` → solo T2; en `templates/` T1 crea `handoffs.md` y `handoff.md`, T2 crea `portfolio.md`; `docs/decisions.md` → solo T1; CHANGELOG, README, versiones y verify.js → solo T3.

**Pregunta abierta (no bloqueante):** OQ-1: ¿cuándo ofrece kickoff las plantillas del padre? Lectura de trabajo: oferta de una línea si el usuario dice que el repo coordina otros proyectos o si hay ≥2 subdirectorios que son repos git; el rechazo se registra una vez. Alternativa: solo bajo pedido explícito. Cambia una cláusula de T2, no los archivos.

**Fuera de alcance:** skill soch-handoff (ITERATE), modo portafolio del orquestador, S-004 como chequeo de verify.js (se cubre con la verdad T-9), el mojibake de `plugin.json` (existe desde v0.8.0; se marca, no se arregla), la adopción en client-a (decisión de client-a), rama de progress en los hijos. **Supuesto más riesgoso:** que las rutas fijas del núcleo (`docs/handoffs.md`, estados en inglés) sean las que adopte un portafolio real. El único vivo (client-a) usa `legacy-handoffs/` y estados en español, así que el ritual queda inerte hasta que client-a migre.
