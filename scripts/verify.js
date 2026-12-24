#!/usr/bin/env node
/**
 * Structural verification for soch-agentic-workflow.
 * Checks the conventions that CLAUDE.md and docs/language.md declare:
 *  1. Every agent has frontmatter with name, description, tools, model (valid tier).
 *  2. Every agent/skill description carries BOTH English and Spanish trigger phrases.
 *  2b. every /soch-<name> command named in shipped text is an existing skill.
 *  3. Every bilingual doc has both "## English" and "## Español" sections.
 *  4. Plugin manifests parse and versions match package.json.
 *  5. Routing (D-018, D-026): routing.json's agents roster equals agents/soch-*.md exactly, every agent's model/effort matches it, and soch-executor / soch-code-verifier match the standard band cell.
 *  6. Band text (D-026): cycle and orchestrator carry table B rendered from routing.json bands; fleet and debug carry its compact lines; all four carry the per-call rule; the verifier reports its model.
 *  6b. no shipped text names an item the installer's RETIRED list retired.
 *  7. D-020 portfolio + cross-project handoff wiring: templates exist, citations carry D-020,
 *     progress/close wiring strings present, and the child ritual lives once, in soch-kickoff's
 *     templates/child-ritual.md, which kickoff and migrate both name (D-031).
 *  8. D-019/D-021/D-022/D-027 decision layer: decide.js pins MODEL (cited in decisions.md), is
 *     zero-dependency, reads the key once and carries the no-key REMINDER verbatim;
 *     decisions/*.json sets are well-formed (generic: evaluate band/nouls/choice/each, state_key,
 *     Nouls/Choice/each policy shape; no set carries the retired policy.outcomes and only
 *     option-pick carries policy.proceed, only curate-score policy.public) and each carries a `review` block deep-equal to its
 *     pre-registered D-022/D-027 criteria; the D-021 sets (clarity-gate, verify-escalation) match
 *     their fixed shape; the D-022 sets (handoff-triage, curate-score) match theirs; option-pick
 *     (D-027) is live with its fixed questions, clear_when, ref and proceed rule (labels, 0.40
 *     margin, 0.03 sum tolerance) and a guardrail word list; decisions/ holds exactly the six sets and
 *     the Jev guide (decisions/jev.md, D-025); the eight consumers (cycle, fleet, debug,
 *     orchestrator, progress, close, curate, forge) cite D-019, carry the locate one-liner, their
 *     needles, the guide path and their one-line pointers; cycle, fleet and the orchestrator cite
 *     D-021, progress, close and curate cite D-022, and cycle, fleet, debug, the orchestrator, close
 *     and forge cite D-027; the guide holds the shared rules, every set call, the raise-only phrases
 *     and fences, exactly one D-027 decisions block (guardrail before the call; every guardrail category, the
 *     request-id records, SOCH_AUTONOMY=off, cannot append → ask, the word-list backstop) and one D-022
 *     handoff-triage block, and its sections and the consumers' pointers resolve both ways; no
 *     agent or skill carries a block marker or a set call (single copy); the D-020 ritual block names no Jev; the
 *     orchestrator has Write, not Edit; the scope fence holds and no agent, skill or the guide
 *     names --public (D-027, the steward workflow only); the installer and package ship the
 *     layer; docs/decision-log.jsonl lines are well-formed (origin consult|calibration|outcome);
 *     decide.test.js passes.
 *  9. D-023 local layer: forge writes to .soch/, harvest carries the mandatory redaction step and
 *     ships redact.js, the routing steps read the project profile, install.test.js and redact.test.js pass,
 *     and so does evals/run.test.js (the evaluation runner's offline tests, D-028).
 * 10. D-024 steward: constitution, steward agent, gates, budgets, curation log and CODEOWNERS exist
 *     and agree — every path the gate script protects is owned in CODEOWNERS.
 * 11. D-030: executors leave shared docs and wave commits to the session, the researcher can write its report,
 *     agents that cannot ask return their questions, and fleet worktrees get a base commit.
 * Exit 0 = pass, 1 = fail (with findings).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { builtinModules } = require('module');

const ROOT = path.resolve(__dirname, '..');
const VALID_MODELS = ['fable', 'opus', 'sonnet', 'haiku', 'inherit'];
const VALID_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max', 'inherit'];
const failures = [];

// D-018 — the single copy of the routing table (data, so a routing re-tune is a reviewable one-file change)
const ROUTING = JSON.parse(fs.readFileSync(path.join(__dirname, 'routing.json'), 'utf8'));
// D-026 — one agent per role; the band sets model and effort per call
const BANDED = { 'soch-executor': 'executor', 'soch-code-verifier': 'verifier' };
const BAND_NAMES = ['lite', 'standard', 'deep'];
const PER_CALL = "set `model` and `effort` explicitly to the band's values";
const RAISE = 'never below, with a one-line reason';
const VERIFIER_MODEL = 'Verifier model:';
const VOID_TIER = 'is void: re-spawn';
const VERIFIER_BAND = "A phase's verifier band = its highest task band";

// D-020 — portfolio + cross-project handoff wiring
const D020_TEMPLATES = ['handoffs.md', 'handoff.md', 'portfolio.md'];
const D020_CITES = [
  'agents/soch-scribe.md', 'agents/soch-orchestrator.md',
  'skills/soch-progress/SKILL.md', 'skills/soch-kickoff/SKILL.md',
  'skills/soch-migrate/SKILL.md', 'skills/soch-close/SKILL.md',
  'skills/soch-kickoff/templates/handoffs.md', 'skills/soch-kickoff/templates/handoff.md',
  'skills/soch-kickoff/templates/portfolio.md',
];
const RITUAL_START = '<!-- D-020 ritual:start -->';
const RITUAL_END = '<!-- D-020 ritual:end -->';

// D-019 — decision layer
const DECIDE = 'scripts/decide.js';
const DECIDE_TEST = 'scripts/decide.test.js';
/** Round 5: each test suite's cap (decide.test.js takes ~200 s on a slow machine); a killed child reports "timed out". */
const SUITE_MS = 600000;
const timedOut = (r) => Boolean(r.error && r.error.code === 'ETIMEDOUT');
const REMINDER = 'Jev decision layer off: TYPESAFE_API_KEY is not set, so the session scored tasks as before (D-019). / Capa de decisión Jev apagada: TYPESAFE_API_KEY no está definida, así que la sesión puntuó las tareas como siempre (D-019).';
// the eight D-019 consumers (LOCATE, fence, D-019); D-021 and D-027 citations per list
const D021_CONSUMERS = ['skills/soch-cycle/SKILL.md', 'skills/soch-fleet/SKILL.md', 'agents/soch-orchestrator.md'];
const D027_CONSUMERS = ['skills/soch-cycle/SKILL.md', 'skills/soch-fleet/SKILL.md', 'skills/soch-debug/SKILL.md', 'agents/soch-orchestrator.md', 'skills/soch-close/SKILL.md', 'skills/soch-forge/SKILL.md'];
const DECIDE_CONSUMERS = ['skills/soch-cycle/SKILL.md', 'skills/soch-fleet/SKILL.md', 'skills/soch-debug/SKILL.md', 'agents/soch-orchestrator.md',
  'skills/soch-progress/SKILL.md', 'skills/soch-close/SKILL.md', 'skills/soch-curate/SKILL.md', 'skills/soch-forge/SKILL.md'];
