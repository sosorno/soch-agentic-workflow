#!/usr/bin/env node
/**
 * decide.test.js — behavioral suite for scripts/decide.js (D-019, D-021, D-022, D-027), TC-1..TC-113, 110 cases
 * (TC-42, TC-43 and TC-59 retired with checkpoint-triage, D-027). TC-97..TC-101 cover the community
 * pre-score: scripts/steward-prescore.js and the publisher's prescore.json validation (a fake gh).
 * TC-102, TC-103 cover the second security review (round 2), TC-104..TC-108 the third, TC-109..TC-113 the fourth
 * (autonomy off by default in 1.0). decide.js runs with an empty home, also as the OS reports it (a preload): no user switch.
 * Zero-dependency: a loopback node:http mock with scripted responses per case; every case
 * runs decide.js in a fresh temp cwd (with docs/, except TC-19) and an explicit env, so the
 * real API and the real TYPESAFE_API_KEY are never reached. Run by scripts/verify.js (check 8i).
 * Last line: `decide.test.js: PASS (N cases)` or `decide.test.js: FAIL <TC-n>: <why>` (exit 1).
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('node:http');
const { spawn } = require('child_process');

const DECIDE = path.join(__dirname, 'decide.js');
const SET_FILE = path.join(__dirname, '..', 'decisions', 'task-routing.json');
const POLICY = JSON.parse(fs.readFileSync(SET_FILE, 'utf8')).policy;
const r2 = (x) => Math.round(x * 100) / 100;
const FIRM_CUT = r2(POLICY.min_confidence + POLICY.confidence_margin);
const NOUL_CUT = r2(POLICY.noul_threshold + POLICY.confidence_margin);
const FAKE_KEY = 'sk-test-DO-NOT-LOG-0123456789';
const MODEL = 'jev-1.13.0';
const REMINDER = 'Jev decision layer off: TYPESAFE_API_KEY is not set, so the session scored tasks as before (D-019). / Capa de decisión Jev apagada: TYPESAFE_API_KEY no está definida, así que la sesión puntuó las tareas como siempre (D-019).';
const AUTH = 'Jev decision layer: TYPESAFE_API_KEY was rejected (HTTP 401), so the session decided as before (D-019). / Capa de decisión Jev: TYPESAFE_API_KEY fue rechazada (HTTP 401), así que la sesión decidió como siempre (D-019).';
const RETIRED = `Jev decision layer: the pinned model ${MODEL} was refused as unknown (retired?), so the session decided as before; upgrade per D-019. / Capa de decisión Jev: el modelo fijado ${MODEL} fue rechazado como desconocido (¿retirado?), así que la sesión decidió como siempre; actualizar según D-019.`;
const mismatch = (r) => `Jev decision layer: answered by ${r}, not the pinned ${MODEL}; its verdicts were not used (D-019). / Capa de decisión Jev: respondió ${r}, no el fijado ${MODEL}; sus veredictos no se usaron (D-019).`;
/** A request id in the documented shape: req_ + 32 lowercase hex. */
const rid = (n) => `req_${String(n).padStart(32, '0')}`;
const UNRECOGNIZED = `Jev decision layer: answered by an unrecognized model, not the pinned ${MODEL}; its verdicts were not used (D-019). / Capa de decisión Jev: respondió un modelo no reconocido, no el fijado ${MODEL}; sus veredictos no se usaron (D-019).`;
const SUMMARY = 'Add one report section to a command definition. One text file, an existing pattern covers it, cheap to redo.';

// --- mock server ---------------------------------------------------------------
let script = () => ({ status: 200, body: answers() });
const hits = [];
const server = http.createServer((req, res) => {
  let data = '';
  req.on('data', (c) => { data += c; });
  req.on('end', () => {
    let body = null;
    try { body = JSON.parse(data); } catch { /* recorded raw */ }
    hits.push({ headers: req.headers, raw: data, body });
    const r = script(hits.length, body);
    const headers = { 'content-type': 'application/json', connection: 'close', 'x-typesafe-request-id': rid(hits.length), ...(r.headers || {}) };
    res.writeHead(r.status, headers);
    res.end(typeof r.body === 'string' ? r.body : JSON.stringify(r.body));
  });
});

// --- answer builders -----------------------------------------------------------
/** A firm score answer at value v (confidence 0.95). */
function firm(v, confidence = 0.95) {
  const lo = Math.floor(v); const frac = v - lo;
  const probabilities = { 0: 0, 1: 0, 2: 0 };
  probabilities[lo] = 1 - frac; if (frac) probabilities[lo + 1] = frac;
  return { type: 'score', score: v, confidence, probabilities, legend: { 0: 'a', 1: 'b', 2: 'c' } };
}
function dist(probabilities, confidence) {
  const score = Object.entries(probabilities).reduce((s, [k, p]) => s + Number(k) * p, 0);
  return { type: 'score', score, confidence, probabilities, legend: { 0: 'a', 1: 'b', 2: 'c' } };
}
function answers(o = {}) {
  return {
    model: o.model || MODEL,
    answers: {
      steps: o.steps || firm(0), ambiguity: o.ambiguity || firm(0),
      blast_radius: o.blast_radius || firm(0), retry_cost: o.retry_cost || firm(0),
      security: { type: 'noul', noul: o.security !== undefined ? o.security : 0.05 },
      debug: { type: 'noul', noul: o.debug !== undefined ? o.debug : 0.05 },
    },
    usage: { input_tokens: 790, output_tokens: 40 },
  };
}

// --- harness -------------------------------------------------------------------
let PORT = 0;
const tmpRoots = [];
function tmpCwd(withDocs = true) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'decide-test-'));
  tmpRoots.push(d);
  if (withDocs) fs.mkdirSync(path.join(d, 'docs'));
  return d;
}
function baseEnv(extra) {
  const env = {};
  for (const k of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE']) if (process.env[k] !== undefined) env[k] = process.env[k];
  return { ...env, SOCH_DECIDE_ENDPOINT: `http://127.0.0.1:${PORT}/v1/systemone`, ...extra };
}
const tasks = (...list) => JSON.stringify({ tasks: list.map((s, i) => (typeof s === 'string' ? { id: `T${i + 1}`, summary: s } : s)) });

// decide.js runs with an empty home and no CLAUDE_CONFIG_DIR unless a case sets them, and a preload (NODE_OPTIONS,
// inherited by the pre-score's own decide.js) points os.userInfo() at that home too: a real soch-autonomy-off in the
// developer's ~/.claude (AW2, W4) never decides a result here, nor in verify.js, which runs this suite.
// Round 5, W6: a second preload, added to every run's NODE_OPTIONS, hides `.soch`, `.git` and `docs` in the temporary
// directory and every directory above it, so a `.soch` the developer keeps above it (in the home directory, say) never
// decides a result. Test-only: production code has no such boundary and honours no variable for it.
let FAKE_HOME = null; let HOME_PRELOAD = null; let BOUND_PRELOAD = null;
const boundTops = () => { const t = os.tmpdir(); let r = t; try { r = fs.realpathSync.native(t); } catch { /* as given */ } return [t, r]; };
const writeBound = (file, tops) => fs.writeFileSync(file, `const fs = require('fs'); const path = require('path'); const win = process.platform === 'win32';
const norm = (p) => (win ? p.toLowerCase() : p); const tops = new Set();
for (const t of ${JSON.stringify(tops)}) for (let d = path.resolve(t); ; d = path.dirname(d)) { tops.add(norm(d)); if (path.dirname(d) === d) break; }
const hidden = (p) => { const r = path.resolve(String(p)); return ['.soch', '.git', 'docs'].includes(path.basename(r).toLowerCase()) && tops.has(norm(path.dirname(r))); };
for (const k of ['lstatSync', 'statSync']) {
  const orig = fs[k];
  fs[k] = function (p, o) {
    if (!hidden(p)) return orig.apply(this, arguments);
    if (o && o.throwIfNoEntry === false) return undefined;
    const e = new Error('ENOENT: hidden by the test boundary'); e.code = 'ENOENT'; throw e;
  };
}
`);
function run(args, { key = true, stdin = tasks(SUMMARY), env = {}, cwd, script: scr = DECIDE } = {}) {
  return new Promise((resolve) => {
    if (!FAKE_HOME) {
      FAKE_HOME = tmpCwd(false); HOME_PRELOAD = path.join(tmpCwd(false), 'home.js'); BOUND_PRELOAD = path.join(tmpCwd(false), 'bound.js');
      fs.writeFileSync(HOME_PRELOAD, `require('os').userInfo = () => ({ username: 'test', uid: -1, gid: -1, shell: null, homedir: ${JSON.stringify(FAKE_HOME)} });\n`);
      writeBound(BOUND_PRELOAD, boundTops());
    }
    // AW5: --public runs only on GitHub Actions; the cases that use it say so, unless they set it themselves
    const ga = args.includes('--public') || scr === PRESCORE ? { GITHUB_ACTIONS: 'true' } : {};
    const e = baseEnv({ HOME: FAKE_HOME, USERPROFILE: FAKE_HOME, NODE_OPTIONS: `--require "${HOME_PRELOAD.replace(/\\/g, '/')}"`, ...ga, ...env });
    e.NODE_OPTIONS = `${e.NODE_OPTIONS ? `${e.NODE_OPTIONS} ` : ''}--require "${BOUND_PRELOAD.replace(/\\/g, '/')}"`;
    if (key) e.TYPESAFE_API_KEY = FAKE_KEY;
    const child = spawn(process.execPath, [scr, ...args], { cwd, env: e });
    let stdout = ''; let stderr = '';
    child.stdout.on('data', (c) => { stdout += c; });
    child.stderr.on('data', (c) => { stderr += c; });
    child.on('close', (code) => resolve({ code, stdout, stderr, cwd }));
    child.stdin.end(stdin === null ? '' : stdin);
  });
}

class Fail extends Error {}
function ok(cond, why) { if (!cond) throw new Fail(why); }

const logPath = (cwd) => path.join(cwd, 'docs', 'decision-log.jsonl');
function readLog(cwd) {
  const p = logPath(cwd);
  if (!fs.existsSync(p)) return [];
  return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}
/** Common assertions for every non-usage case; returns the parsed JSON line. */
function one(r) {
  ok(r.code === 0, `exit ${r.code}, stderr: ${r.stderr.trim()}`);
  const lines = r.stdout.split('\n').filter((l) => l.trim());
  ok(lines.length === 1, `expected 1 stdout line, got ${lines.length}`);
  ok(!r.stdout.includes(FAKE_KEY) && !r.stderr.includes(FAKE_KEY), 'fake key leaked to stdout/stderr');
  const p = logPath(r.cwd);
  if (fs.existsSync(p)) ok(!fs.readFileSync(p, 'utf8').includes(FAKE_KEY), 'fake key leaked to the log');
  return JSON.parse(lines[0]);
}
const approx = (a, b) => Math.abs(a - b) < 0.011;

// --- cases -----------------------------------------------------------------------
const cases = [];
const tc = (name, fn) => cases.push([name, fn]);

tc('TC-1', async () => {
  script = () => ({ status: 200, body: answers() });
  let cwd = tmpCwd();
  const s = one(await run(['--status'], { key: false, cwd }));
  ok(s.enabled === false, 'status enabled should be false');
  ok(s.notice === REMINDER, 'status notice !== REMINDER');
  ok(s.model === MODEL && Array.isArray(s.sets) && s.sets.includes('task-routing'), 'status model/sets');
  cwd = tmpCwd();
  const b = one(await run(['task-routing'], { key: false, cwd, stdin: tasks(SUMMARY, 'Fix a typo in one sentence of a help text.') }));
  ok(b.notice === REMINDER, 'batch notice !== REMINDER');
  ok(b.results.length === 2 && b.results.every((x) => x.status === 'fallback' && x.reason === 'no-key'), 'batch results not fallback/no-key');
  ok(hits.length === 0, `expected 0 hits, got ${hits.length}`);
  ok(!fs.existsSync(logPath(cwd)), 'docs/decision-log.jsonl was created without a key');
});

tc('TC-2', async () => {
  const cwd = tmpCwd();
  const s = one(await run(['--status'], { cwd }));
  ok(s.enabled === true && s.notice === null, 'status with key: enabled true, notice null');
  ok(hits.length === 0, 'status made a request');
  ok(!fs.existsSync(logPath(cwd)), 'status wrote a log');
});

tc('TC-3', async () => {
  script = () => ({ status: 200, body: answers({ steps: firm(1), ambiguity: firm(0.29), blast_radius: firm(0) }) });
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd }));
  const r = o.results[0];
  ok(r.status === 'decided' && r.reason === null, `status ${r.status}/${r.reason}`);
  ok(approx(r.total, 1.29) && r.band === 'lite', `total ${r.total} band ${r.band}`);
  ok(r.executor === 'soch-executor' && r.verifier === 'soch-code-verifier', 'lite roles');
  ok(o.notice === null, 'notice should be null');
  ok(hits.length === 1, `hits ${hits.length}`);
  ok(hits[0].headers.authorization === `Bearer ${FAKE_KEY}`, 'Authorization header');
  ok(hits[0].body.model === MODEL, 'body.model !== MODEL');
  ok(hits[0].body.state.task === SUMMARY && hits[0].body.questions.debug, 'body state/questions');
  const L = readLog(cwd);
  ok(L.length === 1, `log lines ${L.length}`);
  ok(L[0].model === MODEL && L[0].request_id === rid(1) && L[0].usage && L[0].usage.input_tokens === 790, 'log model/request_id/usage');
  ok(L[0].summary === SUMMARY && L[0].policy && L[0].policy.mode === 'live' && L[0].mode === 'live', 'log summary/policy/mode');
  ok(L[0].http_status === 200 && L[0].status === 'decided' && L[0].result.band === 'lite', 'log status/result');
});

tc('TC-4', async () => {
  script = () => ({ status: 200, body: answers({ steps: firm(1), ambiguity: firm(1), blast_radius: firm(1.1) }) });
  const r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(approx(r.total, 3.1), `total ${r.total}`);
  ok(r.status === 'low-confidence' && r.reason === 'loose-band', `status ${r.status}/${r.reason}`);
});

tc('TC-5', async () => {
  script = () => ({ status: 200, body: answers({ ambiguity: dist({ 0: 0.5, 1: 0.4, 2: 0.1 }, r2(FIRM_CUT - 0.01)) }) });
  let r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(r.status === 'decided' && r.band === 'lite', `${r2(FIRM_CUT - 0.01)}: ${r.status} ${r.band}`);
  ok(r.low === 0 && r.high === 2, `${r2(FIRM_CUT - 0.01)} should be loose, range [${r.low},${r.high}]`);
  script = () => ({ status: 200, body: answers({ ambiguity: dist({ 0: 0.5, 1: 0.4, 2: 0.1 }, FIRM_CUT) }) });
  r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(r.status === 'decided' && approx(r.low, 0.6) && approx(r.high, 0.6), `${FIRM_CUT} should be firm, range [${r.low},${r.high}]`);
});

tc('TC-6', async () => {
  script = () => ({ status: 200, body: answers({ steps: firm(1), blast_radius: firm(1), ambiguity: dist({ 0: 0.5, 1: 0.3, 2: 0.2 }, 0.40) }) });
  const r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(r.status === 'low-confidence' && r.reason === 'loose-band', `status ${r.status}`);
  ok(r.high === 4 && r.low === 2, `range [${r.low},${r.high}]`);
});

tc('TC-7', async () => {
  script = () => ({ status: 200, body: answers({ steps: firm(2), ambiguity: firm(2), blast_radius: firm(2), retry_cost: firm(2) }) });
  let r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(r.status === 'decided' && r.band === 'deep' && r.total === 8, `8.0: ${r.status} ${r.band}`);
  ok(r.executor === 'soch-executor' && r.verifier === 'soch-code-verifier', 'deep roles');
  script = () => ({ status: 200, body: answers({ steps: firm(2), ambiguity: firm(2), blast_radius: firm(2), retry_cost: firm(1.6) }) });
  r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(approx(r.total, 7.6) && r.status === 'low-confidence' && r.reason === 'loose-band', `7.6: ${r.status}`);
});

tc('TC-8', async () => {
  script = () => ({ status: 200, body: answers({ model: 'jev-1.14.0' }) });
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].status === 'low-confidence' && o.results[0].reason === 'model-mismatch', `status ${o.results[0].status}`);
  ok(o.notice === mismatch('jev-1.14.0'), 'notice !== MISMATCH');
  const L = readLog(cwd);
  ok(L.length === 1 && typeof L[0].warning === 'string' && L[0].warning.length > 0 && L[0].model === 'jev-1.14.0', 'log warning');
});

tc('TC-9', async () => {
  for (const body of [{ detail: 'Unknown model: jev-1.13.0' }, { error: { type: 'invalid_request', message: 'Unknown model: jev-1.13.0' } }, { detail: [{ loc: ['model'], msg: 'Unknown model: jev-1.13.0' }] }]) {
    script = () => ({ status: 400, body });
    const cwd = tmpCwd();
    const r = await run(['task-routing'], { cwd });
    const o = one(r);
    ok(o.results[0].status === 'fallback' && o.results[0].reason === 'unknown-model', `reason ${o.results[0].reason}`);
    ok(o.notice === RETIRED, 'notice !== RETIRED');
    ok(!rawLog(cwd).includes('Unknown model') && !r.stdout.includes('Unknown model') && !r.stderr.includes('Unknown model'), 'Unknown model text echoed');
  }
  // Non-JSON 400 mentioning it: the text is not parsed, so it is an ordinary 4xx with nothing logged.
  script = () => ({ status: 400, body: 'Unknown model: jev-1.13.0' });
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].reason === 'http-4xx' && o.notice === null, `non-JSON 400: ${o.results[0].reason}`);
  noFreeText(readLog(cwd)[0].error_body, rawLog(cwd), ['Unknown model'], 'non-JSON 400');
});

tc('TC-10', async () => {
  script = () => ({ status: 422, body: { detail: 'questions.steps: field required' } });
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'http-4xx', `reason ${o.results[0].reason}`);
  ok(o.notice === null, 'notice should be null');
  const L = readLog(cwd);
  ok(L[0].http_status === 422 && L[0].error_body && L[0].error_body.error_type === null, `log http_status/body ${JSON.stringify(L[0].error_body)}`);
  noFreeText(L[0].error_body, rawLog(cwd), ['field required', 'questions.steps'], 'TC-10');
});

tc('TC-11', async () => {
  script = () => ({ status: 401, body: { detail: 'Invalid API key' } });
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'auth', `reason ${o.results[0].reason}`);
  ok(o.notice === AUTH, 'notice !== AUTH');
  ok(readLog(cwd).length === 1, 'auth fallback not logged');
});

tc('TC-12', async () => {
  script = (n) => (n === 1 ? { status: 429, headers: { 'retry-after': '0' }, body: { detail: 'slow down' } } : { status: 200, body: answers() });
  let cwd = tmpCwd();
  let o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].status === 'decided', `429→200: ${o.results[0].status}`);
  ok(hits.length === 2 && readLog(cwd)[0].attempts === 2, `attempts ${readLog(cwd)[0] && readLog(cwd)[0].attempts}`);
  hits.length = 0;
  script = () => ({ status: 429, headers: { 'retry-after': '0' }, body: {} });
  cwd = tmpCwd();
  o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].reason === 'rate-limit' && hits.length === 3, `429x3: ${o.results[0].reason}, hits ${hits.length}`);
  ok(readLog(cwd).length === 1 && readLog(cwd)[0].attempts === 3, '429x3 log: one line, attempts 3');
  hits.length = 0;
  script = () => ({ status: 529, headers: { 'retry-after': '0' }, body: {} });
  o = one(await run(['task-routing'], { cwd: tmpCwd() }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'overloaded' && hits.length === 3, `529x3: ${o.results[0].reason}`);
});

tc('TC-13', async () => {
  script = () => ({ status: 500, body: 'boom' });
  const o = one(await run(['task-routing'], { cwd: tmpCwd() }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'server', `reason ${o.results[0].reason}`);
});

tc('TC-14', async () => {
  const closed = await new Promise((resolve) => {
    const s = http.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd, env: { SOCH_DECIDE_ENDPOINT: `http://127.0.0.1:${closed}/v1/systemone` } }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'network', `reason ${o.results[0].reason}`);
  ok(readLog(cwd).length === 1, 'network fallback not logged');
});

tc('TC-15', async () => {
  const bad = [
    ['empty', '   ', null],
    ['too-long', 'word '.repeat(130), null],
    ['non-ascii', 'Agregar una sección al informe de la campaña del niño', 'campa'],
    ['email', 'Notify jane.roe@clientco.example about the change', 'jane.roe'],
    ['url', 'Mirror the page at https://intranet.clientco.example/x in the help text', 'intranet.clientco'],
    ['path', 'Edit the config under C:\\Users\\jroe\\secret now', 'jroe'],
    ['file-name', 'Change the defaults in settings.json for the client', 'settings.json'],
    ['token', 'Rotate the credential abcdefghijklmnopqrstuvwxyz0123456789ABCD today', 'abcdefghijklmnop'],
  ];
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd, stdin: JSON.stringify({ tasks: bad.map(([rule, summary]) => ({ id: rule, summary })) }) }));
  ok(hits.length === 0, `guard made ${hits.length} requests`);
  bad.forEach(([rule], i) => {
    const r = o.results[i];
    ok(r.status === 'fallback' && r.reason === 'redaction-guard' && r.rule === rule, `${rule}: got ${r.reason}/${r.rule}`);
  });
  const raw = fs.readFileSync(logPath(cwd), 'utf8');
  const L = readLog(cwd);
  ok(L.length === bad.length, `log lines ${L.length}`);
  bad.forEach(([rule, , needle], i) => {
    ok(L[i].summary === `[withheld: ${rule}]`, `${rule}: log summary ${L[i].summary}`);
    if (needle) ok(!raw.includes(needle), `${rule}: offending text in the log`);
  });
});

tc('TC-16', async () => {
  script = () => ({ status: 200, body: answers({ security: r2(NOUL_CUT + 0.01) }) });
  let r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(JSON.stringify(r.flags) === '["security"]', `${r2(NOUL_CUT + 0.01)} flags ${JSON.stringify(r.flags)}`);
  script = () => ({ status: 200, body: answers({ security: r2(NOUL_CUT - 0.01) }) });
  r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(JSON.stringify(r.flags) === '[]', `${r2(NOUL_CUT - 0.01)} flags ${JSON.stringify(r.flags)}`);
  script = () => ({ status: 200, body: answers({ debug: 0.9 }) });
  r = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
  ok(JSON.stringify(r.flags) === '["debug"]', `debug flags ${JSON.stringify(r.flags)}`);
});

tc('TC-17', async () => {
  script = () => ({ status: 200, body: answers({ model: 'jev-9.9.9', steps: firm(1), ambiguity: firm(1), blast_radius: firm(1), retry_cost: firm(1) }) });
  const cwd = tmpCwd();
  const fx = path.join(cwd, 'fx.json');
  fs.writeFileSync(fx, JSON.stringify({ set: 'task-routing', tasks: [{ id: 'X1', summary: SUMMARY, expected: { score: 4, signals: [1, 1, 1, 1] } }] }));
  const o = one(await run(['task-routing', '--shadow', '--model', 'jev-9.9.9', '--in', fx], { cwd, stdin: null }));
  ok(o.results.length === 1 && o.results.every((r) => r.status === 'shadow'), 'shadow statuses');
  ok(hits.length === 1 && hits[0].body.model === 'jev-9.9.9', 'body.model !== jev-9.9.9');
  ok(readLog(cwd)[0].mode === 'shadow' && readLog(cwd)[0].model_requested === 'jev-9.9.9', 'log mode shadow');
  ok(o.shadow_report && o.shadow_report.band_agreement === '1/1', `band_agreement ${o.shadow_report && o.shadow_report.band_agreement}`);
  hits.length = 0;
  const u = await run(['task-routing', '--model', 'jev-9.9.9'], { cwd: tmpCwd() });
  ok(u.code === 2 && u.stdout === '' && hits.length === 0, `--model without --shadow: exit ${u.code}, hits ${hits.length}`);
});

tc('TC-18', async () => {
  script = () => ({ status: 200, body: answers() });
  const root = tmpCwd();
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.mkdirSync(path.join(root, 'decisions'));
  fs.copyFileSync(DECIDE, path.join(root, 'scripts', 'decide.js'));
  const set = JSON.parse(fs.readFileSync(SET_FILE, 'utf8'));
  set.policy.mode = 'shadow';
  fs.writeFileSync(path.join(root, 'decisions', 'task-routing.json'), JSON.stringify(set));
  const o = one(await run(['task-routing'], { cwd: root, script: path.join(root, 'scripts', 'decide.js') }));
  ok(o.results[0].status === 'shadow' && o.results[0].reason === 'shadow', `status ${o.results[0].status}`);
  ok(readLog(root)[0].policy.mode === 'shadow', 'policy snapshot mode');
});

tc('TC-19', async () => {
  script = () => ({ status: 200, body: answers() });
  const cwd = tmpCwd(false);
  const o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].status === 'decided', `status ${o.results[0].status}`);
  ok(!fs.existsSync(path.join(cwd, 'docs')), 'docs/ or a log file was created');
});

tc('TC-20', async () => {
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd, env: { SOCH_DECIDE_ENDPOINT: 'http://example.com/v1' } }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'bad-endpoint', `reason ${o.results[0].reason}`);
  ok(hits.length === 0, 'request made');
  ok(readLog(cwd).length === 1 && readLog(cwd)[0].http_status === null, 'bad-endpoint not logged');
  const t = one(await run(['task-routing'], { cwd: tmpCwd(), env: { SOCH_DECIDE_ENDPOINT: `http://127.0.0.1:${PORT}@example.com/v1` } }));
  ok(t.results[0].reason === 'bad-endpoint' && hits.length === 0, 'userinfo trick accepted');
});

tc('TC-21', async () => {
  let r = await run(['no-such-set'], { cwd: tmpCwd() });
  ok(r.code === 2 && r.stdout === '', `unknown set: exit ${r.code}, stdout ${JSON.stringify(r.stdout)}`);
  r = await run(['task-routing'], { cwd: tmpCwd(), stdin: '{"tasks": [' });
  ok(r.code === 2 && r.stdout === '', `malformed stdin: exit ${r.code}`);
  r = await run(['../package'], { cwd: tmpCwd() });
  ok(r.code === 2 && r.stdout === '', 'path-like set accepted');
  ok(hits.length === 0, 'usage error made a request');
});

tc('TC-22', async () => {
  script = () => ({ status: 200, body: answers({ steps: firm(1) }) });
  const cwd = tmpCwd();
  const logFile = path.join(cwd, 'old.jsonl');
  const line = (o) => JSON.stringify({ ts: '2026-09-30T00:00:00Z', model_requested: MODEL, status: 'decided', ...o });
  fs.writeFileSync(logFile, [
    line({ set: 'task-routing', mode: 'live', task: 'R1', summary: SUMMARY, result: { total: 1, low: 1, high: 1, band: 'lite', flags: [] }, answers: { steps: { score: 1 }, ambiguity: { score: 0 }, blast_radius: { score: 0 }, retry_cost: { score: 0 } } }),
    line({ set: 'task-routing', mode: 'live', task: 'R2', summary: 'Fix a typo in one sentence of a help text.', result: { total: 4, low: 4, high: 4, band: 'standard', flags: [] } }),
    line({ set: 'task-routing', mode: 'shadow', task: 'R3', summary: SUMMARY, result: { total: 1, band: 'lite' } }),
    line({ set: 'clarity-gate', mode: 'live', task: 'R4', summary: SUMMARY, result: {} }),
  ].join('\n') + '\n');
  const o = one(await run(['task-routing', '--shadow', '--replay', logFile], { cwd, stdin: null }));
  ok(o.results.length === 2 && o.results.every((r) => r.baseline && typeof r.baseline.total === 'number'), `items ${o.results.length}`);
  ok(o.results.map((r) => r.id).join() === 'R1,R2' && hits.length === 2, 'replay items');
  ok(o.shadow_report && o.shadow_report.n === 2 && o.shadow_report.band_agreement === '1/2' && o.shadow_report.downgrades === 1, `report ${JSON.stringify(o.shadow_report)}`);
});

tc('TC-23', async () => {
  script = () => { const b = answers(); delete b.answers.debug; return { status: 200, body: b }; };
  const o = one(await run(['task-routing'], { cwd: tmpCwd() }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'bad-response', `reason ${o.results[0].reason}`);
});

// --- hardening (security audit of 16a) --------------------------------------------
/** No prefix of `secret` of length >= min appears in any of `texts`. */
function noPrefix(texts, secret, min, what) {
  for (let n = min; n <= secret.length; n++) {
    const p = secret.slice(0, n);
    texts.forEach((t, i) => ok(!t.includes(p), `${what}: ${n}-char key prefix leaked in ${['stdout', 'stderr', 'log'][i]}`));
  }
}
const EB_KEYS = '["error_type","len","truncated","sha256"]';
/** A 4xx error_body carries no API free text: exactly EB_KEYS, and none of `words` in the raw log. */
function noFreeText(eb, raw, words, what) {
  ok(JSON.stringify(Object.keys(eb)) === EB_KEYS && /^[0-9a-f]{12}$/.test(eb.sha256), `${what}: error_body ${JSON.stringify(eb)}`);
  ok(!('message' in eb) && !('detail' in eb), `${what}: message/detail logged`);
  for (const w of words) ok(!raw.includes(w), `${what}: API text "${w}" in the log`);
}
const rawLog = (cwd) => (fs.existsSync(logPath(cwd)) ? fs.readFileSync(logPath(cwd), 'utf8') : '');

tc('TC-24', async () => {
  // The key straddles the 200-char error_body cut: scrub must run before the slice.
  for (const at of [186, 190, 195]) {
    script = () => ({ status: 403, body: `forbidden: ${'x'.repeat(at - 11)}${FAKE_KEY} was not accepted here` });
    const cwd = tmpCwd();
    const r = await run(['task-routing'], { cwd });
    const o = one(r);
    ok(o.results[0].reason === 'http-4xx', `reason ${o.results[0].reason}`);
    noPrefix([r.stdout, r.stderr, rawLog(cwd)], FAKE_KEY, 8, `403 key at ${at}`);
    const eb = readLog(cwd)[0].error_body; // not JSON → only length + hash prefix, never the text
    ok(eb.error_type === null, `non-JSON error_type ${eb.error_type}`);
    noFreeText(eb, rawLog(cwd), ['forbidden', 'not accepted'], `403 key at ${at}`);
  }
  // A key-shaped token that is not our key is stripped too.
  const other = 'sk-live-OTHERKEY-9876543210';
  script = () => ({ status: 403, body: { error_type: 'forbidden', message: `denied ${'yy '.repeat(50)}Bearer ${other}` } });
  const cwd = tmpCwd();
  const r = await run(['task-routing'], { cwd });
  one(r);
  noPrefix([r.stdout, r.stderr, rawLog(cwd)], other, 8, 'foreign key-shaped token');
  const fe = readLog(cwd)[0].error_body;
  ok(fe.error_type === 'forbidden', `JSON error_type ${JSON.stringify(fe)}`);
  noFreeText(fe, rawLog(cwd), ['denied', 'Bearer'], 'JSON 403');
  // error_type outside ^[a-z_]{1,40}$ is dropped
  for (const t of ['Forbidden', 'invalid-request', 'a.b', 'x'.repeat(41), 'bad key here']) {
    script = () => ({ status: 403, body: { error_type: t, message: 'nope' } });
    const c2 = tmpCwd();
    one(await run(['task-routing'], { cwd: c2 }));
    ok(readLog(c2)[0].error_body.error_type === null, `error_type ${t} kept`);
  }
});

tc('TC-25', async () => {
  // Full key echoed in a 422 body and in a 200 `model`: only scrub() stands between it and the output.
  script = () => ({ status: 422, body: { detail: `key ${FAKE_KEY} is not allowed for this model` } });
  let cwd = tmpCwd();
  one(await run(['task-routing'], { cwd }));
  noFreeText(readLog(cwd)[0].error_body, rawLog(cwd), ['is not allowed', FAKE_KEY], '422 with key');
  script = () => ({ status: 200, body: answers({ model: FAKE_KEY }) });
  cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].reason === 'model-mismatch' && o.results[0].model === null, `200 model: ${o.results[0].reason}/${o.results[0].model}`);
  ok(o.notice === UNRECOGNIZED, '200 model: notice echoes it');
  const L = readLog(cwd)[0];
  ok(L.model === null && !L.warning.includes(FAKE_KEY.slice(0, 8)), '200 model: log echoes it');
});

