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
 * Exit 0 = pass, 1 = fail (with findings).
 */
'use strict';

const fs = require('fs');
const path = require('path');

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

if (failures.length) {
  console.error(`FAIL — ${failures.length} finding(s):`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('PASS — agents, skills, bilingual docs, manifests, D-018 routing, variant body sync, and D-020 portfolio wiring all conform.');
