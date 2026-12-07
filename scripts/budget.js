#!/usr/bin/env node
/**
 * Simplicity budgets for the soch core (docs/constitution.md, D-024).
 * Checks the ceilings in scripts/budgets.json against the tree:
 *   - roster: number of agents and of skills
 *   - per file: lines and bytes of every agent and every SKILL.md
 *   - shipped core, two ceilings (D-029): `text` — every shipped .md file, what a model reads (agents,
 *     skills' markdown and templates, decisions/jev.md); `code` — every other shipped file (bin, scripts/decide.js,
 *     the question sets and fixtures, the skills' .js files). Each shipped file is in exactly one class.
 *
 * Usage:
 *   node scripts/budget.js            check; exit 0 = within budget, 1 = over
 *   node scripts/budget.js --json     print the measurements as JSON (always exit 0)
 *
 * Line endings are normalised to LF before counting, so a checkout's CRLF setting never changes a result.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SHIPPED_DIRS = ['agents', 'skills', 'bin', 'decisions'];
const SHIPPED_FILES = ['scripts/decide.js'];
const SHIPPED = [...SHIPPED_DIRS, ...SHIPPED_FILES]; // the paths the installer ships (also used by steward-gates.js)
const CLASSES = ['text', 'code'];
/** D-029: a shipped file's class, from its repo-relative path. */
const classOf = (rel) => (/\.md$/i.test(rel) ? 'text' : 'code');

function norm(buf) { return buf.toString('utf8').replace(/\r\n/g, '\n'); }
function size(text) { return { lines: text.split('\n').length - (text.endsWith('\n') ? 1 : 0), bytes: Buffer.byteLength(text, 'utf8') }; }

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else if (e.isFile()) out.push(p);
  }
  return out;
}

function measure(root) {
  const read = (rel) => norm(fs.readFileSync(path.join(root, rel)));
  const agents = {};
  for (const f of fs.readdirSync(path.join(root, 'agents')).filter((f) => f.endsWith('.md')).sort()) agents[f] = size(read(`agents/${f}`));
  const skills = {};
  for (const d of fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    const rel = `skills/${d}/SKILL.md`;
    if (fs.existsSync(path.join(root, rel))) skills[d] = size(read(rel));
  }
  const shipped = { text: 0, code: 0 };
  const files = [...SHIPPED_DIRS.flatMap((d) => walk(path.join(root, d))), ...SHIPPED_FILES.map((f) => path.join(root, f))];
  for (const f of files) shipped[classOf(path.relative(root, f))] += Buffer.byteLength(norm(fs.readFileSync(f)), 'utf8');
  return { agents, skills, shipped };
}

function check(m, b) {
  const over = [];
  const nA = Object.keys(m.agents).length;
  const nS = Object.keys(m.skills).length;
  if (nA > b.max_agents) over.push(`agents: ${nA} > ${b.max_agents} — remove or merge one to add one`);
  if (nS > b.max_skills) over.push(`skills: ${nS} > ${b.max_skills} — remove or merge one to add one`);
  for (const [f, s] of Object.entries(m.agents)) {
    if (s.lines > b.agent_max_lines) over.push(`agents/${f}: ${s.lines} lines > ${b.agent_max_lines}`);
    if (s.bytes > b.agent_max_bytes) over.push(`agents/${f}: ${s.bytes} bytes > ${b.agent_max_bytes}`);
  }
  for (const [d, s] of Object.entries(m.skills)) {
    if (s.lines > b.skill_max_lines) over.push(`skills/${d}/SKILL.md: ${s.lines} lines > ${b.skill_max_lines}`);
    if (s.bytes > b.skill_max_bytes) over.push(`skills/${d}/SKILL.md: ${s.bytes} bytes > ${b.skill_max_bytes}`);
  }
  for (const c of CLASSES) if (m.shipped[c] > b[`shipped_${c}_max_bytes`]) over.push(`shipped ${c}: ${m.shipped[c]} bytes > ${b[`shipped_${c}_max_bytes`]}`);
  return over;
}

/** The one-line summary of the shipped core against its two ceilings. */
const shippedLine = (m, b) => CLASSES.map((c) => `shipped ${c} ${m.shipped[c]}/${b[`shipped_${c}_max_bytes`]}`).join(', ');

module.exports = { measure, check, classOf, shippedLine, SHIPPED, CLASSES };

if (require.main === module) {
  const m = measure(ROOT);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ agents: Object.keys(m.agents).length, skills: Object.keys(m.skills).length, shipped: m.shipped, files: { agents: m.agents, skills: m.skills } }, null, 2));
  } else {
    const budgets = JSON.parse(fs.readFileSync(path.join(__dirname, 'budgets.json'), 'utf8'));
    const over = check(m, budgets.core);
    if (over.length) {
      console.error(`OVER BUDGET — ${over.length} finding(s):`);
      for (const o of over) console.error(`  ✗ ${o}`);
      process.exitCode = 1;
    } else {
      console.log(`WITHIN BUDGET — ${Object.keys(m.agents).length}/${budgets.core.max_agents} agents, ${Object.keys(m.skills).length}/${budgets.core.max_skills} skills, ${shippedLine(m, budgets.core)} bytes.`);
    }
  }
}