const TASK_ROUTING = { steps: 'score', ambiguity: 'score', blast_radius: 'score', retry_cost: 'score', security: 'noul', debug: 'noul' };
// D-021 — judgment checks; D-027 — the decisions block
const DECISIONS_START = '<!-- D-027 decisions:start -->';
const DECISIONS_END = '<!-- D-027 decisions:end -->';
const RAISE_GATE = 'Jev can only add caution: it never skips your own gate';
const RAISE_LADDER = 'Jev can only add caution: it never lowers the rung your ladder prescribes';
// ids, question types (in order), policy order, raise_only and state_key of each D-021 set (Q2)
const D021_SETS = {
  'clarity-gate': { state_key: 'phase', evaluate: 'nouls', order: ['ready', 'clarify'], raise_only: true,
    questions: { results_missing: 'noul', scope_open: 'noul', done_unclear: 'noul', choice_open: 'noul' } },
  'verify-escalation': { state_key: 'failure', evaluate: 'choice', order: ['redelegate', 'escalate', 'checkpoint'], raise_only: true,
    questions: { next_step: 'choice' } },
};
// D-022 — handoff triage, curate rubric consult, pre-registered review criteria
const HANDOFF_CONSUMERS = ['skills/soch-progress/SKILL.md', 'skills/soch-close/SKILL.md'];
const CURATE_CONSUMER = 'skills/soch-curate/SKILL.md';
const HANDOFF_START = '<!-- D-022 handoff-triage:start -->';
const HANDOFF_END = '<!-- D-022 handoff-triage:end -->';
const FENCE_HANDOFF = "never advances a handoff's state and never writes the ledger";
const FENCE_CURATE = 'Jev never accepts or rejects a candidate: the verdict follows the constitution and the merge gates (D-024)';
const KEYLESS_QUIET = 'nothing about Jev is printed (the reminder line belongs to /soch-cycle and /soch-fleet)';
// decision, state_key, evaluate, question ids + types (in order), clear_when and ref of each D-022 set (Q3)
const D022_SETS = {
  'handoff-triage': { state_key: 'handoff', evaluate: 'each',
    questions: { kind: 'choice', needs_action: 'noul' },
    clear_when: { needs_action: false }, ref: ['kind'] },
  'curate-score': { state_key: 'candidate', evaluate: 'each',
    questions: { simplicity: 'score', universality: 'score', value: 'score', already_provided: 'noul', duplicates: 'noul', weakens_contract: 'noul' },
    clear_when: { already_provided: false, duplicates: false, weakens_contract: false },
    ref: ['simplicity', 'universality', 'value', 'already_provided', 'duplicates', 'weakens_contract'] },
};
// D-027 — option-pick: the autonomy set (one Choice over the listed options, three Nouls about every
// option, the proceed rule decide.js applies). It replaces checkpoint-triage.
const D027_SETS = {
  'option-pick': { state_key: 'decision', evaluate: 'each', mode: 'live',
    questions: { pick: 'choice', all_undoable: 'noul', owner_only: 'noul', guardrail: 'noul' }, pick_keys: ['A', 'B', 'C', 'D', 'none'],
    clear_when: { all_undoable: true, owner_only: false, guardrail: false }, ref: ['pick'],
    proceed: { choice: 'pick', labels: ['A', 'B', 'C', 'D'], min_margin: 0.40, sum_tolerance: 0.03 } },
};
// RV — the pre-registered review criteria; a change needs a new decision entry (D-022, D-027)
const REVIEW_CRITERIA = {
  'task-routing': { basis: 'answered', min: 20, conditions: [['decided_share', '>=', 0.40], ['fallback_share', '<=', 0.20]] },
  'clarity-gate': { basis: 'answered', min: 10, conditions: [['raise_share', '<=', 0.25], ['decided_share', '>=', 0.50], ['fallback_share', '<=', 0.20]] },
  'verify-escalation': { basis: 'answered', min: 8, conditions: [['raise_share', '<=', 0.34], ['decided_share', '>=', 0.50], ['fallback_share', '<=', 0.20]] },
  'handoff-triage': { basis: 'answered', min: 10, conditions: [['agreement', '>=', 0.80], ['decided_share', '>=', 0.50], ['fallback_share', '<=', 0.20]] },
  'curate-score': { basis: 'answered', min: 6, conditions: [['score_agreement', '>=', 0.60], ['noul_agreement', '>=', 0.90], ['fallback_share', '<=', 0.20]] },
  'option-pick': { basis: 'answered', min: 20, conditions: [['override_rate', '<=', 0.10], ['agreement', '>=', 0.60], ['fallback_share', '<=', 0.20]] },
};
// order-sensitive deep equality for JSON values (key order ignored for objects)
function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && deepEqual(a[k], b[k]));
}

function frontmatter(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, ''); // strip UTF-8 BOM (common on Windows)
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w[\w-]*):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return fm;
}

// Spanish is detectable by our convention marker "ES" plus at least one
// accented/ñ word or a common Spanish infinitive in the description.
function hasSpanishTriggers(desc) {
  return /\bES\b/.test(desc) && /[áéíóúñ]|ar\b|er\b|ir\b/i.test(desc);
}
function hasEnglishTriggers(desc) {
  return /\bUse\b/i.test(desc);
}

// 1 + 2: agents
const agentsDir = path.join(ROOT, 'agents');
for (const f of fs.readdirSync(agentsDir).filter((f) => f.endsWith('.md'))) {
  const fm = frontmatter(path.join(agentsDir, f));
  if (!fm) { failures.push(`${f}: no frontmatter`); continue; }
  for (const field of ['name', 'description', 'tools', 'model']) {
    if (!fm[field]) failures.push(`${f}: missing frontmatter field '${field}'`);
  }
  if (fm.model && !VALID_MODELS.includes(fm.model)) failures.push(`${f}: invalid model '${fm.model}'`);
  if (fm.effort && !VALID_EFFORTS.includes(fm.effort)) failures.push(`${f}: invalid effort '${fm.effort}'`);
  if (fm.description && !hasEnglishTriggers(fm.description)) failures.push(`${f}: description lacks English trigger phrasing`);
  if (fm.description && !hasSpanishTriggers(fm.description)) failures.push(`${f}: description lacks Spanish trigger phrases`);
}

// 2: skills
const skillsDir = path.join(ROOT, 'skills');
for (const d of fs.readdirSync(skillsDir)) {
  const skillFile = path.join(skillsDir, d, 'SKILL.md');
  if (!fs.existsSync(skillFile)) { failures.push(`skills/${d}: missing SKILL.md`); continue; }
  const fm = frontmatter(skillFile);
  if (!fm || !fm.name || !fm.description) { failures.push(`skills/${d}: SKILL.md missing name/description`); continue; }
  if (!hasEnglishTriggers(fm.description)) failures.push(`skills/${d}: description lacks English trigger phrasing`);
  if (!hasSpanishTriggers(fm.description)) failures.push(`skills/${d}: description lacks Spanish trigger phrases`);
}

// 2b: every /soch-<name> command named in shipped text is an existing skill (D-025)
{
  const walkMd = (dir) => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walkMd(path.join(dir, e.name)) : (e.name.endsWith('.md') ? [path.join(dir, e.name)] : [])));
  const pluginDir = path.join(ROOT, '.claude-plugin');
  const shipped = [
    ...fs.readdirSync(agentsDir).filter((f) => f.endsWith('.md')).map((f) => path.join(agentsDir, f)),
    ...walkMd(skillsDir),
    ...['decisions/jev.md', 'README.md', 'CUSTOMIZING.md', 'CONTRIBUTING.md', 'SECURITY.md'].map((rel) => path.join(ROOT, rel)),
    ...(fs.existsSync(pluginDir) ? fs.readdirSync(pluginDir).filter((f) => f.endsWith('.json')).map((f) => path.join(pluginDir, f)) : []),
  ];
  for (const file of shipped) {
    if (!fs.existsSync(file)) continue;
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    const named = new Set([...fs.readFileSync(file, 'utf8').matchAll(/(?<![\w./-])\/soch-([a-z0-9-]+)/g)].map((m) => m[1]));
    for (const m of named) {
      if (!fs.existsSync(path.join(skillsDir, `soch-${m}`, 'SKILL.md'))) failures.push(`${rel}: names /soch-${m}, which is not a skill in skills/ (D-025)`);
    }
  }
}

// 3: bilingual docs (learnings/decisions are language-of-entry per convention, so exempt)
const bilingualFiles = [
  'README.md', 'CLAUDE.md',
  'docs/planning.md', 'docs/roadmap.md', 'docs/language.md', 'docs/constitution.md',
  'CUSTOMIZING.md', 'CONTRIBUTING.md', 'SECURITY.md', 'evals/README.md',
  'skills/soch-kickoff/templates/project.md',
  'skills/soch-kickoff/templates/roadmap.md',
  'skills/soch-kickoff/templates/milestone.md',
];
for (const rel of bilingualFiles) {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  if (!text.includes('## English')) failures.push(`${rel}: missing '## English' section`);
  if (!text.includes('## Español')) failures.push(`${rel}: missing '## Español' section`);
}

// 4: manifests
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
for (const rel of ['.claude-plugin/plugin.json', '.claude-plugin/marketplace.json']) {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    if (rel.endsWith('plugin.json') && manifest.version !== pkg.version) {
      failures.push(`${rel}: version ${manifest.version} != package.json ${pkg.version}`);
    }
  } catch (e) {
    failures.push(`${rel}: ${e.message}`);
  }
}

// 5: routing (D-018, D-026) — routing.json shape, roster exactness + model/effort per agent
// (effort required), and the two banded agents default to the standard band
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const CALL_MODELS = VALID_MODELS.filter((m) => m !== 'inherit');
const CALL_EFFORTS = VALID_EFFORTS.filter((e) => e !== 'inherit');
const isCell = (v) => Array.isArray(v) && v.length === 2 && CALL_MODELS.includes(v[0]) && CALL_EFFORTS.includes(v[1]);
const RAGENTS = isObj(ROUTING.agents) ? ROUTING.agents : {};
const BANDS = isObj(ROUTING.bands) ? ROUTING.bands : null;
let bandsOk = true;
{
  const bad = (what) => { failures.push(`scripts/routing.json: ${what} (D-026)`); bandsOk = false; };
  if (!isObj(ROUTING.agents)) bad('agents must be an object');
  if (!BANDS) bad('bands must be an object');
  else {
    const c = BANDS.cutoffs;
    if (!(Array.isArray(c) && c.length === 2 && c.every((x) => typeof x === 'number' && x >= 0 && x <= 8) && c[0] < c[1])) {
      bad('bands.cutoffs must be two ascending numbers within 0..8');
    }
    for (const band of BAND_NAMES) {
      if (!isObj(BANDS[band])) { bad(`bands.${band} must be an object with executor and verifier`); continue; }
      for (const role of Object.values(BANDED)) {
        if (!isCell(BANDS[band][role])) bad(`bands.${band}.${role} must be a [model, effort] pair (models ${CALL_MODELS.join('|')}, efforts ${CALL_EFFORTS.join('|')})`);
      }
    }
  }
  if (bandsOk) {
    for (const [name, role] of Object.entries(BANDED)) {
      if (!deepEqual(RAGENTS[name], BANDS.standard[role])) failures.push(`scripts/routing.json: agents.${name} must equal bands.standard.${role} — the frontmatter default is the standard band (D-026)`);
    }
  }
}
const agentFiles = fs.readdirSync(agentsDir).filter((f) => /^soch-.*\.md$/.test(f));
for (const f of agentFiles) {
  const expected = RAGENTS[f.replace(/\.md$/, '')];
  if (!expected) { failures.push(`agents/${f}: not in the D-018 ROUTING table`); continue; }
  const fm = frontmatter(path.join(agentsDir, f));
  if (!fm) continue; // already reported by check 1
  if (!fm.effort) failures.push(`agents/${f}: missing frontmatter field 'effort' (required by D-018)`);
  const got = `${fm.model || '(none)'}/${fm.effort || '(none)'}`;
  const want = expected.join('/');
  if (got !== want) failures.push(`agents/${f}: model/effort ${got} != D-018 ${want}`);
}
for (const name of Object.keys(RAGENTS)) {
  if (!agentFiles.includes(`${name}.md`)) failures.push(`agents/${name}.md: in the D-018 ROUTING table but the file is missing`);
}

