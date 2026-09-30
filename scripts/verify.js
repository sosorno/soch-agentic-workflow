#!/usr/bin/env node
/**
 * Structural verification for soch-agentic-workflow.
 * Checks the conventions that CLAUDE.md and docs/language.md declare:
 *  1. Every agent has frontmatter with name, description, tools, model (valid tier).
 *  2. Every agent/skill description carries BOTH English and Spanish trigger phrases.
 *  3. Every bilingual doc has both "## English" and "## Español" sections.
 *  4. Plugin manifests parse and versions match package.json.
 *  5. Routing (D-018): the agents/soch-*.md roster equals the ROUTING keys exactly, and
 *     every agent's model/effort matches its ROUTING entry (effort required for all).
 *  6. Variant body sync (S-003): each SYNC_FAMILIES member's body equals the first member's.
 *  7. D-020 portfolio + cross-project handoff wiring: templates exist, citations carry D-020,
 *     progress/close wiring strings present, and the ritual block is identical in kickoff and migrate.
 *  8. D-019 decision layer: decide.js pins MODEL (cited in decisions.md), is zero-dependency,
 *     reads the key once and carries the no-key REMINDER verbatim; decisions/*.json sets are
 *     well-formed; consumers cite D-019 and the scope fence holds; the installer and package
 *     ship the layer; docs/decision-log.jsonl lines are well-formed; decide.test.js passes.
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

// D-018 — the single executable copy of the routing table
const ROUTING = {
  'soch-executor-lite': ['sonnet', 'medium'],
  'soch-executor': ['opus', 'medium'],
  'soch-executor-deep': ['opus', 'high'],
  'soch-code-verifier-lite': ['sonnet', 'medium'],
  'soch-code-verifier': ['sonnet', 'high'],
  'soch-code-verifier-deep': ['fable', 'high'],
  'soch-orchestrator': ['opus', 'high'],
  'soch-planner': ['opus', 'high'],
  'soch-debugger': ['fable', 'high'],
  'soch-security-auditor': ['fable', 'high'],
  'soch-architect': ['fable', 'high'],
  'soch-researcher': ['opus', 'medium'],
  'soch-ui-researcher': ['opus', 'high'],
  'soch-scribe': ['sonnet', 'low'],
  'soch-mapper': ['haiku', 'low'],
};
// S-003 — variant families whose bodies (everything below the frontmatter and the
// one-line reason comment) must stay identical to the first member.
const SYNC_FAMILIES = [
  ['soch-executor', 'soch-executor-lite', 'soch-executor-deep'],
  ['soch-code-verifier', 'soch-code-verifier-lite', 'soch-code-verifier-deep'],
];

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
const REMINDER = 'Jev decision layer off: TYPESAFE_API_KEY is not set, so the session scored tasks as before (D-019). / Capa de decisión Jev apagada: TYPESAFE_API_KEY no está definida, así que la sesión puntuó las tareas como siempre (D-019).';
const DECIDE_CONSUMERS = ['skills/soch-cycle/SKILL.md', 'skills/soch-fleet/SKILL.md'];
const TASK_ROUTING = { steps: 'score', ambiguity: 'score', blast_radius: 'score', retry_cost: 'score', security: 'noul', debug: 'noul' };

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

// Body = text after the closing frontmatter '---', first <!-- … --> comment removed,
// CRLF→LF, trailing whitespace trimmed (per line and at the end).
function body(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n[\s\S]*?\n---\n?/);
  const rest = m ? text.slice(m[0].length) : text;
  return rest
    .replace(/<!--[\s\S]*?-->/, '')
    .split('\n').map((l) => l.trimEnd()).join('\n')
    .replace(/^\n+/, '')
    .trimEnd();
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

// 3: bilingual docs (learnings/decisions are language-of-entry per convention, so exempt)
const bilingualFiles = [
  'README.md', 'CLAUDE.md',
  'docs/planning.md', 'docs/roadmap.md', 'docs/language.md',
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

// 5: routing (D-018) — roster exactness + model/effort per agent (effort required)
const agentFiles = fs.readdirSync(agentsDir).filter((f) => /^soch-.*\.md$/.test(f));
for (const f of agentFiles) {
  const expected = ROUTING[f.replace(/\.md$/, '')];
  if (!expected) { failures.push(`agents/${f}: not in the D-018 ROUTING table`); continue; }
  const fm = frontmatter(path.join(agentsDir, f));
  if (!fm) continue; // already reported by check 1
  if (!fm.effort) failures.push(`agents/${f}: missing frontmatter field 'effort' (required by D-018)`);
  const got = `${fm.model || '(none)'}/${fm.effort || '(none)'}`;
  const want = expected.join('/');
  if (got !== want) failures.push(`agents/${f}: model/effort ${got} != D-018 ${want}`);
}
for (const name of Object.keys(ROUTING)) {
  if (!agentFiles.includes(`${name}.md`)) failures.push(`agents/${name}.md: in the D-018 ROUTING table but the file is missing`);
}

// 6: variant body sync (S-003) — every member's body must equal the first member's
for (const [first, ...rest] of SYNC_FAMILIES) {
  const firstFile = path.join(agentsDir, `${first}.md`);
  if (!fs.existsSync(firstFile)) continue; // already reported by check 5
  const ref = body(firstFile).split('\n');
  for (const member of rest) {
    const memberFile = path.join(agentsDir, `${member}.md`);
    if (!fs.existsSync(memberFile)) continue; // already reported by check 5
    const lines = body(memberFile).split('\n');
    const n = Math.max(ref.length, lines.length);
    for (let i = 0; i < n; i++) {
      if (ref[i] !== lines[i]) {
        failures.push(`agents/${member}.md: body differs from agents/${first}.md at body line ${i + 1}`);
        break;
      }
    }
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
  const blocks = {};
  for (const rel of ['skills/soch-kickoff/SKILL.md', 'skills/soch-migrate/SKILL.md']) {
    const text = read020(rel);
    if (text === null) continue;
    const starts = text.split(RITUAL_START).length - 1;
    const ends = text.split(RITUAL_END).length - 1;
    if (starts !== 1) failures.push(`${rel}: expected exactly one '${RITUAL_START}', found ${starts}`);
    if (ends !== 1) failures.push(`${rel}: expected exactly one '${RITUAL_END}', found ${ends}`);
    if (starts === 1 && ends === 1) {
      const a = text.indexOf(RITUAL_START);
      const b = text.indexOf(RITUAL_END);
      if (b < a) { failures.push(`${rel}: D-020 ritual end marker precedes the start marker`); continue; }
      blocks[rel] = text.slice(a, b + RITUAL_END.length).split('\n').map((l) => l.trimEnd());
    }
  }
  const k = blocks['skills/soch-kickoff/SKILL.md'];
  const m = blocks['skills/soch-migrate/SKILL.md'];
  if (k && m) {
    const n = Math.max(k.length, m.length);
    for (let i = 0; i < n; i++) {
      if (k[i] !== m[i]) {
        failures.push(`skills/soch-migrate/SKILL.md: D-020 ritual block differs from skills/soch-kickoff/SKILL.md at block line ${i + 1}`);
        break;
      }
    }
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
  // 8f consumers + scope fence (16b extends DECIDE_CONSUMERS)
  // The one prescribed locate command (W1): realpath-based, rejects any in-tree config/home copy.
  // Both consumers must carry it verbatim; empty output is the keyless-equivalent path.
  const LOCATE = 'node -e \'const f=require(`fs`),p=require(`path`),o=require(`os`),w=process.platform===`win32`;const k=(x)=>{try{const r=p.resolve(f.realpathSync.native(x));return w?r.toLowerCase():r}catch{return null}};const T=[k(process.cwd())];try{T.push(k(require(`child_process`).execFileSync(`git`,[`rev-parse`,`--show-toplevel`],{stdio:[`ignore`,`pipe`,`ignore`]}).toString().trim()))}catch{}const R=T.filter(Boolean),inT=(x)=>R.some((r)=>x===r||x.startsWith(r.endsWith(p.sep)?r:r+p.sep));for(const d of [process.env.CLAUDE_CONFIG_DIR,p.join(o.homedir(),`.claude`)]){if(!d)continue;const r=k(d);if(r&&inT(r))continue;const s=p.join(d,`soch-decide`,`scripts`,`decide.js`),t=k(s);if(t&&!inT(t))console.log(f.realpathSync.native(s));break}\'';
  const cycle = read019(DECIDE_CONSUMERS[0]);
  if (cycle !== null) {
    for (const needle of ['Jev first pass (D-019)', '<printed path>" --status', 'right above the context gauge line', 'task-routing --in', 'with the Write tool', 'Empty output → no global copy', 'the global copy is the only copy ever run']) {
      if (!cycle.includes(needle)) failures.push(`${DECIDE_CONSUMERS[0]}: missing '${needle}'`);
    }
  }
  const fleet = read019(DECIDE_CONSUMERS[1]);
  if (fleet !== null) {
    for (const needle of ['Jev first pass (D-019)', 'only the global copy is ever run', 'Empty output → the silent keyless-equivalent path']) {
      if (!fleet.includes(needle)) failures.push(`${DECIDE_CONSUMERS[1]}: missing '${needle}'`);
    }
  }
  for (const [rel, text] of [[DECIDE_CONSUMERS[0], cycle], [DECIDE_CONSUMERS[1], fleet]]) {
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
    const r = spawnSync(process.execPath, [DECIDE_TEST], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
    if (r.status !== 0) {
      const lines = (t) => String(t || '').split(/\r?\n/).filter((l) => l.trim());
      // the suite's status line starts with 'decide.test.js:' (a FAIL may embed a child's multi-line stderr)
      const all = [...lines(r.stdout), ...lines(r.stderr)];
      const status = all.filter((l) => l.startsWith('decide.test.js:'));
      const out = status.length ? status : all;
      failures.push(`${DECIDE_TEST}: ${out.length ? out[out.length - 1] : (r.error ? r.error.message : `exit ${r.status}`)}`);
    }
  }
}

if (failures.length) {
  console.error(`FAIL — ${failures.length} finding(s):`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('PASS — agents, skills, bilingual docs, manifests, D-018 routing, variant body sync, D-020 portfolio wiring, and the D-019 decision layer all conform.');
