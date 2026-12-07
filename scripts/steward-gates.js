#!/usr/bin/env node
/**
 * soch-steward merge gates (docs/constitution.md, D-024). Judges the change between a base commit and HEAD.
 * A model never decides a merge: this script, CODEOWNERS and branch protection do.
 *
 *   node scripts/steward-gates.js --base <commit> [--json]
 *
 * Exit 0  PASS       only the curation log (new rows) or the known-models list changed, and every gate
 *                    holds — merges with no review once the checks are green
 * Exit 3  REVIEW     every gate holds, and the change touches text that agents follow, here or in a user's
 *                    project (agents, SKILL.md files, templates, README, CUSTOMIZING, the docs, the changelog,
 *                    the version): the pull request is ready, and the maintainer approves and merges it
 * Exit 2  EXCEPTION  outside the allowlist — label needs-maintainer; never merges through this path
 * Exit 1  FAIL       a gate failed — fix or close
 *
 * The rule is an ALLOWLIST. A change may only MODIFY existing files. Two of them can merge alone: the
 * curation log, append-only and one row shape, and the known-models list in canonical JSON. The rest — the
 * prose of the core, its docs, the changelog, the version of the two manifests — always waits for the
 * maintainer, because no word list can judge instructions.
 * Any other path, any added, deleted, renamed, linked, executable or binary file, and any frontmatter change
 * other than the description, is an exception.
 * Then: patch-only version bump · diff size · budgets (each class of the shipped core, text and code, under its
 * ceiling, D-029) · no growth of either class without a "Bug:" line ·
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
const { measure, check, classOf, SHIPPED, CLASSES } = require(path.join(__dirname, 'budget.js'));
const GIT = ['-c', 'core.quotePath=false', '-c', 'core.attributesFile=', '-c', 'diff.renames=false'];
const git = (...a) => execFileSync('git', [...GIT, ...a], { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 });
const tryGit = (...a) => { try { return git(...a); } catch { return null; } };

// Only two files can merge with no person: the curation log, append-only and one row shape, and the
// known-models list in canonical JSON. Everything else on the allowlist is text that agents follow, in a
// user's project or in this repo's own sessions (state, plans, decisions, the changelog that becomes release
// notes). A model cannot be the judge of that text, and neither can a word list: it waits for the maintainer.
const LOG = 'CURATION_LOG.md';
const LOG_ROW = /^\| \d{4}-\d{2}-\d{2} \| [A-Za-z0-9 ]{1,40} \| (ACCEPT|ITERATE|REJECT|REVERT) \| [^|]{1,420} \| [^|]{1,80} \| [^|]{1,40} \|$/;
const REVIEW = [
  /^agents\/soch-[a-z-]+\.md$/, /^skills\/soch-[a-z-]+\/SKILL\.md$/, /^skills\/soch-kickoff\/templates\/[a-z-]+\.md$/,
  /^docs\/(decisions|learnings|roadmap|state|suggestions|planning|language)\.md$/, /^(README|CUSTOMIZING|CHANGELOG)\.md$/,
];
const NOT_AUTOMATIC = [/^skills\/soch-curate\//]; // the steward's own rubric
const VERSION_ONLY = ['package.json', '.claude-plugin/plugin.json'];
const DATA = { 'evals/models.json': modelsOk };
const MODELS = ['fable', 'opus', 'sonnet', 'haiku'];
const FRONTMATTER_FREE = /^description\s*:/;
const CORE_URL = /https:\/\/github\.com\/sosorno\/soch-agentic-workflow(?:\/(?:issues|pull)\/\d+)?(?![\w/?#@.-])/g;
const exceptions = [];
const failures = [];
const passed = [];
const ex = (m) => exceptions.push(m);

const baseSha = (tryGit('rev-parse', '--verify', `${BASE}^{commit}`) || '').toString().trim();
if (!/^[0-9a-f]{40}$/.test(baseSha)) { console.error('steward-gates: base commit not found'); process.exit(1); }
const mergeBase = git('merge-base', baseSha, 'HEAD').toString().trim();
if (mergeBase !== baseSha) failures.push('the branch is not up to date with the base (rebase on main)');

const lf = (buf) => buf.toString('utf8').split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));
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
    : file === LOG ? 'log' : REVIEW.some((re) => re.test(file)) ? 'review'
      : VERSION_ONLY.includes(file) ? 'version' : DATA[file] ? 'data' : null;
  if (!kind) { ex(`not on the allowlist: ${JSON.stringify(file)}`); continue; }
  if (kind === 'review' || kind === 'version') review.push(file);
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
    if (typeof ph.version !== 'string' || !/^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/.test(ph.version)) { ex(`${file}: the version is not x.y.z`); continue; }
    if (JSON.stringify(ph, null, 2) + String.fromCharCode(10) !== lf(h)) { ex(`${file}: not in canonical form`); continue; }
    delete pb.version; delete ph.version;
    if (JSON.stringify(pb) !== JSON.stringify(ph)) ex(`${file}: changes beyond the version`);
    continue;
  }
  if (kind === 'log' && (removed.length || !lf(h).startsWith(lf(b)))) { ex(`${file}: the log is append-only`); continue; }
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
    if (kind !== 'log') continue; // the rest is read by the maintainer, not by a word list
    if (!LOG_ROW.test(l) || /\]\s*\(|:\/\/|\bwww\.|[<>`]/.test(t)) ex(`${file}: an added line is not a plain log row`);
  }
}
if (!exceptions.length) passed.push(review.length ? `allowlist (review needed for: ${review.join(', ')})` : 'allowlist: only new curation-log rows and the models list changed');

function modelsOk(b, h) {
  let ph;
  try { ph = JSON.parse(h.toString('utf8')); } catch { return 'does not parse'; }
  const ok = Object.keys(ph).every((k) => ['checked', 'source', 'known', 'routed_aliases'].includes(k))
    && JSON.stringify(ph, null, 2) + String.fromCharCode(10) === lf(h)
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

// budgets (each class under its ceiling), and no growth of either class without a bug (D-029)
const now = measure(ROOT);
const over = check(now, budgets.core);
if (over.length) over.forEach((o) => ex(`over budget — ${o}`)); else passed.push('budgets');
const norm = (b) => Buffer.byteLength(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
const baseBytes = { text: 0, code: 0 };
for (const f of git('ls-tree', '-r', '-z', '--name-only', mergeBase, '--', ...SHIPPED).toString().split('\0').filter(Boolean)) baseBytes[classOf(f)] += norm(show(mergeBase, f));
const bugLine = /^Bug: \S/m.test(git('log', '--format=%B', `${mergeBase}..HEAD`).toString());
for (const c of CLASSES) {
  const growth = now.shipped[c] - baseBytes[c];
  if (growth > 0 && !bugLine) failures.push(`shipped ${c} grew by ${growth} bytes with no "Bug: <what it fixes>" line in the commit message`);
  else passed.push(`shipped ${c} size ${growth <= 0 ? growth : `+${growth} (bug fix)`} bytes`);
}

// the repo's own checks — only when nothing executable differs from the base
if (!exceptions.length) {
  for (const [name, argv] of [['verify.js', ['scripts/verify.js']], ['evals --validate', ['evals/run.js', '--validate']]]) {
    // round 5: verify.js runs four suites capped at 600 s each; the gates job itself has no shorter limit
    const r = spawnSync(process.execPath, argv, { cwd: ROOT, encoding: 'utf8', timeout: 2700000 });
    if (r.status === 0) passed.push(name);
    else failures.push(r.error && r.error.code === 'ETIMEDOUT' ? `${name} timed out after 2700 s` : `${name} failed (exit ${r.status})`);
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
