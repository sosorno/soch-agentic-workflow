#!/usr/bin/env node
/**
 * redact.test.js — behavioral suite for skills/soch-harvest/redact.js (D-023), RT-0..RT-n.
 * Zero-dependency: every case builds a temp git repo with .soch/redact.txt and a draft, runs the
 * script with cwd there and an isolated git config, and asserts exit code + categories. `gh` is
 * ALWAYS a fake (a node script behind a platform shim, first and only entry on PATH) — the real
 * `gh` and the network are never used. Names below are fictional.
 * Last line: `redact.test.js: PASS (N cases)` or `redact.test.js: FAIL <RT-n>: <why>` (exit 1).
 */
'use strict';

// a token-shaped fixture, assembled so secret scanners do not flag this file
const FAKE_TOKEN = ['ghp', 'abcdefghij1234567890'].join('_');

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REDACT = path.join(path.resolve(__dirname, '..'), 'skills', 'soch-harvest', 'redact.js');
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), 'soch-rt-'));
const GITCFG = path.join(BASE, 'gitconfig');
fs.writeFileSync(GITCFG, '');
const DENY = 'Globex Holdings\nRenée Valcourt\nJoaquin Rivas\n';
const TITLE = '[candidate] Retry budget for the executor';
const D = (body, title = TITLE) => `# ${title}\n\n${body}\n`;
const CORE_URL = 'https://github.com/sosorno/soch-agentic-workflow';