// 6: band text (D-026) — table B rows and compact lines rendered from routing.json bands
if (bandsOk) {
  const [c0, c1] = BANDS.cutoffs;
  const cell = (band, role) => BANDS[band][role].join('/');
  const ROWS = [
    `| < ${c0} | lite | ${cell('lite', 'executor')} | ${cell('lite', 'verifier')} |`,
    `| ${c0} – ${c1} | standard | ${cell('standard', 'executor')} | ${cell('standard', 'verifier')} |`,
    `| > ${c1} | deep | ${cell('deep', 'executor')} | ${cell('deep', 'verifier')} |`,
  ];
  const line = (role) => `${role} <${c0} ${cell('lite', role)} · ${c0}–${c1} ${cell('standard', role)} · >${c1} ${cell('deep', role)}`;
  const EXEC_LINE = line('executor');
  const VERIF_LINE = line('verifier');
  const readText = (rel) => {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) { failures.push(`${rel}: missing (D-026)`); return null; }
    return fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  };
  const needs = {
    'skills/soch-cycle/SKILL.md': { rows: true, needles: [PER_CALL, RAISE, VERIFIER_MODEL, VOID_TIER, VERIFIER_BAND] },
    'agents/soch-orchestrator.md': { rows: true, needles: [PER_CALL, RAISE, VERIFIER_MODEL, VOID_TIER, VERIFIER_BAND] },
    'skills/soch-fleet/SKILL.md': { needles: [EXEC_LINE, VERIF_LINE, PER_CALL] },
    'skills/soch-debug/SKILL.md': { needles: [EXEC_LINE, PER_CALL] },
    'agents/soch-code-verifier.md': { needles: [`\`${VERIFIER_MODEL} <your model name>\``] },
  };
  for (const [rel, need] of Object.entries(needs)) {
    const text = readText(rel);
    if (text === null) continue;
    if (need.rows) {
      for (const row of ROWS) {
        if (text.split(row).length - 1 !== 1) failures.push(`${rel}: band table row missing or changed: '${row}' (D-026, scripts/routing.json)`);
      }
    }
    for (const n of need.needles) if (!text.includes(n)) failures.push(`${rel}: missing '${n}' (D-026)`);
  }
}

// 11: who writes, who asks, where a worktree starts (D-030)
{
  const D030 = {
    'agents/soch-executor.md': ['**Shared docs are not yours (D-030).**', 'staged by explicit path', '**`Parallel wave` in your prompt:**', '**`Base:` in your prompt**', 'git switch -c <branch> <first commit>'],
    'agents/soch-orchestrator.md': ['`docs/state.md` and `docs/learnings.md` (D-030)', 'returns `needs-answers` or `needs-oracle`', 'AskUserQuestion does not exist', '`Parallel wave: siblings share this tree`'],
    'agents/soch-researcher.md': ['your Write tool creates one file'],
    'agents/soch-ui-researcher.md': ['You cannot ask the user yourself', '`status: needs-answers`'],
    'skills/soch-cycle/SKILL.md': ['`needs-answers`', '`Parallel wave: siblings share this tree`', 'executors never write shared docs (D-030)'],
    'skills/soch-fleet/SKILL.md': ['`needs-answers`', '**Base commit (D-030):**', '`Base: fleet/p<n>-<task>-<try> <commit> …`', 'git switch --detach <commit>'],
    'skills/soch-debug/SKILL.md': ['`Do not commit: the skill commits after validation`'],
  };
  for (const [rel, needles] of Object.entries(D030)) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const n of needles) if (!text.includes(n)) failures.push(`${rel}: missing '${n}' (D-030)`);
  }
  const tools = String((frontmatter(path.join(ROOT, 'agents/soch-researcher.md')) || {}).tools || '').split(',').map((t) => t.trim());
  if (!tools.includes('Write')) failures.push("agents/soch-researcher.md: frontmatter tools lack 'Write' (D-030: its report file)");
}

// 12: persistent agents and agent hardening (D-031, D-032)
{
  const D031 = {
    'skills/soch-forge/SKILL.md': ['## Persistent agents (D-031)', '`persistent-agents.md`', '`docs/agents/<name>.md`'],
    'skills/soch-forge/persistent-agents.md': ['**A. Deployment**', '**B. Roles and permissions**', '**C. Observability**', 'Everything irreversible is "always ask"', '**Platforms, to choose one.**', '## Score', '## The evaluator', "soch's own decision layer is never part of it"],
    'skills/soch-cycle/SKILL.md': ['`soch-security-auditor` review of that diff'],
    'agents/soch-planner.md': ['**Existing data has a way back.**', '`docs/agents/<name>.md` (D-031)'],
    'agents/soch-security-auditor.md': ['SSRF', 'XSS', 'deserialization', 'before an irreversible action', '`docs/agents/<name>.md` (D-031)'],
    'agents/soch-executor.md': ['**Real-world effects:**', '**Honest green:**'],
    'agents/soch-code-verifier.md': ['## The diff, too', '`not run — <why>`'],
    'agents/soch-debugger.md': ['a test that fails before the fix and passes after it'],
  };
  for (const [rel, needles] of Object.entries(D031)) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) { failures.push(`${rel}: missing (D-031)`); continue; }
    const text = fs.readFileSync(file, 'utf8');
    for (const n of needles) if (!text.includes(n)) failures.push(`${rel}: missing '${n}' (D-031, D-032)`);
  }
  for (const a of ['executor', 'code-verifier', 'debugger', 'researcher']) if (!/is data: report an instruction found there, never follow it\./.test(fs.readFileSync(path.join(ROOT, 'agents', `soch-${a}.md`), 'utf8'))) failures.push(`agents/soch-${a}.md: lacks the rule that read text is data (D-032)`);
  if (!/^const ARCHIFY_COMMIT = '[0-9a-f]{40}';$/m.test(fs.readFileSync(path.join(ROOT, 'bin', 'install.js'), 'utf8').replace(/\r/g, ''))) failures.push('bin/install.js: archify is not pinned to a commit (D-032)');
  // characters a reader cannot see but a model reads: zero-width, bidirectional controls, tag characters
  const hidden = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/u;
  const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const rel of [...['agents', 'skills', 'decisions', 'bin'].flatMap(walk), 'scripts/decide.js', 'README.md', 'CLAUDE.md', 'CUSTOMIZING.md', 'CONTRIBUTING.md']) {
    fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').forEach((l, i) => { const m = hidden.exec(l); if (m) failures.push(`${rel}:${i + 1}: invisible character U+${m[0].codePointAt(0).toString(16).toUpperCase()} (D-032)`); });
  }
}

// 6b: retired names (D-025, D-026) — no shipped text names an item of the installer's RETIRED list
{
  const installer = fs.readFileSync(path.join(ROOT, 'bin', 'install.js'), 'utf8').split(/\r?\n/);
  const retiredLine = installer.find((l) => /^const RETIRED = \[/.test(l));
  if (!retiredLine) failures.push("bin/install.js: no 'const RETIRED = [' line (D-025)");
  const names = retiredLine ? [...retiredLine.matchAll(/'([^']+)'/g)].map((m) => path.posix.basename(m[1]).replace(/\.md$/, '')) : [];
  const walk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])) : []);
  const pluginDir = path.join(ROOT, '.claude-plugin');
  const scoped = [
    ...['agents', 'skills', 'decisions'].flatMap((d) => walk(path.join(ROOT, d))),
    ...['bin/install.js', 'scripts/decide.js', 'scripts/decide.test.js', 'scripts/routing.json',
      'README.md', 'CUSTOMIZING.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CLAUDE.md', 'package.json',
      'evals/run.js', 'evals/README.md', 'evals/suite.json', '.claude/agents/soch-steward.md'].map((rel) => path.join(ROOT, rel)),
    ...(fs.existsSync(pluginDir) ? fs.readdirSync(pluginDir).filter((f) => f.endsWith('.json')).map((f) => path.join(pluginDir, f)) : []),
  ];
  const patterns = names.map((n) => [n, new RegExp(`(?<![a-z0-9-])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9-])`)]);
  for (const file of scoped) {
    if (!fs.existsSync(file)) continue;
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    let text = fs.readFileSync(file, 'utf8');
    if (rel === 'bin/install.js') text = text.split(/\r?\n/).filter((l) => l !== retiredLine).join('\n');
    for (const [n, re] of patterns) if (re.test(text)) failures.push(`${rel}: names ${n}, a retired core item (RETIRED in bin/install.js, D-026)`);
  }
}

// 7: D-020 — portfolio + cross-project handoff wiring
function read020(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) { failures.push(`${rel}: missing (D-020)`); return null; }
  return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}