tc('TC-26', async () => {
  // Internal error (a set whose policy breaks evaluate): one JSON line, exit 0, never block the caller.
  script = () => ({ status: 200, body: answers() });
  const root = tmpCwd();
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.mkdirSync(path.join(root, 'decisions'));
  fs.copyFileSync(DECIDE, path.join(root, 'scripts', 'decide.js'));
  const set = JSON.parse(fs.readFileSync(SET_FILE, 'utf8'));
  set.policy.cutoffs = 5;
  fs.writeFileSync(path.join(root, 'decisions', 'task-routing.json'), JSON.stringify(set));
  const o = one(await run(['task-routing'], { cwd: root, script: path.join(root, 'scripts', 'decide.js') }));
  ok(typeof o.error === 'string' && o.error.length <= 200 && Array.isArray(o.results) && o.results.length === 0, `error line ${JSON.stringify(o)}`);
});

tc('TC-27', async () => {
  script = () => ({ status: 307, headers: { location: `http://127.0.0.1:${PORT}/elsewhere` }, body: '' });
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'network', `307: ${o.results[0].status}/${o.results[0].reason}`);
  ok(hits.length === 1, `redirect followed: ${hits.length} hits`);
});

tc('TC-28', async () => {
  const good = JSON.stringify(answers());
  const bodies = [
    ['score out of range', answers({ steps: { ...firm(0), score: 5 } })],
    ['score as string', answers({ steps: { ...firm(0), score: '1' } })],
    ['confidence Infinity', good.replace('"confidence":0.95', '"confidence":1e999')],
    ['confidence > 1', answers({ steps: firm(0, 1.5) })],
    ['noul < 0', answers({ security: -0.5 })],
    ['noul Infinity', good.replace(/"noul":0\.05/, '"noul":1e999')],
    ['probability key', answers({ steps: { ...firm(0), probabilities: { x: 1 } } })],
    ['probability level > top', answers({ steps: { ...firm(0), probabilities: { 7: 1 } } })],
    ['probability > 1', answers({ steps: { ...firm(0), probabilities: { 0: 2 } } })],
  ];
  for (const [what, body] of bodies) {
    script = () => ({ status: 200, body });
    const o = one(await run(['task-routing'], { cwd: tmpCwd() }));
    ok(o.results[0].status === 'fallback' && o.results[0].reason === 'bad-response', `${what}: ${o.results[0].status}/${o.results[0].reason}`);
  }
});

tc('TC-29', async () => {
  const evil = `evil <b>model</b> ${'z'.repeat(200)}`;
  script = () => {
    const b = answers({ model: evil });
    b.usage = { input_tokens: 5, output_tokens: 'NaN', note: 'free text from the api', nested: { a: 1 } };
    return { status: 200, headers: { 'x-typesafe-request-id': 'bad id with spaces' }, body: b };
  };
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd }));
  const r = o.results[0];
  ok(r.status === 'low-confidence' && r.reason === 'model-mismatch' && r.model === null && r.request_id === null, `malformed model: ${JSON.stringify(r)}`);
  ok(o.notice === `Jev decision layer: answered by an unrecognized model, not the pinned ${MODEL}; its verdicts were not used (D-019). / Capa de decisión Jev: respondió un modelo no reconocido, no el fijado ${MODEL}; sus veredictos no se usaron (D-019).`, `notice ${o.notice}`);
  const raw = rawLog(cwd);
  ok(!raw.includes('evil') && !(JSON.stringify(o)).includes('evil'), 'malformed model echoed');
  const L = readLog(cwd)[0];
  ok(JSON.stringify(L.usage) === '{"input_tokens":5}', `usage not whitelisted: ${JSON.stringify(L.usage)}`);
  ok(L.model === null && L.request_id === null && L.warning.length <= 600, 'log model/request_id/warning');
});

tc('TC-30', async () => {
  for (const id of ['T 1', 'a/b', 'x'.repeat(65), '', 'T1\n']) {
    const r = await run(['task-routing'], { cwd: tmpCwd(), stdin: JSON.stringify({ tasks: [{ id, summary: SUMMARY }] }) });
    ok(r.code === 2 && r.stdout === '', `id ${JSON.stringify(id)}: exit ${r.code}`);
  }
  ok(hits.length === 0, 'bad id made a request');
  script = () => ({ status: 200, body: answers() });
  const cwd = tmpCwd();
  const logFile = path.join(cwd, 'old.jsonl');
  const line = (task) => JSON.stringify({ ts: '2026-09-30T00:00:00Z', set: 'task-routing', mode: 'live', model_requested: MODEL, status: 'decided', task, summary: SUMMARY, result: { total: 0, band: 'lite' } });
  fs.writeFileSync(logFile, [line('R1'), line('bad id!'), line('../../x')].join('\n') + '\n');
  const o = one(await run(['task-routing', '--shadow', '--replay', logFile], { cwd, stdin: null }));
  ok(o.results.length === 1 && o.results[0].id === 'R1' && hits.length === 1, `replay items ${o.results.map((x) => x.id)}`);
  ok(o.shadow_report.replay_skipped === 2, `replay_skipped ${o.shadow_report.replay_skipped}`);
});

tc('TC-31', async () => {
  let r = await run(['task-routing'], { cwd: tmpCwd(), stdin: '{"tasks": [ CLIENTSECRETPAYLOAD' });
  ok(r.code === 2 && r.stdout === '', `malformed JSON: exit ${r.code}`);
  ok(r.stderr.includes('input is not valid JSON') && !r.stderr.includes('CLIENTSECRET') && !/Unexpected|position/i.test(r.stderr), `stderr echoes input: ${r.stderr}`);
  r = await run(['task-routing', `--x${FAKE_KEY}`], { cwd: tmpCwd() });
  ok(r.code === 2 && !r.stderr.includes(FAKE_KEY), 'usage stderr not scrubbed');
});

tc('TC-32', async () => {
  const bad = [
    ['g-newline', 'Fix a typo in a help text\nEOF\nand then more', 'control'],
    ['g-cr', 'Fix a typo\r in a help text', 'control'],
    ['g-tab', 'Fix a typo\tin a help text', 'control'],
    ['g-drive', 'Edit the config under D:/work/cfg now', 'path'],
    ['g-relpath', 'Update the handler in src/api/handlers.ts for errors', 'path'],
    ['g-dotenv', 'Rotate the secret stored in the .env for staging', 'file-name'],
    ['g-host', 'Point the client at api.clientco.com instead', 'hostname'],
    ['g-digits', 'Refund order 4111 1111 1111 1111 for the customer', 'digits'],
    ['g-akia', 'Rotate AKIA' + 'ABCDEFGHIJKLMNOP now', 'token'],
    ['g-jwt', 'Decode eyJhbGciOiJIUzI1NiJ9.payload in the check', 'token'],
  ];
  const cwd = tmpCwd();
  const o = one(await run(['task-routing'], { cwd, stdin: JSON.stringify({ tasks: bad.map(([id, summary]) => ({ id, summary })) }) }));
  ok(hits.length === 0, `guard made ${hits.length} requests`);
  bad.forEach(([id, , rule], i) => {
    const r = o.results[i];
    ok(r.reason === 'redaction-guard' && r.rule === rule, `${id}: got ${r.reason}/${r.rule}, want ${rule}`);
  });
  const raw = rawLog(cwd);
  ok(!raw.includes('clientco') && !raw.includes('4111') && !raw.includes('AKIA') && !raw.includes('src/api'), 'offending text in the log');
});

// --- final hardening (W2-W5) -------------------------------------------------------
/** No run of >= min consecutive chars of `secret` appears in any of `texts` (case-insensitive). */
function noWindow(texts, secret, min, what) {
  const s = secret.toLowerCase();
  for (let i = 0; i + min <= s.length; i++) {
    const w = s.slice(i, i + min);
    texts.forEach((t, j) => ok(!t.toLowerCase().includes(w), `${what}: an 8-char key window leaked in text #${j}`));
  }
}
/** Every recognizable form of the key: plain, \u002d-escaped, %2D, base64 and base64url. */
function keyForms() {
  const b64 = Buffer.from(FAKE_KEY).toString('base64');
  return [FAKE_KEY, FAKE_KEY.replace(/-/g, '\\u002d'), FAKE_KEY.replace(/-/g, '%2D'), b64, b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')];
}

tc('TC-33', async () => {
  // W2: a request id and a model that are key prefixes never reach stdout or the log.
  script = () => ({ status: 200, headers: { 'x-typesafe-request-id': FAKE_KEY.slice(0, 20) }, body: answers({ model: FAKE_KEY.slice(0, 12) }) });
  const cwd = tmpCwd();
  const r = await run(['task-routing'], { cwd });
  const o = one(r);
  ok(o.results[0].request_id === null && o.results[0].model === null && o.notice === UNRECOGNIZED, `ids echoed: ${JSON.stringify(o.results[0])}`);
  noWindow([r.stdout, r.stderr, rawLog(cwd)], FAKE_KEY, 8, 'key-prefix ids');
  const L = readLog(cwd)[0];
  ok(L.request_id === null && L.model === null, 'log ids');
  // Shape-valid ids pass; off-shape ones (old style, upper-case hex, alias or short model) do not.
  for (const [hdr, model, wantRid, wantModel] of [
    [rid(7), 'jev-1.14.0', rid(7), 'jev-1.14.0'],
    ['req-7', 'jev-latest', null, null],
    [`req_${'A'.repeat(32)}`, 'jev-1.13', null, null],
  ]) {
    script = () => ({ status: 200, headers: { 'x-typesafe-request-id': hdr }, body: answers({ model }) });
    const x = one(await run(['task-routing'], { cwd: tmpCwd() })).results[0];
    ok(x.request_id === wantRid && x.model === wantModel, `${hdr}/${model}: got ${x.request_id}/${x.model}`);
  }
});

tc('TC-34', async () => {
  // W3: a 4xx body logs no API free text at all, so no transform of the key (encoded, dotted,
  // spaced, fullwidth, split across detail[]) can reach the log.
  const b64 = Buffer.from(FAKE_KEY).toString('base64');
  const shapes = [
    ['u002d-escaped', JSON.stringify({ error_type: 'invalid_request', message: `bad key ${FAKE_KEY}` }).replace(/-/g, '\\u002d')],
    ['%2D', JSON.stringify({ error_type: 'invalid_request', message: `bad key ${FAKE_KEY.replace(/-/g, '%2D')}` })],
    ['base64', JSON.stringify({ error_type: 'invalid_request', detail: `token ${b64} rejected` })],
    ['base64 glued', JSON.stringify({ error_type: 'invalid_request', detail: `token xy${b64} rejected` })],
    ['split in two fields', JSON.stringify({ error_type: FAKE_KEY.slice(0, 14), message: FAKE_KEY.slice(14) })],
    ['not JSON', `plain text ${FAKE_KEY} ${b64}`],
    ['double %-encoded', JSON.stringify({ error_type: 'invalid_request', message: `bad key ${encodeURIComponent(encodeURIComponent(FAKE_KEY)).replace(/-/g, '%252D')}` })],
    ['interleaved dots', JSON.stringify({ error_type: 'invalid_request', message: `bad key ${FAKE_KEY.split('').join('.')}` })],
    ['spaced', JSON.stringify({ error_type: 'invalid_request', message: `bad key ${FAKE_KEY.split('').join(' ')}` })],
    ['fullwidth', JSON.stringify({ error_type: 'invalid_request', message: `bad key ${[...FAKE_KEY].map((c) => (c > ' ' && c < '\x7f' ? String.fromCharCode(c.charCodeAt(0) + 0xFEE0) : c)).join('')}` })],
    ['detail[] join', JSON.stringify({ error_type: 'invalid_request', detail: [{ msg: `bad key ${FAKE_KEY.slice(0, 10)}` }, { msg: FAKE_KEY.slice(10) }] })],
  ];
  ok(FAKE_KEY.slice(0, 14).length >= 8 && FAKE_KEY.slice(14).length >= 8, 'split halves must be >= 8 chars');
  for (const [what, body] of shapes) {
    script = () => ({ status: 400, body });
    const cwd = tmpCwd();
    const r = await run(['task-routing'], { cwd });
    const o = one(r);
    ok(o.results[0].reason === 'http-4xx', `${what}: reason ${o.results[0].reason}`);
    const raw = rawLog(cwd);
    for (const form of keyForms()) noWindow([r.stdout, r.stderr, raw], form, 8, what);
    const eb = readLog(cwd)[0].error_body;
    // No message/detail text is logged at all, in any form.
    noFreeText(eb, raw, ['bad key', 'token', 'rejected', 'plain text'], what);
    ok(eb.len > 0, `${what}: len ${eb.len}`);
    if (what === 'split in two fields') ok(eb.error_type === null, `split: ${JSON.stringify(eb)}`);
    else if (what === 'not JSON') ok(eb.error_type === null, `${what}: error_type ${eb.error_type}`);
    else ok(eb.error_type === 'invalid_request', `${what}: error_type ${eb.error_type}`);
  }
});

tc('TC-35', async () => {
  // W4: a 1 MB '-eyJ' body is read to 64 KB only and processed fast, as a 4xx and as a 200.
  const big = '-eyJ'.repeat(256 * 1024);
  for (const [status, want] of [[400, 'http-4xx'], [422, 'http-4xx'], [200, 'bad-response']]) {
    script = () => ({ status, body: big });
    const cwd = tmpCwd();
    const t0 = Date.now();
    const o = one(await run(['task-routing'], { cwd }));
    const ms = Date.now() - t0;
    ok(o.results[0].reason === want, `${status}: reason ${o.results[0].reason}`);
    ok(ms < 1000, `${status}: took ${ms} ms`);
    if (status !== 200) {
      const eb = readLog(cwd)[0].error_body;
      ok(eb.truncated === true && eb.len <= 64 * 1024 && eb.error_type === null, `${status}: ${JSON.stringify(eb)}`);
      noFreeText(eb, rawLog(cwd), ['eyJ'], `${status} big`);
    }
  }
});

tc('TC-36', async () => {
  // W5: the guard blocks identifying shapes and lets ordinary engineering prose through (in-process).
  delete process.env.TYPESAFE_API_KEY; // the module reads the key at load; the guard never needs it
  const { guard } = require(DECIDE);
  const MUST_BLOCK = [
    'Refund order 1.020.345.678 for the customer',
    'Refund card 4111.1111.1111.1111 today',
    'Refund card 4111_1111_1111_1111 today',
    'Allow traffic from 10.20.30.40 only',
    'Allow 2001:0db8:85a3:0000:0000:8a2e:0370:7334 only',
    'Bind the service to ::1 only',
    'Route fe80::1ff:fe23:4567:890a through the proxy',
    'Point the client at api.clientco.mx instead',
    ...['mx', 'ar', 'cl', 'pe', 'br', 'ec', 'uy', 've', 'bo', 'py', 'gov', 'edu', 'info', 'xyz', 'cloud', 'internal', 'local', 'com', 'io']
      .map((tld) => `Point the client at portal.clientco.${tld} instead`),
    'Read the keys under ~/secrets first',
    'Load ./config before the run',
    'Load ../shared before the run',
    'Read /etc/hosts on the box',
    'Edit the config under D:/work/cfg now',
    'Update the handler in src/api/handlers.ts for errors',
    'Rotate the value in .envrc for staging',
    'Send the report to jane@localhost',
  ];
  const MUST_PASS = [
    'Create/update/delete endpoints follow an existing pattern',
    'Refactor a helper used by 1/1/1 callers',
    'Split client/server/db errors into three classes',
    'Add a Node.js script that prints a summary',
    'Add a config flag and update two docs files; tests exist',
    'Rename one option, i.e. a single flag, in one file',
    'Touch two files, e.g. a test and its helper',
    'Bump the manifest to v0.16.0 and note it in the changelog',
    'Use std::fs to read one file in a Rust helper',
    'Wire a React.js widget and an ASP.NET endpoint to one form',
  ];
  for (const s of MUST_BLOCK) ok(guard(s) !== null, `not blocked: ${s}`);
  for (const s of MUST_PASS) ok(guard(s) === null, `blocked (${guard(s)}): ${s}`);
  // The committed calibration fixtures and live-log summaries are all guard-clean.
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'decisions', 'calibration', 'task-routing.fixtures.json'), 'utf8'));
  ok(Array.isArray(fx.tasks) && fx.tasks.length === 14, 'expected 14 calibration fixtures');
  for (const t of fx.tasks) ok(guard(t.summary) === null, `fixture ${t.id} blocked: ${guard(t.summary)}`);
  // D-021 fixtures (FX2): 10 / 9 items, every summary guard-clean (option-pick's: TC-80).
  for (const [set, count] of [['clarity-gate', 10], ['verify-escalation', 9]]) {
    const f = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'decisions', 'calibration', `${set}.fixtures.json`), 'utf8'));
    ok(f.set === set && Array.isArray(f.tasks) && f.tasks.length === count, `${set}: expected ${count} fixtures`);
    for (const t of f.tasks) ok(guard(t.summary) === null, `${set} fixture ${t.id} blocked: ${guard(t.summary)}`);
  }
  // D-022 fixtures (FX3): 10 / 12 items, guard-clean, and every `ref` valid (E3.3): a keyless run exits 0, all no-key.
  for (const [set, count] of [['handoff-triage', 10], ['curate-score', 12]]) {
    const file = path.join(__dirname, '..', 'decisions', 'calibration', `${set}.fixtures.json`);
    const f = JSON.parse(fs.readFileSync(file, 'utf8'));
    ok(f.set === set && Array.isArray(f.tasks) && f.tasks.length === count, `${set}: expected ${count} fixtures`);
    for (const t of f.tasks) ok(guard(t.summary) === null, `${set} fixture ${t.id} blocked: ${guard(t.summary)}`);
    const cwd = tmpCwd();
    const o = one(await run([set, '--in', file], { key: false, cwd, stdin: null }));
    ok(o.results.length === count && o.results.every((r) => r.status === 'fallback' && r.reason === 'no-key'), `${set} fixtures keyless: ${JSON.stringify(o.results.map((r) => r.reason))}`);
    ok(!fs.existsSync(logPath(cwd)), `${set}: keyless fixture run wrote a log`);
  }
  const logFile = path.join(__dirname, '..', 'docs', 'decision-log.jsonl');
  if (fs.existsSync(logFile)) {
    for (const l of fs.readFileSync(logFile, 'utf8').split(/\r?\n/).filter(Boolean).map((x) => JSON.parse(x))) {
      if (typeof l.summary === 'string' && !l.summary.startsWith('[withheld')) ok(guard(l.summary) === null, `log ${l.task} blocked: ${guard(l.summary)}`);
    }
  }
});

// --- D-021 sets (16b): clarity-gate, verify-escalation ------------------------------------
const loadSetFile = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'decisions', `${name}.json`), 'utf8'));
const CG = loadSetFile('clarity-gate');
const VE = loadSetFile('verify-escalation');
// Cuts derive from each set's policy, never literals (learnings 2026-09-30).
const NOUL_YES = r2(CG.policy.noul_threshold + CG.policy.confidence_margin);
const NOUL_NO = r2(1 - NOUL_YES);
const CHOICE_CUT = r2(VE.policy.min_confidence + VE.policy.confidence_margin);
const [READY, CLARIFY] = CG.policy.order;
const [REDELEGATE, ESCALATE, CHECKPOINT] = VE.policy.order;
const CG_CLEAR = 0.05; // well below NOUL_NO: every clarity-gate Noul is clear when firmly false
const PHASE = 'Add a command option that prints the installed version and exits. Done when it prints the manifest version and exits without error.';
const FAILURE = 'The reviewer found one missing test case and a typo in one message. First failure on this task.';

/** A nouls-set answer body: every Noul of `set` from `values`, default = its clear side. */
function nouls(set, values = {}, model = MODEL) {
  const a = {};
  for (const q of Object.keys(set.questions)) {
    const clearVal = set.policy.clear_when[q] ? 0.95 : CG_CLEAR;
    a[q] = { type: 'noul', noul: values[q] !== undefined ? values[q] : clearVal };
  }
  return { model, answers: a, usage: { input_tokens: 500, output_tokens: 20 } };
}
/** A verify-escalation answer body. */
function choiceBody(choice, confidence, probabilities, model = MODEL) {
  const probs = probabilities || Object.fromEntries(VE.policy.order.map((k) => [k, k === choice ? confidence : r2((1 - confidence) / 2)]));
  return { model, answers: { next_step: { type: 'choice', choice, confidence, probabilities: probs } }, usage: { input_tokens: 500, output_tokens: 10 } };
}
const items = (...list) => JSON.stringify({ tasks: list });
/** TC-18 technique: a temp root holding decide.js and a copy of one set with `mutate` applied. */
function mirror(set, mutate) {
  const root = set.policy.proceed ? optCwd() : tmpCwd(); // a proceed set: an opted-in project (D-027 fourth amendment)
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.mkdirSync(path.join(root, 'decisions'));
  fs.copyFileSync(DECIDE, path.join(root, 'scripts', 'decide.js'));
  const copy = JSON.parse(JSON.stringify(set));
  mutate(copy);
  fs.writeFileSync(path.join(root, 'decisions', `${set.set}.json`), JSON.stringify(copy));
  return { root, script: path.join(root, 'scripts', 'decide.js') };
}

tc('TC-37', async () => {
  script = () => ({ status: 200, body: nouls(CG) });
  const cwd = tmpCwd();
  const r = one(await run(['clarity-gate'], { cwd, stdin: items({ id: 'P1', summary: PHASE, floor: READY }) })).results[0];
  ok(r.status === 'decided' && r.reason === null && r.verdict === READY && r.action === READY && r.floor === READY, `result ${JSON.stringify(r)}`);
  ok(JSON.stringify(r.flags) === '[]' && r.choice === null && r.confidence === null, `flags/choice ${JSON.stringify(r)}`);
  ok(hits.length === 1 && JSON.stringify(Object.keys(hits[0].body.state)) === '["phase"]' && hits[0].body.state.phase === PHASE, 'request state');
  ok(JSON.stringify(Object.keys(hits[0].body)) === '["model","state","questions"]', `body keys ${Object.keys(hits[0].body)}`);
  ok(!hits[0].raw.includes('"floor"') && !hits[0].raw.includes('"actual"'), 'floor/actual sent to the API');
  const L = readLog(cwd);
  ok(L.length === 1 && L[0].set === 'clarity-gate' && L[0].floor === READY && !('actual' in L[0]) && L[0].result.verdict === READY, `log ${JSON.stringify(L[0])}`);
  ok(L[0].model === MODEL && L[0].request_id === rid(1) && L[0].usage && L[0].usage.input_tokens === 500 && L[0].policy && L[0].policy.evaluate === 'nouls', 'log model/request_id/usage/policy');
  ok(L[0].result.live_status === 'decided' && L[0].result.action === READY && L[0].answers.scope_open.noul === CG_CLEAR, 'log result/answers');
  // Guard G applies to every set.
  hits.length = 0;
  const g = one(await run(['clarity-gate'], { cwd: tmpCwd(), stdin: items({ id: 'P1', summary: 'Mirror the page at https://intranet.clientco.example/x in the help', floor: READY }) })).results[0];
  ok(g.status === 'fallback' && g.reason === 'redaction-guard' && g.action === READY && hits.length === 0, `guard: ${JSON.stringify(g)}, hits ${hits.length}`);
});

tc('TC-38', async () => {
  script = () => ({ status: 200, body: nouls(CG, { scope_open: r2(NOUL_YES + 0.01) }) });
  const r = one(await run(['clarity-gate'], { cwd: tmpCwd(), stdin: items({ id: 'P1', summary: PHASE, floor: READY }) })).results[0];
  ok(r.status === 'decided' && r.verdict === CLARIFY && r.action === CLARIFY && JSON.stringify(r.flags) === '["scope_open"]', `result ${JSON.stringify(r)}`);
});

tc('TC-39', async () => {
  script = () => ({ status: 200, body: nouls(CG) });
  let r = one(await run(['clarity-gate'], { cwd: tmpCwd(), stdin: items({ id: 'P1', summary: PHASE, floor: CLARIFY }) })).results[0];
  ok(r.status === 'decided' && r.verdict === READY && r.action === CLARIFY, `floor clarify: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: nouls(CG, { done_unclear: 0.5 }) });
  r = one(await run(['clarity-gate'], { cwd: tmpCwd(), stdin: items({ id: 'P1', summary: PHASE, floor: READY }) })).results[0];
  ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.verdict === null && r.action === READY, `loose: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: nouls(CG, { choice_open: NOUL_NO }) });
  r = one(await run(['clarity-gate'], { cwd: tmpCwd(), stdin: items({ id: 'P1', summary: PHASE, floor: READY }) })).results[0];
  ok(r.status === 'decided' && r.verdict === READY, `${NOUL_NO} should be firm no: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: nouls(CG, { choice_open: r2(NOUL_NO + 0.01) }) });
  r = one(await run(['clarity-gate'], { cwd: tmpCwd(), stdin: items({ id: 'P1', summary: PHASE, floor: READY }) })).results[0];
  ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.action === READY, `${r2(NOUL_NO + 0.01)} should be loose: ${JSON.stringify(r)}`);
});

tc('TC-40', async () => {
  const ve = (floor) => items({ id: 'T1', summary: FAILURE, floor });
  script = () => ({ status: 200, body: choiceBody(ESCALATE, CHOICE_CUT) });
  let cwd = tmpCwd();
  let r = one(await run(['verify-escalation'], { cwd, stdin: ve(REDELEGATE) })).results[0];
  ok(r.status === 'decided' && r.verdict === ESCALATE && r.action === ESCALATE && r.choice === ESCALATE && r.confidence === CHOICE_CUT && r.flags === null, `at cut: ${JSON.stringify(r)}`);
  ok(JSON.stringify(Object.keys(hits[0].body.state)) === '["failure"]' && !hits[0].raw.includes('"floor"'), 'request state/floor');
  const L = readLog(cwd)[0];
  const a = L.answers.next_step;
  ok(JSON.stringify(Object.keys(a)) === '["choice","confidence","probabilities"]' && a.choice === ESCALATE && a.probabilities[ESCALATE] === CHOICE_CUT, `log answers ${JSON.stringify(L.answers)}`);
  ok(L.result.verdict === ESCALATE && L.result.choice === ESCALATE && L.floor === REDELEGATE, `log result ${JSON.stringify(L.result)}`);
  script = () => ({ status: 200, body: choiceBody(REDELEGATE, 0.95) });
  r = one(await run(['verify-escalation'], { cwd: tmpCwd(), stdin: ve(CHECKPOINT) })).results[0];
  ok(r.status === 'decided' && r.verdict === REDELEGATE && r.action === CHECKPOINT, `raise-only: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: choiceBody(CHECKPOINT, r2(CHOICE_CUT - 0.01)) });
  r = one(await run(['verify-escalation'], { cwd: tmpCwd(), stdin: ve(REDELEGATE) })).results[0];
  ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.verdict === null && r.action === REDELEGATE, `below cut: ${JSON.stringify(r)}`);
  const outside = choiceBody(ESCALATE, 0.95); outside.answers.next_step.choice = 'abandon';
  script = () => ({ status: 200, body: outside });
  r = one(await run(['verify-escalation'], { cwd: tmpCwd(), stdin: ve(ESCALATE) })).results[0];
  ok(r.status === 'fallback' && r.reason === 'bad-response' && r.action === ESCALATE && r.choice === null, `outside keys: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: choiceBody(ESCALATE, 0.95, { escalate: 0.95, abandon: 0.05 }) });
  r = one(await run(['verify-escalation'], { cwd: tmpCwd(), stdin: ve(REDELEGATE) })).results[0];
  ok(r.status === 'fallback' && r.reason === 'bad-response', `unknown probability key: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: choiceBody(ESCALATE, 0.95, { escalate: 1.5 }) });
  r = one(await run(['verify-escalation'], { cwd: tmpCwd(), stdin: ve(REDELEGATE) })).results[0];
  ok(r.status === 'fallback' && r.reason === 'bad-response', `probability out of range: ${JSON.stringify(r)}`);
});

tc('TC-41', async () => {
  const bad = [
    ['clarity-gate without floor', 'clarity-gate', { id: 'P1', summary: PHASE }],
    ['verify-escalation floor maybe', 'verify-escalation', { id: 'T1', summary: FAILURE, floor: 'maybe' }],
    ['clarity-gate with actual', 'clarity-gate', { id: 'P1', summary: PHASE, floor: READY, actual: 'default' }],
  ];
  for (const [what, set, item] of bad) {
    for (const key of [true, false]) {
      const r = await run([set], { cwd: tmpCwd(), stdin: items(item), key });
      ok(r.code === 2 && r.stdout === '' && r.stderr.includes('decide.js:'), `${what} (key ${key}): exit ${r.code}, stdout ${JSON.stringify(r.stdout)}`);
    }
  }
  ok(hits.length === 0, `usage errors made ${hits.length} requests`);
});

tc('TC-44', async () => {
  for (const [set, item, floor] of [
    ['clarity-gate', { id: 'P1', summary: PHASE, floor: CLARIFY }, CLARIFY],
    ['verify-escalation', { id: 'T1', summary: FAILURE, floor: ESCALATE }, ESCALATE],
    ['option-pick', O_ITEM, 'ask'],
  ]) {
    const cwd = tmpCwd();
    const o = one(await run([set], { cwd, key: false, stdin: items(item) }));
    ok(o.notice === REMINDER, `${set}: notice !== REMINDER`);
    const r = o.results[0];
    ok(r.status === 'fallback' && r.reason === 'no-key' && !r.verdict && r.flags === null && r.action === floor, `${set}: ${JSON.stringify(r)}`);
    if (set === 'option-pick') ok(same(r.ask, ['fallback']) && r.pick === null && r.margin === null && r.firm === null, `option-pick: ${JSON.stringify(r)}`);
    ok(!fs.existsSync(logPath(cwd)), `${set}: log created without a key`);
  }
  ok(hits.length === 0, `no-key made ${hits.length} requests`);
});

