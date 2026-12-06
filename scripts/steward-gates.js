#!/usr/bin/env node
/**
 * soch-steward merge gates (docs/constitution.md, D-024). Judges the diff between a base ref and HEAD.
 * A model never decides a merge: this script and branch protection do.
 *
 *   node scripts/steward-gates.js [--base origin/main] [--json]
 *
 * Exit 0  PASS       every gate holds — the pull request may auto-merge once CI is green
 * Exit 2  EXCEPTION  touches something only the maintainer may change — label needs-maintainer, never merge
 * Exit 1  FAIL       a gate failed — fix or close
 *
 * Gates: protected paths · permission/network/secret content · patch-only version bump · diff size ·
 *        budgets (scripts/budget.js) · no growth of the shipped core without a "Bug:" line ·
 *        scripts/verify.js (which runs the decide and install suites) · evals/run.js --validate.
 * In CI this file, budget.js, budgets.json and CODEOWNERS are taken from the BASE ref, so a pull request cannot loosen its own gates.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = process.cwd();
const args = process.argv.slice(2);
const baseIdx = args.indexOf('--base');
const BASE = baseIdx >= 0 ? args[baseIdx + 1] : 'origin/main';
const asJson = args.includes('--json');
const budgets = JSON.parse(fs.readFileSync(path.join(__dirname, 'budgets.json'), 'utf8'));
const { measure, check } = require(path.join(__dirname, 'budget.js'));

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const tryGit = (...a) => { try { return git(...a); } catch { return null; } };

// Only the maintainer changes these (the exception queue). The single list is .github/CODEOWNERS, which GitHub
// also enforces; in CI a copy from the base branch sits next to this script.
const ownersFile = [path.join(__dirname, 'CODEOWNERS'), path.join(ROOT, '.github', 'CODEOWNERS')].find((p) => fs.existsSync(p));
const OWNED = ownersFile
  ? fs.readFileSync(ownersFile, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/)[0].replace(/^\//, ''))
  : [];
const isProtected = (f) => OWNED.some((o) => (o.endsWith('/') ? f.startsWith(o) : f === o));
const VERSION_ONLY = ['package.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json'];
// Added lines that widen what the system may reach or touch.
const SENSITIVE = [
  ['network call', /\b(fetch\(|https?\.request|require\(['"`](?:node:)?(?:https?|net|dgram|tls|dns)['"`]\)|curl |wget |Invoke-WebRequest)/],
  ['permission', /^\s*tools\s*:|allowedTools|permission-mode|dangerously|bypassPermissions|additionalDirectories/],
  ['secret', /API_KEY|SECRET|TOKEN|PASSWORD|credential/i],
  ['process spawn', /child_process|execSync|spawnSync|\beval\(/],
];

const exceptions = [];
const failures = [];
const passed = [];

if (tryGit('rev-parse', '--verify', `${BASE}^{commit}`) === null) {
  console.error(`steward-gates: base ref '${BASE}' not found`);
  process.exit(1);
}
const mergeBase = git('merge-base', BASE, 'HEAD').trim();
const files = git('diff', '--name-only', mergeBase, 'HEAD').split('\n').filter(Boolean);
const numstat = git('diff', '--numstat', mergeBase, 'HEAD').split('\n').filter(Boolean).map((l) => l.split('\t'));

// 1. protected paths
if (!OWNED.length) failures.push('CODEOWNERS not found or empty — cannot tell what is protected');
const prot = files.filter(isProtected);
if (prot.length) exceptions.push(`protected path(s): ${prot.join(', ')}`); else passed.push('protected paths');

// 2. manifests: the version line only, and a patch bump
const ver = (ref) => { const t = tryGit('show', `${ref}:package.json`); try { return JSON.parse(t).version; } catch { return null; } };
const [vb, vh] = [ver(mergeBase), ver('HEAD')];
for (const f of VERSION_ONLY.filter((f) => files.includes(f))) {
  const changed = git('diff', '-U0', mergeBase, 'HEAD', '--', f).split('\n').filter((l) => /^[+-](?![+-])/.test(l));
  if (changed.some((l) => !/^[+-]\s*"version"\s*:\s*"\d+\.\d+\.\d+",?\s*$/.test(l))) exceptions.push(`${f}: changes beyond the version line`);
}
if (vb && vh && vb !== vh) {
  const [a, b] = [vb, vh].map((v) => v.split('.').map(Number));
  if (!(a[0] === b[0] && a[1] === b[1] && b[2] === a[2] + 1)) exceptions.push(`version ${vb} → ${vh} is not a patch bump`);
  else passed.push(`patch bump ${vb} → ${vh}`);
} else if (files.some((f) => /^(agents|skills)\//.test(f))) failures.push('agents/skills changed without a version bump');

// 3. sensitive content in added lines (outside docs prose)
const added = git('diff', '-U0', mergeBase, 'HEAD', '--', 'agents', 'skills', 'scripts').split('\n').filter((l) => /^\+(?!\+)/.test(l)).map((l) => l.slice(1));
for (const [name, re] of SENSITIVE) {
  const n = added.filter((l) => re.test(l)).length;
  if (n) exceptions.push(`${name}: ${n} added line(s) match`);
}
if (!exceptions.some((e) => /network|permission|secret|spawn/.test(e))) passed.push('no permission/network/secret content');

// 4. diff size
const lines = numstat.reduce((s, [a, d]) => s + (Number(a) || 0) + (Number(d) || 0), 0);
if (lines > budgets.steward.max_diff_lines) failures.push(`diff ${lines} lines > ${budgets.steward.max_diff_lines}`);
else if (files.length > budgets.steward.max_files) failures.push(`diff touches ${files.length} files > ${budgets.steward.max_files}`);
else passed.push(`diff size (${lines} lines, ${files.length} files)`);

// 5. budgets, and no growth without a bug
const now = measure(ROOT);
const over = check(now, budgets.core);
if (over.length) exceptions.push(...over.map((o) => `over budget — ${o}`)); else passed.push('budgets');
const norm = (b) => Buffer.byteLength(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
let baseBytes = 0;
for (const f of git('ls-tree', '-r', '--name-only', mergeBase, '--', 'agents', 'skills', 'bin', 'decisions', 'scripts/decide.js').split('\n').filter(Boolean)) {
  baseBytes += norm(execFileSync('git', ['show', `${mergeBase}:${f}`], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }));
}
const growth = now.shippedBytes - baseBytes;
const messages = git('log', '--format=%B', `${mergeBase}..HEAD`);
if (growth > 0 && !/^Bug: \S/m.test(messages)) failures.push(`shipped core grew by ${growth} bytes with no "Bug: <what it fixes>" line in the commit message`);
else passed.push(`core size ${growth <= 0 ? growth : `+${growth} (bug fix)`} bytes`);

// 6. the repo's own checks
for (const [name, argv] of [['verify.js', ['scripts/verify.js']], ['evals --validate', ['evals/run.js', '--validate']]]) {
  const r = spawnSync(process.execPath, argv, { cwd: ROOT, encoding: 'utf8', timeout: 300000 });
  if (r.status === 0) passed.push(name); else failures.push(`${name} failed (exit ${r.status})`);
}

const verdict = exceptions.length ? 'EXCEPTION' : failures.length ? 'FAIL' : 'PASS';
if (asJson) console.log(JSON.stringify({ verdict, base: mergeBase.slice(0, 7), passed, failures, exceptions }, null, 2));
else {
  console.log(`steward-gates: ${verdict}`);
  for (const p of passed) console.log(`  ✓ ${p}`);
  for (const f of failures) console.log(`  ✗ ${f}`);
  for (const e of exceptions) console.log(`  ! ${e}  → needs-maintainer`);
}
process.exitCode = verdict === 'PASS' ? 0 : verdict === 'EXCEPTION' ? 2 : 1;