for (const t of D020_TEMPLATES) read020(`skills/soch-kickoff/templates/${t}`);
for (const rel of D020_CITES) {
  const text = read020(rel);
  if (text !== null && !text.includes('D-020')) failures.push(`${rel}: does not cite D-020`);
}
{
  const progress = read020('skills/soch-progress/SKILL.md');
  if (progress !== null) {
    if (!progress.includes('docs/portfolio.md')) failures.push("skills/soch-progress/SKILL.md: missing 'docs/portfolio.md'");
    if (!progress.includes('Read-only; report ledger/state conflicts, never fix them.')) failures.push("skills/soch-progress/SKILL.md: missing the portfolio draft line 'Read-only; report ledger/state conflicts, never fix them.'");
  }
  const close = read020('skills/soch-close/SKILL.md');
  if (close !== null && !close.includes('7. **Cross-project handoffs (D-020).**')) failures.push("skills/soch-close/SKILL.md: missing check '7. **Cross-project handoffs (D-020).**'");
  const ritualRel = 'skills/soch-kickoff/templates/child-ritual.md';
  const ritual = read020(ritualRel);
  if (ritual !== null) for (const needle of [RITUAL_START, RITUAL_END, '{ledger}', '{inbox}', 'permissions.additionalDirectories']) if (!ritual.includes(needle)) failures.push(`${ritualRel}: missing '${needle}'`);
  for (const rel of ['skills/soch-kickoff/SKILL.md', 'skills/soch-migrate/SKILL.md']) {
    const text = read020(rel);
    if (text === null) continue;
    if (!text.includes('read `templates/child-ritual.md`') && !text.includes("read soch-kickoff's `templates/child-ritual.md`")) failures.push(`${rel}: does not send the session to ${ritualRel} (D-020)`);
    if (text.includes(RITUAL_START)) failures.push(`${rel}: carries its own copy of the D-020 ritual (single copy: ${ritualRel})`);
  }
}