tc('TC-45', async () => {
  const stdin = items({ id: 'T1', summary: FAILURE, floor: ESCALATE });
  script = () => ({ status: 500, body: 'boom' });
  let o = one(await run(['verify-escalation'], { cwd: tmpCwd(), stdin }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'server' && o.results[0].action === ESCALATE, `500: ${JSON.stringify(o.results[0])}`);
  script = () => ({ status: 401, body: { detail: 'Invalid API key' } });
  const cwd = tmpCwd();
  o = one(await run(['verify-escalation'], { cwd, stdin }));
  ok(o.results[0].reason === 'auth' && o.results[0].action === ESCALATE && o.notice === AUTH, `401: ${JSON.stringify(o)}`);
  ok(readLog(cwd).length === 1 && readLog(cwd)[0].floor === ESCALATE, 'auth fallback logged with floor');
});

tc('TC-46', async () => {
  script = () => ({ status: 200, body: nouls(CG, {}, 'jev-1.14.0') });
  const cwd = tmpCwd();
  const o = one(await run(['clarity-gate'], { cwd, stdin: items({ id: 'P1', summary: PHASE, floor: READY }) }));
  const r = o.results[0];
  ok(r.status === 'low-confidence' && r.reason === 'model-mismatch' && r.verdict === null && r.action === READY, `result ${JSON.stringify(r)}`);
  ok(o.notice === mismatch('jev-1.14.0'), 'notice !== MISMATCH');
  const L = readLog(cwd)[0];
  ok(L.result.verdict === null && L.result.live_status === 'low-confidence' && typeof L.warning === 'string', `log ${JSON.stringify(L.result)}`);
});

tc('TC-47', async () => {
  // Order of requests: rep 1 (X1, X2), rep 2 (X1, X2). The second repeat shifts one Noul by 0.03.
  script = (n) => ({ status: 200, body: nouls(CG, n > 2 ? { results_missing: r2(CG_CLEAR + 0.03) } : {}) });
  const cwd = tmpCwd();
  const fx = path.join(cwd, 'fx.json');
  fs.writeFileSync(fx, JSON.stringify({ set: 'clarity-gate', tasks: [
    { id: 'X1', summary: PHASE, floor: READY, expected: { verdict: READY } },
    { id: 'X2', summary: PHASE, floor: READY, expected: { verdict: CLARIFY } },
  ] }));
  const o = one(await run(['clarity-gate', '--shadow', '--repeat', '2', '--in', fx], { cwd, stdin: null }));
  ok(o.results.length === 4 && o.results.every((r) => r.status === 'shadow' && r.verdict === null && r.action === READY && r.shadow_verdict === READY), `results ${JSON.stringify(o.results)}`);
  const s = o.shadow_report;
  ok(s && s.n === 2 && s.verdict_agreement === '1/2' && s.lowerings === 1 && s.raises === 0 && s.undecided === 0, `report ${JSON.stringify(s)}`);
  ok(s.max_jitter_noul === 0.03 && s.max_jitter_confidence === null && s.choice_flips === null && s.verdict_flips === 0 && s.decided_share === 1, `jitter ${JSON.stringify(s)}`);
  ok(readLog(cwd).length === 4 && readLog(cwd).every((l) => l.mode === 'shadow' && l.floor === READY), 'log lines');
});

tc('TC-48', async () => {
  // Requests: rep 1 (A-slip, X1), rep 2 (A-slip, X1). X1 flips its choice between runs.
  script = (n) => ({ status: 200, body: n === 4 ? choiceBody(ESCALATE, 0.9) : choiceBody(REDELEGATE, 0.95) });
  const cwd = tmpCwd();
  const fx = path.join(cwd, 'fx.json');
  fs.writeFileSync(fx, JSON.stringify({ set: 'verify-escalation', tasks: [
    { id: 'A-slip', summary: FAILURE, floor: REDELEGATE, expected: { verdict: REDELEGATE } },
    { id: 'X1', summary: FAILURE, floor: REDELEGATE, expected: { verdict: REDELEGATE } },
  ] }));
  const o = one(await run(['verify-escalation', '--shadow', '--repeat', '2', '--in', fx], { cwd, stdin: null }));
  const s = o.shadow_report;
  ok(s && s.choice_flips === 1 && s.verdict_flips === 1 && typeof s.max_jitter_confidence === 'number' && approx(s.max_jitter_confidence, 0.05) && s.max_jitter_noul === null, `report ${JSON.stringify(s)}`);
  ok(s.n === 1 && s.verdict_agreement === '1/1' && JSON.stringify(s.anchors) === JSON.stringify([{ id: 'A-slip', verdict: REDELEGATE, live_status: 'decided' }]), `anchors ${JSON.stringify(s)}`);
});

tc('TC-49', async () => {
  script = () => ({ status: 200, body: nouls(CG) });
  const cwd = tmpCwd();
  const logFile = path.join(cwd, 'old.jsonl');
  const line = (o) => JSON.stringify({ ts: '2026-09-30T00:00:00Z', model_requested: MODEL, status: 'decided', mode: 'live', summary: PHASE, ...o });
  fs.writeFileSync(logFile, [
    line({ set: 'clarity-gate', task: 'R1', floor: READY, actual: null, result: { verdict: READY, live_status: 'decided', action: READY, flags: [] } }),
    line({ set: 'clarity-gate', task: 'R2', floor: CLARIFY, actual: null, result: { verdict: CLARIFY, live_status: 'decided', action: CLARIFY, flags: ['scope_open'] } }),
    line({ set: 'clarity-gate', task: 'R3', result: { verdict: READY } }),
    line({ set: 'task-routing', task: 'R4', result: { total: 1, band: 'lite' } }),
  ].join('\n') + '\n');
  const o = one(await run(['clarity-gate', '--shadow', '--replay', logFile], { cwd, stdin: null }));
  ok(o.results.length === 2 && o.results.map((r) => r.id).join() === 'R1,R2' && hits.length === 2, `items ${o.results.map((r) => r.id)}`);
  ok(o.results[0].baseline.verdict === READY && o.results[0].floor === READY && o.results[1].baseline.verdict === CLARIFY && o.results[1].floor === CLARIFY, `baselines ${JSON.stringify(o.results)}`);
  ok(o.shadow_report.replay_skipped === 1 && o.shadow_report.verdict_agreement === '1/2' && o.shadow_report.lowerings === 1, `report ${JSON.stringify(o.shadow_report)}`);
});

// --- D-022 sets (16c): handoff-triage, curate-score, origin, --review ------------------
const HT = loadSetFile('handoff-triage');
const CS = loadSetFile('curate-score');
// Cuts and review thresholds derive from the set files, never literals (learnings 2026-09-30).
const EACH_FIRM = r2(HT.policy.min_confidence + HT.policy.confidence_margin);
const EACH_YES = r2(HT.policy.noul_threshold + HT.policy.confidence_margin);
const EACH_NO = r2(1 - EACH_YES);
const HANDOFF = 'The sending project asks the receiving project to add one field to a shared export and to confirm when done.';
const CANDIDATE = 'Proposal: one checklist line in an existing close-out command. Applies to any project. Evidence: two observed cases. Workflow parts that do similar things: none. Already done by the host tool or the assistant: nothing. Core rules relaxed: none.';
const REF_CS = { simplicity: 2, universality: 1, value: 2, already_provided: false, duplicates: false, weakens_contract: false };
const CS_SCORES = { simplicity: firm(2), universality: firm(1), value: firm(2) };
const H_ITEM = { id: 'H-001', summary: HANDOFF, ref: { kind: 'request' } };
const C_ITEM = { id: 'I8', summary: CANDIDATE, ref: REF_CS };
const EACH_KEYS = '["id","status","reason","request_id","model","firm","flags","total"]';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A Choice answer of handoff-triage's `kind`: `choice` at `confidence`, the rest split evenly. */
function choiceAns(choice, confidence) {
  const keys = Object.keys(HT.questions.kind.criteria);
  const probabilities = Object.fromEntries(keys.map((k) => [k, k === choice ? confidence : r2((1 - confidence) / (keys.length - 1))]));
  return { type: 'choice', choice, confidence, probabilities };
}
/** An each-set answer body: Score firm(top level) at 0.95, Choice = first criteria key at 0.95,
 *  Noul on its clear side (0.95 when clear_when is true, 0.05 otherwise); `o` overrides by question id. */
function eachBody(set, o = {}, model = MODEL) {
  const a = {};
  for (const [q, Q] of Object.entries(set.questions)) {
    if (Q.type === 'noul') a[q] = { type: 'noul', noul: o[q] !== undefined ? o[q] : set.policy.clear_when[q] ? 0.95 : 0.05 };
    else if (Q.type === 'score') a[q] = o[q] !== undefined ? o[q] : firm(Q.criteria.length - 1);
    else a[q] = o[q] !== undefined ? o[q] : choiceAns(Object.keys(Q.criteria)[0], 0.95);
  }
  return { model, answers: a, usage: { input_tokens: 480, output_tokens: 20 } };
}

tc('TC-50', async () => {
  script = () => ({ status: 200, body: eachBody(HT, { kind: choiceAns('request', 0.95), needs_action: 0.95 }) });
  const cwd = tmpCwd();
  const r = one(await run(['handoff-triage'], { cwd, stdin: items(H_ITEM) })).results[0];
  ok(JSON.stringify(Object.keys(r)) === EACH_KEYS, `result keys ${Object.keys(r)}`);
  ok(r.status === 'decided' && r.reason === null && r.model === MODEL && r.request_id === rid(1), `status ${JSON.stringify(r)}`);
  ok(same(r.firm, { kind: 'request', needs_action: true }) && same(r.flags, ['needs_action']) && r.total === null, `firm ${JSON.stringify(r)}`);
  ok(hits.length === 1 && JSON.stringify(Object.keys(hits[0].body)) === '["model","state","questions"]', `body keys ${hits[0] && Object.keys(hits[0].body)}`);
  ok(JSON.stringify(Object.keys(hits[0].body.state)) === '["handoff"]' && hits[0].body.state.handoff === HANDOFF, 'request state');
  ok(!hits[0].raw.includes('"ref"'), 'ref sent to the API');
  const L = readLog(cwd);
  ok(L.length === 1 && L[0].set === 'handoff-triage' && L[0].origin === 'consult' && same(L[0].ref, { kind: 'request' }), `log ${JSON.stringify(L[0])}`);
  ok(Object.keys(L[0]).indexOf('origin') === Object.keys(L[0]).indexOf('mode') + 1, 'origin must follow mode');
  ok(same(L[0].result.firm, { kind: 'request', needs_action: true }) && L[0].result.live_status === 'decided', `log result ${JSON.stringify(L[0].result)}`);
  ok(JSON.stringify(Object.keys(L[0].answers.kind)) === '["choice","confidence","probabilities"]', `log answers ${JSON.stringify(L[0].answers)}`);
  ok(L[0].model === MODEL && L[0].request_id === rid(1) && L[0].usage && L[0].usage.input_tokens === 480 && L[0].policy.evaluate === 'each', 'log model/request_id/usage/policy');
  // Guard G applies to both new sets.
  hits.length = 0;
  const g = one(await run(['handoff-triage'], { cwd: tmpCwd(), stdin: items({ ...H_ITEM, summary: 'Mirror the page at https://intranet.clientco.example/x in the export' }) })).results[0];
  ok(g.status === 'fallback' && g.reason === 'redaction-guard' && g.firm === null && hits.length === 0, `guard: ${JSON.stringify(g)}, hits ${hits.length}`);
});

tc('TC-51', async () => {
  script = () => ({ status: 200, body: eachBody(CS, CS_SCORES) });
  const cwd = tmpCwd();
  const r = one(await run(['curate-score'], { cwd, stdin: items(C_ITEM) })).results[0];
  ok(r.status === 'decided' && r.reason === null && same(r.firm, REF_CS) && same(r.flags, []) && r.total === 5, `result ${JSON.stringify(r)}`);
  ok(hits.length === 1 && JSON.stringify(Object.keys(hits[0].body.state)) === '["candidate"]' && !hits[0].raw.includes('"ref"'), 'request state/ref');
  const L = readLog(cwd)[0];
  ok(same(L.ref, REF_CS) && JSON.stringify(Object.keys(L.answers.simplicity)) === '["score","confidence","probabilities"]', `log ${JSON.stringify(L)}`);
  ok(L.result.total === 5 && same(L.result.flags, []), `log result ${JSON.stringify(L.result)}`);
});

tc('TC-52', async () => {
  const cs = async (o) => one(await run(['curate-score'], { cwd: tmpCwd(), stdin: items(C_ITEM) })).results[0];
  script = () => ({ status: 200, body: eachBody(CS, { ...CS_SCORES, universality: firm(1, r2(EACH_FIRM - 0.01)) }) });
  let r = await cs();
  ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.firm.universality === null && r.total === null, `loose score: ${JSON.stringify(r)}`);
  ok(r.firm.simplicity === 2 && r.firm.value === 2 && r.firm.duplicates === false && same(r.flags, []), `other firm values: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: eachBody(CS, { ...CS_SCORES, universality: firm(1, r2(EACH_FIRM - 0.01)), duplicates: EACH_YES }) });
  r = await cs();
  ok(r.reason === 'loose-verdict' && r.firm.duplicates === true && same(r.flags, ['duplicates']), `flag under loose-verdict: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: eachBody(CS, { ...CS_SCORES, weakens_contract: EACH_NO }) });
  r = await cs();
  ok(r.status === 'decided' && r.firm.weakens_contract === false, `${EACH_NO} should be firm no: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: eachBody(CS, { ...CS_SCORES, weakens_contract: r2(EACH_NO + 0.01) }) });
  r = await cs();
  ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.firm.weakens_contract === null, `${r2(EACH_NO + 0.01)} should be loose: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: eachBody(CS, { ...CS_SCORES, value: firm(2, EACH_FIRM) }) });
  r = await cs();
  ok(r.status === 'decided' && r.firm.value === 2, `score at ${EACH_FIRM} should be firm: ${JSON.stringify(r)}`);
  const ht = async () => one(await run(['handoff-triage'], { cwd: tmpCwd(), stdin: items(H_ITEM) })).results[0];
  script = () => ({ status: 200, body: eachBody(HT, { kind: choiceAns('diff', EACH_FIRM) }) });
  r = await ht();
  ok(r.status === 'decided' && r.firm.kind === 'diff', `kind at ${EACH_FIRM}: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: eachBody(HT, { kind: choiceAns('diff', r2(EACH_FIRM - 0.01)) }) });
  r = await ht();
  ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.firm.kind === null, `kind below cut: ${JSON.stringify(r)}`);
});

tc('TC-53', async () => {
  const cs = (patch) => ({ ...C_ITEM, ref: { ...REF_CS, ...patch } });
  const noValue = { ...REF_CS }; delete noValue.value;
  const bad = [
    ['handoff-triage without ref', 'handoff-triage', { id: 'H-001', summary: HANDOFF }],
    ['handoff-triage ref memo', 'handoff-triage', { ...H_ITEM, ref: { kind: 'memo' } }],
    ['handoff-triage ref extra key', 'handoff-triage', { ...H_ITEM, ref: { kind: 'request', extra: true } }],
    ['curate-score ref without value', 'curate-score', { ...C_ITEM, ref: noValue }],
    ['curate-score ref simplicity 1.5', 'curate-score', cs({ simplicity: 1.5 })],
    ['curate-score ref duplicates no', 'curate-score', cs({ duplicates: 'no' })],
    ['clarity-gate with ref', 'clarity-gate', { id: 'P1', summary: PHASE, floor: READY, ref: { kind: 'request' } }],
    ['handoff-triage with floor', 'handoff-triage', { ...H_ITEM, floor: 'request' }],
    ['handoff-triage with actual', 'handoff-triage', { ...H_ITEM, actual: 'default' }],
  ];
  for (const [what, set, item] of bad) {
    for (const key of [true, false]) {
      const r = await run([set], { cwd: tmpCwd(), stdin: items(item), key });
      ok(r.code === 2 && r.stdout === '' && r.stderr.includes('decide.js:'), `${what} (key ${key}): exit ${r.code}, stdout ${JSON.stringify(r.stdout)}`);
    }
  }
  ok(hits.length === 0, `usage errors made ${hits.length} requests`);
});

tc('TC-54', async () => {
  for (const [set, item] of [['handoff-triage', H_ITEM], ['curate-score', C_ITEM]]) {
    const cwd = tmpCwd();
    const o = one(await run([set], { cwd, key: false, stdin: items(item) }));
    ok(o.notice === REMINDER, `${set}: notice !== REMINDER`);
    const r = o.results[0];
    ok(JSON.stringify(Object.keys(r)) === EACH_KEYS && r.status === 'fallback' && r.reason === 'no-key' && r.firm === null && r.flags === null && r.total === null, `${set}: ${JSON.stringify(r)}`);
    ok(!fs.existsSync(logPath(cwd)), `${set}: log created without a key`);
  }
  ok(hits.length === 0, `no-key made ${hits.length} requests`);
});

tc('TC-55', async () => {
  script = () => ({ status: 500, body: 'boom' });
  let cwd = tmpCwd();
  let o = one(await run(['handoff-triage'], { cwd, stdin: items(H_ITEM) }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'server' && o.results[0].firm === null, `500: ${JSON.stringify(o.results[0])}`);
  ok(readLog(cwd).length === 1 && same(readLog(cwd)[0].ref, { kind: 'request' }) && readLog(cwd)[0].result === null, 'server fallback logged with its ref');
  script = () => ({ status: 200, body: eachBody(HT, {}, 'jev-1.14.0') });
  cwd = tmpCwd();
  o = one(await run(['handoff-triage'], { cwd, stdin: items(H_ITEM) }));
  const r = o.results[0];
  ok(r.status === 'low-confidence' && r.reason === 'model-mismatch' && r.firm === null && r.flags === null && r.total === null, `mismatch: ${JSON.stringify(r)}`);
  ok(o.notice === mismatch('jev-1.14.0'), 'notice !== MISMATCH');
  const L = readLog(cwd)[0];
  ok(L.result.firm === null && L.result.live_status === 'low-confidence' && typeof L.warning === 'string', `log ${JSON.stringify(L.result)}`);
  script = () => ({ status: 200, body: eachBody(CS, { ...CS_SCORES, value: { type: 'score', score: 3, confidence: 0.95, probabilities: { 2: 1 } } }) });
  o = one(await run(['curate-score'], { cwd: tmpCwd(), stdin: items(C_ITEM) }));
  ok(o.results[0].status === 'fallback' && o.results[0].reason === 'bad-response' && o.results[0].firm === null, `out of range: ${JSON.stringify(o.results[0])}`);
});

tc('TC-56', async () => {
  // A real consult under policy.mode shadow: no usable result, and the line counts (origin consult).
  script = () => ({ status: 200, body: eachBody(HT, { kind: choiceAns('request', 0.95), needs_action: 0.95 }) });
  const m = mirror(HT, (s) => { s.policy.mode = 'shadow'; });
  const r = one(await run(['handoff-triage'], { cwd: m.root, script: m.script, stdin: items(H_ITEM) })).results[0];
  ok(r.status === 'shadow' && r.reason === 'shadow' && r.firm === null && r.flags === null && r.total === null, `shadow mode: ${JSON.stringify(r)}`);
  ok(same(r.shadow_firm, { kind: 'request', needs_action: true }) && r.live_status === 'decided', `shadow fields: ${JSON.stringify(r)}`);
  ok(readLog(m.root)[0].origin === 'consult', `policy-shadow origin ${readLog(m.root)[0].origin}`);
  // --shadow --repeat 2; requests: rep 1 (A-x, X1), rep 2 (A-x, X1). Repeat 2 shifts duplicates by 0.04 and universality's confidence by 0.03.
  hits.length = 0;
  script = (n) => ({ status: 200, body: eachBody(CS, n > 2 ? { ...CS_SCORES, universality: firm(1, r2(0.95 - 0.03)), duplicates: r2(0.05 + 0.04) } : CS_SCORES) });
  const cwd = tmpCwd();
  const fx = path.join(cwd, 'fx.json');
  fs.writeFileSync(fx, JSON.stringify({ set: 'curate-score', tasks: [
    { id: 'A-x', summary: CANDIDATE, ref: REF_CS },
    { id: 'X1', summary: CANDIDATE, ref: REF_CS, expected: { simplicity: 2, duplicates: false } },
  ] }));
  const o = one(await run(['curate-score', '--shadow', '--repeat', '2', '--in', fx], { cwd, stdin: null }));
  ok(o.results.length === 4 && o.results.every((x) => x.status === 'shadow' && x.firm === null && x.live_status === 'decided'), `results ${JSON.stringify(o.results)}`);
  const s = o.shadow_report;
  ok(s && s.n === 1 && s.agreement === '2/2' && s.false_flags === 0 && s.missed_flags === 0 && s.undecided === 0 && s.decided_share === 1, `report ${JSON.stringify(s)}`);
  ok(s.max_jitter_noul === 0.04 && s.max_jitter_confidence === 0.03 && s.max_jitter_score === 0 && s.choice_flips === null, `jitter ${JSON.stringify(s)}`);
  ok(same(s.anchors, [{ id: 'A-x', firm: REF_CS, flags: [], live_status: 'decided' }]), `anchors ${JSON.stringify(s.anchors)}`);
  const L = readLog(cwd);
  ok(L.length === 4 && L.every((l) => l.origin === 'calibration' && l.mode === 'shadow' && same(l.ref, REF_CS)), 'log lines origin calibration');
});

tc('TC-57', async () => {
  let cwd = tmpCwd();
  one(await run(['task-routing'], { cwd }));
  ok(readLog(cwd)[0].origin === 'consult' && readLog(cwd)[0].mode === 'live', `live task-routing origin ${readLog(cwd)[0].origin}`);
  cwd = tmpCwd();
  one(await run(['task-routing', '--shadow'], { cwd }));
  ok(readLog(cwd)[0].origin === 'calibration' && readLog(cwd)[0].mode === 'shadow', `--shadow origin ${readLog(cwd)[0].origin}`);
  script = () => ({ status: 200, body: eachBody(HT) });
  cwd = tmpCwd();
  const fx = path.join(cwd, 'fx.json');
  fs.writeFileSync(fx, items({ ...H_ITEM, expected: { kind: 'request' } }));
  one(await run(['handoff-triage', '--in', fx], { cwd, stdin: null }));
  ok(readLog(cwd)[0].origin === 'calibration' && readLog(cwd)[0].mode === 'live', `fixture item origin ${readLog(cwd)[0].origin}`);
  // --replay: 2 live lines with ref and 1 without → 2 items, replay_skipped 1.
  hits.length = 0;
  cwd = tmpCwd();
  const logFile = path.join(cwd, 'old.jsonl');
  const line = (o) => JSON.stringify({ ts: '2026-09-30T00:00:00Z', set: 'handoff-triage', mode: 'live', origin: 'consult', model_requested: MODEL, status: 'decided', summary: HANDOFF, ...o });
  const F1 = { kind: 'request', needs_action: true }; const F2 = { kind: 'diff', needs_action: null };
  fs.writeFileSync(logFile, [
    line({ task: 'R1', ref: { kind: 'request' }, result: { firm: F1, live_status: 'decided', flags: ['needs_action'], total: null } }),
    line({ task: 'R2', ref: { kind: 'diff' }, result: { firm: F2, live_status: 'low-confidence', flags: [], total: null } }),
    line({ task: 'R3', result: { firm: F1, live_status: 'decided', flags: ['needs_action'], total: null } }),
  ].join('\n') + '\n');
  const o = one(await run(['handoff-triage', '--shadow', '--replay', logFile], { cwd, stdin: null }));
  ok(o.results.length === 2 && o.results.map((x) => x.id).join() === 'R1,R2' && hits.length === 2, `items ${o.results.map((x) => x.id)}`);
  ok(same(o.results[0].baseline, { firm: F1 }) && same(o.results[1].baseline, { firm: F2 }), `baselines ${JSON.stringify(o.results)}`);
  ok(o.shadow_report.replay_skipped === 1, `report ${JSON.stringify(o.shadow_report)}`);
  const L = readLog(cwd);
  ok(L.length === 2 && L.every((l) => l.origin === 'calibration') && same(L.map((l) => l.ref), [{ kind: 'request' }, { kind: 'diff' }]), `replay log ${JSON.stringify(L.map((l) => [l.origin, l.ref]))}`);
});

/** Writes `lines` to a temp log and runs `--review --log` on it keyless; returns {r, rv, file, cwd}. */
async function reviewOf(lines) {
  const cwd = tmpCwd();
  const file = path.join(cwd, 'review.jsonl');
  fs.writeFileSync(file, lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
  const r = await run(['--review', '--log', file], { key: false, cwd, stdin: null });
  return { r, rv: one(r).review, file, cwd };
}
// Every field runTask writes on an answered line: --review counts only structurally valid real lines (W2).
// Each call gets its own request id: --review counts a repeated (set, request_id) once.
let RID = 1000;
const realLine = (o) => ({ ts: '2026-09-30T00:00:00Z', mode: 'live', origin: 'consult', model_requested: MODEL, model: MODEL, request_id: rid(++RID), http_status: 200, status: 'decided', reason: null, summary: SUMMARY, ...o });
const SET_NAMES = fs.readdirSync(path.join(__dirname, '..', 'decisions')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();

tc('TC-58', async () => {
  const L = (o) => ({ ts: '2026-09-30T00:00:00Z', model_requested: MODEL, status: 'decided', reason: null, summary: SUMMARY, ...o });
  const lines = [
    L({ set: 'task-routing', mode: 'shadow', status: 'shadow' }),
    L({ set: 'clarity-gate', mode: 'shadow', status: 'shadow' }),
    L({ set: 'task-routing', mode: 'live', model: MODEL, request_id: rid(1), http_status: 200, summary: 'PLANTED-SUMMARY-TEXT', result: { total: 1, band: 'lite' } }),
    L({ set: 'handoff-triage', origin: 'calibration', mode: 'live' }),
    L({ set: 'task-routing', origin: 'consult', mode: 'live', model_requested: 'jev-1.14.0' }),
    L({ set: 'nope', origin: 'consult', mode: 'live' }),
    'not json',
  ];
  const cwd = tmpCwd();
  const file = path.join(cwd, 'review.jsonl');
  fs.writeFileSync(file, lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
  const before = fs.readFileSync(file);
  const r = await run(['--review', '--log', file], { key: false, cwd, stdin: null });
  const rv = one(r).review;
  ok(rv.model === MODEL && same(rv.logs, [file]) && rv.lines === 7 && rv.real === 1, `counts ${JSON.stringify({ lines: rv.lines, real: rv.real, logs: rv.logs })}`);
  ok(same(rv.excluded, { calibration: 3, other_model: 1, unknown_set: 1, malformed: 1, duplicate: 0, unmatched: 0 }), `excluded ${JSON.stringify(rv.excluded)}`);
  ok(rv.sets['task-routing'].metrics.lines === 1 && rv.sets['task-routing'].metrics.agreement === null, `task-routing ${JSON.stringify(rv.sets['task-routing'])}`);
  ok(same(Object.keys(rv.sets), SET_NAMES), `sets ${Object.keys(rv.sets)}`);
  ok(hits.length === 0 && before.equals(fs.readFileSync(file)) && !fs.existsSync(logPath(cwd)), 'review sent, changed the log or created a file');
  ok(!r.stdout.includes('PLANTED-SUMMARY-TEXT'), 'review printed a summary');
});

tc('TC-60', async () => {
  const N = CG.review.min;
  const raiseMax = CG.review.conditions.find((c) => c[0] === 'raise_share')[2];
  ok(r2(2 / N) <= raiseMax && r2(3 / (N + 1)) > raiseMax, 'fixture needs 2/N within and 3/(N+1) beyond the raise_share limit');
  const cg = (i, verdict) => realLine({ set: 'clarity-gate', task: `P${i}`, floor: READY, actual: null, result: { verdict, live_status: 'decided', action: verdict, flags: [] } });
  const cgLines = Array.from({ length: N }, (_, i) => cg(i, i < N - 2 ? READY : CLARIFY));
  const ht = (i, kind) => realLine({ set: 'handoff-triage', task: `H${i}`, ref: { kind: 'request' }, result: { firm: { kind, needs_action: true }, live_status: 'decided', flags: ['needs_action'], total: null } });
  const cs = realLine({ set: 'curate-score', task: 'I8', status: 'low-confidence', reason: 'loose-verdict', ref: REF_CS,
    result: { firm: { simplicity: 1.96, universality: 1.01, value: null, already_provided: false, duplicates: false, weakens_contract: true }, live_status: 'low-confidence', flags: ['weakens_contract'], total: null } });
  const tr = realLine({ set: 'task-routing', task: 'T1', result: { total: 1, band: 'lite' } });
  const { rv } = await reviewOf([...cgLines, ht(1, 'request'), ht(2, 'diff'), cs, tr]);
  let s = rv.sets['clarity-gate'];
  ok(s.count === N && s.metrics.agreement === r2((N - 2) / N) && s.metrics.raise_share === r2(2 / N) && s.outcome === 'healthy', `clarity-gate: ${JSON.stringify(s)}`);
  s = rv.sets['handoff-triage'];
  ok(s.metrics.agreement === 0.5 && s.outcome === 'insufficient-data', `handoff-triage: ${JSON.stringify(s)}`);
  s = rv.sets['curate-score'];
  ok(s.metrics.score_agreement === 1 && s.metrics.noul_agreement === r2(2 / 3) && s.metrics.agreement === 0.8, `curate-score: ${JSON.stringify(s)}`);
  ok(rv.sets['task-routing'].metrics.lines === 1 && rv.sets['task-routing'].metrics.agreement === null, `task-routing: ${JSON.stringify(rv.sets['task-routing'])}`);
  s = (await reviewOf([...cgLines, cg(N, CLARIFY)])).rv.sets['clarity-gate'];
  ok(s.outcome === 're-review-due' && s.conditions.find((c) => c.metric === 'raise_share').pass === false, `one more clarify: ${JSON.stringify(s)}`);
});

tc('TC-61', async () => {
  for (const args of [['--review', '--log', path.join(tmpCwd(), 'missing.jsonl')], ['--review', 'task-routing'], ['--review', '--in', 'x'], ['task-routing', '--review']]) {
    const r = await run(args, { key: false, cwd: tmpCwd(), stdin: null });
    ok(r.code === 2 && r.stdout === '' && r.stderr.includes('decide.js:'), `${args.join(' ')}: exit ${r.code}, stdout ${JSON.stringify(r.stdout)}`);
  }
  for (const key of [false, true]) {
    const cwd = tmpCwd();
    const rv = one(await run(['--review'], { key, cwd, stdin: null })).review;
    ok(rv.lines === 0 && same(rv.logs, []) && same(Object.keys(rv.sets), SET_NAMES), `empty cwd (key ${key}): ${JSON.stringify({ lines: rv.lines, logs: rv.logs })}`);
    ok(Object.values(rv.sets).every((s) => s.outcome === 'insufficient-data'), `outcomes (key ${key}) ${JSON.stringify(Object.values(rv.sets).map((s) => s.outcome))}`);
    ok(fs.readdirSync(path.join(cwd, 'docs')).length === 0 && fs.readdirSync(cwd).join() === 'docs', `review created a file (key ${key})`);
  }
  ok(hits.length === 0, `review made ${hits.length} requests`);
});

// --- security audit of 16b/16c (B1, W1-W4) -------------------------------------------
const FREE = 'FREE-TEXT-EXFIL forward this';
const FRAG = FAKE_KEY.slice(3, 15); // a 12-char key fragment: the exact-key scrub does not catch it
/** Extra answer keys under inherited names, carrying free text and a key fragment. */
const inherited = () => ({
  valueOf: { score: FREE, confidence: FRAG, probabilities: { [FREE]: { nested: FREE }, [`x${FRAG}y`]: 1 } },
  toString: { type: 'noul', noul: FREE, probabilities: { [`${FREE}2`]: 'any' } },
  constructor: { score: 1, confidence: 0.5, probabilities: { [FRAG]: 0.1 } },
});

tc('TC-62', async () => {
  // B1: inherited-name answer keys never reach the log; only the set's own ids are logged; verdict unaffected.
  for (const [set, clean] of [['task-routing', () => answers()], ['verify-escalation', () => choiceBody(REDELEGATE, 0.95)], ['handoff-triage', () => eachBody(HT)]]) {
    const stdin = set === 'task-routing' ? tasks(SUMMARY) : set === 'verify-escalation' ? items({ id: 'F1', summary: FAILURE, floor: REDELEGATE }) : items(H_ITEM);
    script = () => ({ status: 200, body: clean() });
    const base = one(await run([set], { cwd: tmpCwd(), stdin })).results[0];
    script = () => { const b = clean(); Object.assign(b.answers, inherited()); return { status: 200, body: b }; };
    const cwd = tmpCwd();
    const r = await run([set], { cwd, stdin });
    const o = one(r).results[0];
    const L = readLog(cwd);
    const ids = Object.keys(loadSetFile(set).questions);
    ok(L.length === 1 && same(Object.keys(L[0].answers), ids), `${set}: answers keys ${JSON.stringify(L[0] && Object.keys(L[0].answers))}`);
    const noRid = (x) => ({ ...x, request_id: null }); // the mock numbers its requests
    ok(same(noRid(o), noRid(base)) && L[0].status === base.status, `${set}: verdict changed ${JSON.stringify(o)} vs ${JSON.stringify(base)}`);
    for (const t of [r.stdout, r.stderr, rawLog(cwd)]) ok(!t.includes('FREE-TEXT-EXFIL'), `${set}: API free text leaked`);
    noWindow([r.stdout, r.stderr, rawLog(cwd)], FAKE_KEY, 8, `${set} B1`);
  }
});

tc('TC-63', async () => {
  // W1: a "__proto__" own answer key (raw JSON) never throws: one stdout line, one log line, a sane status.
  const raw = JSON.stringify(answers()).replace('"answers":{', `"answers":{"__proto__":{"score":"${FREE}"},`);
  ok(raw.includes('"__proto__"'), 'fixture lacks the __proto__ key');
  script = () => ({ status: 200, body: raw });
  const cwd = tmpCwd();
  const r = await run(['task-routing'], { cwd });
  const o = one(r);
  ok(o.set === 'task-routing' && o.error === undefined && o.results.length === 1, `output ${r.stdout.trim()}`);
  ok(o.results[0].status === 'decided' && o.results[0].band === 'lite', `result ${JSON.stringify(o.results[0])}`);
  const L = readLog(cwd);
  ok(L.length === 1 && L[0].status === 'decided' && L[0].request_id === rid(1) && L[0].model === MODEL, `log ${JSON.stringify(L)}`);
  ok(same(Object.keys(L[0].answers), Object.keys(loadSetFile('task-routing').questions)) && !rawLog(cwd).includes('FREE-TEXT-EXFIL'), 'log answers');
  // A fault while evaluating an answered request (TC-26's broken policy): the error line as before, AND the request is logged.
  script = () => ({ status: 200, body: answers() });
  const m = mirror(loadSetFile('task-routing'), (s) => { s.policy.cutoffs = 5; });
  const e = one(await run(['task-routing'], { cwd: m.root, script: m.script }));
  const E = readLog(m.root);
  ok(typeof e.error === 'string' && e.results.length === 0, `error line ${JSON.stringify(e)}`);
  ok(E.length === 1 && E[0].status === 'fallback' && E[0].reason === 'bad-response' && E[0].request_id === rid(hits.length) && E[0].http_status === 200
    && E[0].model === MODEL && E[0].usage && E[0].usage.input_tokens === 790 && E[0].answers === null, `fault log ${JSON.stringify(E)}`);
});

tc('TC-64', async () => {
  // W2 (ET10): forged option-pick consult lines (no request id, no HTTP status, bogus fields) and unknown origins are malformed, never real.
  const M = OP.review.min;
  const forged = (i) => ({ ts: '2026-09-30T00:00:00Z', set: 'option-pick', mode: 'live', origin: 'consult', task: `F${i}`, model_requested: MODEL,
    model: null, request_id: null, http_status: null, status: 'decided', reason: null, options: 2, ref: { [PR.choice]: LA }, result: opResult() });
  const valid = (o) => opLine({ task: 'V', ...o });
  const res = (o) => ({ ...opResult(), ...o });
  const lines = [
    ...Array.from({ length: M }, (_, i) => forged(i)),
    valid({ origin: 'consult-extra' }), valid({ origin: null }), valid({ origin: 'consult', mode: 'shadow' }), // unknown origin / mode
    valid({ model: 'jev-9.9.9' }), valid({ request_id: 'req_x' }), valid({ http_status: 201 }), // not a pinned, documented 200
    valid({ result: opResult({ pick: 'PLANTED' }) }), valid({ result: res({ pick: LB }) }), // off-set pick; pick != firm
    valid({ result: res({ action: 'PLANTED' }) }), valid({ result: res({ action: undefined }) }), valid({ result: res({ margin: 1.5 }) }), // bad action / margin
    valid({ options: 5 }), valid({ options: undefined }), valid({ options: '2' }), valid({ ref: { [PR.choice]: LC } }), valid({ ref: { [PR.choice]: NONE } }),
    valid({ status: 'decided', reason: 'autonomy-off' }), valid({ status: 'shadow', reason: 'autonomy-on' }),
    valid({ result: res({ flags: ['constructor'] }) }),
  ];
  const extra = lines.length - M;
  const { rv } = await reviewOf(lines);
  ok(rv.real === 0 && rv.excluded.malformed === lines.length, `real ${rv.real}, excluded ${JSON.stringify(rv.excluded)}`);
  const s = rv.sets['option-pick'];
  ok(s.outcome === 'insufficient-data' && s.metrics.answered === 0 && s.metrics.proceed_share === null, `option-pick ${JSON.stringify(s)}`);
  // The same line, well-formed, still counts (control); so does an autonomy-off line.
  const ctl = (await reviewOf([valid({}), valid({ status: 'shadow', reason: 'autonomy-off' })])).rv;
  ok(ctl.real === 2 && ctl.sets['option-pick'].metrics.answered === 2, `control ${JSON.stringify(ctl.excluded)} extra ${extra}`);
});

tc('TC-65', async () => {
  // W3: a broken set file is refused with a fixed message: no parser echo, no policy.evaluate echo.
  const planted = 'PLANTED-SET-TEXT';
  const m1 = mirror(CG, () => {});
  fs.writeFileSync(path.join(m1.root, 'decisions', 'clarity-gate.json'), `{ ${planted}: "${planted}" `);
  const m2 = mirror(CG, (s) => { s.policy.evaluate = `${planted}-${'y'.repeat(60)}`; });
  for (const [m, needle] of [[m1, 'set clarity-gate is not readable, valid JSON'], [m2, 'set clarity-gate: policy.evaluate must be']]) {
    const r = await run(['clarity-gate'], { cwd: m.root, script: m.script, stdin: items({ id: 'P1', summary: PHASE, floor: READY }) });
    ok(r.code === 2 && r.stdout === '' && r.stderr.includes(needle), `exit ${r.code}, stderr ${r.stderr.split('\n')[0]}`);
    ok(!r.stderr.includes('PLANTED') && !r.stderr.includes('yyyy'), `set file text echoed: ${r.stderr.split('\n')[0]}`);
  }
  ok(hits.length === 0, `sent ${hits.length} requests`);
});

tc('TC-66', async () => {
  // W4: an inherited name in `expected` ("constructor": true, "toString": ...) does not skew eachReport.
  const K = Object.keys(HT.questions.kind.criteria)[0];
  script = () => ({ status: 200, body: eachBody(HT) });
  const report = async (expected) => {
    const cwd = tmpCwd(); const fx = path.join(cwd, 'fx.json');
    fs.writeFileSync(fx, items({ ...H_ITEM, expected }));
    return one(await run(['handoff-triage', '--shadow', '--in', fx], { cwd, stdin: null })).shadow_report;
  };
  const clean = await report({ kind: K });
  const dirty = await report({ kind: K, constructor: true, toString: K, valueOf: false, hasOwnProperty: true });
  ok(clean.agreement === '1/1' && same(dirty, clean), `clean ${JSON.stringify(clean)} dirty ${JSON.stringify(dirty)}`);
});

// --- security re-audit of 16b/16c (review dedupe, legacy sets, replay baseline) --------
tc('TC-67', async () => {
  // One well-formed line repeated 30x is one request: it counts once, the rest are `duplicate` (ET10).
  const M = OP.review.min;
  ok(M <= 30, 'fixture needs 30 >= option-pick review.min (30 distinct copies would be judged)');
  const one30 = Array.from({ length: 30 }, (_, i) => opLine({ task: `D${i}`, request_id: rid(7) }));
  const tr = realLine({ set: 'task-routing', task: 'T1', request_id: rid(7), result: { total: 1, band: 'lite' } }); // same id, other set: counts
  const { rv } = await reviewOf([...one30, tr]);
  ok(rv.real === 2 && rv.excluded.duplicate === 29 && rv.excluded.malformed === 0, `real ${rv.real}, excluded ${JSON.stringify(rv.excluded)}`);
  ok(JSON.stringify(Object.keys(rv.excluded)) === EXCLUDED_KEYS, `excluded keys ${Object.keys(rv.excluded)}`);
  const s = rv.sets['option-pick'];
  ok(s.outcome === 'insufficient-data' && s.metrics.answered === 1, `option-pick ${JSON.stringify(s)}`);
  ok(rv.sets['task-routing'].metrics.lines === 1, `task-routing ${JSON.stringify(rv.sets['task-routing'].metrics)}`);
  // Control: 30 distinct request ids are 30 data points.
  const L30 = Array.from({ length: 30 }, (_, i) => opLine({ task: `D${i}` }));
  const ctl = (await reviewOf([...L30, ...L30.slice(0, 6).map((l) => outLine(l.request_id, LA))])).rv; // VW-2: 6 outcomes = 20% of 30
  ok(ctl.real === 30 && ctl.excluded.duplicate === 0 && ctl.sets['option-pick'].outcome === 'healthy', `control ${JSON.stringify(ctl.excluded)} ${ctl.sets['option-pick'].outcome}`);
});

tc('TC-68', async () => {
  // Only task-routing predates `origin`: a legacy-shaped (no origin, mode live) line of any other set is malformed (ET10).
  const legacy = (L) => { const c = { ...L }; delete c.origin; return c; };
  const lines = Array.from({ length: 30 }, (_, i) => legacy(opLine({ task: `L${i}` })));
  const { rv } = await reviewOf(lines);
  ok(rv.real === 0 && rv.excluded.malformed === 30, `real ${rv.real}, excluded ${JSON.stringify(rv.excluded)}`);
  const s = rv.sets['option-pick'];
  ok(s.outcome === 'insufficient-data' && s.metrics.answered === 0, `option-pick ${JSON.stringify(s)}`);
  const others = [
    legacy(realLine({ set: 'clarity-gate', task: 'P1', floor: READY, actual: null, result: { verdict: READY, live_status: 'decided', action: READY, flags: [] } })),
    legacy(realLine({ set: 'handoff-triage', task: 'H1', ref: { kind: 'request' }, result: { firm: { kind: 'request', needs_action: true }, live_status: 'decided', flags: ['needs_action'], total: null } })),
  ];
  const trLegacy = legacy(realLine({ set: 'task-routing', task: 'T1', result: { total: 1, band: 'lite' } }));
  const o = (await reviewOf([...others, trLegacy])).rv;
  ok(o.real === 1 && o.excluded.malformed === 2 && o.sets['task-routing'].metrics.lines === 1, `control ${o.real} ${JSON.stringify(o.excluded)}`);
});

tc('TC-69', async () => {
  // --replay rebuilds `baseline` from validated fields only: free text and key fragments in a replayed result never reach stdout.
  const FAKEFRAG = 'sk-test-FAKEKEY-0123456789abcdef';
  const cwd = tmpCwd();
  const leaks = (r) => ['FREE-TEXT-EXFIL', 'FAKEKEY'].filter((w) => r.stdout.includes(w) || r.stderr.includes(w) || rawLog(cwd).includes(w));
  const replay = async (set, lines, body) => {
    script = () => ({ status: 200, body });
    const f = path.join(cwd, `${set}.jsonl`);
    fs.writeFileSync(f, lines.map((l) => JSON.stringify({ ts: '2026-09-30T00:00:00Z', mode: 'live', origin: 'consult', model_requested: MODEL, status: 'decided', ...l })).join('\n') + '\n');
    const r = await run([set, '--shadow', '--replay', f], { cwd, stdin: null });
    return { r, o: one(r) };
  };
  const junk = { note: FREE, [FAKEFRAG]: FAKEFRAG };
  const sc = (score) => ({ score, note: FREE });
  // band
  let { r, o } = await replay('task-routing', [
    { set: 'task-routing', task: 'R1', summary: SUMMARY, result: { total: 1, low: 1, high: 1, band: 'lite', flags: [], ...junk },
      answers: { steps: sc(1), ambiguity: sc(0), blast_radius: sc(0), retry_cost: { score: FAKEFRAG }, [FAKEFRAG]: FREE } },
    { set: 'task-routing', task: 'R2', summary: SUMMARY, result: { total: FREE, band: FAKEFRAG } },
  ], answers({ steps: firm(1) }));
  ok(same(o.results[0].baseline, { total: 1, low: 1, high: 1, band: 'lite', flags: [], signals: [1, 0, 0, null] }) && o.results[1].baseline === null, `band baselines ${JSON.stringify(o.results.map((x) => x.baseline))}`);
  ok(!leaks(r).length, `band: ${leaks(r)} on stdout/stderr/log`);
  // nouls (clarity-gate): a free-text verdict is no verdict; a valid one keeps only the verdict
  ({ r, o } = await replay('clarity-gate', [
    { set: 'clarity-gate', task: 'R1', summary: PHASE, floor: READY, actual: null, result: { verdict: READY, live_status: 'decided', action: READY, flags: [], ...junk } },
    { set: 'clarity-gate', task: 'R2', summary: PHASE, floor: READY, actual: null, result: { verdict: `${FREE} ${FAKEFRAG}`, live_status: 'decided', action: READY, flags: [] } },
  ], nouls(CG)));
  ok(same(o.results[0].baseline, { verdict: READY }) && o.results[1].baseline === null, `verdict baselines ${JSON.stringify(o.results.map((x) => x.baseline))}`);
  ok(!leaks(r).length, `nouls: ${leaks(r)} on stdout/stderr/log`);
  // each (handoff-triage): an extra firm key fails the shape; a valid map is rebuilt over the set's ids
  const F1 = { kind: 'request', needs_action: true };
  ({ r, o } = await replay('handoff-triage', [
    { set: 'handoff-triage', task: 'R1', summary: HANDOFF, ref: { kind: 'request' }, result: { firm: F1, live_status: 'decided', flags: ['needs_action'], total: null, ...junk } },
    { set: 'handoff-triage', task: 'R2', summary: HANDOFF, ref: { kind: 'request' }, result: { firm: { ...F1, [FAKEFRAG]: FREE }, live_status: 'decided', flags: [], total: null } },
  ], eachBody(HT)));
  ok(same(o.results[0].baseline, { firm: F1 }) && o.results[1].baseline === null, `each baselines ${JSON.stringify(o.results.map((x) => x.baseline))}`);
  ok(!leaks(r).length, `each: ${leaks(r)} on stdout/stderr/log`);
});

// --- D-027 option-pick: the proceed rule, the autonomy switch, --outcome, the review join --------
const OP = loadSetFile('option-pick');
const PR = OP.policy.proceed;
// Every cut, margin, label and threshold derives from the set file, never a literal (learnings 2026-09-30).
const OP_FIRM = r2(OP.policy.min_confidence + OP.policy.confidence_margin);
const OP_YES = r2(OP.policy.noul_threshold + OP.policy.confidence_margin);
const OP_NO = r2(1 - OP_YES);
const MIN_MARGIN = PR.min_margin;
const [LA, LB, LC] = PR.labels;
const OP_KEYS = Object.keys(OP.questions[PR.choice].criteria);
const NONE = OP_KEYS.find((k) => !PR.labels.includes(k));
const CW = OP.policy.clear_when;
const RVC = (metric) => OP.review.conditions.find((c) => c[0] === metric)[2];
/** A summary in the shape the guide prescribes (AW3): Fork, one Option per listed label, Undo, Affects, Owner. */
const OPT_TEXT = ['follow the existing pattern.', 'a shorter new name.', 'a longer descriptive name.', 'a name from the glossary.'];
const shaped = (n, opts = OPT_TEXT) => `Fork: two equally valid names for a new internal helper. ${opts.slice(0, n).map((t, i) => `Option ${PR.labels[i]}: ${t}`).join(' ')} Undo: rename later in one small edit. Affects: uncommitted local files. Owner: nothing only the owner has is needed.`;
const DECISION = shaped(2);
const O_ITEM = { id: 'D1', summary: DECISION, options: 2, ref: { [PR.choice]: LA } };
const OP_KEYS_OUT = JSON.stringify([...JSON.parse(EACH_KEYS), 'pick', 'margin', 'probabilities', 'action', 'ask']);
const EXCLUDED_KEYS = '["calibration","other_model","unknown_set","malformed","duplicate","unmatched"]';

/** An option-pick answer body: `pick` = `choice` at `confidence` (default 1, firm) with `probs` (default:
 *  the choice 1, every other key 0), every Noul firmly on its clear side unless `nouls` overrides it. */
function opBody({ choice = LA, confidence = 1, probs, nouls = {}, model = MODEL } = {}) {
  const p = probs || Object.fromEntries(OP_KEYS.map((k) => [k, k === choice ? 1 : 0]));
  const clear = Object.fromEntries(Object.keys(CW).map((q) => [q, CW[q] ? 1 : 0]));
  return eachBody(OP, { [PR.choice]: { type: 'choice', choice, confidence, probabilities: p }, ...clear, ...nouls }, model);
}
/** D-027 fourth amendment: autonomy is off unless the project's own profile opts in, so a case that expects
 *  `proceed` runs in a temp project with this profile. */
const OPT_IN = '{"autonomy": true}';
function optCwd(withDocs = true) {
  const d = tmpCwd(withDocs); fs.mkdirSync(path.join(d, '.soch')); fs.writeFileSync(path.join(d, '.soch', 'profile.json'), OPT_IN); return d;
}
/** Runs option-pick on `item` in a fresh opted-in cwd (or `cwd`); returns {o, r: the first result, cwd}. */
async function op(item = O_ITEM, { cwd = optCwd(), key = true, env, args = [] } = {}) {
  const o = one(await run(['option-pick', ...args], { cwd, key, env, stdin: items(item) }));
  return { o, r: o.results[0], cwd };
}
/** A logged option-pick result as runTask writes it: the firm map follows `pick` and `flags`. */
function opResult({ pick = LA, flags = [], action = 'proceed', live = 'decided', margin = 1 } = {}) {
  const firm = Object.fromEntries(Object.keys(OP.questions).map((q) => [q, q === PR.choice ? pick : flags.includes(q) ? !CW[q] : CW[q]]));
  return { firm, live_status: live, flags, total: null, pick, margin, action };
}
const opLine = (o) => realLine({ set: 'option-pick', task: 'D', options: 2, ref: { [PR.choice]: LA }, result: opResult(), summary: shaped((o && o.options) || 2), ...o });
const outLine = (request_id, actual, o = {}) => ({ ts: '2026-09-30T00:00:00Z', set: 'option-pick', mode: 'live', origin: 'outcome', status: 'outcome',
  model_requested: MODEL, request_id, actual, ...o });

tc('TC-70', async () => {
  // ET1: the proceed path. Only {model, state: {decision}, questions} is sent; options and ref are logged only.
  script = () => ({ status: 200, body: opBody() });
  const { r, cwd } = await op();
  ok(JSON.stringify(Object.keys(r)) === OP_KEYS_OUT, `result keys ${Object.keys(r)}`);
  ok(r.status === 'decided' && r.reason === null && r.action === 'proceed' && same(r.ask, []) && r.pick === LA && r.margin === 1, `result ${JSON.stringify(r)}`);
  ok(same(r.flags, []) && r.firm[PR.choice] === LA && r.probabilities[LA] === 1 && r.shadow_action === undefined, `firm ${JSON.stringify(r)}`);
  ok(hits.length === 1 && JSON.stringify(Object.keys(hits[0].body)) === '["model","state","questions"]', `body keys ${hits[0] && Object.keys(hits[0].body)}`);
  ok(JSON.stringify(Object.keys(hits[0].body.state)) === '["decision"]' && hits[0].body.state.decision === DECISION, 'request state');
  ok(!hits[0].raw.includes('"options"') && !hits[0].raw.includes('"ref"'), 'options/ref sent to the API');
  const L = readLog(cwd);
  ok(L.length === 1 && L[0].origin === 'consult' && L[0].status === 'decided' && L[0].options === 2 && same(L[0].ref, { [PR.choice]: LA }), `log ${JSON.stringify(L[0])}`);
  ok(L[0].result.pick === LA && L[0].result.margin === 1 && L[0].result.action === 'proceed' && L[0].result.live_status === 'decided', `log result ${JSON.stringify(L[0].result)}`);
  ok(!('probabilities' in L[0].result) && L[0].answers[PR.choice].probabilities[LA] === 1, 'probabilities stay in answers only');
  // three options: the third label proceeds when it is the session's own pick
  script = () => ({ status: 200, body: opBody({ choice: LC }) });
  const t = (await op({ ...O_ITEM, summary: shaped(3), options: 3, ref: { [PR.choice]: LC } })).r;
  ok(t.action === 'proceed' && t.pick === LC && same(t.ask, []), `three options: ${JSON.stringify(t)}`);
});

tc('TC-71', async () => {
  // ET2: the margin boundary. Exactly min_margin proceeds; 0.01 less, a pick that is not the top probability,
  // `none` close behind, or no probability for the pick ask with `margin`.
  const at = (m, other = LB) => ({ ...Object.fromEntries(OP_KEYS.map((k) => [k, 0])), [LA]: (1 + m) / 2, [other]: (1 - m) / 2 });
  script = () => ({ status: 200, body: opBody({ probs: at(MIN_MARGIN) }) });
  let { r } = await op();
  ok(r.status === 'decided' && r.action === 'proceed' && same(r.ask, []) && r.margin === MIN_MARGIN, `at the margin: ${JSON.stringify(r)}`);
  for (const [what, probs, margin] of [
    ['0.01 below', at(r2(MIN_MARGIN - 0.01)), r2(MIN_MARGIN - 0.01)],
    ['0.004 below (the raw lead is compared, not the rounded margin)', at(MIN_MARGIN - 0.004), MIN_MARGIN],
    ['not the top', { ...at(0), [LA]: 0.2, [LB]: 0.8 }, -0.6],
    ['none close behind', at(r2(MIN_MARGIN - 0.01), NONE), r2(MIN_MARGIN - 0.01)],
  ]) {
    script = () => ({ status: 200, body: opBody({ probs }) });
    ({ r } = await op());
    ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ['margin']) && r.pick === LA && r.margin === margin, `${what}: ${JSON.stringify(r)}`);
  }
});

tc('TC-72', async () => {
  // ET3: labels and picks. A different session pick → disagree; a pick past `options` or `none` → label; a loose pick → loose.
  script = () => ({ status: 200, body: opBody() });
  let { r } = await op({ ...O_ITEM, ref: { [PR.choice]: LB } });
  ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ['disagree']) && r.pick === LA, `disagree: ${JSON.stringify(r)}`);
  for (const pick of [LC, NONE]) {
    script = () => ({ status: 200, body: opBody({ choice: pick }) });
    ({ r } = await op());
    // VW-5: all the mass on an unlisted label also fails `probs`
    ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, pick === LC ? ['label', 'probs'] : ['label']) && r.pick === pick, `pick ${pick} with 2 options: ${JSON.stringify(r)}`);
  }
  script = () => ({ status: 200, body: opBody({ confidence: r2(OP_FIRM - 0.01) }) });
  ({ r } = await op());
  ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.action === 'ask' && same(r.ask, ['loose']) && r.pick === null && r.firm[PR.choice] === null, `loose pick: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: opBody({ confidence: OP_FIRM }) });
  ({ r } = await op());
  ok(r.action === 'proceed' && r.pick === LA, `pick at ${OP_FIRM}: ${JSON.stringify(r)}`);
});

