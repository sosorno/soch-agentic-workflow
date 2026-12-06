#!/usr/bin/env node
/**
 * Simplicity budgets for the soch core (docs/constitution.md, D-024).
 * Checks the ceilings in scripts/budgets.json against the tree:
 *   - roster: number of agents and of skills
 *   - per file: lines and bytes of every agent and every SKILL.md
 *   - total: bytes of everything the installer ships (agents, skills, bin, scripts/decide.js, decisions)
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
  let shippedBytes = 0;
  for (const d of SHIPPED_DIRS) for (const f of walk(path.join(root, d))) shippedBytes += Buffer.byteLength(norm(fs.readFileSync(f)), 'utf8');
  for (const f of SHIPPED_FILES) shippedBytes += Buffer.byteLength(read(f), 'utf8');
  return { agents, skills, shippedBytes };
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
  if (m.shippedBytes > b.shipped_max_bytes) over.push(`shipped core: ${m.shippedBytes} bytes > ${b.shipped_max_bytes}`);
  return over;
}

module.exports = { measure, check };

if (require.main === module) {
  const m = measure(ROOT);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ agents: Object.keys(m.agents).length, skills: Object.keys(m.skills).length, shippedBytes: m.shippedBytes, files: { agents: m.agents, skills: m.skills } }, null, 2));
  } else {
    const budgets = JSON.parse(fs.readFileSync(path.join(__dirname, 'budgets.json'), 'utf8'));
    const over = check(m, budgets.core);
    if (over.length) {
      console.error(`OVER BUDGET — ${over.length} finding(s):`);
      for (const o of over) console.error(`  ✗ ${o}`);
      process.exitCode = 1;
    } else {
      console.log(`WITHIN BUDGET — ${Object.keys(m.agents).length}/${budgets.core.max_agents} agents, ${Object.keys(m.skills).length}/${budgets.core.max_skills} skills, shipped core ${m.shippedBytes}/${budgets.core.shipped_max_bytes} bytes.`);
    }
  }
}