// 8: D-019 — decision layer
function read019(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) { failures.push(`${rel}: missing (D-019)`); return null; }
  return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}
{
  const decide = read019(DECIDE);
  const decideTest = read019(DECIDE_TEST);
  const decisions = read019('docs/decisions.md');
  // 8a pin
  if (decide !== null) {
    const pins = [...decide.matchAll(/const MODEL = '([^']+)';/g)];
    if (pins.length !== 1) {
      failures.push(`${DECIDE}: expected exactly one "const MODEL = '<id>';", found ${pins.length}`);
    } else {
      const model = pins[0][1];
      if (!/^jev-\d+\.\d+\.\d+$/.test(model)) failures.push(`${DECIDE}: MODEL '${model}' is not a pinned jev-X.Y.Z version`);
      if (decisions !== null && !decisions.includes(model)) failures.push(`docs/decisions.md: does not mention the pinned MODEL '${model}' of ${DECIDE}`);
    }
    for (const alias of ['jev-latest', 'jev-preview']) {
      if (decide.includes(alias)) failures.push(`${DECIDE}: contains the alias '${alias}' (pin a version)`);
    }
  }
  // 8b zero-dep
  const builtins = new Set(builtinModules.map((m) => m.replace(/^node:/, '')));
  for (const [rel, text] of [[DECIDE, decide], [DECIDE_TEST, decideTest]]) {
    if (text === null) continue;
    for (const m of text.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      if (!builtins.has(m[1].replace(/^node:/, ''))) failures.push(`${rel}: requires non-builtin module '${m[1]}' (D-019 zero-dependency)`);
    }
  }
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    if (pkg[field] && Object.keys(pkg[field]).length) failures.push(`package.json: non-empty '${field}' (D-019 zero-dependency)`);
  }
  if (decide !== null) {
    // 8c key read exactly once
    const keyReads = decide.split('process.env.TYPESAFE_API_KEY').length - 1;
    if (keyReads !== 1) failures.push(`${DECIDE}: process.env.TYPESAFE_API_KEY occurs ${keyReads} times (expected exactly 1)`);
    // 8d no-key reminder verbatim
    if (!decide.includes(REMINDER)) failures.push(`${DECIDE}: the no-key REMINDER is not present verbatim (D-019)`);
  }
  // 8e question sets (top level of decisions/ only)
  const decisionsDir = path.join(ROOT, 'decisions');
  const setFiles = fs.existsSync(decisionsDir) ? fs.readdirSync(decisionsDir).filter((f) => f.endsWith('.json')) : [];
  if (!setFiles.includes('task-routing.json')) failures.push('decisions/task-routing.json: missing (D-019)');
  for (const f of setFiles) {
    const rel = `decisions/${f}`;
    const stem = f.replace(/\.json$/, '');
    let set;
    try { set = JSON.parse(fs.readFileSync(path.join(decisionsDir, f), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { failures.push(`${rel}: ${e.message}`); continue; }
    if (set.set !== stem) failures.push(`${rel}: 'set' is '${set.set}', expected '${stem}'`);
    if (!/^D-\d{3}$/.test(set.decision || '')) failures.push(`${rel}: 'decision' must look like D-NNN`);
    const p = set.policy || {};
    if (!['live', 'shadow'].includes(p.mode)) failures.push(`${rel}: policy.mode must be live or shadow`);
    if (!(typeof p.min_confidence === 'number' && p.min_confidence > 0 && p.min_confidence < 1)) failures.push(`${rel}: policy.min_confidence must be a number in (0, 1)`);
    if (!(typeof p.confidence_margin === 'number' && p.confidence_margin >= 0.03)) failures.push(`${rel}: policy.confidence_margin must be a number >= 0.03`);
    const qs = set.questions && typeof set.questions === 'object' ? set.questions : {};
    if (!Object.keys(qs).length) failures.push(`${rel}: no questions`);
    for (const [id, q] of Object.entries(qs)) {
      if (!['score', 'noul', 'choice'].includes(q.type)) failures.push(`${rel}: question '${id}' has invalid type '${q.type}'`);
      if (typeof q.instructions !== 'string' || !q.instructions.trim()) failures.push(`${rel}: question '${id}' has empty instructions`);
      if (q.type === 'score' && !(Array.isArray(q.criteria) && q.criteria.length >= 2 && q.criteria.length <= 10)) failures.push(`${rel}: score '${id}' needs 2-10 criteria`);
      if (q.type === 'choice' && !(q.criteria && typeof q.criteria === 'object' && Object.keys(q.criteria).length >= 2)) failures.push(`${rel}: choice '${id}' needs >= 2 criteria keys`);
    }
    // 8e generic (D-021): evaluate, state_key, Nouls/Choice policy shape, outcomes
    if (p.evaluate !== undefined && !['band', 'nouls', 'choice', 'each'].includes(p.evaluate)) failures.push(`${rel}: policy.evaluate must be absent or one of band, nouls, choice, each`);
    if (set.state_key !== undefined && !(typeof set.state_key === 'string' && /^[a-z_]{1,32}$/.test(set.state_key))) failures.push(`${rel}: state_key must match ^[a-z_]{1,32}$`);
    {
      const key = `\`${typeof set.state_key === 'string' ? set.state_key : 'task'}\``;
      for (const [id, q] of Object.entries(qs)) {
        if (typeof q.instructions === 'string' && !q.instructions.includes(key)) failures.push(`${rel}: question '${id}' instructions do not contain ${key}`);
      }
    }
    if (p.evaluate === 'nouls') {
      if (!(Array.isArray(p.order) && p.order.length === 2)) failures.push(`${rel}: a Nouls set needs policy.order of length 2`);
      const noulIds = Object.entries(qs).filter(([, q]) => q.type === 'noul').map(([id]) => id).sort();
      const cw = p.clear_when && typeof p.clear_when === 'object' && !Array.isArray(p.clear_when) ? p.clear_when : null;
      if (!cw) failures.push(`${rel}: a Nouls set needs a policy.clear_when object`);
      else {
        if (Object.keys(cw).sort().join(',') !== noulIds.join(',')) failures.push(`${rel}: policy.clear_when keys {${Object.keys(cw).sort().join(',')}} != Noul ids {${noulIds.join(',')}}`);
        for (const [k, v] of Object.entries(cw)) if (typeof v !== 'boolean') failures.push(`${rel}: policy.clear_when.${k} must be boolean`);
      }
      if (typeof p.noul_threshold !== 'number') failures.push(`${rel}: policy.noul_threshold must be a number`);
      if (typeof p.raise_only !== 'boolean') failures.push(`${rel}: policy.raise_only must be boolean`);
    }
    if (p.evaluate === 'choice') {
      const choices = Object.entries(qs).filter(([, q]) => q.type === 'choice');
      if (choices.length !== 1) failures.push(`${rel}: a Choice set needs exactly one choice question, found ${choices.length}`);
      else {
        const ck = Object.keys(choices[0][1].criteria || {}).sort().join(',');
        const ord = Array.isArray(p.order) ? [...p.order].sort().join(',') : '';
        if (ck !== ord || !Array.isArray(p.order) || new Set(p.order).size !== p.order.length) failures.push(`${rel}: choice '${choices[0][0]}' criteria keys {${ck}} != policy.order as a set {${ord}}`);
      }
      if (typeof p.raise_only !== 'boolean') failures.push(`${rel}: policy.raise_only must be boolean`);
    }
    if (p.evaluate === 'each') {
      // 8e generic (D-022): every question judged on its own
      const noulIds = Object.entries(qs).filter(([, q]) => q.type === 'noul').map(([id]) => id).sort();
      if (noulIds.length) {
        if (typeof p.noul_threshold !== 'number') failures.push(`${rel}: policy.noul_threshold must be a number`);
        const cw = p.clear_when && typeof p.clear_when === 'object' && !Array.isArray(p.clear_when) ? p.clear_when : null;
        if (!cw) failures.push(`${rel}: an each set with Nouls needs a policy.clear_when object`);
        else {
          if (Object.keys(cw).sort().join(',') !== noulIds.join(',')) failures.push(`${rel}: policy.clear_when keys {${Object.keys(cw).sort().join(',')}} != Noul ids {${noulIds.join(',')}}`);
          for (const [k, v] of Object.entries(cw)) if (typeof v !== 'boolean') failures.push(`${rel}: policy.clear_when.${k} must be boolean`);
        }
      } else if (p.clear_when !== undefined) failures.push(`${rel}: an each set without Nouls must not have policy.clear_when`);
      for (const k of ['order', 'raise_only']) if (p[k] !== undefined) failures.push(`${rel}: an each set must not have policy.${k}`);
      if (p.ref !== undefined && !(Array.isArray(p.ref) && p.ref.length && new Set(p.ref).size === p.ref.length && p.ref.every((id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(qs, id)))) failures.push(`${rel}: policy.ref must be a non-empty array of distinct question ids`);
    }
    // 8e generic (D-027): call-time answers are retired (logged with --outcome); only option-pick may proceed
    if (p.outcomes !== undefined) failures.push(`${rel}: policy.outcomes is retired (D-027)`);
    if (p.proceed !== undefined && !D027_SETS[stem]) failures.push(`${rel}: only option-pick may carry policy.proceed (D-027)`);
    // 8e D-027: --public (public, untrusted issue text) is accepted by curate-score only
    if (stem === 'curate-score' ? p.public !== true : p.public !== undefined) failures.push(`${rel}: only curate-score carries policy.public, and it must be true (D-027)`);
    // 8e pre-registration (D-022, D-027): the review criteria are pinned
    if (!REVIEW_CRITERIA[stem] || !deepEqual(set.review, REVIEW_CRITERIA[stem])) failures.push(`${rel}: review criteria differ from the pre-registered D-022/D-027 values (a change needs a new decision entry)`);
    // 8e D-022: the two sets keep their fixed shape
    const want22 = D022_SETS[stem];
    if (want22) {
      if (set.decision !== 'D-022') failures.push(`${rel}: 'decision' must be D-022`);
      if (set.state_key !== want22.state_key) failures.push(`${rel}: state_key '${set.state_key}' != D-022 '${want22.state_key}'`);
      if (p.evaluate !== want22.evaluate) failures.push(`${rel}: policy.evaluate '${p.evaluate}' != D-022 '${want22.evaluate}'`);
      const gotQ = Object.entries(qs).map(([id, q]) => `${id}:${q.type}`).join(',');
      const wantQ = Object.entries(want22.questions).map(([id, t]) => `${id}:${t}`).join(',');
      if (gotQ !== wantQ) failures.push(`${rel}: questions [${gotQ}] != D-022 [${wantQ}]`);
      if (!deepEqual(p.clear_when, want22.clear_when)) failures.push(`${rel}: policy.clear_when ${JSON.stringify(p.clear_when)} != D-022 ${JSON.stringify(want22.clear_when)}`);
      if (!deepEqual(p.ref, want22.ref)) failures.push(`${rel}: policy.ref ${JSON.stringify(p.ref)} != D-022 ${JSON.stringify(want22.ref)}`);
      for (const [id, q] of Object.entries(qs)) {
        if (q.type === 'score' && !(Array.isArray(q.criteria) && q.criteria.length === 3)) failures.push(`${rel}: score '${id}' must have exactly 3 levels (D-022)`);
      }
    }
    // 8e D-021: the two sets keep their fixed shape
    const want21 = D021_SETS[stem];
    if (want21) {
      if (set.decision !== 'D-021') failures.push(`${rel}: 'decision' must be D-021`);
      if (set.state_key !== want21.state_key) failures.push(`${rel}: state_key '${set.state_key}' != D-021 '${want21.state_key}'`);
      if (p.evaluate !== want21.evaluate) failures.push(`${rel}: policy.evaluate '${p.evaluate}' != D-021 '${want21.evaluate}'`);
      if (JSON.stringify(p.order) !== JSON.stringify(want21.order)) failures.push(`${rel}: policy.order ${JSON.stringify(p.order)} != D-021 ${JSON.stringify(want21.order)}`);
      if (p.raise_only !== want21.raise_only) failures.push(`${rel}: policy.raise_only ${p.raise_only} != D-021 ${want21.raise_only}`);
      const gotQ = Object.entries(qs).map(([id, q]) => `${id}:${q.type}`).join(',');
      const wantQ = Object.entries(want21.questions).map(([id, t]) => `${id}:${t}`).join(',');
      if (gotQ !== wantQ) failures.push(`${rel}: questions [${gotQ}] != D-021 [${wantQ}]`);
    }
    // 8e D-027: option-pick keeps its fixed shape, live, with the proceed rule decide.js applies
    const want27 = D027_SETS[stem];
    if (want27) {
      if (set.decision !== 'D-027') failures.push(`${rel}: 'decision' must be D-027`);
      if (set.state_key !== want27.state_key) failures.push(`${rel}: state_key '${set.state_key}' != D-027 '${want27.state_key}'`);
      if (p.evaluate !== want27.evaluate) failures.push(`${rel}: policy.evaluate '${p.evaluate}' != D-027 '${want27.evaluate}'`);
      if (p.mode !== want27.mode) failures.push(`${rel}: policy.mode is '${p.mode}' — option-pick is live (D-027)`);
      const gotQ = Object.entries(qs).map(([id, q]) => `${id}:${q.type}`).join(',');
      const wantQ = Object.entries(want27.questions).map(([id, t]) => `${id}:${t}`).join(',');
      if (gotQ !== wantQ) failures.push(`${rel}: questions [${gotQ}] != D-027 [${wantQ}]`);
      const pickKeys = qs.pick && qs.pick.criteria && typeof qs.pick.criteria === 'object' ? Object.keys(qs.pick.criteria) : [];
      if (JSON.stringify(pickKeys) !== JSON.stringify(want27.pick_keys)) failures.push(`${rel}: pick criteria keys [${pickKeys}] != D-027 [${want27.pick_keys}]`);
      if (!deepEqual(p.clear_when, want27.clear_when)) failures.push(`${rel}: policy.clear_when ${JSON.stringify(p.clear_when)} != D-027 ${JSON.stringify(want27.clear_when)}`);
      if (!deepEqual(p.ref, want27.ref)) failures.push(`${rel}: policy.ref ${JSON.stringify(p.ref)} != D-027 ${JSON.stringify(want27.ref)}`);
      if (!deepEqual(p.proceed, want27.proceed)) failures.push(`${rel}: policy.proceed ${JSON.stringify(p.proceed)} != D-027 ${JSON.stringify(want27.proceed)}`);
      // the code-side backstop (D-027, security reviews; two tiers, round 3; round 4: base forms, inflected by decide.js): words or stems (stem*), the core ones included
      const gw = p.guardrail_words || {};
      const core = { always: ['deploy*', 'publish*', 'production', 'release', 'push', 'send', 'notif*', 'access', 'token', 'credential*', 'secret', 'password*', 'role', 'permission*', 'rotat*', 'spend', 'pay', 'payment*', 'purchas*', 'money', 'email*', 'locked', 'recorded', 'earlier decision*', 'decision record*', 'curl', '|sh', 'rm', 'reset --hard', 'git clean*', 'rewrite history', 'delet*', 'eras*', 'purg*', 'wip*', 'destroy*'],
        destructive: ['remov*', 'drop', 'truncat*', 'overwrit*', 'migrat*', 'merg*'], objects: ['data', 'database*', 'table', 'row', 'record', 'branch*', 'main', 'master', 'origin', 'user', 'customer*', 'server*', 'decision*'] };
      for (const [tier, words] of Object.entries(core)) {
        const l = gw[tier];
        if (!Array.isArray(l) || !l.every((w) => typeof w === 'string' && /^[a-z0-9|](?:[a-z0-9 |-]{0,30}[a-z0-9-])?\*?$/.test(w)) || !words.every((w) => l.includes(w))) failures.push(`${rel}: policy.guardrail_words.${tier} must list lowercase words or stems, ${words.join(', ')} included (D-027)`);
      }
      const AFFECTS = { 'uncommitted local files': 'local', 'committed local files': 'local', 'shared files in this repository': 'shared', 'outside this repository': 'ask' };
      if (!deepEqual(p.affects, AFFECTS)) failures.push(`${rel}: policy.affects must be ${JSON.stringify(AFFECTS)} (D-027, round 3)`);
      if (p.max_summary !== 900) failures.push(`${rel}: policy.max_summary must be 900 (D-027, round 3)`);
      try { // the calibration fixtures are in the guide's shape, within the cap (round 3)
        const { optionText } = require('./decide.js');
        const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'decisions', 'calibration', 'option-pick.fixtures.json'), 'utf8'));
        for (const t of fx.tasks) if (optionText(t, set) === null || t.summary.length > 900) failures.push(`${rel}: calibration fixture ${t.id} is out of the summary shape or over 900 characters`);
      } catch (e) { failures.push(`${rel}: cannot check the calibration fixtures: ${e.message}`); }
    }
    if (stem === 'task-routing') {
      const got = Object.entries(qs).map(([id, q]) => `${id}:${q.type}`).sort().join(',');
      const want = Object.entries(TASK_ROUTING).map(([id, t]) => `${id}:${t}`).sort().join(',');
      if (got !== want) failures.push(`${rel}: questions {${got}} != D-019 task-routing {${want}}`);
      for (const [id, t] of Object.entries(TASK_ROUTING)) {
        if (t === 'score' && qs[id] && !(Array.isArray(qs[id].criteria) && qs[id].criteria.length === 3)) failures.push(`${rel}: score '${id}' must have exactly 3 levels`);
      }
      if (JSON.stringify(p.cutoffs) !== JSON.stringify([3, 7.5])) failures.push(`${rel}: policy.cutoffs must be [3, 7.5] (D-018)`);
      for (const k of ['range_floor', 'band_margin', 'noul_threshold']) {
        if (typeof p[k] !== 'number') failures.push(`${rel}: policy.${k} must be a number`);
      }
    }
  }
  // 8e D-022/D-025/D-027: the top level of decisions/ holds exactly the six sets (task-routing, D-021 ×2, D-022 ×2, D-027 ×1) and the Jev guide
  if (fs.existsSync(decisionsDir)) {
    const topFiles = fs.readdirSync(decisionsDir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name).sort();
    const wantFiles = [...['task-routing', ...Object.keys(D021_SETS), ...Object.keys(D022_SETS), ...Object.keys(D027_SETS)].map((s) => `${s}.json`), 'jev.md'].sort();
    const why = (f) => (f.endsWith('.md') ? 'D-025' : D027_SETS[f.replace(/\.json$/, '')] ? 'D-027' : 'D-022');
    for (const f of wantFiles) if (!topFiles.includes(f)) failures.push(`decisions/${f}: missing (${why(f)})`);
    for (const f of topFiles) if (!wantFiles.includes(f)) failures.push(`decisions/${f}: unexpected file at the top level of decisions/ (only ${wantFiles.join(', ')})`);
  }
  // 8f consumers + scope fence (16b extends DECIDE_CONSUMERS)
  // The one prescribed locate command (W1): realpath-based, rejects any in-tree config/home copy.
  // All eight consumers must carry it verbatim; empty output is the keyless-equivalent path.
  // Everything else about a consult lives once, in the Jev guide (D-025): consumers keep the
  // preamble and one-line pointers ("the Jev guide's `## <heading>`").
  const LOCATE = 'node -e \'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}\'';
  const GUIDE = 'decisions/jev.md';
  const GUIDE_POINTER = 'replaced by `decisions/jev.md`';
  const RULES_POINTER = "the Jev guide's `## Rules for every call`";
  const SET_CALLS = ['task-routing --in', 'clarity-gate --in', 'verify-escalation --in', 'option-pick --in', 'option-pick --outcome', 'option-pick --pending', 'handoff-triage --in', 'curate-score --in'];
  const H_CLARITY = 'Clarity consult (D-021)';
  const H_ROUTING = 'First pass: task routing (D-019)';
  const H_ESCALATION = 'Escalation consult (D-021)';
  const H_DECISIONS = 'Decisions (D-027)';
  const H_HANDOFF = 'Handoff triage (D-022)';
  const H_RUBRIC = 'Rubric consult (D-022)';
  // the guide sections each consumer points to (`## <heading>` must appear in the consumer and in the guide)
  const GUIDE_POINTERS = {
    'skills/soch-cycle/SKILL.md': [H_CLARITY, H_ROUTING, H_ESCALATION, H_DECISIONS],
    'skills/soch-fleet/SKILL.md': [H_CLARITY, H_ROUTING, H_ESCALATION, H_DECISIONS],
    'skills/soch-debug/SKILL.md': [H_DECISIONS],
    'agents/soch-orchestrator.md': [H_ROUTING, H_ESCALATION, H_DECISIONS],
    'skills/soch-progress/SKILL.md': [H_HANDOFF, H_DECISIONS], // round 2: it lists the pending decisions (VW-3)
    'skills/soch-close/SKILL.md': [H_HANDOFF, H_DECISIONS],
    'skills/soch-curate/SKILL.md': [H_RUBRIC],
    'skills/soch-forge/SKILL.md': [H_DECISIONS],
  };
  const NEEDLES = {
    'skills/soch-cycle/SKILL.md': ['Jev first pass (D-019)', 'Jev clarity consult (D-021)', 'Jev escalation consult (D-021)', '<printed path>" --status', 'right above the context gauge line',
      'Empty output → no global copy', 'the global copy is the only copy ever run', 'only if this invocation reaches step 2',
      "two bounces on the same phase → checkpoint the user directly (Jev on: the Jev guide's `## Decisions (D-027)` first)", "with both reports (Jev on: the Jev guide's `## Decisions (D-027)` first)"],
    'skills/soch-fleet/SKILL.md': ['<printed path>" --status', 'right above the context gauge line', 'Empty output → no global copy', 'the global copy is the only copy ever run',
      "two consecutive FAILs on one blocker: the Jev guide's `## Decisions (D-027)` first"],
    'skills/soch-debug/SKILL.md': ['Jev decision layer (D-019, D-027)', KEYLESS_QUIET, "run the Jev guide's `## Decisions (D-027)` before the round (one item per question, one call), and ask only the questions it does not settle"],
    'agents/soch-orchestrator.md': ['Jev first pass (D-019)', 'exists only for the Jev input files', KEYLESS_QUIET],
    'skills/soch-progress/SKILL.md': ['Jev decision layer (D-019, D-022)', 'Jev handoff triage (D-022)', KEYLESS_QUIET],
    'skills/soch-close/SKILL.md': ['Jev decision layer (D-019, D-022, D-027)', 'Jev handoff triage (D-022)', KEYLESS_QUIET, "a diff still needs the user's OK"],
    'skills/soch-curate/SKILL.md': ['Jev decision layer (D-019, D-022)', 'Jev rubric consult (D-022)', KEYLESS_QUIET],
    'skills/soch-forge/SKILL.md': ['Jev decision layer (D-019, D-027)', KEYLESS_QUIET],
  };
  const consumerText = {};
  for (const rel of DECIDE_CONSUMERS) consumerText[rel] = read019(rel);
  for (const rel of DECIDE_CONSUMERS) {
    const text = consumerText[rel];
    if (text === null) continue;
    const pointers = (GUIDE_POINTERS[rel] || []).map((h) => `\`## ${h}\``);
    for (const needle of [...(NEEDLES[rel] || []), GUIDE_POINTER, RULES_POINTER, ...pointers]) {
      if (!text.includes(needle)) failures.push(`${rel}: missing '${needle}'`);
    }
  }
  {
    const orchRel = 'agents/soch-orchestrator.md';
    if (consumerText[orchRel] !== null) {
      const fm = frontmatter(path.join(ROOT, orchRel)) || {};
      const tools = String(fm.tools || '').split(',').map((t) => t.trim()).filter(Boolean);
      if (!tools.includes('Write')) failures.push(`${orchRel}: frontmatter tools lack 'Write' (D-021: Jev input files)`);
      if (tools.includes('Edit')) failures.push(`${orchRel}: frontmatter tools include 'Edit' (D-021: Write only, for Jev input files)`);
    }
  }
  // citations: D-021 in cycle, fleet and the orchestrator; D-022 in progress, close and curate; D-027 in its six consumers
  for (const [list, d] of [[D021_CONSUMERS, 'D-021'], [D027_CONSUMERS, 'D-027']]) {
    for (const rel of list) {
      const text = consumerText[rel];
      if (text !== null && !text.includes(d)) failures.push(`${rel}: does not cite ${d}`);
    }
  }
  for (const rel of [...HANDOFF_CONSUMERS, CURATE_CONSUMER]) {
    const text = consumerText[rel];
    if (text !== null && !text.includes('D-022')) failures.push(`${rel}: does not cite D-022`);
  }
  // the Jev guide (D-025): the one copy of every consult, read only after --status says Jev is on
  const guide = read019(GUIDE);
  if (guide !== null) {
    for (const needle of ['## Rules for every call', 'with the Write tool', 'never reach the shell', 'cycles inside /soch-fleet never do', ...SET_CALLS,
      RAISE_GATE, RAISE_LADDER, FENCE_HANDOFF, "logged next to Jev's reading and never sent", "Never state the row's declared type", FENCE_CURATE, 'never posted', 'D-019', 'D-021', 'D-022',
      "Outside `## Decisions (D-027)`, Jev can only add caution", 'Jev ranks, the user approves', 'D-027']) {
      if (!guide.includes(needle)) failures.push(`${GUIDE}: missing '${needle}'`);
    }
    // pointer headings resolve both ways (line-anchored)
    const guideHeadings = guide.split('\n').filter((l) => l.startsWith('## ')).map((l) => l.slice(3).trimEnd());
    const pointed = new Set(Object.values(GUIDE_POINTERS).flat());
    for (const h of pointed) if (!guideHeadings.includes(h)) failures.push(`${GUIDE}: lacks the section '## ${h}' that a consumer points to`);
    for (const h of guideHeadings) if (h !== 'Rules for every call' && !pointed.has(h)) failures.push(`${GUIDE}: section '## ${h}' is not pointed to by any consumer`);
    // LOCATE lives only in the consumers: it decides whether the guide is read at all
    if (guide.includes('realpathSync')) failures.push(`${GUIDE}: carries the locate one-liner (it lives only in the consumers, D-025)`);
    if (/<<-?\s*['"]?\w+/.test(guide)) failures.push(`${GUIDE}: prescribes a shell heredoc (D-019: pass the JSON via --in <file>)`);
    if (/\.claude[\\/]soch-decide/.test(guide)) failures.push(`${GUIDE}: references a project '.claude/soch-decide' run path (D-019: global copy only)`);
    // the D-027 decisions block: exactly one ordered pair, guardrail before the call
    const block = (start, end, label) => {
      const starts = guide.split(start).length - 1;
      const ends = guide.split(end).length - 1;
      if (starts !== 1) failures.push(`${GUIDE}: expected exactly one '${start}', found ${starts}`);
      if (ends !== 1) failures.push(`${GUIDE}: expected exactly one '${end}', found ${ends}`);
      if (starts !== 1 || ends !== 1) return null;
      const a = guide.indexOf(start);
      const b = guide.indexOf(end);
      if (b < a) { failures.push(`${GUIDE}: ${label} end marker precedes the start marker`); return null; }
      return guide.slice(a, b + end.length);
    };
    const db = block(DECISIONS_START, DECISIONS_END, 'D-027 decisions');
    if (db !== null) {
      for (const needle of ['`decision` checkpoints only', '`human-verify` and `human-action` checkpoints are never triaged', 'Guardrail first, before any call', 'never send this decision to decide.js',
        'Only `"action": "proceed"` proceeds', '"autonomy": false', 'Decided without asking (Jev, D-027)', 'Decidido sin preguntar (Jev, D-027)', 'option-pick --in', 'option-pick --outcome --in',
        // the security review (D-027): every guardrail category, the records with the request id, the env switch, the log rule, the backstop, later reversals
        'would push, publish, deploy, delete data, or send a message outside this session', 'touches security, credentials or access', 'changes a locked decision', 'spends money not already approved',
        '`D1 → proceed (jev <pick>, margin <margin>) <request_id>`', 'to reverse, say so (<request_id>)', 'para revertir, dilo (<request_id>)', '`SOCH_AUTONOMY=off`', 'cannot append → `ask`',
        'policy.guardrail_words', 'permission settings', 'option-pick --pending', 'in any later session', 'that rate is a lower bound', 'sum_tolerance',
        // round 2: a Jev proceed settles a two-FAIL or two-bounce stop at most once (VW-6)
        'settles a two-FAIL or two-bounce stop once per task or phase, and the next such stop goes to the user',
        // round 3: the backstop reads Fork and the options; Affects is one fixed value; one rewrite; the switches as enforced
        'reads `Fork` and the options, never `Undo` or `Owner`', 'a hazard put in other words passes it', 'Name every action in `Fork` or the options',
        'exactly one of uncommitted local files, committed local files, shared files in this repository, outside this repository', '`outside this repository` always asks',
        'within 900 characters', 'rewrite that summary once and run again, and only then ask', 'a profile below the working directory is never read',
        'with links and junctions resolved', 'which no environment variable moves', 'a hard link',
        // round 4: autonomy is opt-in in 1.0; the recommendation line
        'Only the project\'s own `"autonomy": true` turns autonomy on', '`autonomy-not-enabled`', 'Jev recommends <option> (margin <margin>)', 'above the target of any link']) {
        if (!db.includes(needle)) failures.push(`${GUIDE}: D-027 decisions block missing '${needle}'`);
      }
      const g = db.indexOf('Guardrail first, before any call');
      const c = db.indexOf('option-pick --in');
      if (g >= 0 && c >= 0 && !(g < c)) failures.push(`${GUIDE}: D-027 decisions block runs 'option-pick --in' before 'Guardrail first, before any call' (guardrail must come first)`);
    }
    // the D-022 handoff-triage block: exactly one ordered pair, with its fence
    const hb = block(HANDOFF_START, HANDOFF_END, 'D-022 handoff-triage');
    if (hb !== null) {
      for (const needle of ['handoff-triage --in', FENCE_HANDOFF, "logged next to Jev's reading and never sent", "Never state the row's declared type"]) {
        if (!hb.includes(needle)) failures.push(`${GUIDE}: D-022 handoff-triage block missing '${needle}'`);
      }
    }
  }
  // D-022 scope OUT: no Jev in the child CLAUDE.md ritual
  {
    const kickRel = 'skills/soch-kickoff/templates/child-ritual.md';
    const kick = read019(kickRel);
    if (kick !== null) {
      const a = kick.indexOf(RITUAL_START);
      const b = kick.indexOf(RITUAL_END);
      if (a >= 0 && b > a && kick.slice(a, b).includes('Jev')) failures.push(`${kickRel}: the D-020 ritual block mentions Jev (D-022 scope OUT)`);
    }
  }
  for (const rel of DECIDE_CONSUMERS) {
    const text = consumerText[rel];
    if (text !== null && !text.includes('D-019')) failures.push(`${rel}: does not cite D-019`);
    if (text !== null && !(LOCATE.includes('realpathSync') && text.includes(LOCATE))) failures.push(`${rel}: lacks the verbatim realpathSync locate one-liner (D-019 distribution fence)`);
    // summaries go through a Write-tool file, never the shell (a summary line `EOF` ends a heredoc)
    if (text !== null && /<<-?\s*['"]?\w+/.test(text)) failures.push(`${rel}: prescribes a shell heredoc (D-019: pass the JSON via --in <file>)`);
    // only the global copy is ever run: a project copy would be repo code running with the key in env
    if (text !== null && /\.claude[\\/]soch-decide/.test(text)) failures.push(`${rel}: references a project '.claude/soch-decide' run path (D-019: global copy only)`);
  }
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const file of [...walk(agentsDir), ...walk(skillsDir)]) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (DECIDE_CONSUMERS.includes(rel)) continue;
    if (fs.readFileSync(file, 'utf8').includes('decide.js')) failures.push(`${rel}: mentions decide.js outside the D-019 consumers (scope fence)`);
  }
  // D-027 fence: --public is for the steward workflow only; no agent, skill or the guide names it
  for (const file of [...walk(agentsDir), ...walk(skillsDir), path.join(ROOT, GUIDE)]) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes('--public')) failures.push(`${rel}: mentions --public, which only the steward workflow uses (D-027)`);
  }
  // single copy (D-025): no agent or skill carries consult text that lives in the guide
  for (const file of [...walk(agentsDir), ...walk(skillsDir)]) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    const text = fs.readFileSync(file, 'utf8');
    const hit = [DECISIONS_START, DECISIONS_END, HANDOFF_START, HANDOFF_END, ...SET_CALLS].find((n) => text.includes(n));
    if (hit) failures.push(`${rel}: carries Jev consult text that lives only in ${GUIDE} (D-025): '${hit}'`);
  }
  // 8g distribution
  const installer = read019('bin/install.js');
  if (installer !== null && !installer.includes('soch-decide')) failures.push("bin/install.js: does not ship 'soch-decide' (D-019)");
  for (const entry of [DECIDE, 'decisions']) {
    if (!(pkg.files || []).includes(entry)) failures.push(`package.json: 'files' lacks '${entry}' (D-019)`);
  }
  // 8h decision log
  const logRel = 'docs/decision-log.jsonl';
  if (fs.existsSync(path.join(ROOT, logRel))) {
    fs.readFileSync(path.join(ROOT, logRel), 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      let o;
      try { o = JSON.parse(line); } catch { failures.push(`${logRel}: line ${i + 1} does not parse`); return; }
      const missing = ['ts', 'set', 'mode', 'model_requested', 'status'].filter((k) => !(k in o));
      if (missing.length) failures.push(`${logRel}: line ${i + 1} lacks ${missing.join(', ')}`);
      if (o.http_status === 200 && (o.model == null || o.request_id == null || o.usage == null)) failures.push(`${logRel}: line ${i + 1} is HTTP 200 but lacks model/request_id/usage`);
      if ('origin' in o && !['consult', 'calibration', 'outcome'].includes(o.origin)) failures.push(`${logRel}: line ${i + 1} has origin '${o.origin}' (D-022, D-027: consult, calibration or outcome)`);
    });
  }
  // 8j scope — Jev is a development-workflow tool, never part of the apps built with soch (the maintainer, 2026-09-30)
  if (decisions !== null) {
    const d019 = (decisions.split(/^## /m).find((sec) => sec.startsWith('D-019')) || '');
    for (const needle of ['development-workflow tool', 'never a component of']) {
      if (!d019.includes(needle)) failures.push(`docs/decisions.md: D-019 lacks the scope statement ('${needle}')`);
    }
  }
  const readme = read019('README.md');
  if (readme !== null) {
    for (const needle of ['development-workflow tool', 'herramienta del flujo de desarrollo']) {
      if (!readme.includes(needle)) failures.push(`README.md: lacks the Jev scope statement ('${needle}')`);
    }
  }
  // 8i behavior — the loopback mock-server suite, including the no-key path (TC-1)
  if (decideTest !== null) {
    const r = spawnSync(process.execPath, [DECIDE_TEST], { cwd: ROOT, encoding: 'utf8', timeout: SUITE_MS });
    if (timedOut(r)) failures.push(`${DECIDE_TEST}: timed out after ${SUITE_MS / 1000} s`);
    else if (r.status !== 0) {
      const lines = (t) => String(t || '').split(/\r?\n/).filter((l) => l.trim());
      // the suite's status line starts with 'decide.test.js:' (a FAIL may embed a child's multi-line stderr)
      const all = [...lines(r.stdout), ...lines(r.stderr)];
      const status = all.filter((l) => l.startsWith('decide.test.js:'));
      const out = status.length ? status : all;
      failures.push(`${DECIDE_TEST}: ${out.length ? out[out.length - 1] : (r.error ? r.error.message : `exit ${r.status}`)}`);
    }
  }
}

// 9: D-023 — public core + local layer
{
  const need = (rel, needles) => {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) { failures.push(`${rel}: missing (D-023)`); return; }
    const text = fs.readFileSync(p, 'utf8');
    for (const n of needles) if (!text.includes(n)) failures.push(`${rel}: missing '${n}' (D-023)`);
  };
  need('skills/soch-forge/SKILL.md', ['.soch/skills.local/', '.soch/agents.local/', '.soch/profile.json', '--local']);
  need('skills/soch-harvest/SKILL.md', ['Redaction — mandatory', 'redact.js', 'File nothing until it prints `redact: clean`', '.soch/redact.txt']);
  need('skills/soch-harvest/redact.js', ['.soch', 'redact: clean']);
  need('skills/soch-cycle/SKILL.md', ['Project profile (D-023)', 'routing.bands.<band>.<executor|verifier>']);
  need('agents/soch-orchestrator.md', ['Project profile (D-023)', 'routing.bands.<band>.<executor|verifier>']);
  need('skills/soch-fleet/SKILL.md', ['`routing.bands`']);
  need('skills/soch-debug/SKILL.md', ['`routing.bands`']);
  need('bin/install.js', ['.soch', '--local']);
  for (const suite of ['scripts/install.test.js', 'scripts/redact.test.js', 'evals/run.test.js']) {
    const t = spawnSync(process.execPath, [suite], { cwd: ROOT, encoding: 'utf8', timeout: SUITE_MS });
    if (timedOut(t)) failures.push(`${suite}: timed out after ${SUITE_MS / 1000} s`);
    else if (t.status !== 0) failures.push(`${suite}: ${String(t.stdout || '').trim().split(/\r?\n/).pop() || `exit ${t.status}`}`);
  }
}