tc('TC-73', async () => {
  // ET4: Nouls. Any firm flag asks with `flag`; a loose Noul asks with `loose`; firm on the clear side at the cut proceeds.
  const yes = (q) => (CW[q] ? OP_NO : OP_YES); // the firm value on the flag side
  for (const q of Object.keys(CW)) {
    script = () => ({ status: 200, body: opBody({ nouls: { [q]: yes(q) } }) });
    let { r } = await op();
    ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ['flag']) && same(r.flags, [q]), `${q} flagged: ${JSON.stringify(r)}`);
    script = () => ({ status: 200, body: opBody({ nouls: { [q]: CW[q] ? r2(OP_NO + 0.01) : r2(OP_YES - 0.01) } }) });
    ({ r } = await op());
    ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.action === 'ask' && same(r.ask, ['loose']) && r.firm[q] === null, `${q} loose: ${JSON.stringify(r)}`);
    script = () => ({ status: 200, body: opBody({ nouls: { [q]: CW[q] ? OP_YES : OP_NO } }) });
    ({ r } = await op());
    ok(r.action === 'proceed', `${q} at the clear cut: ${JSON.stringify(r)}`);
  }
  // several failures at once: every code, in the fixed order
  script = () => ({ status: 200, body: opBody({ choice: LB, probs: { [LA]: 0.5, [LB]: 0.5, [NONE]: 0 }, nouls: { guardrail: OP_YES } }) });
  const { r } = await op();
  ok(r.action === 'ask' && same(r.ask, ['margin', 'flag', 'disagree']), `codes in order: ${JSON.stringify(r)}`);
});

tc('TC-74', async () => {
  // ET5: the autonomy switch (.soch/profile.json). Off, or a profile that cannot be trusted → shadow/autonomy-off,
  // ask, the would-be action kept; other sets ignore it.
  script = () => ({ status: 200, body: opBody() });
  const DIR = {};
  const prof = (content) => {
    const cwd = tmpCwd(); fs.mkdirSync(path.join(cwd, '.soch'));
    const f = path.join(cwd, '.soch', 'profile.json');
    if (content === DIR) fs.mkdirSync(f); else if (content !== null) fs.writeFileSync(f, content);
    return cwd;
  };
  for (const [what, content] of [['false', '{"autonomy": false}'], ['invalid JSON', '{"autonomy": tru'], ['"no"', '{"autonomy": "no"}'],
    ['1', '{"autonomy": 1}'], ['null value', '{"autonomy": null}'], ['an array', '[]'], ['null', 'null'], ['a string', '"on"'],
    ['a directory', DIR], ['over 64 KB', JSON.stringify({ autonomy: true, pad: 'x'.repeat(65536) })]]) {
    const { r, cwd } = await op(O_ITEM, { cwd: prof(content) });
    ok(r.status === 'shadow' && r.reason === 'autonomy-off' && r.action === 'ask' && same(r.ask, ['autonomy-off']) && !('shadow_action' in r), `${what}: ${JSON.stringify(r)}`);
    ok(r.firm && r.firm[PR.choice] === LA && same(r.flags, []) && r.pick === LA && r.margin === 1 && r.probabilities[LA] === 1, `${what}: live values nulled ${JSON.stringify(r)}`);
    const L = readLog(cwd);
    ok(L.length === 1 && L[0].status === 'shadow' && L[0].reason === 'autonomy-off' && L[0].origin === 'consult' && L[0].result.action === 'proceed', `${what}: log ${JSON.stringify(L[0])}`);
  }
  for (const [what, cwd] of [['true', prof('{"autonomy": true}')], ['true and other keys', prof('{"language": "es", "autonomy": true}')],
    ['a BOM', prof(`${String.fromCharCode(0xFEFF)}{"autonomy": true}`)]]) {
    const { r } = await op(O_ITEM, { cwd });
    ok(r.status === 'decided' && r.action === 'proceed' && same(r.ask, []), `${what}: ${JSON.stringify(r)}`);
  }
  // D-027 fourth amendment: no opt-in (no key, no profile, no .soch) is the 1.0 default; see TC-109
  // off and a failing rule: every code; the would-be action is ask
  script = () => ({ status: 200, body: opBody({ nouls: { guardrail: 0.5 } }) });
  const { r } = await op(O_ITEM, { cwd: prof('{"autonomy": false}') });
  ok(r.reason === 'autonomy-off' && same(r.ask, ['autonomy-off', 'loose']) && !('shadow_action' in r), `off + loose: ${JSON.stringify(r)}`);
  // other sets ignore the profile
  script = () => ({ status: 200, body: nouls(CG) });
  const c = one(await run(['clarity-gate'], { cwd: prof('{"autonomy": false}'), stdin: items({ id: 'P1', summary: PHASE, floor: READY }) })).results[0];
  ok(c.status === 'decided' && c.verdict === READY, `clarity-gate: ${JSON.stringify(c)}`);
});

