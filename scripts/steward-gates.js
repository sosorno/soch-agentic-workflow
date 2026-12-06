#!/usr/bin/env node
/**
 * soch-steward merge gates (docs/constitution.md, D-024). Judges the change between a base commit and HEAD.
 * A model never decides a merge: this script, CODEOWNERS and branch protection do.
 *
 *   node scripts/steward-gates.js --base <commit> [--json]
 *
 * Exit 0  PASS       only records changed and every gate holds — merges with no review once the checks are green
 * Exit 3  REVIEW     every gate holds, and the change touches text that agents follow or users copy from
 *                    (agents, SKILL.md files, kickoff templates, README, CUSTOMIZING): the pull request is
 *                    ready, and merges when the maintainer approves it
 * Exit 2  EXCEPTION  outside the allowlist — label needs-maintainer; never merges through this path
 * Exit 1  FAIL       a gate failed — fix or close
 *
 * The rule is an ALLOWLIST. A change may only MODIFY existing files: records (a few docs, the changelog, the
 * curation log), the known-models list, the version of the two manifests — these can merge alone — and the
 * prose of the core, which always waits for the maintainer, because no word list can judge instructions.
 * Any other path, any added, deleted, renamed, linked, executable or binary file, and any frontmatter change
 * other than the description, is an exception. Records may not carry links, markup, or lines that mention
 * the network, permissions, secrets or a shell.
 * Then: patch-only version bump · diff size · budgets · no growth of the shipped core without a "Bug:" line ·
 * and, only when nothing above is an exception (so no executable file differs from the base),
 * scripts/verify.js and evals/run.js --validate.
 * In CI this file, budget.js and budgets.json are copies taken from main, never from the pull request.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = process.cwd();
const args = process.argv.slice(2);
const BASE = args[args.indexOf('--base') + 1];
const asJson = args.includes('--json');
if (!args.includes('--base') || !BASE) { console.error('usage: node scripts/steward-gates.js --base <commit> [--json]'); process.exit(1); }

const budgets = JSON.parse(fs.readFileSync(path.join(__dirname, 'budgets.json'), 'utf8'));
const { measure, check } = require(path.join(__dirname, 'budget.js'));
const GIT = ['-c', 'core.quotePath=false', '-c', 'core.attributesFile=', '-c', 'diff.renames=false'];
const git = (...a) => execFileSync('git', [...GIT, ...a], { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 });
const tryGit = (...a) => { try { return git(...a); } catch { return null; } };

// AUTO: records. They merge with no review. REVIEW: text that agents follow or that users copy commands from.
// A model cannot be the judge of that text, and neither can a word list: it always waits for the maintainer.
const AUTO = [/^docs\/(decisions|learnings|roadmap|state|suggestions|planning)\.md$/, /^(CHANGELOG|CURATION_LOG)\.md$/];
const REVIEW = [
  /^agents\/soch-[a-z-]+\.md$/, /^skills\/soch-[a-z-]+\/SKILL\.md$/, /^skills\/soch-kickoff\/templates\/[a-z-]+\.md$/,
  /^docs\/language\.md$/, /^(README|CUSTOMIZING)\.md$/,
];
const NOT_AUTOMATIC = [/^skills\/soch-curate\//]; // the steward's own rubric
const VERSION_ONLY = ['package.json', '.claude-plugin/plugin.json'];
const DATA = { 'evals/models.json': modelsOk };
const MODELS = ['fable', 'opus', 'sonnet', 'haiku'];
const FRONTMATTER_FREE = /^description\s*:/;
const CORE_URL = /https:\/\/github\.com\/sosorno\/soch-agentic-workflow(?:\/(?:issues|pull)\/\d+)?(?![\w/?#@.-])/g;
const SENSITIVE = [
  ['network', /[a-z][a-z0-9+.-]*:\/\/|\b(?:curl|wget|invoke-webrequest|invoke-restmethod|websocket|webfetch|websearch)\b|\bfetch\s*\(|\bnpx\b|\bnpm (?:i|install|exec)\b|\bpip3? install\b|\bgit (?:clone|push|remote)\b|\bgh (?:api|auth|secret|repo)\b/],
  ['permission', /allowed-?tools|permission-?mode|permissions\.|dangerously|bypasspermissions|mcpservers|\bhooks?\s*:|additionaldirectories|settings(?:\.local)?\.json|--add-dir|\bsudo\b/],
  ['secret', /api[_-]?key|secret|(?:access|auth|oauth|bearer|github)[ _-]?token|password|credential|\.env\b|process\.env/],
  ['shell', /child_process|execsync|spawnsync|\beval\s*\(|rm -rf|remove-item|\bchmod\b|powershell|\bbase64\b|require\s*\(|import\s*\(/],
];

const exceptions = [];
const failures = [];
const passed = [];
const ex = (m) => exceptions.push(m);

const baseSha = (tryGit('rev-parse', '--verify', `${BASE}^{commit}`) || '').toString().trim();
if (!/^[0-9a-f]{40}$/.test(baseSha)) { console.error('steward-gates: base commit not found'); process.exit(1); }
const mergeBase = git('merge-base', baseSha, 'HEAD').toString().trim();
if (mergeBase !== baseSha) failures.push('the branch is not up to date with the base (rebase on main)');

const show = (ref, f) => tryGit('show', `${ref}:${f}`);
const lines = (buf) => buf.toString('utf8').replace(/\r\n/g, '\n').split('\n');
const mode = (ref, f) => ((tryGit('ls-tree', ref, '--', f) || '').toString().split(/\s/)[0] || '');

// name-status with NUL separators: no quoting, no rename folding
const raw = git('diff', '--no-renames', '--name-status', '-z', mergeBase, 'HEAD').toString().split('\0').filter(Boolean);
const changes = [];
for (let i = 0; i + 1 < raw.length; i += 2) changes.push({ status: raw[i], file: raw[i + 1] });

let changedLines = 0;
let behaviour = false; // agents or skills changed
const review = []; // files that wait for the maintainer's review
for (const { status, file } of changes) {
  const kind = NOT_AUTOMATIC.some((re) => re.test(file)) ? null
    : AUTO.some((re) => re.test(file)) ? 'auto' : REVIEW.some((re) => re.test(file)) ? 'review'
      : VERSION_ONLY.includes(file) ? 'version' : DATA[file] ? 'data' : null;
  if (!kind) { ex(`not on the allowlist: ${JSON.stringify(file)}`); continue; }
  if (kind === 'review') review.push(file);
  if (status !== 'M') { ex(`${file}: status ${status} — only modifications of existing files merge automatically`); continue; }
  if (mode('HEAD', file) !== '100644' || mode(mergeBase, file) !== '100644') { ex(`${file}: not a regular file`); continue; }
  const [b, h] = [show(mergeBase, file), show('HEAD', file)];
  if (!b || !h || h.includes(0)) { ex(`${file}: unreadable or binary`); continue; }
  const [bl, hl] = [lines(b), lines(h)];
  const count = (arr) => arr.reduce((m, l) => m.set(l, (m.get(l) || 0) + 1), new Map());
  const [bc, hc] = [count(bl), count(hl)];
  const added = hl.filter((l) => { const n = bc.get(l) || 0; if (n) { bc.set(l, n - 1); return false; } return true; });
  const removed = bl.filter((l) => { const n = hc.get(l) || 0; if (n) { hc.set(l, n - 1); return false; } return true; });
  changedLines += added.length + removed.length;

  if (kind === 'version') {
    let pb; let ph;
    try { pb = JSON.parse(b.toString('utf8')); ph = JSON.parse(h.toString('utf8')); } catch { ex(`${file}: does not parse`); continue; }
    if (typeof ph.version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(ph.version)) { ex(`${file}: the version is not x.y.z`); continue; }
    delete pb.version; delete ph.version;
    if (JSON.stringify(pb) !== JSON.stringify(ph)) ex(`${file}: changes beyond the version`);
    continue;
  }
  if (kind === 'data') { const why = DATA[file](b, h); if (why) ex(`${file}: ${why}`); continue; }

  if (/^(agents|skills)\//.test(file)) behaviour = true;
  if (/^(agents\/|skills\/[^/]+\/SKILL\.md$)/.test(file)) {
    const fm = (ls) => { const end = ls[0] === '---' ? ls.indexOf('---', 1) : -1; return end < 0 ? null : ls.slice(1, end); };
    const [fb, fh] = [fm(bl), fm(hl)];
    if (!fb || !fh) ex(`${file}: frontmatter missing`);
    else {
      const fixed = (ls) => ls.filter((l) => !FRONTMATTER_FREE.test(l)).join('\n');
      const keys = (ls) => ls.map((l) => (l.match(/^([A-Za-z_-]+)\s*:/) || [])[1]).join(',');
      if (fixed(fb) !== fixed(fh) || keys(fb) !== keys(fh)) ex(`${file}: frontmatter changed beyond description`);
    }
  }
  for (const l of added) {
    const t = l.normalize('NFKC').replace(CORE_URL, '').toLowerCase();
    if (/[^\x09\x20-\x7e\u00a0-\u024f\u2010-\u2027\u2190-\u21ff\u2260-\u2265]/.test(t)) ex(`${file}: an added line has characters outside Latin text`);
    if (kind !== 'auto') continue; // review files are read by the maintainer, not by a word list
    for (const [name, re] of SENSITIVE) if (re.test(t)) ex(`${file}: an added line mentions ${name}`);
    if (/\]\s*\(|\bwww\.|\b[a-z0-9-]+\.[a-z]{2,}\/|<[a-z!/]/.test(t)) ex(`${file}: an added line carries a link or markup`);
  }
}
if (!exceptions.length) passed.push(review.length ? `allowlist (review needed for: ${review.join(', ')})` : 'allowlist: only records, the models list and version lines changed');

function modelsOk(b, h) {
  let ph;
  try { ph = JSON.parse(h.toString('utf8')); } catch { return 'does not parse'; }
  const ok = Object.keys(ph).every((k) => ['checked', 'source', 'known', 'routed_aliases'].includes(k))
    && /^\d{4}-\d{2}-\d{2}$/.test(ph.checked) && ph.source === JSON.parse(b.toString('utf8')).source
    && Array.isArray(ph.known) && ph.known.every((m) => /^claude-[a-z0-9-]{3,40}$/.test(m))
    && Array.isArray(ph.routed_aliases) && ph.routed_aliases.every((m) => MODELS.includes(m));
  return ok ? null : 'unexpected shape';
}

// version: unchanged or a patch bump; behaviour changes need the bump
const ver = (ref) => { try { return JSON.parse(show(ref, 'package.json').toString('utf8')).version; } catch { return null; } };
const [vb, vh] = [ver(mergeBase), ver('HEAD')];
if (!vb || !vh) failures.push('package.json version unreadable');
else if (vb !== vh) {
  const [a, b] = [vb, vh].map((v) => v.split('.').map(Number));
  if (!(a[0] === b[0] && a[1] === b[1] && b[2] === a[2] + 1)) ex(`version ${vb} → ${vh} is not a patch bump`);
  else if (ver('HEAD') !== (() => { try { return JSON.parse(show('HEAD', '.claude-plugin/plugin.json').toString('utf8')).version; } catch { return null; } })()) failures.push('package.json and plugin.json versions differ');
  else passed.push(`patch bump ${vb} → ${vh}`);
} else if (behaviour) failures.push('agents/skills changed without a version bump');

// diff size
if (changedLines > budgets.steward.max_diff_lines) failures.push(`diff ${changedLines} lines > ${budgets.steward.max_diff_lines}`);
else if (changes.length > budgets.steward.max_files) failures.push(`diff touches ${changes.length} files > ${budgets.steward.max_files}`);
else passed.push(`diff size (${changedLines} lines, ${changes.length} files)`);

// budgets, and no growth without a bug
const now = measure(ROOT);
const over = check(now, budgets.core);
if (over.length) over.forEach((o) => ex(`over budget — ${o}`)); else passed.push('budgets');
const norm = (b) => Buffer.byteLength(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
let baseBytes = 0;
for (const f of git('ls-tree', '-r', '-z', '--name-only', mergeBase, '--', 'agents', 'skills', 'bin', 'decisions', 'scripts/decide.js').toString().split('\0').filter(Boolean)) baseBytes += norm(show(mergeBase, f));
const growth = now.shippedBytes - baseBytes;
if (growth > 0 && !/^Bug: \S/m.test(git('log', '--format=%B', `${mergeBase}..HEAD`).toString())) failures.push(`shipped core grew by ${growth} bytes with no "Bug: <what it fixes>" line in the commit message`);
else passed.push(`core size ${growth <= 0 ? growth : `+${growth} (bug fix)`} bytes`);

// the repo's own checks — only when nothing executable differs from the base
if (!exceptions.length) {
  for (const [name, argv] of [['verify.js', ['scripts/verify.js']], ['evals --validate', ['evals/run.js', '--validate']]]) {
    const r = spawnSync(process.execPath, argv, { cwd: ROOT, encoding: 'utf8', timeout: 300000 });
    if (r.status === 0) passed.push(name); else failures.push(`${name} failed (exit ${r.status})`);
  }
}

const verdict = exceptions.length ? 'EXCEPTION' : failures.length ? 'FAIL' : review.length ? 'REVIEW' : 'PASS';
if (asJson) console.log(JSON.stringify({ verdict, base: mergeBase.slice(0, 7), behaviour, review, passed, failures, exceptions }, null, 2));
else {
  console.log(`steward-gates: ${verdict}`);
  for (const p of passed) console.log(`  ✓ ${p}`);
  for (const f of failures) console.log(`  ✗ ${f}`);
  for (const e of exceptions) console.log(`  ! ${e}  → needs-maintainer`);
}
process.exitCode = { PASS: 0, FAIL: 1, EXCEPTION: 2, REVIEW: 3 }[verdict];