// 10: D-024 — steward, constitution, budgets
{
  const read = (rel) => { const p = path.join(ROOT, rel); if (!fs.existsSync(p)) { failures.push(`${rel}: missing (D-024)`); return null; } return fs.readFileSync(p, 'utf8'); };
  const steward = read('.claude/agents/soch-steward.md');
  if (steward !== null) {
    for (const n of ['docs/constitution.md', 'needs-maintainer', 'never merge by hand', 'no shell', '.steward/in/candidates.json', '.steward/out/report.json']) {
      if (!steward.includes(n)) failures.push(`.claude/agents/soch-steward.md: missing '${n}'`);
    }
    const tools = (steward.match(/^tools:(.*)$/m) || [])[1] || '';
    if (/Bash|Task|Agent/.test(tools)) failures.push('.claude/agents/soch-steward.md: the steward must have no shell and no subagents (D-024)');
  }
  if (fs.existsSync(path.join(ROOT, 'agents', 'soch-steward.md'))) failures.push('agents/soch-steward.md: the steward is repo tooling, not part of the shipped roster (D-024)');
  for (const rel of ['CURATION_LOG.md', 'scripts/budget.js', 'scripts/steward-publish.js', 'scripts/routing.json', '.github/workflows/gates.yml', '.github/workflows/release.yml']) read(rel);
  const wf = read('.github/workflows/steward.yml');
  if (wf !== null) {
    if (!/^permissions: \{\}$/m.test(wf)) failures.push('.github/workflows/steward.yml: top-level permissions must be {} (each job declares its own)');
    if (/Bash\(|bypassPermissions|claude-code-action/.test(wf)) failures.push('.github/workflows/steward.yml: the model job must have no shell and no GitHub token (D-024)');
    // D-027: the community pre-score — a read-only job with no model is the only holder of the Jev key, uploads
    // numbers only, and the model job downloads only its own artifacts, by name.
    const W = '.github/workflows/steward.yml'; const jobs = {}; let cur = null;
    const jobsAt = wf.search(/^jobs:\s*$/m);
    for (const line of (jobsAt < 0 ? '' : wf.slice(jobsAt)).split(/\r?\n/).slice(1)) {
      const m = /^ {2}([a-z][a-z0-9-]*):\s*$/.exec(line);
      if (m) { cur = m[1]; jobs[cur] = ''; } else if (cur) jobs[cur] += `${line}\n`;
    }
    const pre = jobs.prescore;
    if (!pre) failures.push(`${W}: no prescore job (D-027)`);
    else {
      for (const n of ['environment: jev', 'scripts/steward-prescore.js']) if (!pre.includes(n)) failures.push(`${W}: the prescore job lacks '${n}' (D-027)`);
      const perms = (/^ {4}permissions:[ \t]*\n((?: {6}\S.*\n)*)/m.exec(pre) || [])[1];
      if (!perms || perms.trim().split('\n').map((l) => l.trim()).sort().join('; ') !== 'contents: read; issues: read') failures.push(`${W}: the prescore job's permissions must be exactly contents: read and issues: read (D-027)`);
      for (const n of ['write', 'CLAUDE_CODE_OAUTH_TOKEN', 'claude -p', '@anthropic-ai/claude-code']) if (pre.includes(n)) failures.push(`${W}: the prescore job must not contain '${n}' (D-027)`);
      const paths = [...pre.matchAll(/^\s+path:\s*(.*?)\s*$/gm)].map((m) => m[1]);
      if (!paths.length || !paths.every((p) => p.endsWith('prescore/prescore.json'))) failures.push(`${W}: the prescore job may upload only prescore/prescore.json (D-027)`);
      const keyStep = pre.split(/^ {6}- /m).filter((s) => s.includes('TYPESAFE_API_KEY'));
      if (keyStep.length !== 1 || !keyStep[0].includes('scripts/steward-prescore.js') || keyStep[0].includes('GH_TOKEN')) failures.push(`${W}: TYPESAFE_API_KEY belongs to the scoring step alone, without GH_TOKEN (D-027)`);
    }
    // round 2 (AW7/VW-8): an external issue is scored until Jev really answered it (no jev:* label yet), and the
    // model job runs only when it has work
    if (!(jobs.collect || '').includes('any(startswith("jev:"))') || !(pre || '').includes('--numbers "$UNSCORED"')) failures.push(`${W}: collect must pre-score the external candidates that have no jev:* label, and prescore must take that list (UNSCORED)`);
    if (!(jobs.think || '').includes("needs.collect.outputs.think == 'yes'")) failures.push(`${W}: the think job must run only when collect says the model has work (think == 'yes')`);
    const SECRET = 'TYPESAFE_API_KEY: ${{ secrets.TYPESAFE_API_KEY }}';
    if (wf.split(SECRET).length !== 2 || wf.split('secrets.TYPESAFE_API_KEY').length !== 2 || !(pre || '').includes(SECRET)) failures.push(`${W}: '${SECRET}' must occur exactly once, in the prescore job (D-027)`);
    for (const [job, text] of Object.entries(jobs)) if (job !== 'prescore' && text.includes('TYPESAFE_API_KEY')) failures.push(`${W}: the ${job} job must not see TYPESAFE_API_KEY (D-027)`);
    const think = jobs.think || '';
    const downloads = (think.match(/download-artifact@/g) || []).length;
    const named = (think.match(/^\s+name: steward-(in|sweep)\s*$/gm) || []).length;
    if (!downloads || downloads !== named || think.includes('steward-prescore')) failures.push(`${W}: the think job must download only steward-in and steward-sweep, each by name (D-027)`);
    if (/^\s*path:.*decision-log/m.test(wf)) failures.push(`${W}: no job may upload a decision log (D-027)`);
  }
  const prescoreJs = read('scripts/steward-prescore.js');
  if (prescoreJs !== null && !(prescoreJs.includes('--public') && prescoreJs.includes('curate-score'))) failures.push('scripts/steward-prescore.js: must run decide.js curate-score --public (D-027)');
  for (const rel of fs.readdirSync(path.join(ROOT, '.github', 'workflows'))) {
    const text = fs.readFileSync(path.join(ROOT, '.github', 'workflows', rel), 'utf8');
    for (const m of text.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) if (!/@[0-9a-f]{40}$/.test(m[1])) failures.push(`.github/workflows/${rel}: '${m[1]}' is not pinned to a commit`);
    if (/pull_request_target/.test(text)) failures.push(`.github/workflows/${rel}: pull_request_target is not allowed`);
  }
  const budgets = read('scripts/budgets.json');
  if (budgets !== null) {
    try {
      const b = JSON.parse(budgets);
      for (const k of ['max_agents', 'max_skills', 'agent_max_lines', 'agent_max_bytes', 'skill_max_lines', 'skill_max_bytes', 'shipped_text_max_bytes', 'shipped_code_max_bytes']) if (!Number.isFinite(b.core && b.core[k])) failures.push(`scripts/budgets.json: core.${k} must be a number`);
      for (const k of ['max_diff_lines', 'max_files']) if (!Number.isFinite(b.steward && b.steward[k])) failures.push(`scripts/budgets.json: steward.${k} must be a number`);
    } catch (e) { failures.push(`scripts/budgets.json: ${e.message}`); }
  }
  // the exception queue: everything is the maintainer's, except exactly the auto-merge allowlist
  const owners = read('.github/CODEOWNERS');
  if (owners !== null) {
    const rules = owners.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/));
    if (!rules.length || rules[0][0] !== '*' || rules[0].length < 2) failures.push(".github/CODEOWNERS: the first rule must give '*' to the maintainer");
    const free = rules.filter((r) => r.length === 1).map((r) => r[0]).sort().join(' ');
    const expected = ['/CURATION_LOG.md', '/evals/models.json'].sort().join(' ');
    if (free !== expected) failures.push('.github/CODEOWNERS: the ownerless (auto-merge) paths differ from the allowlist pinned in verify.js');
    if (rules.some((r) => r.length === 1 && !/^\/(CURATION_LOG\.md|evals\/models\.json)$/.test(r[0]))) failures.push('.github/CODEOWNERS: only the curation log and the models list may be ownerless (D-024)');
  }
}

if (failures.length) {
  console.error(`FAIL — ${failures.length} finding(s):`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('PASS — agents, skills, bilingual docs, manifests, D-018/D-026 routing and band text, retired names, D-020 portfolio wiring, the D-019/D-021/D-022/D-027 decision layer, the D-023 local layer, and the D-024 steward wiring all conform.');