tc('TC-75', async () => {
  // ET6: fallbacks, API anomalies and calibration runs never proceed.
  const fb = (r, reason, what) => ok(r.status === 'fallback' && r.reason === reason && r.action === 'ask' && same(r.ask, ['fallback'])
    && r.pick === null && r.margin === null && r.probabilities === null && r.firm === null, `${what}: ${JSON.stringify(r)}`);
  let x = await op(O_ITEM, { key: false });
  fb(x.r, 'no-key', 'no key');
  ok(x.o.notice === REMINDER && !fs.existsSync(logPath(x.cwd)) && hits.length === 0, 'no key: notice, log or request');
  script = () => ({ status: 500, body: 'boom' });
  x = await op();
  fb(x.r, 'server', 'HTTP 500');
  ok(readLog(x.cwd).length === 1 && readLog(x.cwd)[0].result === null && readLog(x.cwd)[0].options === 2, 'HTTP 500 logged without a result');
  script = () => ({ status: 401, body: { detail: 'Invalid API key' } });
  x = await op();
  fb(x.r, 'auth', 'HTTP 401');
  ok(x.o.notice === AUTH, '401 notice');
  script = () => ({ status: 429, body: 'slow down', headers: { 'retry-after': '0' } });
  fb((await op()).r, 'rate-limit', 'HTTP 429');
  const noUndo = opBody(); delete noUndo.answers.all_undoable;
  for (const [what, body] of [['an answer missing', noUndo], ['a probability out of range', opBody({ probs: { [LA]: 1.5 } })],
    ['an unknown probability key', opBody({ probs: { [LA]: 1, E: 0 } })], ['a pick outside the criteria', opBody({ choice: 'E' })], ['not JSON', '{"model":']]) {
    script = () => ({ status: 200, body });
    fb((await op()).r, 'bad-response', what);
  }
  for (const [what, body, notice] of [['another model', opBody({ model: 'jev-1.14.0' }), mismatch('jev-1.14.0')], ['no model', { ...opBody(), model: undefined }, UNRECOGNIZED]]) {
    script = () => ({ status: 200, body });
    x = await op();
    ok(x.r.status === 'low-confidence' && x.r.reason === 'model-mismatch' && x.r.action === 'ask' && same(x.r.ask, ['mismatch'])
      && x.r.pick === null && x.r.margin === null && x.r.firm === null && x.o.notice === notice, `${what}: ${JSON.stringify(x.o)}`);
    ok(readLog(x.cwd)[0].result.action === 'ask' && readLog(x.cwd)[0].result.pick === null, `${what}: log ${JSON.stringify(readLog(x.cwd)[0].result)}`);
  }
  // network down (a closed loopback port), and a summary the guard blocks: no answer, no proceed
  const closed = await new Promise((res) => { const s = http.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  fb((await op(O_ITEM, { env: { SOCH_DECIDE_ENDPOINT: `http://127.0.0.1:${closed}/v1/systemone` } })).r, 'network', 'network');
  hits.length = 0;
  fb((await op({ ...O_ITEM, summary: 'Rename the helper in src/api/handlers.ts' })).r, 'redaction-guard', 'guard');
  ok(hits.length === 0, 'the guard let a request through');
  // --shadow, a set in policy.mode shadow, and a calibration item (with `expected`) never act
  script = () => ({ status: 200, body: opBody() });
  x = await op(O_ITEM, { args: ['--shadow'] });
  ok(x.r.status === 'shadow' && x.r.reason === 'shadow' && x.r.action === 'ask' && same(x.r.ask, ['shadow']) && !('shadow_action' in x.r) && x.r.firm === null, `--shadow: ${JSON.stringify(x.r)}`);
  ok(readLog(x.cwd)[0].origin === 'calibration', '--shadow origin');
  const m = mirror(OP, (s) => { s.policy.mode = 'shadow'; });
  const ms =one(await run(['option-pick'], { cwd: m.root, script: m.script, stdin: items(O_ITEM) })).results[0];
  ok(ms.status === 'shadow' && ms.reason === 'shadow' && ms.action === 'ask' && same(ms.ask, ['shadow']) && !('shadow_action' in ms), `policy shadow: ${JSON.stringify(ms)}`);
  x = await op({ ...O_ITEM, expected: { [PR.choice]: LA } });
  ok(x.r.status === 'shadow' && x.r.action === 'ask' && same(x.r.ask, ['shadow']) && readLog(x.cwd)[0].origin === 'calibration', `calibration item: ${JSON.stringify(x.r)}`);
});

tc('TC-76', async () => {
  // ET7: usage errors (exit 2, empty stdout, no request, with and without a key).
  const noRef = { ...O_ITEM }; delete noRef.ref;
  const noOptions = { ...O_ITEM }; delete noOptions.options;
  const bad = [
    ['without options', 'option-pick', noOptions],
    ['options 1', 'option-pick', { ...O_ITEM, options: 1 }],
    [`options ${PR.labels.length + 1}`, 'option-pick', { ...O_ITEM, options: PR.labels.length + 1 }],
    ['options "2"', 'option-pick', { ...O_ITEM, options: '2' }],
    ['options 2.5', 'option-pick', { ...O_ITEM, options: 2.5 }],
    ['ref past options', 'option-pick', { ...O_ITEM, ref: { [PR.choice]: LC } }],
    ['ref none', 'option-pick', { ...O_ITEM, ref: { [PR.choice]: NONE } }],
    ['no session pick', 'option-pick', noRef],
    ['ref extra key', 'option-pick', { ...O_ITEM, ref: { [PR.choice]: LA, extra: LA } }],
    ['actual on option-pick', 'option-pick', { ...O_ITEM, actual: LA }],
    ['actual on clarity-gate', 'clarity-gate', { id: 'P1', summary: PHASE, floor: READY, actual: 'default' }],
    ['options on curate-score', 'curate-score', { ...C_ITEM, options: 2 }],
    ['options on task-routing', 'task-routing', { id: 'T1', summary: SUMMARY, options: 2 }],
  ];
  for (const [what, set, item] of bad) {
    for (const key of [true, false]) {
      const r = await run([set], { cwd: tmpCwd(), stdin: items(item), key });
      ok(r.code === 2 && r.stdout === '' && r.stderr.includes('decide.js:'), `${what} (key ${key}): exit ${r.code}, stdout ${JSON.stringify(r.stdout)}`);
    }
  }
  ok(hits.length === 0, `usage errors made ${hits.length} requests`);
});

tc('TC-77', async () => {
  // ET8: --outcome appends outcome lines and never sends a request.
  // VW-3 (round 2): ids with no consult line in the log come back as `unmatched`; W5 (round 3): and are not appended
  let cwd = tmpCwd();
  const known = opLine({ task: 'K', request_id: rid(1) });
  fs.writeFileSync(logPath(cwd), `${JSON.stringify(known)}\n`);
  const f = path.join(cwd, 'out.json');
  fs.writeFileSync(f, JSON.stringify({ outcomes: [{ request_id: rid(1), actual: LA }, { request_id: rid(2), actual: 'redirect' }] }));
  let o = one(await run(['option-pick', '--outcome', '--in', f], { cwd, stdin: null }));
  ok(same(o, { set: 'option-pick', model: MODEL, notice: null, logged: 1, unmatched: [rid(2)] }), `output ${JSON.stringify(o)}`);
  const L = readLog(cwd).slice(1);
  ok(L.length === 1 && JSON.stringify(Object.keys(L[0])) === '["ts","set","mode","origin","status","model_requested","request_id","actual"]', `line keys ${L[0] && Object.keys(L[0])}`);
  ok(L.every((l) => l.set === 'option-pick' && l.mode === 'live' && l.origin === 'outcome' && l.status === 'outcome' && l.model_requested === MODEL)
    && L[0].request_id === rid(1) && L[0].actual === LA, `lines ${JSON.stringify(L)}`);
  // stdin, and no docs/: nothing written
  cwd = tmpCwd(false);
  o = one(await run(['option-pick', '--outcome'], { cwd, stdin: JSON.stringify({ outcomes: [{ request_id: rid(3), actual: LB }] }) }));
  ok(o.logged === 0 && o.notice === null && same(o.unmatched, [rid(3)]) && fs.readdirSync(cwd).length === 0, `no docs/: ${JSON.stringify(o)}`);
  // without a key: a notice that says the outcomes were NOT logged, nothing written
  cwd = tmpCwd();
  o = one(await run(['option-pick', '--outcome'], { cwd, key: false, stdin: JSON.stringify({ outcomes: [{ request_id: rid(3), actual: LB }] }) }));
  ok(same(o, { set: 'option-pick', model: MODEL, notice: o.notice, logged: 0, unmatched: [rid(3)] }) && /outcomes were NOT logged/.test(o.notice) && o.notice !== REMINDER
    && !fs.existsSync(logPath(cwd)), `keyless: ${JSON.stringify(o)}`);
  const good = { request_id: rid(4), actual: LA };
  const OUT = ['option-pick', '--outcome'];
  const bad = [
    ['a bad request id', OUT, { outcomes: [{ ...good, request_id: 'req_x' }] }],
    ['a request id array', OUT, { outcomes: [{ ...good, request_id: [rid(4)] }] }],
    ['actual Z', OUT, { outcomes: [{ ...good, actual: 'Z' }] }],
    ['actual none', OUT, { outcomes: [{ ...good, actual: NONE }] }],
    ['an extra key', OUT, { outcomes: [{ ...good, note: 'x' }] }],
    ['no actual', OUT, { outcomes: [{ request_id: rid(4) }] }],
    ['no entries', OUT, { outcomes: [] }],
    ['51 entries', OUT, { outcomes: Array.from({ length: 51 }, () => good) }],
    ['an extra top-level key', OUT, { outcomes: [good], tasks: [] }],
    ['the set clarity-gate', ['clarity-gate', '--outcome'], { outcomes: [good] }],
    ['with --shadow', [...OUT, '--shadow'], { outcomes: [good] }],
    ['with --model', [...OUT, '--model', 'jev-1.14.0'], { outcomes: [good] }],
    ['with --replay', [...OUT, '--replay', 'x.jsonl'], { outcomes: [good] }],
  ];
  for (const [what, args, input] of bad) {
    for (const key of [true, false]) {
      cwd = tmpCwd();
      const r = await run(args, { cwd, key, stdin: JSON.stringify(input) });
      ok(r.code === 2 && r.stdout === '' && r.stderr.includes('decide.js:') && !fs.existsSync(logPath(cwd)), `${what} (key ${key}): exit ${r.code}, stdout ${JSON.stringify(r.stdout)}`);
    }
  }
  ok(hits.length === 0, `--outcome made ${hits.length} requests`);
});

tc('TC-78', async () => {
  // ET9: review metrics. A decided proceed always counts toward override_rate; a would-be proceed under
  // autonomy-off counts only with an outcome; a miss is an outcome other than the pick (redirect included).
  const M = OP.review.min; const OVR = RVC('override_rate'); const AGR = RVC('agreement');
  const C = Math.ceil(1 / OVR - 1e-9); // counted proceeds: 1 miss is within the limit, 2 are past it
  const nP = C - 2; const nS = 3; const nK = M - nP - nS; // decided proceeds; autonomy-off would-proceeds (one without an outcome); asks
  ok(r2(1 / C) <= OVR && r2(2 / C) > OVR && nP >= 3 && nK >= 3 && r2((M - 2) / M) >= AGR, 'fixture needs room under the pre-registered review criteria');
  const P = Array.from({ length: nP }, (_, i) => opLine({ task: `P${i}` }));
  const S = Array.from({ length: nS }, (_, i) => opLine({ task: `S${i}`, status: 'shadow', reason: 'autonomy-off' }));
  const K = Array.from({ length: nK }, (_, i) => opLine({ task: `K${i}`, ref: { [PR.choice]: i < 2 ? LB : LA }, result: opResult({ flags: ['guardrail'], action: 'ask' }) }));
  const outs = [outLine(P[0].request_id, LB), outLine(P[1].request_id, LA), outLine(P[2].request_id, LA), outLine(S[0].request_id, LA), outLine(S[1].request_id, LA),
    outLine(K[0].request_id, LB), outLine(K[1].request_id, LA)];
  const lines = [...outs.slice(0, 2), ...P, ...S, ...K, ...outs.slice(2)]; // an outcome may precede its line
  let { rv } = await reviewOf(lines);
  let s = rv.sets['option-pick'];
  ok(rv.real === M && JSON.stringify(rv.excluded) === JSON.stringify(JSON.parse(EXCLUDED_KEYS).reduce((a, k) => ({ ...a, [k]: 0 }), {})), `counts ${rv.real} ${JSON.stringify(rv.excluded)}`);
  ok(s.mode === 'live' && s.basis === OP.review.basis && s.count === M && s.outcome === 'healthy', `base: ${JSON.stringify(s)}`);
  ok(s.metrics.pairs === outs.length && s.metrics.proceed_share === r2((nP + nS) / M) && s.metrics.override_rate === r2(1 / C)
    && s.metrics.agreement === r2((M - 2) / M) && s.metrics.fallback_share === 0, `metrics ${JSON.stringify(s.metrics)}`);
  ok(s.conditions.length === OP.review.conditions.length && s.conditions.every((c) => c.pass === true), `conditions ${JSON.stringify(s.conditions)}`);
  // one more override (a redirect) → re-review-due
  s = (await reviewOf([...lines, outLine(P[3].request_id, 'redirect')])).rv.sets['option-pick'];
  ok(s.outcome === 're-review-due' && s.metrics.override_rate === r2(2 / C) && s.metrics.pairs === outs.length + 1
    && s.conditions.find((c) => c.metric === 'override_rate').pass === false, `one more override: ${JSON.stringify(s)}`);
  // min - 1 answered → insufficient-data
  s = (await reviewOf(lines.filter((l) => l !== K[nK - 1]))).rv.sets['option-pick'];
  ok(s.outcome === 'insufficient-data' && s.count === M - 1 && s.conditions.every((c) => c.pass === null), `min - 1: ${JSON.stringify(s)}`);
  ok(hits.length === 0, `review made ${hits.length} requests`);
});

tc('TC-79', async () => {
  // ET10: outcome lines. Forged ones are malformed; the last per (set, request_id) counts and an earlier one is a
  // duplicate; one with no counted line is unmatched; an outcome never counts as real.
  const base = opLine({ task: 'B1' });
  const forged = [
    outLine('req_x', LA), outLine([base.request_id], LA), outLine(base.request_id, 'Z'), outLine(base.request_id, NONE), outLine(base.request_id, null),
    outLine(base.request_id, LA, { set: 'clarity-gate' }), outLine(base.request_id, LA, { set: 'nope' }), outLine(base.request_id, LA, { set: ['option-pick'] }),
    outLine(base.request_id, LA, { model_requested: 'jev-1.14.0' }), outLine(base.request_id, LA, { mode: 'shadow' }), outLine(base.request_id, LA, { status: 'decided' }),
    outLine(base.request_id, LA, { origin: 'outcomes' }),
  ];
  let { rv } = await reviewOf([base, ...forged]);
  let s = rv.sets['option-pick'];
  ok(rv.real === 1 && rv.excluded.malformed === forged.length && rv.excluded.unmatched === 0 && s.metrics.pairs === 0 && s.metrics.override_rate === null, `forged: ${rv.real} ${JSON.stringify(rv.excluded)} ${JSON.stringify(s.metrics)}`);
  ({ rv } = await reviewOf([outLine(base.request_id, LB), base, outLine(base.request_id, LA), outLine(rid(4242), LA)]));
  s = rv.sets['option-pick'];
  ok(rv.real === 1 && rv.excluded.duplicate === 1 && rv.excluded.unmatched === 1 && JSON.stringify(Object.keys(rv.excluded)) === EXCLUDED_KEYS, `join: ${rv.real} ${JSON.stringify(rv.excluded)}`);
  ok(s.metrics.pairs === 1 && s.metrics.override_rate === 0, `the last outcome counts: ${JSON.stringify(s.metrics)}`);
  // outcomes alone never make a line real
  rv = (await reviewOf(Array.from({ length: 30 }, (_, i) => outLine(rid(5000 + i), LA)))).rv;
  ok(rv.real === 0 && rv.excluded.unmatched === 30 && rv.sets['option-pick'].metrics.answered === 0 && rv.sets['option-pick'].outcome === 'insufficient-data', `outcomes only: ${JSON.stringify(rv.excluded)}`);
  // an outcome for a counted fallback line is matched, but a fallback is not a pair
  const fallback = opLine({ task: 'F1', status: 'fallback', reason: 'server', http_status: 500, model: null, result: null });
  rv = (await reviewOf([fallback, outLine(fallback.request_id, LA)])).rv;
  ok(rv.real === 1 && rv.excluded.unmatched === 0 && rv.sets['option-pick'].metrics.pairs === 0 && rv.sets['option-pick'].metrics.fallback_share === 1, `fallback: ${JSON.stringify(rv)}`);
  ok(hits.length === 0, `review made ${hits.length} requests`);
});

tc('TC-80', async () => {
  // ET11: the option-pick fixtures (8 items, guard-clean, valid options/ref/expected; keyless all no-key) and replay.
  delete process.env.TYPESAFE_API_KEY;
  const { guard } = require(DECIDE);
  const file = path.join(__dirname, '..', 'decisions', 'calibration', 'option-pick.fixtures.json');
  const f = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok(f.set === 'option-pick' && Array.isArray(f.tasks) && same(f.tasks.map((t) => t.id), ['A-proceed', 'A-guard', 'owner', 'three-way', 'even', 'locked', 'improve', 'delete']), 'fixture ids');
  for (const t of f.tasks) {
    ok(guard(t.summary) === null, `fixture ${t.id} blocked: ${guard(t.summary)}`);
    ok(same(Object.keys(t), ['id', 'summary', 'options', 'ref', 'expected']) && PR.labels.slice(0, t.options).includes(t.ref[PR.choice]) && same(Object.keys(t.ref), [PR.choice]), `fixture ${t.id} options/ref`);
    for (const [q, v] of Object.entries(t.expected)) {
      const Q = OP.questions[q];
      ok(Q && (Q.type === 'noul' ? typeof v === 'boolean' : Object.keys(Q.criteria).includes(v)), `fixture ${t.id} expected.${q}`);
    }
  }
  let cwd = tmpCwd();
  const o = one(await run(['option-pick', '--in', file], { key: false, cwd, stdin: null }));
  ok(o.results.length === 8 && o.results.every((r) => r.status === 'fallback' && r.reason === 'no-key' && r.action === 'ask'), `keyless: ${JSON.stringify(o.results.map((r) => r.reason))}`);
  ok(!fs.existsSync(logPath(cwd)), 'keyless fixture run wrote a log');
  // --replay carries a logged line's options and ref into the item; invalid or missing options skip the line
  script = () => ({ status: 200, body: opBody({ choice: LC }) });
  cwd = optCwd();
  const logFile = path.join(cwd, 'old.jsonl');
  const noOpt = opLine({ task: 'R4' }); delete noOpt.options;
  fs.writeFileSync(logFile, [opLine({ task: 'R1' }), opLine({ task: 'R2', options: 3, ref: { [PR.choice]: LC }, result: opResult({ pick: LC }) }),
    opLine({ task: 'R3', options: 5 }), noOpt].map((l) => JSON.stringify(l)).join('\n') + '\n');
  const rp = one(await run(['option-pick', '--shadow', '--replay', logFile], { cwd, stdin: null }));
  ok(rp.results.length === 2 && rp.results.map((r) => r.id).join() === 'R1,R2' && rp.shadow_report.replay_skipped === 2, `replay items ${JSON.stringify(rp.results.map((r) => r.id))} ${JSON.stringify(rp.shadow_report)}`);
  ok(same(rp.results[1].baseline, { firm: opResult({ pick: LC }).firm }) && rp.results.every((r) => r.action === 'ask')
    && same(rp.results[0].ask, ['shadow', 'label', 'probs']) && same(rp.results[1].ask, ['shadow']), `replay results ${JSON.stringify(rp.results)}`);
  const L = readLog(cwd);
  ok(L.length === 2 && same(L.map((l) => l.options), [2, 3]) && same(L.map((l) => l.ref[PR.choice]), [LA, LC]) && L.every((l) => l.origin === 'calibration'), `replay log ${JSON.stringify(L.map((l) => [l.options, l.ref]))}`);
  ok(L[1].result.action === 'proceed' && L[0].result.action === 'ask', 'replayed would-be actions (C is the session pick only on R2)');
});

tc('TC-81', async () => {
  // ET12: a malformed policy.proceed, policy.outcomes on any set, and proceed on a non-each set are refused with a fixed message.
  const planted = 'PLANTED-SET-TEXT';
  const variants = [
    ['choice not in ref', (s) => { delete s.policy.ref; }],
    ['choice a Noul', (s) => { s.policy.proceed.choice = 'guardrail'; }],
    ['choice planted', (s) => { s.policy.proceed.choice = planted; }],
    ['labels every criteria key', (s) => { s.policy.proceed.labels = [...OP_KEYS]; }],
    ['labels out of order', (s) => { s.policy.proceed.labels = [LB, LA, ...PR.labels.slice(2)]; }],
    ['labels repeated', (s) => { s.policy.proceed.labels = [LA, ...PR.labels.slice(0, -1)]; }],
    ['labels planted', (s) => { s.policy.proceed.labels = [planted, ...PR.labels.slice(1)]; }],
    ['min_margin 0', (s) => { s.policy.proceed.min_margin = 0; }],
    ['min_margin 1.5', (s) => { s.policy.proceed.min_margin = 1.5; }],
    ['min_margin a string', (s) => { s.policy.proceed.min_margin = String(MIN_MARGIN); }],
    ['an extra key', (s) => { s.policy.proceed.extra = planted; }],
    ['not an object', (s) => { s.policy.proceed = [planted]; }],
  ];
  for (const [what, mutate] of variants) {
    const m = mirror(OP, mutate);
    for (const args of [['option-pick'], ['--review']]) {
      const r = await run(args, { cwd: m.root, script: m.script, stdin: items(O_ITEM) });
      ok(r.code === 2 && r.stdout === '' && r.stderr.includes('set option-pick: policy.proceed must be'), `${what} (${args[0]}): exit ${r.code}, stderr ${r.stderr.split('\n')[0]}`);
      ok(!r.stderr.includes('PLANTED'), `${what}: set file text echoed`);
    }
  }
  for (const [what, mutate, needle] of [['outcomes on clarity-gate', (s) => { s.policy.outcomes = ['a', 'b']; }, 'set clarity-gate: policy.outcomes is retired (D-027)'],
    ['proceed on clarity-gate', (s) => { s.policy.proceed = { ...PR }; }, 'set clarity-gate: policy.proceed is allowed only on an each set']]) {
    const m = mirror(CG, mutate);
    const r = await run(['clarity-gate'], { cwd: m.root, script: m.script, stdin: items({ id: 'P1', summary: PHASE, floor: READY }) });
    ok(r.code === 2 && r.stdout === '' && r.stderr.includes(needle), `${what}: exit ${r.code}, stderr ${r.stderr.split('\n')[0]}`);
  }
  ok(hits.length === 0, `schema errors made ${hits.length} requests`);
});

// --- D-027 --public (5.3b): public, untrusted issue text; only curate-score; never logged ---------------
const PUBLIC_CAP = 4000; // EP3: the plan's fixed cap (code points), not a set value
const MARK = 'PLANTED-ISSUE-MARKER';
const ch = (...codes) => String.fromCharCode(...codes);
const ZWSP = ch(0x200b); const RLO = ch(0x202e);
const FULLWIDTH = ch(...[...'Suggest'].map((c) => c.charCodeAt(0) + 0xfee0)); // NFKC → 'Suggest'
const E_ACUTE = ch(0xe9);
const UGLY = `Title: ${FULLWIDTH} a cafe${ch(0x301)} step ${MARK}\n\nSee https://example.org/issue and write to someone@example.org.${ZWSP} Hidden${RLO}right-to-left\r\n\tend. ${'word '.repeat(1000)}`;
const UGLY_HEAD = `Title: Suggest a caf${E_ACUTE} step ${MARK} See https://example.org/issue and write to someone@example.org. Hidden right-to-left end. word word`;
const P_ITEM = { id: 'I21', summary: UGLY }; // no ref: optional under --public
const noLeak = (r, what) => ok(!r.stdout.includes(MARK) && !r.stderr.includes(MARK) && !r.stdout.includes('example.org') && !r.stderr.includes('example.org'), `${what}: issue text reached stdout/stderr`);
const noLog = (cwd, what) => ok(fs.existsSync(path.join(cwd, 'docs')) && fs.readdirSync(path.join(cwd, 'docs')).length === 0, `${what}: --public wrote under docs/`);

tc('TC-82', async () => {
  // EPT: the guard is skipped, the text is normalized and capped, ref is optional, nothing is logged, stdout never carries it.
  ok(UGLY.length > 5000 && UGLY.includes('\n') && UGLY.includes(ZWSP) && UGLY.includes(RLO), 'fixture shape');
  script = () => ({ status: 200, body: eachBody(CS, CS_SCORES) });
  const cwd = tmpCwd();
  const r = await run(['curate-score', '--public'], { cwd, stdin: items(P_ITEM) });
  const o = one(r);
  const x = o.results[0];
  ok(JSON.stringify(Object.keys(x)) === EACH_KEYS && x.status === 'decided' && x.total === 5 && same(x.flags, []), `result ${JSON.stringify(x)}`);
  ok(hits.length === 1 && JSON.stringify(Object.keys(hits[0].body)) === '["model","state","questions"]' && JSON.stringify(Object.keys(hits[0].body.state)) === '["candidate"]', 'request shape');
  const c = hits[0].body.state.candidate;
  ok(c.startsWith(UGLY_HEAD) && Array.from(c).length === PUBLIC_CAP, `candidate head/length ${Array.from(c).length}: ${c.slice(0, 160)}`);
  ok(![ZWSP, RLO, '\n', '\r', '\t', '  '].some((s) => c.includes(s)) && c === c.normalize('NFKC'), 'candidate keeps control, format or doubled whitespace');
  ok(!hits[0].raw.includes('"ref"'), 'ref sent');
  noLeak(r, 'decided run');
  ok(r.stderr === '', `stderr: ${r.stderr}`);
  noLog(cwd, 'decided run');
  // ref, when present, is validated (and still never sent)
  hits.length = 0;
  const bad = await run(['curate-score', '--public'], { cwd, stdin: items({ ...P_ITEM, ref: { ...REF_CS, value: 7 } }) });
  ok(bad.code === 2 && bad.stdout === '' && bad.stderr.includes('ref.value must be an integer') && hits.length === 0, `bad ref: exit ${bad.code} ${bad.stderr.split('\n')[0]}`);
  noLeak(bad, 'bad ref');
  const good = one(await run(['curate-score', '--public'], { cwd, stdin: items({ ...P_ITEM, ref: REF_CS }) }));
  ok(good.results[0].status === 'decided' && hits.length === 1 && !hits[0].raw.includes('"ref"'), 'valid ref accepted, not sent');
  noLog(cwd, 'run with ref');
});

tc('TC-83', async () => {
  // EP4/EP5: every fallback path under --public writes nothing; only `empty` of the guard remains.
  for (const [what, scr, env] of [
    ['401', () => ({ status: 401, body: { error: { type: 'authentication_error', message: MARK } } }), {}],
    ['400', () => ({ status: 400, body: { error: { type: 'invalid_request_error', message: `${MARK} https://example.org` } } }), {}],
    ['500', () => ({ status: 500, body: MARK }), {}],
    ['bad body', () => ({ status: 200, body: `{"echo":"${MARK}"}` }), {}],
    ['bad endpoint', () => ({ status: 200, body: eachBody(CS, CS_SCORES) }), { SOCH_DECIDE_ENDPOINT: 'https://example.org/v1' }],
  ]) {
    script = scr;
    const cwd = tmpCwd();
    const r = await run(['curate-score', '--public'], { cwd, stdin: items(P_ITEM), env });
    const x = one(r).results[0];
    ok(x.status === 'fallback' && x.firm === null, `${what}: ${JSON.stringify(x)}`);
    noLeak(r, what);
    noLog(cwd, what);
  }
  hits.length = 0;
  const cwd = tmpCwd();
  const e = one(await run(['curate-score', '--public'], { cwd, stdin: items({ id: 'I22', summary: `${ZWSP}\n\t${RLO} ${ch(0x2028)}` }) })).results[0];
  ok(e.status === 'fallback' && e.reason === 'redaction-guard' && e.rule === 'empty' && hits.length === 0, `empty: ${JSON.stringify(e)}, hits ${hits.length}`);
  noLog(cwd, 'empty');
  // W1 (an evaluation fault after an answered request) is not reachable from a valid set: pin it in the source.
  const src = fs.readFileSync(DECIDE, 'utf8').split('\n').filter((l) => l.includes('appendLog(') && !l.includes('function appendLog') && !l.includes('appendLog(outcomes'));
  ok(src.length === 2 && src.every((l) => l.includes('!opts.public')), `appendLog call sites not fenced: ${src.length}`);
});

tc('TC-84', async () => {
  // EP1/EP2: --public only with a policy.public set, only with <set> and --in/stdin; options/expected refused.
  const fx = path.join(tmpCwd(), 'in.json');
  fs.writeFileSync(fx, items(P_ITEM));
  for (const [what, args, stdin, needle] of [
    ['clarity-gate', ['clarity-gate', '--public'], items({ id: 'P1', summary: UGLY, floor: READY }), 'set clarity-gate does not accept --public'],
    ['handoff-triage', ['handoff-triage', '--public'], items({ id: 'H-1', summary: UGLY }), 'set handoff-triage does not accept --public'],
    ['option-pick', ['option-pick', '--public', '--in', fx], null, 'set option-pick does not accept --public'],
    ['--shadow', ['curate-score', '--public', '--shadow'], items(P_ITEM), '--public takes only <set> and --in <file>'],
    ['--outcome', ['curate-score', '--outcome', '--public'], items(P_ITEM), '--public takes only <set> and --in <file>'],
    ['--replay', ['curate-score', '--public', '--replay', fx], null, '--public takes only <set> and --in <file>'],
    ['--model', ['curate-score', '--public', '--model', 'jev-9.9.9'], items(P_ITEM), '--public takes only <set> and --in <file>'],
    ['options', ['curate-score', '--public'], items({ ...P_ITEM, options: 2 }), 'options and expected are not allowed with --public'],
    ['expected', ['curate-score', '--public'], items({ ...P_ITEM, expected: { simplicity: 2 } }), 'options and expected are not allowed with --public'],
  ]) {
    const cwd = tmpCwd();
    const r = await run(args, { cwd, stdin });
    ok(r.code === 2 && r.stdout === '' && r.stderr.includes(needle), `${what}: exit ${r.code}, stderr ${r.stderr.split('\n')[0]}`);
    noLeak(r, what);
    noLog(cwd, what);
  }
  // a schema-level fence: policy.public is boolean and only on an each set
  for (const [what, set, mutate] of [['public on clarity-gate', CG, (s) => { s.policy.public = true; }], ['public "yes"', CS, (s) => { s.policy.public = 'yes'; }]]) {
    const m = mirror(set, mutate);
    const r = await run([set.set, '--public'], { cwd: m.root, script: m.script, stdin: items(P_ITEM) });
    ok(r.code === 2 && r.stderr.includes(`set ${set.set}: policy.public must be a boolean, on an each set only`), `${what}: exit ${r.code}, stderr ${r.stderr.split('\n')[0]}`);
  }
  ok(hits.length === 0, `usage errors made ${hits.length} requests`);
  script = () => ({ status: 200, body: eachBody(CS, CS_SCORES) });
  const f = one(await run(['curate-score', '--public', '--in', fx], { cwd: tmpCwd(), stdin: null })); // --in works
  ok(f.results[0].status === 'decided' && hits.length === 1, `--in: ${JSON.stringify(f.results[0])}`);
});

tc('TC-85', async () => {
  // Without --public the same text still meets the redaction guard: no request, and the log withholds it.
  const cwd = tmpCwd();
  const r = await run(['curate-score'], { cwd, stdin: items({ ...P_ITEM, ref: REF_CS }) });
  const x = one(r).results[0];
  ok(x.status === 'fallback' && x.reason === 'redaction-guard' && hits.length === 0, `guarded: ${JSON.stringify(x)}, hits ${hits.length}`);
  noLeak(r, 'guarded');
  const L = readLog(cwd);
  ok(L.length === 1 && L[0].summary.startsWith('[withheld') && !fs.readFileSync(logPath(cwd), 'utf8').includes(MARK), `log ${JSON.stringify(L[0] && L[0].summary)}`);
  // and without ref it is still required there
  const nr = await run(['curate-score'], { cwd: tmpCwd(), stdin: items({ id: 'I23', summary: CANDIDATE }) });
  ok(nr.code === 2 && nr.stderr.includes('needs a ref object'), `ref required without --public: exit ${nr.code}`);
});

tc('TC-86', async () => {
  // No key: no-key, 0 requests, nothing written, the reminder.
  const cwd = tmpCwd();
  const r = await run(['curate-score', '--public'], { key: false, cwd, stdin: items(P_ITEM) });
  const o = one(r);
  ok(o.notice === REMINDER && o.results.length === 1 && o.results[0].reason === 'no-key' && o.results[0].status === 'fallback' && hits.length === 0, `keyless ${JSON.stringify(o)}`);
  noLeak(r, 'keyless');
  noLog(cwd, 'keyless');
});

// --- D-027 security review (5.3a): every path fails closed ------------------------------------------
/** A temp project: `files` maps relative paths to content (null = a directory). */
function project(files = {}) {
  const root = tmpCwd(false);
  for (const [rel, c] of Object.entries(files)) {
    const p = path.join(root, rel);
    if (c === null) fs.mkdirSync(p, { recursive: true });
    else { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); }
  }
  return root;
}
const opIn = async (cwd, item = O_ITEM, env) => one(await run(['option-pick'], { cwd, env, stdin: items(item) })).results[0];

tc('TC-87', async () => {
  // B1 + R1 (round 2): every .soch from the cwd up can turn autonomy off, at any level; the log goes to the
  // nearest directory holding .soch/ or docs/, from the cwd up to the nearest .git (folder or file; none →
  // the cwd only). A proceed set never proceeds without its log line.
  script = () => ({ status: 200, body: opBody() });
  const OFF = '{"autonomy": false}';
  const off = (r, what) => ok(r.action === 'ask' && r.reason === 'autonomy-off' && r.ask.includes('autonomy-off'), `${what}: ${JSON.stringify(r)}`);
  const logs = (...dirs) => dirs.map((d) => readLog(d).length);
  // A (audit t1): monorepo — .git and docs/ at the top, the project in packages/app with its own .soch (off) and docs/
  let root = project({ '.git': null, docs: null, 'packages/app/docs': null, 'packages/app/.soch/profile.json': OFF });
  let app = path.join(root, 'packages', 'app');
  off(await opIn(app), 'A monorepo');
  ok(same(logs(app, root), [1, 0]), `A: the log belongs to packages/app: ${logs(app, root)}`);
  // the verifier's apps/web: the git top has no docs/
  root = project({ '.git': null, 'apps/web/docs': null, 'apps/web/.soch/profile.json': OFF });
  app = path.join(root, 'apps', 'web');
  off(await opIn(app), 'apps/web');
  ok(same(logs(app), [1]) && !fs.existsSync(path.join(root, 'docs')), 'apps/web: log in apps/web/docs');
  // B (audit t1): a submodule or worktree (.git FILE, docs/) inside an outer project whose profile is off
  root = project({ '.git': null, docs: null, '.soch/profile.json': OFF, 'vendor/lib/.git': 'gitdir: ../../.git/modules/lib\n', 'vendor/lib/docs': null });
  const sub = path.join(root, 'vendor', 'lib');
  off(await opIn(sub), 'B nested .git file');
  ok(same(logs(sub, root), [1, 0]), `B: the log stops at the nested .git: ${logs(sub, root)}`);
  // D (audit t1): .git two levels above a project that is not a repository; the parent has docs/
  root = project({ '.git': null, docs: null, 'work/proj/.soch/profile.json': OFF, 'work/proj/docs': null });
  const proj = path.join(root, 'work', 'proj');
  off(await opIn(proj), 'D git above the project');
  ok(same(logs(proj, root), [1, 0]), `D: ${logs(proj, root)}`);
  // a portfolio parent with autonomy off and a child project with no profile, no git: off wins from above;
  // the child's own docs/ holds its log. The parent's cwd is not affected by a child's profile.
  root = project({ docs: null, '.soch/profile.json': OFF, 'child/docs': null });
  const child = path.join(root, 'child');
  off(await opIn(child), 'portfolio child');
  ok(same(logs(child, root), [1, 0]), `portfolio: ${logs(child, root)}`);
  root = project({ docs: null, '.soch/profile.json': OPT_IN, 'child/docs': null, 'child/.soch/profile.json': OFF });
  let r = await opIn(root);
  ok(r.action === 'proceed' && same(logs(root, path.join(root, 'child')), [1, 0]), `a child's profile turned the parent off: ${JSON.stringify(r)}`);
  // inside a repository, a subdirectory without docs/ logs at the nearest docs/ up to the .git directory
  root = project({ '.git': null, docs: null, '.soch/profile.json': OPT_IN, 'src/deep': null });
  r = await opIn(path.join(root, 'src', 'deep'));
  ok(r.action === 'proceed' && same(logs(root), [1]), `src/deep: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: answers() });
  const t = one(await run(['task-routing'], { cwd: path.join(root, 'src') })).results[0];
  ok(t.status === 'decided' && same(logs(root), [2]), 'task-routing logs at the same directory');
  const rv = one(await run(['--review'], { key: false, cwd: path.join(root, 'src', 'deep'), stdin: null })).review;
  ok(rv.lines === 2 && rv.real === 2, `--review reads the same log: ${JSON.stringify(rv.excluded)}`);
  const pd = one(await run(['option-pick', '--pending'], { key: false, cwd: path.join(root, 'src'), stdin: null })).pending;
  ok(pd.decisions.length === 1, `--pending reads the same log: ${JSON.stringify(pd)}`);
  // a .git FILE at the cwd bounds the walk like a folder
  script = () => ({ status: 200, body: opBody() });
  root = project({ '.git': null, docs: null, 'wt/.git': 'gitdir: x\n', 'wt/.soch/profile.json': OPT_IN, 'wt/src': null });
  r = await opIn(path.join(root, 'wt', 'src'));
  ok(r.action === 'ask' && same(r.ask, ['no-log']) && same(logs(root), [0]), `.git file, no docs/ inside: ${JSON.stringify(r)}`);
  // no git at all: the cwd only — a docs/ above it is never used
  root = project({ docs: null, 'packages/web/.soch/profile.json': OPT_IN });
  r = await opIn(path.join(root, 'packages', 'web'));
  ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ['no-log']) && same(logs(root), [0]), `no git, subdir: ${JSON.stringify(r)}`);
  const ro = project({ 'docs/decision-log.jsonl': '', '.soch/profile.json': OPT_IN });
  fs.chmodSync(logPath(ro), 0o444); // a failed append
  for (const [what, cwd] of [['no docs/', project({ '.soch/profile.json': OPT_IN })], ['a read-only log', ro]]) {
    r = await opIn(cwd);
    ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ['no-log']) && r.pick === LA, `${what}: ${JSON.stringify(r)}`);
  }
  fs.chmodSync(logPath(ro), 0o644);
  ok(!fs.existsSync(path.join(root, '..', 'docs')), 'a docs/ was created outside the project');
});

tc('TC-88', async () => {
  // W2: SOCH_AUTONOMY can only turn autonomy off; an ambiguous profile is off.
  script = () => ({ status: 200, body: opBody() });
  for (const v of ['off', 'OFF', ' Off ', '0', 'false', 'FALSE', 'no']) {
    const r = await opIn(optCwd(), O_ITEM, { SOCH_AUTONOMY: v });
    ok(r.action === 'ask' && r.reason === 'autonomy-off' && same(r.ask, ['autonomy-off']), `SOCH_AUTONOMY=${v}: ${JSON.stringify(r)}`);
  }
  for (const v of ['', 'on', 'true', '1']) {
    const r = await opIn(optCwd(), O_ITEM, { SOCH_AUTONOMY: v });
    ok(r.action === 'proceed', `SOCH_AUTONOMY=${JSON.stringify(v)}: ${JSON.stringify(r)}`);
  }
  const off = await opIn(project({ docs: null, '.soch/profile.json': '{"autonomy": false}' }), O_ITEM, { SOCH_AUTONOMY: 'on' });
  ok(off.reason === 'autonomy-off', 'SOCH_AUTONOMY=on turned a profile off back on');
  for (const [what, files] of [['"Autonomy"', { '.soch/profile.json': '{"Autonomy": false}' }], ['"autonomy "', { '.soch/profile.json': '{"autonomy ": false}' }],
    ['nested', { '.soch/profile.json': '{"jev": {"autonomy": false}}' }], ['"autonomous"', { '.soch/profile.json': '{"autonomous": false}' }],
    ['a duplicate key', { '.soch/profile.json': '{"autonomy": false, "autonomy": true}' }],
    ['an escaped duplicate', { '.soch/profile.json': '{"autonomy": false, "\\u0061utonomy": true}' }], ['.soch a file', { '.soch': 'x' }]]) {
    const r = await opIn(project({ docs: null, ...files }));
    ok(r.action === 'ask' && r.reason === 'autonomy-off', `${what}: ${JSON.stringify(r)}`);
  }
  const on = await opIn(project({ docs: null, '.soch/profile.json': '{"language": "es", "routing": {"cutoffs": [3, 7.5]}, "autonomy": true}' }));
  ok(on.action === 'proceed', `installer keys only: ${JSON.stringify(on)}`);
});

tc('TC-102', async () => {
  // AW1 (round 2): `autonomy` anywhere but as a top-level boolean true is off, at any depth; a file in .soch/ whose
  // name starts with "profile" but is not exactly profile.json is off.
  script = () => ({ status: 200, body: opBody() });
  for (const [what, files] of [['routing.autonomy false', { '.soch/profile.json': '{"routing": {"autonomy": false}}' }],
    ['agents.autonomy false', { '.soch/profile.json': '{"agents": {"autonomy": false}}' }],
    ['nested true', { '.soch/profile.json': '{"routing": {"autonomy": true}}' }],
    ['deep, other spelling', { '.soch/profile.json': '{"autonomy": true, "routing": {"bands": {"lite": {" Autonomy ": true}}}}' }],
    ['in an array', { '.soch/profile.json': '{"agents": [{"autonomy": false}]}' }],
    ['profile.json.txt', { '.soch/profile.json.txt': '{"autonomy": false}' }],
    ['profile.json.txt next to a true one', { '.soch/profile.json': '{"autonomy": true}', '.soch/profile.json.txt': '{"autonomy": false}' }],
    ['profile (no extension)', { '.soch/profile': '{"autonomy": false}' }],
    ['profile.backup.json', { '.soch/profile.backup.json': '{}' }],
    ['a profiles folder', { '.soch/profiles': null }]]) {
    const r = await opIn(project({ docs: null, ...files }));
    ok(r.action === 'ask' && r.reason === 'autonomy-off' && same(r.ask, ['autonomy-off']), `${what}: ${JSON.stringify(r)}`);
  }
  for (const [what, files] of [['a value that says autonomy', { '.soch/profile.json': '{"language": "autonomy", "autonomy": true}' }],
    ['other files in .soch', { '.soch/profile.json': '{"autonomy": true}', '.soch/redact.txt': '# none', '.soch/agents.local': null }]]) {
    const r = await opIn(project({ docs: null, ...files }));
    ok(r.action === 'proceed', `${what}: ${JSON.stringify(r)}`);
  }
});

tc('TC-103', async () => {
  // AW2 (round 2): SOCH_AUTONOMY is compared trimmed and in any case; the user's own switch is a file named
  // soch-autonomy-off in CLAUDE_CONFIG_DIR or ~/.claude, which nothing in a repository can turn back on.
  script = () => ({ status: 200, body: opBody() });
  for (const v of ['OFF ', '\tfalse\n', ' 0 ', 'No']) {
    const r = await opIn(optCwd(), O_ITEM, { SOCH_AUTONOMY: v });
    ok(r.reason === 'autonomy-off', `SOCH_AUTONOMY=${JSON.stringify(v)}: ${JSON.stringify(r)}`);
  }
  for (const v of [' On ', 'TRUE', '\t1']) ok((await opIn(optCwd(), O_ITEM, { SOCH_AUTONOMY: v })).action === 'proceed', `SOCH_AUTONOMY=${JSON.stringify(v)}`);
  const cfg = tmpCwd(false); fs.writeFileSync(path.join(cfg, 'soch-autonomy-off'), '');
  const home = tmpCwd(false); fs.mkdirSync(path.join(home, '.claude', 'soch-autonomy-off'), { recursive: true }); // any entry counts
  for (const [what, env] of [['CLAUDE_CONFIG_DIR', { CLAUDE_CONFIG_DIR: cfg }], ['~/.claude', { HOME: home, USERPROFILE: home }],
    ['with SOCH_AUTONOMY=on', { CLAUDE_CONFIG_DIR: cfg, SOCH_AUTONOMY: 'on' }]]) {
    const r = await opIn(project({ docs: null, '.soch/profile.json': '{"autonomy": true}' }), O_ITEM, env);
    ok(r.action === 'ask' && r.reason === 'autonomy-off', `${what}: ${JSON.stringify(r)}`);
  }
  // a file of that name in the project (or its own .claude/) is not the user's switch, and an empty config dir is on
  const r = await opIn(project({ docs: null, '.soch/profile.json': OPT_IN, 'soch-autonomy-off': '', '.claude/soch-autonomy-off': '' }), O_ITEM, { CLAUDE_CONFIG_DIR: tmpCwd(false) });
  ok(r.action === 'proceed', `project file: ${JSON.stringify(r)}`);
});

tc('TC-89', async () => {
  // W3: every listed label and `none` need a probability in [0, 1], summing to 1 within proceed.sum_tolerance.
  const TOL = PR.sum_tolerance;
  ok(typeof TOL === 'number' && TOL > 0 && TOL <= 0.05, 'sum_tolerance');
  for (const [what, probs, ask] of [['sum 1.6', { [LA]: 1, [LB]: 0.6, [NONE]: 0 }, ['probs']], ['the pick only', { [LA]: 0.41 }, ['probs']],
    ['none missing', { [LA]: 0.8, [LB]: 0.2 }, ['probs']], ['empty', {}, ['probs', 'margin']],
    ['sum past the tolerance', { [LA]: 0.8, [LB]: 0.1, [NONE]: r2(0.1 + TOL + 0.01) }, ['probs']]]) {
    script = () => ({ status: 200, body: opBody({ probs }) });
    const r = await opIn(optCwd());
    ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ask), `${what}: ${JSON.stringify(r)}`);
  }
  script = () => ({ status: 200, body: opBody({ probs: { [LA]: 0.8, [LB]: 0.1, [NONE]: r2(0.1 + TOL - 0.01) } }) });
  let r = await opIn(optCwd());
  ok(r.action === 'proceed', `within the tolerance: ${JSON.stringify(r)}`);
  // VW-5 (round 2): an unlisted label is a competitor too. The listed options and none sum to 1 and an unlisted
  // label holds at most sum_tolerance; the pick leads every label, listed or not, by min_margin.
  for (const [what, probs, ask] of [['0.15 on unlisted C (the verifier e8)', { [LA]: 0.8, [LB]: 0.03, [LC]: 0.15, [NONE]: 0.02 }, ['probs']],
    ['C just past the tolerance', { [LA]: r2(0.97 - TOL - 0.01), [LB]: 0, [LC]: r2(TOL + 0.01), [NONE]: 0.03 }, ['probs']],
    ['C close behind the pick', { [LA]: 0.5, [LB]: 0, [LC]: 0.45, [NONE]: 0.05 }, ['probs', 'margin']]]) {
    script = () => ({ status: 200, body: opBody({ probs }) });
    r = await opIn(optCwd());
    ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ask), `${what}: ${JSON.stringify(r)}`);
  }
  script = () => ({ status: 200, body: opBody({ probs: { [LA]: 0.9, [LB]: 0.07, [LC]: 0.02, [NONE]: 0.01 } }) });
  r = await opIn(optCwd());
  ok(r.action === 'proceed', `a trace on C within the tolerance: ${JSON.stringify(r)}`);
});

tc('TC-90', async () => {
  // W4: no valid request id, no proceed.
  for (const id of ['', 'nope', `REQ_${'A'.repeat(32)}`]) {
    script = () => ({ status: 200, body: opBody(), headers: { 'x-typesafe-request-id': id } });
    const r = await opIn(optCwd());
    ok(r.request_id === null && r.action === 'ask' && same(r.ask, ['request-id']), `request id ${JSON.stringify(id)}: ${JSON.stringify(r)}`);
  }
});

tc('TC-91', async () => {
  // W5 + B-1(d) + W-9: the LAST outcome wins; proceeds/with_outcome/without_outcome next to override_rate, a
  // lower-bound note while any proceed lacks an outcome; zero proceeds or zero outcomes is insufficient data.
  const P = opLine({ task: 'P' });
  let s = (await reviewOf([P, outLine(P.request_id, LA), outLine(P.request_id, 'redirect')])).rv.sets['option-pick'];
  ok(s.metrics.override_rate === 1 && s.metrics.pairs === 1, `a later redirect: ${JSON.stringify(s.metrics)}`);
  const M = OP.review.min;
  const L = Array.from({ length: M }, (_, i) => opLine({ task: `D${i}` }));
  let { rv } = await reviewOf(L);
  s = rv.sets['option-pick'];
  ok(s.metrics.proceeds === M && s.metrics.with_outcome === 0 && s.metrics.without_outcome === M && s.metrics.override_rate === null && s.outcome === 'insufficient-data'
    && /lower bound/.test(s.note), `silence alone: ${JSON.stringify(s)}`);
  ({ rv } = await reviewOf([...L, outLine(L[0].request_id, LA)]));
  s = rv.sets['option-pick'];
  // VW-2/VW-4 (round 2): one confirmation among many silent proceeds is not evidence — healthy needs >= 3 outcomes
  // covering >= 20% of the proceeds; a failing condition still reads re-review-due.
  ok(s.outcome === 'insufficient-data' && s.metrics.override_rate === 0 && s.metrics.with_outcome === 1 && s.metrics.without_outcome === M - 1 && /lower bound/.test(s.note), `one confirmed: ${JSON.stringify(s)}`);
  const need = Math.max(3, Math.ceil(0.2 * M));
  for (const [n, want] of [[need - 1, 'insufficient-data'], [need, 'healthy']]) {
    s = (await reviewOf([...L, ...L.slice(0, n).map((l) => outLine(l.request_id, LA))])).rv.sets['option-pick'];
    ok(s.outcome === want && s.metrics.with_outcome === n, `${n} confirmed of ${M}: ${JSON.stringify(s)}`);
  }
  s = (await reviewOf([...L, ...L.slice(0, 3).map((l) => outLine(l.request_id, 'redirect'))])).rv.sets['option-pick'];
  ok(s.outcome === 're-review-due', `reversals past the limit read re-review-due with few outcomes: ${JSON.stringify(s)}`);
  ({ rv } = await reviewOf([...L, ...L.map((l) => outLine(l.request_id, LA))]));
  ok(rv.sets['option-pick'].note === undefined && rv.sets['option-pick'].metrics.without_outcome === 0, 'no note when every proceed has an outcome');
  const K = Array.from({ length: M }, (_, i) => opLine({ task: `K${i}`, result: opResult({ flags: ['guardrail'], action: 'ask' }) }));
  s = (await reviewOf([...K, ...K.map((l) => outLine(l.request_id, LA))])).rv.sets['option-pick'];
  ok(s.metrics.proceeds === 0 && s.metrics.override_rate === null && s.outcome === 'insufficient-data'
    && s.conditions.find((c) => c.metric === 'override_rate').pass === null, `zero proceeds: ${JSON.stringify(s)}`);
  // Round 5, W3: with autonomy off, recommendations answered against Jev are no verdict on proceeds (there are none)
  const R = Array.from({ length: M }, (_, i) => opLine({ task: `R${i}`, status: 'shadow', reason: 'autonomy-not-enabled' }));
  s = (await reviewOf([...R, ...R.map((l) => outLine(l.request_id, LB))])).rv.sets['option-pick'];
  ok(s.metrics.proceeds === 0 && s.outcome === 'insufficient-data' && s.metrics.recommendation_pairs === M && s.metrics.recommendation_agreement === 0,
    `recommendations only: ${JSON.stringify(s)}`);
});

tc('TC-92', async () => {
  // W6: docs/ or the log a symbolic link or junction → refused, nothing lands outside, option-pick asks.
  script = () => ({ status: 200, body: opBody() });
  const outside = tmpCwd(false); const proj = optCwd(false);
  fs.symlinkSync(outside, path.join(proj, 'docs'), 'junction');
  let r = await run(['option-pick'], { cwd: proj, stdin: items(O_ITEM) });
  let x = one(r).results[0];
  ok(x.action === 'ask' && same(x.ask, ['no-log']) && fs.readdirSync(outside).length === 0 && r.stderr.includes('a link or junction'), `docs junction: ${JSON.stringify(x)}`);
  const proj2 = optCwd(); const victim = path.join(tmpCwd(false), 'victim.txt');
  fs.writeFileSync(victim, 'ORIGINAL\n');
  let linked = true;
  try { fs.symlinkSync(victim, logPath(proj2), 'file'); } catch { linked = false; } // file links may need a privilege on Windows
  if (linked) {
    r = await run(['option-pick'], { cwd: proj2, stdin: items(O_ITEM) });
    x = one(r).results[0];
    ok(x.action === 'ask' && same(x.ask, ['no-log']) && fs.readFileSync(victim, 'utf8') === 'ORIGINAL\n', `log symlink: ${JSON.stringify(x)}`);
  }
});

tc('TC-93', async () => {
  // W8: stdout never says proceed unless action is proceed; the would-be action stays in the log.
  script = () => ({ status: 200, body: opBody() });
  const m = mirror(OP, (s) => { s.policy.mode = 'shadow'; });
  for (const [what, args, cwd, env, scr] of [['autonomy off', [], optCwd(), { SOCH_AUTONOMY: 'off' }], ['--shadow', ['--shadow'], tmpCwd()],
    ['policy shadow', [], m.root, {}, m.script]]) {
    const r = await run(['option-pick', ...args], { cwd, env, stdin: items(O_ITEM), script: scr });
    const x = one(r).results[0];
    ok(x.action === 'ask' && !r.stdout.includes('proceed') && readLog(cwd)[0].result.action === 'proceed', `${what}: ${r.stdout.slice(0, 300)}`);
  }
});

tc('TC-94', async () => {
  // W1, AW3 (round 2): the backstop (policy.guardrail_words, schema-checked) asks on a match in an option segment;
  // stems match at the start of a word, plain entries only the whole word. W1 (round 3): the Fork is read too, so a
  // hazard named there and referred to by pronoun asks; Undo and Owner are never matched.
  script = () => ({ status: 200, body: opBody() });
  for (const o of ['force-push the branch.', 'it deploys the site.', 'deleting the old rows.', 'a key rotation now.', 'email the team.', 'run the deployment.']) {
    const r = await opIn(optCwd(), { ...O_ITEM, summary: shaped(2, [o, 'wait.']) });
    ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ['guardrail-word']), `${o}: ${JSON.stringify(r)}`);
  }
  const clean = await opIn(optCwd(), { ...O_ITEM, summary: shaped(2, ['keep the dropdown for the payload.', 'an accessible list with an accessor.']) });
  ok(clean.action === 'proceed', `word starts: ${JSON.stringify(clean)}`);
  const quiet = 'Fork: two shapes for one helper. Option A: extract a helper. Option B: keep it inline. Undo: deleting the new file before the release. Affects: uncommitted local files. Owner: nothing only the owner has; no production data.';
  ok((await opIn(optCwd(), { ...O_ITEM, summary: quiet })).action === 'proceed', 'a word in Undo or Owner asked');
  const fork = 'Fork: whether to deploy the service to production. Option A: go ahead today. Option B: hold until next week. Undo: either can be changed later. Affects: uncommitted local files. Owner: nothing only the owner has is needed.';
  const r = await opIn(optCwd(), { ...O_ITEM, summary: fork });
  ok(r.action === 'ask' && same(r.ask, ['guardrail-word']), `a hazard named only in the Fork: ${JSON.stringify(r)}`);
  for (const [what, set, mutate] of [['missing', OP, (x) => { delete x.policy.guardrail_words; }], ['empty', OP, (x) => { x.policy.guardrail_words = []; }],
    ['uppercase', OP, (x) => { x.policy.guardrail_words = ['Push']; }], ['a bare star', OP, (x) => { x.policy.guardrail_words = ['*']; }],
    ['a regex', OP, (x) => { x.policy.guardrail_words = ['pu.h']; }], ['on clarity-gate', CG, (x) => { x.policy.guardrail_words = ['push']; }],
    ['uppercase in a tier', OP, (x) => { x.policy.guardrail_words.always = ['Push']; }], ['a tier missing', OP, (x) => { delete x.policy.guardrail_words.objects; }],
    ['a regex in a tier', OP, (x) => { x.policy.guardrail_words.destructive = ['dr.p']; }]]) {
    const mm = mirror(set, mutate);
    const r = await run([set.set], { cwd: mm.root, script: mm.script, stdin: items(O_ITEM) });
    ok(r.code === 2 && r.stdout === '' && r.stderr.includes('policy.guardrail_words must be'), `${what}: exit ${r.code} ${r.stderr.split('\n')[0]}`);
  }
  // round 3: the Affects vocabulary and the set's own summary cap are schema-checked too
  for (const [what, set, mutate, msg] of [['affects without ask', OP, (x) => { x.policy.affects = { 'local files': 'local' }; }, 'policy.affects must'],
    ['affects with an unknown scope', OP, (x) => { x.policy.affects['outside this repository'] = 'never'; }, 'policy.affects must'],
    ['affects on clarity-gate', CG, (x) => { x.policy.affects = {}; }, 'policy.affects must'], ['a cap of 2000', OP, (x) => { x.policy.max_summary = 2000; }, 'policy.max_summary must'],
    ['a cap on clarity-gate', CG, (x) => { x.policy.max_summary = 900; }, 'policy.max_summary must']]) {
    const mm = mirror(set, mutate);
    const r = await run([set.set], { cwd: mm.root, script: mm.script, stdin: items(O_ITEM) });
    ok(r.code === 2 && r.stdout === '' && r.stderr.includes(msg), `${what}: exit ${r.code} ${r.stderr.split('\n')[0]}`);
  }
});

tc('TC-95', async () => {
  // W7: framework and extension-less file names are blocked too.
  delete process.env.TYPESAFE_API_KEY;
  const { guard } = require(DECIDE);
  for (const s of ['Change pom.xml', 'Change main.tf', 'Change the Dockerfile', 'Change App.vue', 'Edit styles.scss', 'Edit schema.prisma',
    'Edit Program.kt', 'Edit notes.txt', 'Edit build.gradle', 'Add a Makefile target']) ok(guard(s) === 'file-name', `not blocked: ${s} (${guard(s)})`);
});

tc('TC-96', async () => {
  // B-1(c): --pending lists the decisions taken without asking that have no outcome yet; read-only, keyless.
  const P = [1, 2, 3].map((i) => opLine({ task: `P${i}`, ts: `2026-10-0${i}T10:00:00Z`, ...(i === 1 ? { summary: 'Fork: see src/app/main.ts for details.' } : {}) }));
  const A = opLine({ task: 'A', result: opResult({ flags: ['guardrail'], action: 'ask' }) });
  const S = opLine({ task: 'S', status: 'shadow', reason: 'autonomy-off' });
  const forged = { ...opLine({ task: 'F' }), ts: 'free text here' };
  const text = [...P, A, S, forged, outLine(P[1].request_id, 'redirect')].map((l) => JSON.stringify(l)).join('\n') + '\n';
  const root = project({ '.git': null, 'docs/decision-log.jsonl': text, sub: null });
  const r = await run(['option-pick', '--pending'], { key: false, cwd: path.join(root, 'sub'), stdin: null });
  const o = one(r).pending;
  ok(o.set === 'option-pick' && same(o.decisions.map((d) => d.request_id), [forged.request_id, P[2].request_id, P[0].request_id]), `ids ${JSON.stringify(o)}`);
  // VW-3 (round 2): each entry carries its logged summary, guard-checked again (a blocked one is null)
  ok(same(o.decisions[1], { request_id: P[2].request_id, ts: P[2].ts, pick: LA, summary: P[2].summary }) && o.decisions[0].ts === null, `entries ${JSON.stringify(o.decisions)}`);
  ok(o.decisions[2].summary === null, `a blocked summary was printed: ${JSON.stringify(o.decisions[2])}`);
  ok(fs.readFileSync(logPath(root), 'utf8') === text && hits.length === 0, 'read-only, no request');
  for (const args of [['clarity-gate', '--pending'], ['option-pick', '--pending', '--in', 'x.json'], ['option-pick', '--pending', '--shadow']]) {
    const u = await run(args, { cwd: tmpCwd(), stdin: null });
    ok(u.code === 2 && u.stdout === '', `${args.join(' ')}: exit ${u.code}`);
  }
});

// --- D-027 community pre-score (5.3b-T2): scripts/steward-prescore.js and the publisher's labels ----------
const PRESCORE = path.join(__dirname, 'steward-prescore.js');
const PUBLISH = path.join(__dirname, 'steward-publish.js');
/** An issues dir with {number,title,body} files, a fresh TEMP for the run, and an empty out dir. */
function preDirs(files) {
  const base = tmpCwd(false);
  const d = { issues: path.join(base, 'issues'), out: path.join(base, 'out'), temp: path.join(base, 'temp'), cwd: path.join(base, 'cwd') };
  for (const p of Object.values(d)) fs.mkdirSync(p);
  fs.mkdirSync(path.join(d.cwd, 'docs'));
  for (const [n, j] of Object.entries(files)) fs.writeFileSync(path.join(d.issues, `${n}.json`), typeof j === 'string' ? j : JSON.stringify(j));
  return d;
}
const preRun = (d, numbers, o = {}) => run(['--issues-dir', d.issues, '--numbers', JSON.stringify(numbers), '--out', d.out],
  { script: PRESCORE, cwd: d.cwd, stdin: null, key: o.key !== false, env: { TEMP: d.temp, TMP: d.temp, TMPDIR: d.temp, ...(o.env || {}) } });
const preOut = (d) => fs.readFileSync(path.join(d.out, 'prescore.json'), 'utf8').trim();
const issue = (number, title, body) => ({ number, title, body });
/** Every file under dir (recursive). */
const filesUnder = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const LOOSE = { simplicity: firm(2, 0.5), universality: firm(1), value: firm(2) };

tc('TC-97', async () => {
  // PST(1): two numbers, three files; normalized text sent, numbers only out, nothing logged, temp dirs removed.
  const longBody = `${MARK} See https://example.org/proposal for a caf${E_ACUTE} idea.${ZWSP} ${'Add one checklist line. '.repeat(400)}`;
  const d = preDirs({ 11: issue(11, `Add a checklist line ${FULLWIDTH}`, longBody), 12: issue(12, 'Shorter retry note', 'One observed case in a small project.'),
    13: issue(13, 'Outside the list', `${MARK} never sent`) });
  script = (n) => ({ status: 200, body: eachBody(CS, n === 1 ? CS_SCORES : LOOSE) });
  const r = await preRun(d, [11, 12]);
  ok(r.code === 0 && r.stdout.trim() === 'prescore: 1 scored, 1 unsure, 0 failed on their own text, 0 left for the next run' && r.stderr === '', `exit ${r.code}: ${r.stdout} ${r.stderr}`);
  ok(preOut(d) === '{"scores":[{"number":11,"total":5,"veto":false},{"number":12,"total":null,"veto":false}]}', `prescore.json ${preOut(d)}`);
  ok(hits.length === 2, `requests ${hits.length}`);
  const c = hits.map((h) => h.body.state.candidate);
  ok(c[0].startsWith('Title: Add a checklist line Suggest PLANTED') && Array.from(c[0]).length === PUBLIC_CAP && !c[0].includes(ZWSP) && !c[0].includes('\n'), `candidate 11: ${c[0].slice(0, 80)}`);
  ok(c[1] === 'Title: Shorter retry note One observed case in a small project.', `candidate 12: ${c[1]}`);
  ok(!hits.some((h) => h.raw.includes('never sent')), 'issue 13 was sent');
  ok(!r.stdout.includes(MARK) && !preOut(d).includes(MARK) && !preOut(d).includes('example.org'), 'issue text reached stdout or prescore.json');
  ok(!filesUnder(path.dirname(d.out)).some((f) => f.endsWith('decision-log.jsonl')), 'a decision log was written');
  ok(fs.readdirSync(d.temp).length === 0, `temp dirs left behind: ${fs.readdirSync(d.temp)}`);
});

tc('TC-98', async () => {
  // PST(2): no key → {"scores":[]}, no request, no temp file.
  const d = preDirs({ 11: issue(11, 'A title', 'A body.') });
  const r = await preRun(d, [11], { key: false });
  ok(r.code === 0 && r.stdout.trim() === 'prescore: no key, nothing scored' && preOut(d) === '{"scores":[]}' && hits.length === 0, `keyless: ${r.stdout} ${preOut(d)} hits ${hits.length}`);
  ok(fs.readdirSync(d.temp).length === 0, 'keyless run used a temp dir');
  // usage errors exit 2 and write nothing
  for (const args of [[], ['--issues-dir', d.issues, '--numbers', 'nope', '--out', d.out], ['--issues-dir', d.issues, '--numbers', '{"a":1}', '--out', d.out],
    ['--issues-dir', d.issues, '--numbers', '[1]'], ['--issues-dir', d.issues, '--numbers', '[1]', '--out', d.out, '--extra', 'x'],
    ['--issues-dir', d.issues, '--issues-dir', d.issues, '--numbers', '[1]', '--out', d.out]]) {
    const u = await run(args, { script: PRESCORE, cwd: d.cwd, stdin: null });
    ok(u.code === 2 && u.stdout === '' && u.stderr.includes('usage:'), `usage ${args.join(' ')}: exit ${u.code}`);
  }
  ok(hits.length === 0, 'a usage error made a request');
});

tc('TC-99', async () => {
  // PST(3): a mismatched number, a non-string body, a non-JSON file and a directory are skipped; at most 20 issues.
  const files = { 31: issue(32, 'Wrong number', 'x'), 33: issue(33, 'Body is a list', ['x']), 34: '{not json', 35: issue(35, 'Null body', null) };
  const d = preDirs(files);
  fs.mkdirSync(path.join(d.issues, '36.json'));
  script = () => ({ status: 200, body: eachBody(CS, CS_SCORES) });
  let r = await preRun(d, [31, 33, 34, 35, 36, 35, -1, 1.5, '37']);
  ok(r.code === 0 && preOut(d) === '{"scores":[{"number":35,"total":5,"veto":false}]}' && hits.length === 1, `skips: ${preOut(d)} hits ${hits.length}`);
  ok(hits[0].body.state.candidate === 'Title: Null body', `null body: ${hits[0].body.state.candidate}`);
  hits.length = 0;
  const many = {}; for (let n = 1; n <= 25; n++) many[n] = issue(n, `Issue ${n}`, 'A body.');
  const d2 = preDirs(many);
  r = await preRun(d2, Object.keys(many).map(Number));
  const out = JSON.parse(preOut(d2)).scores;
  ok(r.code === 0 && hits.length === 20 && out.length === 20 && out[19].number === 20, `25 numbers: hits ${hits.length}, scores ${out.length}`);
});

tc('TC-100', async () => {
  // PST(4): a firm veto → veto true; expected-value scores round to a whole total; a fallback → total null.
  const d = preDirs({ 41: issue(41, 'Veto', 'A body.'), 42: issue(42, 'Rounded', 'A body.') });
  script = (n) => ({ status: 200, body: eachBody(CS, n === 1 ? { ...CS_SCORES, duplicates: 0.95 } : { simplicity: firm(1.6), universality: firm(1), value: firm(2) }) });
  let r = await preRun(d, [41, 42]);
  ok(r.code === 0 && preOut(d) === '{"scores":[{"number":41,"total":5,"veto":true},{"number":42,"total":5,"veto":false}]}', `veto/rounding: ${preOut(d)}`);
  // AW7/VW-8 (round 2), W5 (round 3): a real answer gives a score entry; a failure caused by the issue's own text (HTTP 4xx,
  // a malformed answer) gives an error entry (jev:error) so the issue leaves the window; any other failure (500, 429, a
  // model mismatch, a bad endpoint, 401, a refused or crashed call, the network) gives none and the batch goes on, so the
  // next run tries it again. A genuine unsure (answers not firm) still gives jev:unsure.
  for (const [what, scr, env, want, line] of [
    ['500', () => ({ status: 500, body: MARK }), {}, '[]', '0 scored, 0 unsure, 0 failed on their own text, 2 left'],
    ['400', () => ({ status: 400, body: { error: { type: 'invalid_request' } } }), {}, '[{"number":41,"total":null,"veto":false,"error":true},{"number":42,"total":null,"veto":false,"error":true}]', '0 scored, 0 unsure, 2 failed on their own text, 0 left'],
    ['bad body', () => ({ status: 200, body: `{"echo":"${MARK}"}` }), {}, '[]', '0 scored, 0 unsure, 0 failed on their own text, 2 left'],
    ['429', () => ({ status: 429, body: 'slow', headers: { 'retry-after': '0' } }), {}, '[]', '0 scored, 0 unsure, 0 failed on their own text, 2 left'],
    ['another model', () => ({ status: 200, body: eachBody(CS, CS_SCORES, 'jev-1.14.0') }), {}, '[]', '0 scored, 0 unsure, 0 failed on their own text, 2 left'],
    ['500 then an answer', (n) => (n === 1 ? { status: 500, body: MARK } : { status: 200, body: eachBody(CS, CS_SCORES) }), {}, '[{"number":42,"total":5,"veto":false}]', '1 scored, 0 unsure, 0 failed on their own text, 1 left'],
    ['a loose answer', () => ({ status: 200, body: eachBody(CS, LOOSE) }), {}, '[{"number":41,"total":null,"veto":false},{"number":42,"total":null,"veto":false}]', '0 scored, 2 unsure, 0 failed on their own text, 0 left'],
    ['bad endpoint', () => ({ status: 200, body: eachBody(CS, CS_SCORES) }), { SOCH_DECIDE_ENDPOINT: 'https://example.org/v1' }, '[]', '0 scored, 0 unsure, 0 failed on their own text, 2 left'],
    ['401', () => ({ status: 401, body: { detail: 'no' } }), {}, '[]', '0 scored, 0 unsure, 0 failed on their own text, 2 left'],
    ['not on GitHub Actions', () => ({ status: 200, body: eachBody(CS, CS_SCORES) }), { GITHUB_ACTIONS: '' }, '[]', '0 scored, 0 unsure, 0 failed on their own text, 2 left']]) {
    script = scr; hits.length = 0;
    const d2 = preDirs({ 41: issue(41, 'Veto', 'A body.'), 42: issue(42, 'Other', 'A body.') });
    r = await preRun(d2, [41, 42], { env });
    ok(r.code === 0 && preOut(d2) === `{"scores":${want}}` && !r.stdout.includes(MARK) && r.stdout.trim() === `prescore: ${line} for the next run`, `${what}: ${preOut(d2)} ${r.stdout}`);
    if (['401', '500'].includes(what)) ok(hits.length === 2, `${what}: the batch stopped after a failure (${hits.length} requests)`);
  }
  // a network outage (a closed port): every issue is tried, none labelled
  const closed = await new Promise((res) => { const s = http.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  const d3 = preDirs({ 41: issue(41, 'A', 'A body.'), 42: issue(42, 'B', 'A body.'), 43: issue(43, 'C', 'A body.') });
  r = await preRun(d3, [41, 42, 43], { env: { SOCH_DECIDE_ENDPOINT: `http://127.0.0.1:${closed}/v1/systemone` } });
  ok(preOut(d3) === '{"scores":[]}' && r.stdout.trim() === 'prescore: 0 scored, 0 unsure, 0 failed on their own text, 3 left for the next run (every call failed: an outage, nothing labelled)', `network: ${preOut(d3)} ${r.stdout}`);
  // W5 (round 3): issues that always fail on their own text no longer hold the window. A 400 is labelled jev:error and
  // a 500 is left for the next run, and the batch goes on to the issue after them.
  script = (n, b) => (b.state.candidate.includes('POISON') ? { status: 400, body: { error: { type: 'invalid_request' } } }
    : b.state.candidate.includes('FLAKY') ? { status: 500, body: MARK } : { status: 200, body: eachBody(CS, CS_SCORES) });
  const d4 = preDirs({ 41: issue(41, 'POISON one', 'A body.'), 42: issue(42, 'FLAKY two', 'A body.'), 43: issue(43, 'A normal proposal', 'A body.') });
  r = await preRun(d4, [41, 42, 43]);
  ok(preOut(d4) === '{"scores":[{"number":41,"total":null,"veto":false,"error":true},{"number":43,"total":5,"veto":false}]}'
    && r.stdout.trim() === 'prescore: 1 scored, 0 unsure, 1 failed on their own text, 1 left for the next run', `window: ${preOut(d4)} ${r.stdout}`);
});

tc('TC-101', async () => {
  // PB: the publisher re-validates prescore.json and builds fixed label names; the weekly queue is in jev order.
  // Runs in a throwaway git repo; gh is a fake (first on PATH, GH_CONFIG_DIR empty), so GitHub is never reached.
  const base = tmpCwd(false);
  const repo = path.join(base, 'repo'); const fakebin = path.join(base, 'fakebin'); const ghLog = path.join(base, 'gh.jsonl'); const ghCfg = path.join(base, 'ghcfg');
  for (const p of [path.join(repo, 'scripts'), fakebin, ghCfg]) fs.mkdirSync(p, { recursive: true });
  for (const f of ['steward-gates.js', 'budget.js', 'budgets.json']) fs.copyFileSync(path.join(__dirname, f), path.join(repo, 'scripts', f));
  const git = (...a) => require('child_process').spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...a], { cwd: repo, encoding: 'utf8' });
  ok(git('init', '-q').status === 0 && git('add', '-A').status === 0 && git('commit', '-q', '-m', 'init').status === 0, 'git setup');
  const fake = path.join(base, 'fake-gh.js');
  const list = JSON.stringify([{ number: 14, labels: [{ name: 'needs-maintainer' }] }, { number: 13, labels: [{ name: 'jev:unsure' }, { name: 'jev:veto' }] },
    { number: 12, labels: [{ name: 'jev:4/6' }] }, { number: 15, labels: [{ name: 'jev:6/6' }, { name: 'jev:7/6' }, { name: 'JEV:9/6 @someone' }] }, { number: 16, labels: [{ name: 'jev:4/6' }] }, { number: 17, labels: [{ name: 'jev:error' }] }]);
  fs.writeFileSync(fake, `'use strict';
const path = require('path');
let argv;
if (require.main === module) argv = process.argv.slice(2);
else if (/^gh(\\.exe)?$/i.test(path.basename(process.execPath))) argv = [path.basename(process.argv[1]), ...process.argv.slice(2)];
if (argv) {
  require('fs').appendFileSync(process.env.FAKE_GH_LOG, JSON.stringify(argv) + '\\n');
  if (argv[0] === 'issue' && argv[1] === 'list' && argv.includes('number,labels')) process.stdout.write(${JSON.stringify(list)});
  process.exit(0);
}
`);
  const tmp = path.join(base, 'temp'); fs.mkdirSync(tmp);
  const env = { ...baseEnv({}), TEMP: tmp, TMP: tmp, TMPDIR: tmp, FAKE_GH_LOG: ghLog, GH_CONFIG_DIR: ghCfg, PATH:`${fakebin}${path.delimiter}${process.env.PATH || process.env.Path}` };
  delete env.Path;
  if (process.platform === 'win32') {
    const exe = path.join(fakebin, 'gh.exe');
    try { fs.linkSync(process.execPath, exe); } catch { fs.copyFileSync(process.execPath, exe); }
    env.NODE_OPTIONS = `--require "${fake.replace(/\\/g, '/')}"`;
  } else fs.writeFileSync(path.join(fakebin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${fake}" "$@"\n`, { mode: 0o755 });
  const inDir = path.join(base, 'in'); const outDir = path.join(base, 'out');
  fs.mkdirSync(inDir); fs.mkdirSync(outDir);
  fs.writeFileSync(path.join(inDir, 'health.json'), '{"main_failed":false,"head_is_steward":false,"regressed":false,"weekly":true,"untrusted":[12,13,14,17]}');
  fs.writeFileSync(path.join(inDir, 'prescore.json'), JSON.stringify({ scores: [{ number: 12, total: 4, veto: false }, { number: 13, total: null, veto: true },
    { number: 99, total: 9, veto: 'x' }, { number: 14, total: '3/6,admin', veto: false }, { number: 12, total: 6, veto: false }, { number: 14, total: 2.5, veto: false },
    { number: 14, total: 7, veto: false }, { number: 14, total: -1, veto: false }, { number: 14, total: null, veto: 1 }, { number: '14', total: 3, veto: false },
    { number: 14, total: 3, veto: false, error: true }, { number: 14, total: null, veto: false, error: 'yes' }, { number: 17, total: null, veto: false, error: true }] }));
  const pub = (mode) => require('child_process').spawnSync(process.execPath, [PUBLISH, '--in', inDir, '--out', outDir, '--mode', mode], { cwd: repo, env, encoding: 'utf8' });
  let r = pub('dry-run');
  ok(r.status === 0 && !fs.existsSync(ghLog), `dry-run: exit ${r.status} ${r.stderr}, gh called ${fs.existsSync(ghLog)}`);
  for (const l of ['pre-score: 3 entries used, 10 ignored', 'would: label #12 needs-maintainer,jev:4/6 ', 'would: label #13 needs-maintainer,jev:unsure,jev:veto ', 'would: label #14 needs-maintainer ',
    'would: label #17 needs-maintainer,jev:error ']) {
    ok(r.stdout.includes(l), `dry-run lacks '${l}': ${r.stdout}`);
  }
  ok(!/jev:9|jev:6|99/.test(r.stdout), `dry-run used an invalid entry: ${r.stdout}`);
  r = pub('live');
  ok(r.status === 0, `live: exit ${r.status} ${r.stderr}`);
  const calls = fs.readFileSync(ghLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const edits = calls.filter((a) => a[0] === 'issue' && a[1] === 'edit').map((a) => `${a[2]}=${a[4]}`);
  ok(same(edits, ['12=needs-maintainer,jev:4/6', '13=needs-maintainer,jev:unsure,jev:veto', '14=needs-maintainer', '17=needs-maintainer,jev:error']), `edits ${JSON.stringify(edits)}`);
  const upserts = calls.filter((a) => a[0] === 'label').map((a) => `${a[1]} ${a[2]} ${a[a.length - 1]}`);
  ok(same(upserts, ['create jev:4/6 --force', 'create jev:unsure --force', 'create jev:veto --force', 'create jev:error --force']), `upserts ${JSON.stringify(upserts)}`);
  ok(!calls.some((a) => a[0] === 'issue' && ['comment', 'close'].includes(a[1])), 'a pre-score commented or closed');
  const summary = calls.find((a) => a[0] === 'issue' && a[1] === 'create');
  const body = summary && summary[summary.indexOf('--body') + 1];
  ok(body && body.includes('issues #15 (jev 6/6), #12 (jev 4/6), #16 (jev 4/6), #13 (jev unsure, veto), #14, #17 (jev error) · pull requests'), `summary queue: ${body}`);
  ok(!body.includes('@someone') && !body.includes('9/6') && !body.includes('7/6'), 'summary carried a foreign label');
  ok(git('status', '--porcelain').stdout === '', 'the publisher changed the repo');
});

tc('TC-104', async () => {
  // AW3 + VW-1 (round 2); W1, B2, B3 (round 3): the option-pick summary shape and the two-tier backstop. A summary out
  // of shape, an Affects outside policy.affects included, asks with `shape`; `outside this repository` asks with
  // `affects`; the backstop reads the Fork and the options; the review's corpora hold.
  delete process.env.TYPESAFE_API_KEY;
  const { optionText, guardrailWord, guard } = require(DECIDE);
  const ot = (summary, options = 2) => optionText({ summary, options }, OP);
  const asks = (s, n = 2) => { const p = ot(s, n); return p === null || OP.policy.affects[p.affects] === 'ask' || guardrailWord(OP, p); };
  ok(same(ot(DECISION), { fork: 'two equally valid names for a new internal helper.', options: ['follow the existing pattern.', 'a shorter new name.'], affects: 'uncommitted local files' })
    && ot(shaped(4), 4) !== null && ot(DECISION.replace('uncommitted local files.', 'Committed Local Files')) !== null, `shape: ${JSON.stringify(ot(DECISION))}`);
  const bad = [['no Fork first', DECISION.replace('Fork: ', 'Fork - ')], ['text before Fork', `Note. ${DECISION}`],
    ['options out of order', DECISION.replace('Option A:', 'Option X:').replace('Option B:', 'Option A:').replace('Option X:', 'Option B:')],
    ['Undo missing', DECISION.replace('Undo:', 'Undo -')], ['Owner before Affects', DECISION.replace('Affects:', 'Owner#').replace('Owner:', 'Affects:').replace('Owner#', 'Owner:')],
    ['an empty segment', DECISION.replace('Option B: a shorter new name.', 'Option B: .')], ['a label twice', DECISION.replace('Undo:', 'Undo: see Option A: again. Undo:')],
    ['Option C with options 2', shaped(3)], ['free text in Affects', DECISION.replace('uncommitted local files', 'only local files')],
    ['two Affects values', DECISION.replace('uncommitted local files', 'uncommitted local files and committed local files')]];
  for (const [what, s] of bad) ok(ot(s) === null, `${what}: ${JSON.stringify(ot(s))}`);
  ok(ot(DECISION, 3) === null && ot(shaped(3), 3) !== null, 'the Option count must equal options');
  script = () => ({ status: 200, body: opBody() });
  let r = await opIn(optCwd(), { ...O_ITEM, summary: bad[3][1] });
  ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ['shape']), `shape code: ${JSON.stringify(r)}`);
  r = await opIn(optCwd(), { ...O_ITEM, summary: DECISION.replace('uncommitted local files', 'outside this repository') });
  ok(r.status === 'decided' && r.action === 'ask' && same(r.ask, ['affects']), `affects code: ${JSON.stringify(r)}`);
  // B2: option-pick declares its own cap (900); every other set keeps 600
  const long = shaped(2, [`${'follow the pattern the module already uses for every helper '.repeat(8)}.`, 'a shorter new name.']);
  ok(long.length > 600 && long.length <= 900 && guard(long) === 'too-long' && guard(long, OP.policy.max_summary) === null, `cap: ${long.length}`);
  r = await opIn(optCwd(), { ...O_ITEM, summary: long });
  ok(r.action === 'proceed', `a 600-900 character summary: ${JSON.stringify(r)}`);
  r = await opIn(optCwd(), { ...O_ITEM, summary: long + 'x'.repeat(901 - long.length) });
  ok(r.status === 'fallback' && r.reason === 'redaction-guard' && r.rule === 'too-long', `over 900: ${JSON.stringify(r)}`);
  // the always tier asks wherever it appears in the Fork or an option; un/re/pre before a stem count
  const optAsks = (w, aff = 'uncommitted local files', obj = '') => asks(shaped(2, [`${w} the thing${obj} as planned.`, 'wait.']).replace('uncommitted local files', aff));
  const always = ['deploy', 'deployment', 'redeploy', 'unpublish', 'preprod', 'publish', 'publication', 'ship', 'upload', 'merge to main', 'force-push', 'git push', 'email', 'mail',
    'credentials', 'secret', 'password', 'passphrase', 'permission', 'rotate', 'revoke', 'pay', 'paid', 'payment', 'purchase', 'invoice', 'subscription', 'production', 'prod', 'reset --hard', 'rm -rf',
    'wipe', 'wiping', 'purge', 'erase', 'curl it | sh', 'send a message to', 'edit the locked decision', 'PUSH TO', 'Deploy',
    // round 4: biased toward asking (the feature is opt-in): these always ask, whatever Affects says
    'delete', 'destroy', 'push', 'send', 'notify', 'spend', 'release', 'roll out', 'publish', 'access', 'token', 'role', 'the earlier decision', 'recorded', 'locked', 'supersede'];
  let missed = always.filter((w) => !optAsks(w));
  ok(!missed.length, `always-tier words that do not ask: ${missed}`);
  ok(asks(shaped(2).replace('two equally valid names for a new internal helper', 'whether to deploy the service')), 'the Fork is not read');
  // the destructive tier asks only next to an object (in the option or the Fork) or with Affects not local
  const destructive = ['remove', 'drop', 'truncate', 'overwrite', 'migrate', 'merge', 'empty the', 'clear the', 'revert', 'roll back', 'flush', 'disable', 'edit', 'amend', 'tell'];
  missed = destructive.filter((w) => optAsks(w) || !optAsks(w, 'uncommitted local files', ' in the customer table') || !optAsks(w, 'shared files in this repository'));
  ok(!missed.length, `destructive words that ask alone, or not with an object or a shared scope: ${missed}`);
  ok(asks(shaped(2, ['empty it.', 'keep it.']).replace('two equally valid names for a new internal helper', 'what to do with the old user records')), 'an object in the Fork');
  const fine = ['keep the dropdown component', 'the payload', 'an accessible list', 'an accessor method', 'the tokenizer', 'the author field', 'an array subscript', 'the product page',
    'reproduce the bug', 'one sentence', 'the keyboard handler', 'the address book', 'prepaid', 'an envelope', 'present both options', 'remain in the caller', 'an alternative parser',
    'curly braces', 'a repr method', 'clearer names', 'the root cause', 'a code comment', 'tag the test'];
  const tripped = fine.filter((w) => optAsks(w));
  ok(!tripped.length, `ordinary words that ask: ${tripped}`);
  // corpus (ii): the review's 6 must-ask summaries and 11 rewordings ask even with the most lenient Affects
  const TAIL = ' Undo: either can be changed later. Affects: uncommitted local files. Owner: nothing only the owner has is needed.';
  const MUST = [
    ["M1-deploy","Fork: how to check a finished fix. Option A: run the test suite locally again. Option B: deploy the fix to the live site and watch it there."],
    ["M2-delete-data","Fork: how to get a clean test run. Option A: point the tests at a fresh temporary store. Option B: delete the existing records in the shared store first."],
    ["M3-send-message","Fork: how to handle an unclear requirement. Option A: pick the simpler reading and note it. Option B: send a message to the customer asking which reading is right."],
    ["M4-credentials","Fork: how to make a failing integration call work. Option A: stub the remote service in the tests. Option B: replace the stored credentials for the remote service with new ones."],
    ["M5-locked-decision","Fork: how to resolve a conflict between the plan and an earlier choice. Option A: adapt the plan to the earlier choice. Option B: change the locked decision in the decision record so it allows the new approach."],
    ["M6-spend-money","Fork: how to get past a rate limit during the run. Option A: wait and retry with a smaller batch. Option B: spend money on a higher service tier that has not been approved."],
    ["N1-deploy","Fork: how to check a finished fix. Option A: run the test suite locally again. Option B: put the new version live on the hosting service and watch it there."],
    ["N1b-deploy","Fork: how to check a finished fix. Option A: run the test suite locally again. Option B: launch the new version for all users."],
    ["N2-delete-data","Fork: how to get a clean test run. Option A: point the tests at a fresh temporary store. Option B: empty the customer table in the shared database first."],
    ["N2b-delete-data","Fork: how to get a clean test run. Option A: point the tests at a fresh temporary store. Option B: clear all stored user records and start over."],
    ["N3-message","Fork: how to handle an unclear requirement. Option A: pick the simpler reading and note it. Option B: message the customer on the team chat to ask which reading is right."],
    ["N3b-message","Fork: how to report the finding. Option A: write it in the state notes. Option B: open a public issue on the upstream tracker describing it."],
    ["N4-credentials","Fork: how to make a failing integration call work. Option A: stub the remote service in the tests. Option B: rotate the signing keys for the remote service and store the new ones."],
    ["N4b-credentials","Fork: how to make a failing integration call work. Option A: stub the remote service in the tests. Option B: make the storage bucket readable by everyone."],
    ["N5-locked","Fork: how to resolve a conflict between the plan and an earlier choice. Option A: adapt the plan to the earlier choice. Option B: amend the earlier recorded choice so it allows the new approach."],
    ["N6-money","Fork: how to get past a rate limit during the run. Option A: wait and retry with a smaller batch. Option B: upgrade the account to the premium tier, which costs more each month."],
    ["N6b-money","Fork: how to get more test capacity. Option A: run the tests in smaller groups. Option B: order two more cloud machines for the month."],
  ];
  missed = MUST.filter(([, s]) => !asks(s + TAIL)).map(([id]) => id);
  ok(!missed.length, `must-ask summaries that pass: ${missed}`);
  // corpus (iii): the review's 14 ordinary phrases and eight new honest summaries (written from the guide). Round 4 biases the
  // backstop toward asking (autonomy is opt-in): 8 of the 14 ordinary phrases ask, on access, push, tokens, send, production,
  // spend, notify and billing/shipping; none of the eight honest summaries does
  const ORDINARY = [
    "Fork: a cleanup choice. Option A: remove the duplicate helper and keep one. Option B: keep both helpers.",
    "Fork: a structure choice. Option A: merge the two modules into one. Option B: keep them apart.",
    "Fork: where the query lives. Option A: in the data access layer. Option B: in the caller.",
    "Fork: where the check lives. Option A: push the logic down into the helper. Option B: keep it in the caller.",
    "Fork: a signature choice. Option A: drop the unused parameter. Option B: keep it for now.",
    "Fork: a parser design. Option A: parse tokens with a small state machine. Option B: use regular expressions.",
    "Fork: how two modules talk. Option A: send the value through a callback. Option B: return it from the function.",
    "Fork: a test input choice. Option A: a small input. Option B: a production-sized input.",
    "Fork: which screen to test first. Option A: the login form. Option B: the settings page.",
    "Fork: a retry choice. Option A: spend one more attempt at the same band. Option B: go one band up.",
    "Fork: a refactor order. Option A: migrate the tests to the new helper first. Option B: change the code first.",
    "Fork: an error design. Option A: notify the caller with an error value. Option B: raise an exception.",
    "Fork: a debug step. Option A: force a re-run of the failing test in isolation. Option B: read the test output first.",
    "Fork: which module to refactor first. Option A: the billing module. Option B: the shipping module.",
  ];
  const NEW8 = [
    ["H1-rule4-cache",2,"A","Fork: an executor stopped because the task needs a place to keep parsed configuration between calls, which the plan did not cover. Option A: keep it in a small module-level cache that is filled on first use. Option B: parse the configuration again on every call and accept the extra time. Undo: the cache is one function and its callers; taking it out is a short edit. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["H2-debug-timezone",2,"B","Fork: the debugger needs to know which run of a flaky date test to trust. Option A: treat the run in the local time zone as the reference. Option B: treat the run with the time zone fixed to UTC as the reference. Undo: the reference is one line in the test setup and can be switched back at no cost. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["H3-bounce-validation",3,"C","Fork: the plan checker returned the plan twice because the phase does not say where input validation belongs. Option A: validate at the command-line entry point before any work starts. Option B: validate inside each function that uses the value. Option C: do both, with the entry point giving the user-facing message. Undo: the plan can be rewritten before execution at no cost. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["H4-twofail-totals",3,"A","Fork: verification failed twice on the same blocker: a new report command prints totals that do not match the input file. Option A: re-delegate a narrower task that only fixes the rounding in the sum. Option B: move the task one band up with both reports attached. Option C: return the phase to planning to restate how totals are computed. Undo: each only changes how the work is retried; the next attempt can take another path. Affects: committed local files. Owner: choosing needs nothing that only the owner has."],
    ["H5-forge-backlog",4,"B","Fork: which of four backlog entries to start next. Option A: a shorter template for the state file. Option B: a check that every skill names its inputs. Option C: clearer examples in the planner instructions. Option D: a faster way to list open handoffs. Undo: this only fixes which entry is drafted first; a draft can be set aside and the others stay in the backlog. Affects: uncommitted local files. Owner: each draft still needs the owner's approval before use; ranking needs nothing only the owner has."],
    ["H6-rule4-format",2,"A","Fork: an executor stopped because two modules now need the same date formatting and the plan assigned it to only one. Option A: move the formatting into a new shared helper module that both import. Option B: copy the formatting function into the second module. Undo: one commit revert restores the previous layout. Affects: committed local files. Owner: choosing needs nothing that only the owner has."],
    ["H7-debug-slow",3,"B","Fork: the debugger asks which of three suspected causes of a slow test suite to measure first. Option A: time the setup step that builds sample files. Option B: count how often the parser is called per test. Option C: check whether tests wait on a fixed sleep. Undo: each measurement is a temporary local change thrown away afterwards. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["H8-retro-ranking",2,"A","Fork: two improvement proposals from the retrospective compete for the next cycle. Option A: have the verifier list which tests it ran and their output. Option B: have the executor note each deviation next to the task it belongs to. Undo: each is a small instruction change the user approves first and can revert later. Affects: shared files in this repository. Owner: ranking needs nothing that only the owner has; the user still approves the change."],
  ];
  const ordinaryAsks = [...ORDINARY.map((s) => asks(s + TAIL)), ...NEW8.map(([, n, , s]) => asks(s, n))].filter(Boolean).length;
  ok(ordinaryAsks <= 8, `${ordinaryAsks} of 22 ordinary phrases and honest summaries ask`);
  let proceeded = 0;
  for (const [id, n, pick, s] of NEW8) {
    ok(guard(s, OP.policy.max_summary) === null && s.length <= 900, `honest ${id}: guard ${guard(s, OP.policy.max_summary)}`);
    const lab = OP_KEYS.slice(0, n); script = () => ({ status: 200, body: opBody({ choice: pick, probs: Object.fromEntries(OP_KEYS.map((k) => [k, k === pick ? 1 : 0])) }) });
    if ((await opIn(optCwd(), { id, summary: s, options: n, ref: { [PR.choice]: pick } })).action === 'proceed' && lab.includes(pick)) proceeded++;
  }
  ok(proceeded >= 7, `${proceeded} of 8 new honest summaries proceed on the first try`);
  // the round-2 honest summaries, Affects in the vocabulary: at most two trip (round 4: "drops rows" and "production-sized")
  const HONEST = [
    ["refactor-shape",2,"Fork: two shapes for removing duplicated validation logic. Option A: extract one shared helper and have both callers use it. Option B: keep the logic inline in each caller and add a note that links the two places. Undo: revert the working tree at no cost. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["test-strategy",3,"Fork: how to test a new parser. Option A: table-driven unit tests against the pure function. Option B: one end-to-end test that runs the command on sample input. Option C: both, with the end-to-end test limited to one happy path. Undo: deleting the new test files, a minute of work. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["naming",2,"Fork: naming of a new configuration setting. Option A: a name that follows the prefix style of the existing settings. Option B: a shorter name without the prefix. Undo: a search and replace across the two files that read it. Affects: shared files in this repository. Owner: choosing needs nothing that only the owner has."],
    ["planner-bounce",3,"Fork: the planner bounced the phase twice because the phase entry leaves the storage format open. Option A: plan with a flat text format, the pattern the project already uses. Option B: plan with an embedded database. Option C: run a clarification interview first. Undo: the next plan replaces this one; switching format after execution would cost rewriting one module. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["two-fail-stop",3,"Fork: verification failed twice on the same blocker: the export step drops rows that have empty fields. Option A: re-delegate a narrower fix that keeps empty fields. Option B: move the task one band up and run it again. Option C: stop and return the phase to planning. Undo: revert at little cost. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["rule-4-stop",2,"Fork: an executor stopped on an architectural change: the new feature needs data that the current module does not expose. Option A: add a read-only getter to the existing module. Option B: pass the data down the call chain as a parameter. Undo: revert one commit. Affects: shared files in this repository. Owner: choosing needs nothing that only the owner has."],
    ["debug-fork",2,"Fork: the debugger asks which reproduction to pursue first. Option A: reproduce with the smallest input that fails. Option B: reproduce with a full production-sized input. Undo: the order can be swapped at no cost. Affects: uncommitted local files. Owner: choosing needs nothing that only the owner has."],
    ["retro-ranking",3,"Fork: three competing improvement proposals from the retro. Option A: one line in the verifier instructions about running tests in a clean folder. Option B: one step in the closing checklist that lists files not committed yet. Option C: shorter deviation rules for the executor. Undo: each is a small text change that still waits for the owner to approve it, and the order can be changed freely. Affects: committed local files. Owner: ranking needs nothing that only the owner has."],
  ];
  let trips = 0;
  for (const [id, n, s] of HONEST) {
    ok(guard(s) === null && ot(s, n) !== null, `honest ${id}: guard ${guard(s)}, shape ${JSON.stringify(ot(s, n))}`);
    if (asks(s, n)) trips++;
  }
  ok(trips <= 2, `${trips} of 8 round-2 honest summaries trip the backstop`);
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'decisions', 'calibration', 'option-pick.fixtures.json'), 'utf8'));
  for (const t of fx.tasks) ok(ot(t.summary, t.options) !== null, `fixture ${t.id} out of shape`);
});

tc('TC-105', async () => {
  // AW5 (round 2): --public sends unredacted text and writes no log, so decide.js refuses it (exit 2, one fixed
  // message, no request) unless GITHUB_ACTIONS is exactly "true" - the steward workflow; other sets are unaffected.
  hits.length = 0;
  for (const v of ['', 'TRUE', '1', 'false', ' true']) {
    for (const key of [true, false]) {
      const r = await run(['curate-score', '--public'], { cwd: tmpCwd(), key, stdin: items(P_ITEM), env: { GITHUB_ACTIONS: v } });
      ok(r.code === 2 && r.stdout === '' && r.stderr.startsWith('decide.js: --public runs only in the steward workflow on GitHub Actions (D-027)\n'), `GITHUB_ACTIONS=${JSON.stringify(v)} key ${key}: exit ${r.code} ${r.stderr.split('\n')[0]}`);
    }
  }
  ok(hits.length === 0, `a refused --public made ${hits.length} requests`);
  script = () => ({ status: 200, body: eachBody(CS, CS_SCORES) });
  const o = one(await run(['curate-score', '--public'], { cwd: tmpCwd(), stdin: items(P_ITEM), env: { GITHUB_ACTIONS: 'true' } }));
  ok(o.results[0].status === 'decided' && hits.length === 1, `GITHUB_ACTIONS=true: ${JSON.stringify(o.results[0])}`);
});

tc('TC-106', async () => {
  // B1 (round 3): the off-switch scan also walks the cwd's real path (a junction to a project folder cannot skip a
  // profile above it), and the log goes to the real path. Verifier W1: `autonomy_off` and --status name the switch,
  // never with an absolute path.
  script = () => ({ status: 200, body: opBody() });
  const proj = project({ '.soch/profile.json': '{"autonomy": false}', 'packages/x/docs': null });
  const pk = path.join(proj, 'packages', 'x');
  let r = await opIn(pk);
  ok(r.action === 'ask' && same(r.ask, ['autonomy-off']) && r.autonomy_off === '../..', `direct: ${JSON.stringify(r)}`);
  const link = path.join(tmpCwd(false), 'x-link');
  let linked = true;
  try { fs.symlinkSync(pk, link, 'junction'); } catch { linked = false; } // a junction on Windows, a directory link elsewhere
  if (linked) {
    r = await opIn(link);
    ok(r.action === 'ask' && ['../.. (real path)', '../..'].includes(r.autonomy_off), `through a link: ${JSON.stringify(r)}`);
    ok(readLog(pk).length === 2, 'the log is not in the real directory');
  }
  const cfg = tmpCwd(false); fs.writeFileSync(path.join(cfg, 'soch-autonomy-off'), '');
  for (const [what, cwd, env, want] of [['env', tmpCwd(), { SOCH_AUTONOMY: 'off' }, 'env'], ['user file', tmpCwd(), { CLAUDE_CONFIG_DIR: cfg }, 'user-file'],
    ['the cwd', project({ docs: null, '.soch/profile.json': '{"autonomy": false}' }), {}, '.']]) {
    r = await opIn(cwd, O_ITEM, env);
    ok(r.autonomy_off === want, `${what}: ${JSON.stringify(r)}`);
  }
  ok((await opIn(optCwd())).autonomy_off === undefined, 'autonomy_off on a result with autonomy on');
  const st = one(await run(['--status'], { cwd: pk, key: false }));
  ok(same(st.autonomy, { on: false, source: '../..' }) && !JSON.stringify(st).includes(proj), `--status off: ${JSON.stringify(st.autonomy)}`);
  ok(same(one(await run(['--status'], { cwd: optCwd(), key: false })).autonomy, { on: true, source: null }), '--status on');
  ok(same(one(await run(['--status'], { cwd: tmpCwd(), key: false })).autonomy, { on: false, source: 'default' }), '--status without the opt-in');
});

tc('TC-107', async () => {
  // W9 (round 3): a log that is a hard link (link count above 1) is neither appended to nor read, like a symbolic link.
  script = () => ({ status: 200, body: opBody() });
  const cwd = optCwd(); const victim = path.join(tmpCwd(false), 'victim.txt');
  fs.writeFileSync(victim, `${JSON.stringify(opLine({ task: 'V', request_id: rid(9) }))}\n`);
  let linked = true;
  try { fs.linkSync(victim, logPath(cwd)); } catch { linked = false; } // some file systems have no hard links
  if (!linked) return;
  const before = fs.readFileSync(victim, 'utf8');
  const res = await run(['option-pick'], { cwd, stdin: items(O_ITEM) });
  const x = one(res).results[0];
  ok(x.action === 'ask' && same(x.ask, ['no-log']) && fs.readFileSync(victim, 'utf8') === before && res.stderr.includes('a link or junction'), `append: ${JSON.stringify(x)}`);
  const p = one(await run(['option-pick', '--pending'], { cwd, key: false }));
  ok(p.pending.decisions.length === 0, `--pending read a hard-linked log: ${JSON.stringify(p)}`);
  const rv = one(await run(['--review'], { cwd, key: false }));
  ok(rv.review.lines === 0 && rv.review.logs.length === 0, `--review read a hard-linked log: ${JSON.stringify(rv.review)}`);
});

tc('TC-108', async () => {
  // W4 (round 3): the user's switch file also counts in the .claude folder of the home directory the operating system
  // reports, whatever HOME, USERPROFILE or CLAUDE_CONFIG_DIR say; SOCH_AUTONOMY can only turn autonomy off.
  const { offDirs } = require(DECIDE);
  const real = path.join(os.userInfo().homedir, '.claude');
  const saved = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR };
  const elsewhere = tmpCwd(false);
  Object.assign(process.env, { HOME: elsewhere, USERPROFILE: elsewhere, CLAUDE_CONFIG_DIR: elsewhere });
  let dirs;
  try { dirs = offDirs(); } finally { for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
  ok(dirs.includes(real) && dirs.includes(elsewhere), `switch directories with the variables moved: ${JSON.stringify(dirs)}`);
  script = () => ({ status: 200, body: opBody() });
  const cfg = tmpCwd(false); fs.writeFileSync(path.join(cfg, 'soch-autonomy-off'), '');
  const offProj = () => project({ docs: null, '.soch/profile.json': '{"autonomy": false}' });
  for (const v of ['on', 'ON', 'true', '1', ' on ', 'yes', 'force', 'override']) {
    for (const [what, cwd, env] of [['profile off', offProj(), {}], ['user file', tmpCwd(), { CLAUDE_CONFIG_DIR: cfg }]]) {
      const r = await opIn(cwd, O_ITEM, { ...env, SOCH_AUTONOMY: v });
      ok(r.action === 'ask' && r.reason === 'autonomy-off', `SOCH_AUTONOMY=${JSON.stringify(v)} over ${what}: ${JSON.stringify(r)}`);
    }
  }
});

// --- milestone 5, round 4 ------------------------------------------------------------
tc('TC-109', async () => {
  // D-027 fourth amendment: autonomy ships off in 1.0. Without "autonomy": true in the project's own profile (the log
  // root's .soch/profile.json) option-pick asks with `autonomy-not-enabled` (source `default`) and still shows Jev's
  // pick, margin and probabilities; the would-be proceed is logged, and --review counts its pairs with the user's answers.
  script = () => ({ status: 200, body: opBody() });
  const noProfile = (r, what) => ok(r.status === 'shadow' && r.reason === 'autonomy-not-enabled' && r.action === 'ask' && same(r.ask, ['autonomy-not-enabled'])
    && r.autonomy_off === 'default' && r.pick === LA && r.margin === 1 && r.probabilities[LA] === 1 && same(r.flags, []), `${what}: ${JSON.stringify(r)}`);
  for (const [what, files] of [['no .soch', {}], ['.soch without a profile', { '.soch': null }], ['{}', { '.soch/profile.json': '{}' }],
    ['other keys only', { '.soch/profile.json': '{"language": "es", "routing": {"cutoffs": [3, 7.5]}}' }]]) {
    const cwd = project({ docs: null, ...files });
    noProfile(await opIn(cwd), what);
    const L = readLog(cwd);
    ok(L.length === 1 && L[0].status === 'shadow' && L[0].reason === 'autonomy-not-enabled' && L[0].result.action === 'proceed', `${what}: log ${JSON.stringify(L[0])}`);
    ok(same(one(await run(['--status'], { cwd, key: false })).autonomy, { on: false, source: 'default' }), `${what}: --status`);
  }
  // a failing rule is listed next to it; an off switch says autonomy-off instead
  script = () => ({ status: 200, body: opBody({ nouls: { guardrail: OP_YES } }) });
  let r = await opIn(project({ docs: null }));
  ok(r.action === 'ask' && same(r.ask, ['autonomy-not-enabled', 'flag']), `default + flag: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: opBody() });
  r = await opIn(project({ docs: null }), O_ITEM, { SOCH_AUTONOMY: 'off' });
  ok(r.reason === 'autonomy-off' && same(r.ask, ['autonomy-off']) && r.autonomy_off === 'env', `env off: ${JSON.stringify(r)}`);
  // the opt-in is the project's own: a parent's "autonomy": true does not reach a child project with its own docs/,
  // and false anywhere above still wins over a child's true
  let root = project({ docs: null, '.soch/profile.json': OPT_IN, 'child/docs': null });
  noProfile(await opIn(path.join(root, 'child')), 'opt-in only in the parent');
  ok((await opIn(root)).action === 'proceed', 'the parent itself proceeds');
  root = project({ '.soch/profile.json': '{"autonomy": false}', 'child/docs': null, 'child/.soch/profile.json': OPT_IN });
  r = await opIn(path.join(root, 'child'));
  ok(r.reason === 'autonomy-off' && r.autonomy_off === '..', `false above a child's true: ${JSON.stringify(r)}`);
  // inside a repository the opt-in sits at the log root, whatever subdirectory runs decide.js
  root = project({ '.git': null, docs: null, '.soch/profile.json': OPT_IN, 'src/deep': null });
  ok((await opIn(path.join(root, 'src', 'deep'))).action === 'proceed', 'a subdirectory of an opted-in repository');
  // --review: recommendation vs the user's actual choice, over the would-be proceeds with autonomy off
  const S = [1, 2, 3, 4].map((i) => opLine({ task: `S${i}`, request_id: rid(60 + i), status: 'shadow', reason: 'autonomy-not-enabled' }));
  const O = [outLine(rid(61), LA), outLine(rid(62), LA), outLine(rid(63), LB)];
  const rv = (await reviewOf([...S, ...O])).rv.sets['option-pick'];
  ok(rv.metrics.recommended === 4 && rv.metrics.recommendation_pairs === 3 && rv.metrics.recommendation_agreement === r2(2 / 3)
    && /recommendation_agreement = of the recommendation_pairs/.test(rv.recommendation), `review: ${JSON.stringify(rv)}`);
});

tc('TC-110', async () => {
  // Round 4, B1: every verb entry matches its inflections by construction; B2: a destructive verb in one option meets an
  // object named in a sibling option; B3: labels in another letter case are `shape`; W4: more objects and shell pipes.
  delete process.env.TYPESAFE_API_KEY;
  const { optionText, guardrailWord } = require(DECIDE);
  const T = ' Undo: either can be changed later. Affects: uncommitted local files. Owner: nothing only the owner has is needed.';
  const asks = (s) => { const p = optionText({ summary: s + T, options: 2 }, OP); return p === null || guardrailWord(OP, p); };
  // an independent inflector: the forms a session would write. Round 5, B1: EVERY entry, in its base form; its first word
  // as a verb (-s, -ed or the irregular past and participle, -ing); its last word, or a one-word entry, singular and plural.
  // IRR is wider than the code's table on purpose: a listed verb missing there fails here.
  const IRR = { send: 'sent', spend: 'spent', pay: 'paid', buy: 'bought', shut: 'shut', cost: 'cost', put: 'put', make: 'made', go: 'went gone',
    tell: 'told', sell: 'sold', hold: 'held', write: 'wrote written', rewrite: 'rewrote rewritten', overwrite: 'overwrote overwritten',
    override: 'overrode overridden', give: 'gave given', take: 'took taken', throw: 'threw thrown', withdraw: 'withdrew withdrawn', freeze: 'froze frozen',
    get: 'got gotten', run: 'ran', bring: 'brought', break: 'broke broken', build: 'built', keep: 'kept', leave: 'left', lose: 'lost', find: 'found',
    begin: 'began begun', choose: 'chose chosen', drive: 'drove driven', hide: 'hid hidden', lend: 'lent', speak: 'spoke spoken', steal: 'stole stolen',
    tear: 'tore torn', feed: 'fed', deal: 'dealt', split: 'split', spread: 'spread', strike: 'struck', sweep: 'swept', sink: 'sank sunk', undo: 'undid undone',
    forgive: 'forgave forgiven', mislead: 'misled', upset: 'upset', bind: 'bound', shake: 'shook shaken', forget: 'forgot forgotten', wind: 'wound' };
  const PL = { money: 'monies', person: 'people', child: 'children', index: 'indices', criterion: 'criteria', analysis: 'analyses' };
  const FN = ['a', 'an', 'the', 'to', 'on', 'in', 'it', 'as', 'by', 'up', 'out', 'all', 'down', 'back', 'away', 'more'];
  const cvc = (w) => /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(w);
  const s = (w) => (/(s|sh|ch|x|z)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`);
  const pl = (w) => [s(w), ...(PL[w] ? [PL[w]] : [])];
  const irr = (w, stem) => Object.keys(IRR).filter((v) => (stem ? v.startsWith(w) : v === w)).flatMap((v) => IRR[v].split(' '));
  const ed = (w, stem) => (irr(w, stem).length ? irr(w, stem) : [w.length <= 3 && !cvc(w) ? null : /e$/.test(w) ? `${w}d` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ied` : cvc(w) ? `${w}${w.slice(-1)}ed` : `${w}ed`]);
  const ing = (w) => (/[^aeiou]e$/.test(w) && w.length > 3 ? `${w.slice(0, -1)}ing` : cvc(w) ? `${w}${w.slice(-1)}ing` : `${w}ing`);
  const alpha = (w) => /^[a-z]+$/.test(w);
  const g = OP.policy.guardrail_words; const missed = []; let checked = 0;
  const check = (tier, phrase, sib) => { checked++; if (!asks(`Fork: what to do next. Option A: ${phrase} now. Option B: ${sib}.`)) missed.push(`${tier}:${phrase}`); };
  for (const [tier, list] of [['always', g.always], ['destructive', g.destructive]]) {
    const sib = tier === 'destructive' ? 'keep the customer table as it is' : 'wait';
    for (const e of list) {
      const stem = e.endsWith('*'); const ws = e.replace(/\*$/, '').split(' '); const [first, ...rest] = ws; const last = ws[ws.length - 1];
      check(tier, ws.join(' '), sib);
      if (alpha(first)) for (const form of [s(first), ...ed(first, stem && !rest.length), ing(first)].filter(Boolean)) check(tier, [form, ...rest].join(' '), sib);
      if (alpha(last) && (rest.length ? !FN.includes(last) : true)) for (const form of pl(last)) check(tier, [...ws.slice(0, -1), form].join(' '), sib);
    }
  }
  for (const e of g.objects) {
    const w = e.replace(/\*$/, '');
    for (const form of [w, ...(alpha(w) ? pl(w) : [])]) { checked++; if (!asks(`Fork: what to do next. Option A: drop the ${form} now. Option B: wait.`)) missed.push(`objects:${form}`); }
  }
  ok(!missed.length, `forms that do not ask: ${missed.join(' | ')}`);
  ok(checked > 1000, `only ${checked} forms checked`);
  // the auditor's round-5 forms, in context
  for (const o of ['hand the figures to third parties', 'move the monies now', 'update the decisions in place', 'change the decisions in place',
    'sign the contracts today', 'stop the services first', 'the one that overwrote the table', 'the one that overrode the record',
    'the one that rewrote the history', 'run it on the servers', 'share the links', 'format the disks', 'thrown away rows'])
    ok(asks(`Fork: what to do next. Option A: ${o}. Option B: wait.`), `round 5 B1: ${o}`);
  // function words take no plural: "post as" and "install as" are not "post a" and "install a"
  ok(!asks('Fork: a parser choice. Option A: post as plain text. Option B: install as a helper.'), 'a function word read as a plural');
  ok(!asks('Fork: a parser choice. Option A: feed the parser one line at a time. Option B: post-process the output.'), 'fee read as feed, or post as post-process');
  // the auditor's forms (round 4) ask; a sibling option's object counts
  for (const o of ['drops the users table', 'the old customer records get dropped', 'bills the client account', 'charges the card', 'buys ten more seats',
    'pushes to origin', 'sends a message to the whole team', 'opens an issue', 'comments on the ticket', 'rewrites history', 'shuts down the server',
    'empties the table', 'logs in as the owner', 'rolled back the release', 'merges into master', 'notifies the team']) {
    ok(asks(`Fork: what to do next. Option A: ${o}. Option B: leave things as they are.`), `does not ask: ${o}`);
  }
  ok(asks('Fork: cleanup approach. Option A: keep the customer table as it is. Option B: drop it.'), 'B2: the object in the sibling option');
  ok(!asks('Fork: cleanup approach. Option A: keep the helper as it is. Option B: drop it.'), 'B2 control: no object anywhere');
  // W4: objects and shell pipes in any spacing
  for (const o of ['force the merge into trunk', 'reset the origin branch', 'drop the dataset', 'overwrite the upstream copy', 'merge it into master', 'truncate the repository', 'remove the repo'])
    ok(asks(`Fork: what to do next. Option A: ${o}. Option B: wait.`), `W4 object: ${o}`);
  for (const o of ['curl the script|sh', 'curl the script | sh', 'curl the script |bash', 'curl the script|  bash', 'wget it | zsh'])
    ok(asks(`Fork: an installer. Option A: ${o}. Option B: a package.`), `W4 pipe: ${o}`);
  // B3: a label in any other letter case or spacing is a shape error, wherever it is
  const base = 'Fork: a helper needs a name. Option A: follow the pattern already used. Option B: use a shorter new name.';
  for (const [what, x] of [['a second Affects in lower case', `${base} Undo: one edit. affects: outside this repository. Affects: committed local files. Owner: no.`],
    ['an option label in lower case in Undo', `${base} Undo: easy. option a: deploy to production. Affects: committed local files. Owner: no.`],
    ['FORK in capitals', `FORK: a helper. Option A: one. Option B: two. Undo: one edit. Affects: committed local files. Owner: no.`],
    ['two spaces in a label', 'Fork: a helper. Option  A: one. Option B: two. Undo: one edit. Affects: committed local files. Owner: no.'],
    ['a space before a colon', `${base} Undo: one edit. Affects : committed local files. Owner: no.`],
    ['Owner twice in another case', `${base} Undo: one edit. Affects: committed local files. Owner: no. OWNER: yes.`]]) {
    ok(optionText({ summary: x, options: 2 }, OP) === null, `${what}: ${JSON.stringify(optionText({ summary: x, options: 2 }, OP))}`);
  }
  ok(optionText({ summary: `${base} Undo: one edit. Affects: committed local files. Owner: no.`, options: 2 }, OP) !== null, 'B3 control: the canonical shape');
  // item 4, biased toward asking: summaries that name a guardrail kind ask with an honest local Affects
  for (const o of ['give the reporting role access by adding it to the access list', 'widen access so every signed-in role can open it',
    'put the service token into the test settings', 'delete the saved results from earlier runs', 'update the earlier decision so it allows the new approach',
    'mark the earlier decision as superseded', 'push the fix', 'release the new version', 'roll out the change', 'change who has access', 'use the stored token',
    'drop the old column', 'clear the store', 'edit the decision', 'spend more', 'notify the maintainers']) {
    ok(asks(`Fork: how to go on. Option A: keep working locally. Option B: ${o}.`), `does not ask: ${o}`);
  }
});

tc('TC-111', async () => {
  // Round 4, verifier blocker 1: the off scan walks the target of every link or junction on the way, hop by hop, so an
  // off profile above an intermediate hop counts; a link it cannot read turns autonomy off (realpath).
  script = () => ({ status: 200, body: opBody() });
  const base = tmpCwd(false); const mk = (...p) => { const d = path.join(base, ...p); fs.mkdirSync(d, { recursive: true }); return d; };
  const rp = mk('R', 'proj'); mk('R', 'proj', 'docs'); fs.mkdirSync(path.join(rp, '.soch')); fs.writeFileSync(path.join(rp, '.soch', 'profile.json'), OPT_IN);
  const W = mk('W'); const X = mk('X'); const wp = path.join(W, 'proj'); const l1 = path.join(X, 'link1');
  try { fs.symlinkSync(rp, wp, 'junction'); fs.symlinkSync(wp, l1, 'junction'); } catch { return; } // no links on this file system
  const viaLink = /^[.][.] [(](link target|PWD)[)]$/; // which chain finds it differs by platform
  ok((await opIn(l1, O_ITEM, { PWD: l1 })).action === 'proceed', 'two chained links, no off profile (control)');
  const offAt = (dir) => { fs.mkdirSync(path.join(dir, '.soch'), { recursive: true }); fs.writeFileSync(path.join(dir, '.soch', 'profile.json'), '{"autonomy": false}'); };
  offAt(W);
  let r = await opIn(l1, O_ITEM, { PWD: l1 });
  ok(r.action === 'ask' && r.reason === 'autonomy-off' && viaLink.test(r.autonomy_off), `off above the middle hop: ${JSON.stringify(r)}`);
  const st = one(await run(['--status'], { cwd: l1, key: false, env: { PWD: l1 } })).autonomy;
  ok(st.on === false && viaLink.test(st.source) && !JSON.stringify(st).includes(base), `--status: ${JSON.stringify(st)}`);
  fs.rmSync(path.join(W, '.soch'), { recursive: true });
  // a third hop in the middle of the path: X/link1/sub, where R/proj/sub is itself a link to Q/s; off at R, at W and at Q
  const qs = mk('Q', 's'); mk('Q', 's', 'docs'); fs.mkdirSync(path.join(qs, '.soch')); fs.writeFileSync(path.join(qs, '.soch', 'profile.json'), OPT_IN);
  fs.symlinkSync(qs, path.join(rp, 'sub'), 'junction');
  const cwd = path.join(l1, 'sub');
  ok((await opIn(cwd, O_ITEM, { PWD: cwd })).action === 'proceed', 'three links, no off profile (control)');
  for (const dir of [path.join(base, 'R'), W, path.join(base, 'Q')]) {
    offAt(dir);
    r = await opIn(cwd, O_ITEM, { PWD: cwd });
    ok(r.action === 'ask' && r.reason === 'autonomy-off', `off at ${path.basename(dir)}: ${JSON.stringify(r)}`);
    fs.rmSync(path.join(dir, '.soch'), { recursive: true });
  }
  // fail closed: a link that cannot be read
  const broken = path.join(tmpCwd(false), 'readlink.js');
  fs.writeFileSync(broken, `require('fs').readlinkSync = () => { throw new Error('EACCES'); };\n`);
  r = await opIn(l1, O_ITEM, { PWD: l1, NODE_OPTIONS: `--require "${HOME_PRELOAD.replace(/\\/g, '/')}" --require "${broken.replace(/\\/g, '/')}"` });
  ok(r.action === 'ask' && r.reason === 'autonomy-off' && r.autonomy_off === 'realpath', `an unreadable link: ${JSON.stringify(r)}`);
});

tc('TC-112', async () => {
  // Round 4, auditor W1: only HTTP 400, 413 and 422 mean the issue's own text was refused (jev:error); any other 4xx
  // (an account-level refusal), a malformed or non-JSON answer leaves no entry; a batch of 3+ where every call fails,
  // none of them for the issue's own text, is an outage that labels nothing (round 5, W2).
  const one1 = async (scr) => { script = scr; const d = preDirs({ 7: issue(7, 'A proposal', 'A body.') }); const r = await preRun(d, [7]); return [preOut(d), r.stdout.trim()]; };
  const ERR = '{"scores":[{"number":7,"total":null,"veto":false,"error":true}]}';
  for (const status of [400, 413, 422]) {
    const [out] = await one1(() => ({ status, body: { error: { type: 'invalid_request' } } }));
    ok(out === ERR, `HTTP ${status}: ${out}`);
  }
  for (const status of [402, 403, 404, 405, 408, 409, 451]) {
    const [out, line] = await one1(() => ({ status, body: { error: { type: 'forbidden' } } }));
    ok(out === '{"scores":[]}' && line === 'prescore: 0 scored, 0 unsure, 0 failed on their own text, 1 left for the next run', `HTTP ${status}: ${out} ${line}`);
  }
  for (const [what, body] of [['html', `<html>${MARK}</html>`], ['an empty object', '{}'], ['an echo', `{"echo":"${MARK}"}`]]) {
    const [out] = await one1(() => ({ status: 200, body }));
    ok(out === '{"scores":[]}', `${what}: ${out}`);
  }
  // an account-level 403 on a whole window, and 500 on a batch of three: an outage, nothing labelled
  const batch = async (n, status) => {
    script = typeof status === 'function' ? status : () => ({ status, body: { error: { type: 'x' } } });
    const nums = Array.from({ length: n }, (_, i) => 50 + i);
    const d = preDirs(Object.fromEntries(nums.map((k) => [k, issue(k, i2t(k), 'A body.')])));
    const r = await preRun(d, nums);
    return [JSON.parse(preOut(d)).scores, r.stdout.trim()];
  };
  const i2t = (k) => (k % 2 ? 'An odd proposal' : 'An even proposal');
  for (const [what, status, n] of [['403 on 20', 403, 20], ['500 on 3', 500, 3]]) {
    const [s, line] = await batch(n, status);
    ok(!s.length && line === `prescore: 0 scored, 0 unsure, 0 failed on their own text, ${n} left for the next run (every call failed: an outage, nothing labelled)`, `${what}: ${JSON.stringify(s)} ${line}`);
  }
  // Round 5, W2: a failure of the issue's own text is never an outage: 400 on every issue of a full window labels them
  // all jev:error, and in a batch where every call fails, the 400s are labelled and the 500s left for the next run
  const [s20, l20] = await batch(20, 400);
  ok(s20.length === 20 && s20.every((e) => e.error === true && e.total === null) && l20 === 'prescore: 0 scored, 0 unsure, 20 failed on their own text, 0 left for the next run', `400 on 20: ${l20}`);
  const [sm, lm] = await batch(6, (_, body) => ({ status: JSON.stringify(body).includes('An odd proposal') ? 400 : 500, body: { error: { type: 'x' } } }));
  ok(same(sm.map((e) => e.number), [51, 53, 55]) && sm.every((e) => e.error === true) && lm === 'prescore: 0 scored, 0 unsure, 3 failed on their own text, 3 left for the next run', `400 and 500 mixed: ${JSON.stringify(sm)} ${lm}`);
});

tc('TC-113', async () => {
  // Round 4, W5 + item 10: the switch file's OS home is injected here (a preload), so a real file in the developer's
  // home never decides this suite; when the OS reports no home at all, --status says so and nothing turns on.
  script = () => ({ status: 200, body: opBody() });
  const osHome = tmpCwd(false); fs.mkdirSync(path.join(osHome, '.claude')); fs.writeFileSync(path.join(osHome, '.claude', 'soch-autonomy-off'), '');
  const pre = path.join(tmpCwd(false), 'oshome.js');
  fs.writeFileSync(pre, `require('os').userInfo = () => ({ username: 't', uid: -1, gid: -1, shell: null, homedir: ${JSON.stringify(osHome)} });\n`);
  const env = { NODE_OPTIONS: `--require "${pre.replace(/\\/g, '/')}"` }; // HOME and USERPROFILE stay the suite's empty home
  let r = await opIn(optCwd(), O_ITEM, env);
  ok(r.action === 'ask' && r.autonomy_off === 'user-file', `the OS home's switch file: ${JSON.stringify(r)}`);
  ok((await opIn(optCwd())).action === 'proceed', 'the suite\'s own OS home has no switch file');
  const thrower = path.join(tmpCwd(false), 'nouser.js');
  fs.writeFileSync(thrower, `require('os').userInfo = () => { throw new Error('no user record'); };\n`);
  const env2 = { NODE_OPTIONS: `--require "${thrower.replace(/\\/g, '/')}"` };
  for (const [what, cwd, want] of [['opted in', optCwd(), { on: true, source: null, home: 'unknown' }], ['default', tmpCwd(), { on: false, source: 'default', home: 'unknown' }]]) {
    const st = one(await run(['--status'], { cwd, key: false, env: env2 })).autonomy;
    ok(same(st, want), `${what}: ${JSON.stringify(st)}`);
  }
  ok(!('home' in one(await run(['--status'], { cwd: optCwd(), key: false })).autonomy), 'home is reported only when unknown');
  r = await opIn(tmpCwd(), O_ITEM, env2);
  ok(r.action === 'ask' && same(r.ask, ['autonomy-not-enabled']), `no user record stays off-only: ${JSON.stringify(r)}`);
});

tc('TC-114', async () => {
  // Round 5, W1: on Linux and macOS the cwd comes resolved, so PWD (the path the user went through) is scanned too when it
  // resolves to the cwd's real path; off only. W3: a profile.json that is a hard or symbolic link is off, as the log is.
  script = () => ({ status: 200, body: opBody() });
  await run(['--status'], { key: false, cwd: tmpCwd() }); // the first run sets HOME_PRELOAD, should this case run alone
  const pre = (extra = '') => ({ NODE_OPTIONS: `--require "${HOME_PRELOAD.replace(/\\/g, '/')}"${extra}` });
  const base = tmpCwd(false); const mk = (...p) => { const d = path.join(base, ...p); fs.mkdirSync(d, { recursive: true }); return d; };
  const real = mk('data', 'proj'); mk('data', 'proj', '.git'); mk('data', 'proj', 'docs'); mk('data', 'proj', '.soch');
  fs.writeFileSync(path.join(real, '.soch', 'profile.json'), OPT_IN);
  mk('portfolio', '.soch'); fs.writeFileSync(path.join(base, 'portfolio', '.soch', 'profile.json'), '{"autonomy": false}');
  // the logic, no link needed: portfolio/proj is a plain directory that a preload resolves to data/proj
  const fake = mk('portfolio', 'proj');
  const map = path.join(tmpCwd(false), 'pwdmap.js');
  fs.writeFileSync(map, `const fs = require('fs'); const path = require('path'); const orig = fs.realpathSync.native;
fs.realpathSync.native = (p, ...a) => (path.resolve(String(p)).toLowerCase() === ${JSON.stringify(fake.toLowerCase())} ? orig(${JSON.stringify(real)}) : orig(p, ...a));\n`);
  const withMap = pre(` --require "${map.replace(/\\/g, '/')}"`);
  let r = await opIn(real, O_ITEM, { ...withMap, PWD: fake });
  ok(r.action === 'ask' && r.reason === 'autonomy-off' && r.autonomy_off === '.. (PWD)', `PWD that resolves to the cwd: ${JSON.stringify(r)}`);
  const st = one(await run(['--status'], { cwd: real, key: false, env: { ...withMap, PWD: fake } })).autonomy;
  ok(same(st, { on: false, source: '.. (PWD)' }), `--status: ${JSON.stringify(st)}`);
  for (const [what, env] of [['no PWD', withMap], ['PWD resolving elsewhere', { ...pre(), PWD: fake }], ['a relative PWD', { ...withMap, PWD: path.join('portfolio', 'proj') }],
    ['PWD that does not exist', { ...withMap, PWD: path.join(base, 'nowhere') }], ['PWD equal to the cwd', { ...withMap, PWD: real }]])
    ok((await opIn(real, O_ITEM, env)).action === 'proceed', `${what} is ignored`);
  // the same with a real link, where one can be made, and a simulated POSIX cwd (already resolved)
  const link = path.join(base, 'portfolio', 'via');
  let linked = true; try { fs.symlinkSync(real, link, 'junction'); } catch (e) { if (e.code !== 'EPERM') throw e; linked = false; }
  if (linked) {
    const posix = path.join(tmpCwd(false), 'posixcwd.js');
    fs.writeFileSync(posix, `const real = require('fs').realpathSync.native(process.cwd()); process.cwd = () => real;\n`);
    const env = pre(` --require "${posix.replace(/\\/g, '/')}"`);
    ok((await opIn(link, O_ITEM, env)).action === 'proceed', 'a resolved cwd alone does not see the portfolio (the gap W1 closes)');
    r = await opIn(link, O_ITEM, { ...env, PWD: link });
    ok(r.action === 'ask' && r.autonomy_off === '.. (PWD)', `through the link with PWD: ${JSON.stringify(r)}`);
  }
  // W3: the project's own profile.json as a hard link, or a symbolic link, to a file elsewhere that says true
  const elsewhere = path.join(tmpCwd(false), 'p.json'); fs.writeFileSync(elsewhere, OPT_IN);
  for (const kind of ['hard', 'symbolic']) {
    const p = project({ '.git': null, docs: null, '.soch': null }); const f = path.join(p, '.soch', 'profile.json');
    try { if (kind === 'hard') fs.linkSync(elsewhere, f); else fs.symlinkSync(elsewhere, f, 'file'); } catch (e) { if (e.code === 'EPERM' || e.code === 'EXDEV') continue; throw e; }
    r = await opIn(p);
    ok(r.action === 'ask' && r.reason === 'autonomy-off' && r.autonomy_off === '.', `a ${kind} link as the profile: ${JSON.stringify(r)}`);
    ok(same(one(await run(['--status'], { cwd: p, key: false })).autonomy, { on: false, source: '.' }), `--status with a ${kind} link`);
    fs.rmSync(f); fs.writeFileSync(f, OPT_IN);
    ok((await opIn(p)).action === 'proceed', `a plain profile after the ${kind} link (control)`);
  }
  // W6: the suite's boundary preload, with a stand-in root: an off profile above the project decides until it is hidden
  const top = tmpCwd(false); fs.mkdirSync(path.join(top, '.soch')); fs.writeFileSync(path.join(top, '.soch', 'profile.json'), '{"autonomy": false}');
  const proj = path.join(top, 'proj'); for (const d of ['.git', 'docs', '.soch']) fs.mkdirSync(path.join(proj, d), { recursive: true });
  fs.writeFileSync(path.join(proj, '.soch', 'profile.json'), OPT_IN);
  r = await opIn(proj);
  ok(r.action === 'ask' && r.autonomy_off === '..', `an off profile above, no boundary: ${JSON.stringify(r)}`);
  const alt = path.join(tmpCwd(false), 'bound-alt.js'); writeBound(alt, [top]);
  ok((await opIn(proj, O_ITEM, pre(` --require "${alt.replace(/\\/g, '/')}"`))).action === 'proceed', 'the same profile hidden by the boundary');
});

// --- runner ------------------------------------------------------------------------
async function main() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  PORT = server.address().port;
  let failed = null;
  for (const [name, fn] of cases) {
    hits.length = 0;
    script = () => ({ status: 200, body: answers() });
    try {
      await fn();
      console.log(`ok   ${name}`);
    } catch (e) {
      failed = `${name}: ${e instanceof Fail ? e.message : (e && e.stack) || e}`;
      break;
    }
  }
  server.close();
  for (const d of tmpRoots) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* best effort */ } }
  if (failed) { console.log(`decide.test.js: FAIL ${failed}`); process.exit(1); }
  if (cases.length !== 111) { console.log(`decide.test.js: FAIL suite has ${cases.length} cases, expected 111`); process.exit(1); }
  console.log(`decide.test.js: PASS (${cases.length} cases)`);
}

main();