// --- helpers ---------------------------------------------------------------------
function check(cond, why) { if (!cond) throw new Error(why); }
function env(extra = {}, pathDir) {
  const e = { ...process.env, GIT_CONFIG_GLOBAL: GITCFG, GIT_CONFIG_NOSYSTEM: '1', ...extra };
  if (pathDir !== undefined) { for (const k of Object.keys(e)) if (/^path$/i.test(k)) delete e[k]; e.PATH = pathDir; }
  return e;
}
let seq = 0;
/** Fresh git repo; deny === null → no .soch/redact.txt. */
function repo(deny = DENY) {
  const dir = path.join(BASE, `r${seq++}`);
  fs.mkdirSync(dir);
  check(spawnSync('git', ['init', '-q'], { cwd: dir, env: env() }).status === 0, 'git init failed');
  if (deny !== null) { fs.mkdirSync(path.join(dir, '.soch')); fs.writeFileSync(path.join(dir, '.soch', 'redact.txt'), deny); }
  return dir;
}
/** Writes the draft into dir and runs redact.js on it. */
function run(dir, draft, { args = [], cwd = dir, e = env() } = {}) {
  const file = path.join(dir, 'draft.md');
  fs.writeFileSync(file, draft);
  const r = spawnSync(process.execPath, [REDACT, file, ...args], { cwd, env: e, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const cats = (out) => out.split(/\r?\n/).filter((l) => /^ {2}\S/.test(l)).map((l) => l.trim().replace(/^\d+:/, ''));
function expectCat(r, cat, term) {
  check(r.code === 1, `expected exit 1, got ${r.code}: ${r.out}`);
  check(cats(r.out).some((c) => c.startsWith(cat)), `no "${cat}" finding: ${r.out}`);
  if (term) check(!r.out.toLowerCase().includes(term.toLowerCase()), 'output echoes the denied term');
}
const clean = (r) => check(r.code === 0 && r.out.includes('redact: clean'), `expected clean, got ${r.code}: ${r.out}`);

/** Fake gh: records argv + the body file's content to FAKE_GH_LOG, prints an issue URL. */
const FAKEBIN = path.join(BASE, 'fakebin');
const FAKE = path.join(BASE, 'fake-gh.js');
fs.mkdirSync(FAKEBIN);
fs.writeFileSync(FAKE, `'use strict';
const path = require('path');
let argv;
if (require.main === module) argv = process.argv.slice(2);
else if (/^gh(\\.exe)?$/i.test(path.basename(process.execPath))) argv = [path.basename(process.argv[1]), ...process.argv.slice(2)];
if (argv) {
  const bf = argv[argv.indexOf('--body-file') + 1];
  require('fs').writeFileSync(process.env.FAKE_GH_LOG, JSON.stringify({ argv, bodyFile: bf, body: require('fs').readFileSync(bf, 'utf8') }));
  console.log('${CORE_URL}/issues/999');
  process.exit(0);
}
`);
let fakeEnv;
if (process.platform === 'win32') {
  // spawnSync('gh') without a shell runs only .exe/.com: a hard link (or copy) of node named gh.exe
  // that preloads fake-gh.js via NODE_OPTIONS (a no-op inside any process not named gh).
  const exe = path.join(FAKEBIN, 'gh.exe');
  try { fs.linkSync(process.execPath, exe); } catch { fs.copyFileSync(process.execPath, exe); }
  fakeEnv = (log) => env({ FAKE_GH_LOG: log, NODE_OPTIONS: `--require "${FAKE.replace(/\\/g, '/')}"` }, FAKEBIN);
} else {
  fs.writeFileSync(path.join(FAKEBIN, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${FAKE}" "$@"\n`, { mode: 0o755 });
  fakeEnv = (log) => env({ FAKE_GH_LOG: log }, FAKEBIN);
}
const EMPTYBIN = path.join(BASE, 'emptybin');
fs.mkdirSync(EMPTYBIN);

const CLEAN_BODY = `## Proposal
Add a retry budget to soch-executor: after 3 failed attempts on one fix, stop and report (D-012, S-004, AM-3, H-012, #12).

## Source evidence
A mid-size web project, 2026-10-01 to 2026-11-15 (the 2025-2026 period), on v1.0.0 then v0.16.3, Node 24.14.0. The need came up in about 30% of cycles; scores were 2/1/2 and 3/2/1, over 12 cycles and 2 weeks.
It touched \`docs/state.md\`, \`scripts/decide.js\`, \`skills/soch-harvest/SKILL.md\`, \`package.json\`, README.md and \`.soch/agents.local/my-agent.md\`.
See ${CORE_URL}/issues/12, ${CORE_URL}/pull/7, ${CORE_URL}/blob/main/docs/constitution.md and the slug sosorno/soch-agentic-workflow.

## Draft
\`\`\`js
function retry(fn, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    try { return fn(); } catch (err) { console.error(\`attempt \${i + 1} failed\`); }
  }
  throw new Error('gave up after 3 attempts');
}
\`\`\`

## Risks
Could hide a flaky test. client-a saw it once in project-x; a teammate reviewed it.`;

// --- cases ---------------------------------------------------------------------------
const cases = [];
const it = (label, fn) => cases.push([label, fn]);

// RT-0 negative self-check: the helpers must fail on a wrong expectation.
it('self-check', () => {
  let caught = 0;
  try { check(false, 'x'); } catch { caught++; }
  const dir = repo();
  try { expectCat(run(dir, D(CLEAN_BODY)), 'email'); } catch { caught++; }
  try { clean(run(dir, D('mail jane@example.org'))); } catch { caught++; }
  check(caught === 3, 'a helper accepted a wrong expectation');
});

it('realistic clean candidate passes', () => clean(run(repo(), D(CLEAN_BODY))));
it('UTF-8 BOM + CRLF stripped, still clean', () => clean(run(repo(), `\uFEFF${D(CLEAN_BODY).replace(/\n/g, '\r\n')}`)));

// Setup failures.
it('missing deny-list → exit 1, says create it', () => {
  const r = run(repo(null), D(CLEAN_BODY));
  check(r.code === 1 && r.out.includes('no deny-list') && r.out.includes('# none'), `${r.code}: ${r.out}`);
});
it('"# none" waiver → clean', () => clean(run(repo('# none\n'), D(CLEAN_BODY))));
it('comments-only deny-list → exit 1', () => {
  const r = run(repo('# clients\n\n'), D(CLEAN_BODY));
  check(r.code === 1 && r.out.includes('lists no names'), `${r.code}: ${r.out}`);
});
it('short / generic term → error with line number, term not echoed', () => {
  const r = run(repo('Globex Holdings\nQz\nproject\n'), D(CLEAN_BODY));
  check(r.code === 1 && r.out.includes('line 2:') && r.out.includes('line 3:'), `${r.code}: ${r.out}`);
  check(!r.out.includes('Qz'), 'term echoed');
});
it('run from a subdirectory still finds the deny-list', () => {
  const dir = repo();
  fs.mkdirSync(path.join(dir, 'sub', 'deeper'), { recursive: true });
  expectCat(run(dir, D('Built for Globex Holdings.'), { cwd: path.join(dir, 'sub', 'deeper') }), 'deny-list term', 'globex');
});
it('no git on PATH → walks up to .soch', () => {
  const dir = repo();
  fs.mkdirSync(path.join(dir, 'sub'));
  expectCat(run(dir, D('Built for Globex Holdings.'), { cwd: path.join(dir, 'sub'), e: env({}, EMPTYBIN) }), 'deny-list term', 'globex');
});
it('UTF-16 draft → encoding error', () => {
  const r = run(repo(), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(D(CLEAN_BODY), 'utf16le')]));
  check(r.code === 1 && r.out.includes('encoding: save the draft as UTF-8'), `${r.code}: ${r.out}`);
});
it('title is checked', () => expectCat(run(repo(), D(CLEAN_BODY, '[candidate] Globex Holdings retries')), 'deny-list term', 'globex'));
it('title without [candidate] / no blank line → draft format', () => {
  expectCat(run(repo(), D(CLEAN_BODY, 'Retry budget')), 'draft format');
  expectCat(run(repo(), `# ${TITLE}\n${CLEAN_BODY}\n`), 'draft format');
});
it('unknown flag → exit 2', () => {
  const dir = repo();
  for (const a of [['--fiel'], ['-f'], ['--file', 'extra.md']]) {
    const r = run(dir, D(CLEAN_BODY), { args: a });
    check(r.code === 2 && r.out.includes('usage'), `${a}: ${r.code}: ${r.out}`);
  }
});

// Evasions and heuristics: [label, body line(s), expected category]. All must be caught.
const G = 'deny-list term';
for (const [label, body, cat] of [
  ['core URL + query smuggling', `See ${CORE_URL}/issues/1?c=acme&mail=x@y.com&key=${FAKE_TOKEN}`, 'url'],
  ['core slug glued to an email', 'github.com/sosorno/soch-agentic-workflowjane@evil.com', 'email'],
  ['core slug glued to a name', 'sosorno/soch-agentic-workflowGlobexHoldings', G],
  ['core blob path carries a name', `${CORE_URL}/blob/main/docs/GlobexHoldings.md`, G],
  ['hyphen inside a name', 'Globex-Holdings asked for it.', G],
  ['underscore inside a name', 'Globex_Holdings asked for it.', G],
  ['name glued together', 'GlobexHoldings asked for it.', G],
  ['double space', 'Globex  Holdings asked for it.', G],
  ['line wrap', 'It was Globex\nHoldings that asked.', 'deny-list term (somewhere'],
  ['zero-width space', 'Glo\u200Bbex Holdings asked.', G],
  ['soft hyphen', 'Glo\u00ADbex Hol\u00ADdings asked.', G],
  ['markdown emphasis', 'Glo**bex** _Holdings_ asked.', G],
  ['accent removed', 'Renee Valcourt reviewed it.', G],
  ['accent added', 'Joaquín Rivas reviewed it.', G],
  ['Cyrillic homoglyph → mixed-script', 'Gl\u043Ebex Holdings asked.', 'mixed-script'],
  ['Cyrillic homoglyph → still denied', 'Gl\u043Ebex Holdings asked.', G],
  ['Greek homoglyph', 'Globex \u0397oldings asked.', G],
  ['s3:// URL', 'Data in s3://bucket-a/exports', 'url'],
  ['ssh:// URL', 'Pushed to ssh://git@code-host:22/x', 'url'],
  ['file:// URL', 'Open file:///opt/data/x', 'url'],
  ['ftp:// URL', 'Fetched from ftp://files', 'url'],
  ['IPv4 address', 'The box at 10.20.30.40 was slow.', 'ip'],
  ['hostname, internal TLD', 'Deploys go to ci.example-corp.lan now.', 'hostname'],
  ['hostname, any TLD', 'Metrics live on metrics.acme.zone.', 'hostname'],
  ['UNC path', 'Copied from \\\\fileserver\\share\\q3', 'path'],
  ['relative path outside soch folders', 'Read exports/clients/q3.csv first.', 'path'],
  ['Windows path', 'Stored in D:\\work\\x', 'path'],
  ['home path', 'Stored in ~/work/x', 'path'],
  ['phone with separators', 'Call +1 (555) 010-9999.', 'phone'],
  ['phone with dots', 'Call 555.010.9999.', 'phone'],
  ['obfuscated email (words)', 'Write to jane at example dot org.', 'email'],
  ['obfuscated email (brackets)', 'Write to jane[at]example[dot]org.', 'email'],
  ['money: USD 500', 'It cost USD 500.', 'money'],
  ['money: 500 dollars', 'It cost 500 dollars.', 'money'],
  ['money: 1.5 million', 'A 1.5 million budget.', 'money'],
  ['money: 45k', 'A 45k contract.', 'money'],
  ['money: 4 500 pesos', 'It was 4 500 pesos.', 'money'],
  ['money: symbol', 'It was $120.', 'money'],
  ['figure: 5 digits', 'We migrated 48213 rows.', 'figure'],
  ['figure: 4 digits, not a year', 'We migrated 3500 rows.', 'figure'],
  ['figure: thousands separator', 'We migrated 12,500 rows.', 'figure'],
  ['figure hidden behind an id-like prefix', 'Ticket D-0123456 was it.', 'figure'],
  ['base64-looking run', 'Header: c2VjcmV0LXRva2VuLWZvci1jbGllbnQ9MTIz', 'token'],
  ['GitHub token', `Use ${FAKE_TOKEN}.`, 'token'],
  ['plain email', 'Mail jane@example.org.', 'email'],
]) it(`caught: ${label}`, () => expectCat(run(repo(), D(`Intro line.\n${body}\nOutro line.`)), cat, body.includes('lobex') ? 'globex' : ''));

// --file: only through a fake gh; exactly the checked title/body; --label candidate.
it('--file files exactly the checked bytes via (fake) gh', () => {
  const dir = repo();
  const log = path.join(BASE, `gh-${seq}.json`);
  const r = run(dir, D(CLEAN_BODY), { args: ['--file'], e: fakeEnv(log) });
  check(r.code === 0 && r.out.includes(`redact: filed ${CORE_URL}/issues/999`), `${r.code}: ${r.out}`);
  const got = JSON.parse(fs.readFileSync(log, 'utf8'));
  const exp = ['issue', 'create', '--repo', 'sosorno/soch-agentic-workflow', '--label', 'candidate', '--title', TITLE, '--body-file'];
  check(JSON.stringify(got.argv.slice(0, -1)) === JSON.stringify(exp) && got.argv.length === exp.length + 1, `argv: ${JSON.stringify(got.argv)}`);
  check(got.body === `${CLEAN_BODY}\n`, 'body differs from the checked body');
  check(!fs.existsSync(got.bodyFile), 'temp body file not deleted');
});
it('--file on a dirty draft never calls gh', () => {
  const dir = repo();
  const log = path.join(BASE, `gh-${seq}.json`);
  const r = run(dir, D('Mail jane@example.org.'), { args: ['--file'], e: fakeEnv(log) });
  check(r.code === 1 && !fs.existsSync(log), `${r.code}: gh called or wrong exit: ${r.out}`);
});
it('--file without gh → outbox file, exit 3', () => {
  const dir = repo();
  const draft = D(CLEAN_BODY);
  const r = run(dir, draft, { args: ['--file'], e: env({}, EMPTYBIN) });
  check(r.code === 3 && r.out.includes('docs/harvest-outbox/retry-budget-for-the-executor.md'), `${r.code}: ${r.out}`);
  check(fs.readFileSync(path.join(dir, 'docs', 'harvest-outbox', 'retry-budget-for-the-executor.md'), 'utf8') === draft, 'outbox content differs');
});

// --- runner --------------------------------------------------------------------------
let n = 0;
try {
  for (const [i, [label, fn]] of cases.entries()) {
    try { fn(); n++; console.log(`ok   RT-${i} ${label}`); } catch (e) {
      console.log(`redact.test.js: FAIL RT-${i} (${label}): ${e.message}`);
      process.exitCode = 1;
      break;
    }
  }
} finally { fs.rmSync(BASE, { recursive: true, force: true }); }
if (!process.exitCode) console.log(`redact.test.js: PASS (${n} cases)`);
