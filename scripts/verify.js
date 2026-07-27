#!/usr/bin/env node
/**
 * Structural verification for soch-agentic-workflow.
 * Checks the conventions that CLAUDE.md and docs/language.md declare:
 *  1. Every agent has frontmatter with name, description, tools, model (valid tier).
 *  2. Every agent/skill description carries BOTH English and Spanish trigger phrases.
 *  3. Every bilingual doc has both "## English" and "## Español" sections.
 *  4. Plugin manifests parse and versions match package.json.
 * Exit 0 = pass, 1 = fail (with findings).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const VALID_MODELS = ['fable', 'opus', 'sonnet', 'haiku', 'inherit'];
const VALID_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max', 'inherit'];
const failures = [];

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

if (failures.length) {
  console.error(`FAIL — ${failures.length} finding(s):`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('PASS — agents, skills, bilingual docs, and manifests all conform.');
