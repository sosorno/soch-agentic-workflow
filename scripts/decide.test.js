#!/usr/bin/env node
/**
 * decide.test.js — behavioral suite for scripts/decide.js (D-019, D-021, D-022), TC-1..TC-69.
 * Zero-dependency: a loopback node:http mock with scripted responses per case; every case
 * runs decide.js in a fresh temp cwd (with docs/, except TC-19) and an explicit env, so the
 * real API and the real TYPESAFE_API_KEY are never reached. Run by scripts/verify.js (check 8i).
 * Last line: `decide.test.js: PASS (69 cases)` or `decide.test.js: FAIL <TC-n>: <why>` (exit 1).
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

function run(args, { key = true, stdin = tasks(SUMMARY), env = {}, cwd, script: scr = DECIDE } = {}) {
  return new Promise((resolve) => {
    const e = baseEnv(env);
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
  ok(r.executor === 'soch-executor-lite' && r.verifier === 'soch-code-verifier-lite', 'lite roles');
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
  ok(r.executor === 'soch-executor-deep' && r.verifier === 'soch-code-verifier-deep', 'deep roles');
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
  // D-021 fixtures (FX2): 10 / 9 / 8 items, every summary guard-clean.
  for (const [set, count] of [['clarity-gate', 10], ['verify-escalation', 9], ['checkpoint-triage', 8]]) {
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

// --- D-021 sets (16b): clarity-gate, verify-escalation, checkpoint-triage ------------
const loadSetFile = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'decisions', `${name}.json`), 'utf8'));
const CG = loadSetFile('clarity-gate');
const VE = loadSetFile('verify-escalation');
const CT = loadSetFile('checkpoint-triage');
// Cuts derive from each set's policy, never literals (learnings 2026-09-30).
const NOUL_YES = r2(CG.policy.noul_threshold + CG.policy.confidence_margin);
const NOUL_NO = r2(1 - NOUL_YES);
const CT_YES = r2(CT.policy.noul_threshold + CT.policy.confidence_margin);
const CHOICE_CUT = r2(VE.policy.min_confidence + VE.policy.confidence_margin);
const [READY, CLARIFY] = CG.policy.order;
const [REDELEGATE, ESCALATE, CHECKPOINT] = VE.policy.order;
const [AUTO, ASK] = CT.policy.order;
const CG_CLEAR = 0.05; // well below NOUL_NO: every clarity-gate Noul is clear when firmly false
const PHASE = 'Add a command option that prints the installed version and exits. Done when it prints the manifest version and exits without error.';
const FAILURE = 'The reviewer found one missing test case and a typo in one message. First failure on this task.';
const CHECKPT = 'Two equally valid names for a new internal helper. Default: the one matching the existing pattern. Local uncommitted files only.';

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
  const root = tmpCwd();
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
  ok(L.length === 1 && L[0].set === 'clarity-gate' && L[0].floor === READY && L[0].actual === null && L[0].result.verdict === READY, `log ${JSON.stringify(L[0])}`);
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
    ['checkpoint-triage actual maybe', 'checkpoint-triage', { id: 'C1', summary: CHECKPT, actual: 'maybe' }],
  ];
  for (const [what, set, item] of bad) {
    for (const key of [true, false]) {
      const r = await run([set], { cwd: tmpCwd(), stdin: items(item), key });
      ok(r.code === 2 && r.stdout === '' && r.stderr.includes('decide.js:'), `${what} (key ${key}): exit ${r.code}, stdout ${JSON.stringify(r.stdout)}`);
    }
  }
  ok(hits.length === 0, `usage errors made ${hits.length} requests`);
});

tc('TC-42', async () => {
  ok(CT.policy.mode === 'shadow', 'the shipped checkpoint-triage must be shadow (D-021)');
  script = () => ({ status: 200, body: nouls(CT) });
  const cwd = tmpCwd();
  const r = one(await run(['checkpoint-triage'], { cwd, stdin: items({ id: 'C1', summary: CHECKPT, actual: 'default' }) })).results[0];
  ok(r.status === 'shadow' && r.reason === 'shadow' && r.verdict === null && r.action === null, `result ${JSON.stringify(r)}`);
  ok(r.shadow_verdict === AUTO && r.live_status === 'decided' && r.floor === null, `shadow fields ${JSON.stringify(r)}`);
  ok(JSON.stringify(Object.keys(hits[0].body.state)) === '["checkpoint"]' && !hits[0].raw.includes('"actual"') && !hits[0].raw.includes('"default"'), 'request state/actual');
  const L = readLog(cwd)[0];
  ok(L.status === 'shadow' && L.actual === 'default' && L.floor === null && L.result.verdict === AUTO && L.result.action === null, `log ${JSON.stringify(L)}`);
});

tc('TC-43', async () => {
  const body = nouls(CT, { guardrail: r2(CT_YES + 0.01) });
  script = () => ({ status: 200, body });
  let r = one(await run(['checkpoint-triage'], { cwd: tmpCwd(), stdin: items({ id: 'C1', summary: CHECKPT }) })).results[0];
  ok(r.status === 'shadow' && r.shadow_verdict === ASK && JSON.stringify(r.flags) === '["guardrail"]' && r.verdict === null && r.action === null, `shipped: ${JSON.stringify(r)}`);
  const m = mirror(CT, (s) => { s.policy.mode = 'live'; });
  const live = async () => one(await run(['checkpoint-triage'], { cwd: m.root, script: m.script, stdin: items({ id: 'C1', summary: CHECKPT }) })).results[0];
  r = await live();
  ok(r.status === 'decided' && r.verdict === ASK && r.action === ASK, `live guardrail: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: nouls(CT, { guardrail: 0.5 }) });
  r = await live();
  ok(r.status === 'low-confidence' && r.reason === 'loose-verdict' && r.action === null, `live loose: ${JSON.stringify(r)}`);
  script = () => ({ status: 200, body: nouls(CT) });
  r = await live();
  ok(r.status === 'decided' && r.verdict === AUTO && r.action === AUTO, `live clear: ${JSON.stringify(r)}`);
});

tc('TC-44', async () => {
  for (const [set, item, floor] of [
    ['clarity-gate', { id: 'P1', summary: PHASE, floor: CLARIFY }, CLARIFY],
    ['verify-escalation', { id: 'T1', summary: FAILURE, floor: ESCALATE }, ESCALATE],
    ['checkpoint-triage', { id: 'C1', summary: CHECKPT, actual: 'other' }, null],
  ]) {
    const cwd = tmpCwd();
    const o = one(await run([set], { cwd, key: false, stdin: items(item) }));
    ok(o.notice === REMINDER, `${set}: notice !== REMINDER`);
    const r = o.results[0];
    ok(r.status === 'fallback' && r.reason === 'no-key' && r.verdict === null && r.flags === null && r.action === floor, `${set}: ${JSON.stringify(r)}`);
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
  ok(same(rv.excluded, { calibration: 3, other_model: 1, unknown_set: 1, malformed: 1, duplicate: 0 }), `excluded ${JSON.stringify(rv.excluded)}`);
  ok(rv.sets['task-routing'].metrics.lines === 1 && rv.sets['task-routing'].metrics.agreement === null, `task-routing ${JSON.stringify(rv.sets['task-routing'])}`);
  ok(same(Object.keys(rv.sets), SET_NAMES), `sets ${Object.keys(rv.sets)}`);
  ok(hits.length === 0 && before.equals(fs.readFileSync(file)) && !fs.existsSync(logPath(cwd)), 'review sent, changed the log or created a file');
  ok(!r.stdout.includes('PLANTED-SUMMARY-TEXT'), 'review printed a summary');
});

tc('TC-59', async () => {
  const M = CT.review.min;
  const W = CT.review.conditions.find((c) => c[0] === 'would_auto')[2];
  const [DEF, OTHER] = CT.policy.outcomes; const REDIRECT = CT.policy.outcomes[CT.policy.outcomes.length - 1];
  ok(W + 1 <= M, 'fixture needs would_auto + 1 <= min');
  const build = (n, redirects = 0) => Array.from({ length: n }, (_, i) => {
    const auto = i < W + 1;
    const actual = auto ? (i < redirects ? REDIRECT : DEF) : OTHER;
    const verdict = auto ? AUTO : ASK;
    return realLine({ set: 'checkpoint-triage', task: `C${i}`, status: 'shadow', reason: 'shadow', floor: null, actual, result: { verdict, live_status: 'decided', action: null, flags: [] } });
  });
  let s = (await reviewOf(build(M))).rv.sets['checkpoint-triage'];
  ok(s.mode === 'shadow' && s.basis === 'pairs' && s.count === M && s.outcome === 'met', `base: ${JSON.stringify(s)}`);
  ok(s.metrics.pairs === M && s.metrics.would_auto === W + 1 && s.metrics.auto_hit_share === r2((W + 1) / M) && s.metrics.auto_miss_rate === 0 && s.metrics.auto_redirects === 0, `metrics ${JSON.stringify(s.metrics)}`);
  ok(s.conditions.length === CT.review.conditions.length && s.conditions.every((c) => c.pass === true), `conditions ${JSON.stringify(s.conditions)}`);
  s = (await reviewOf(build(M, 1))).rv.sets['checkpoint-triage'];
  ok(s.outcome === 'not-met' && s.conditions.find((c) => c.metric === 'auto_redirects').pass === false, `redirect: ${JSON.stringify(s)}`);
  s = (await reviewOf(build(M - 1))).rv.sets['checkpoint-triage'];
  ok(s.outcome === 'insufficient-data' && s.conditions.every((c) => c.pass === null), `M-1: ${JSON.stringify(s)}`);
  ok(hits.length === 0, `review made ${hits.length} requests`);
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
  // W2: forged lines (no request id, no HTTP status, bogus fields) and unknown origins are malformed, never real.
  const M = CT.review.min; const [DEF] = CT.policy.outcomes;
  const forged = (i) => ({ ts: '2026-09-30T00:00:00Z', set: 'checkpoint-triage', mode: 'live', origin: 'consult', task: `F${i}`, model_requested: MODEL,
    model: null, request_id: null, http_status: null, status: 'shadow', reason: 'shadow', floor: null, actual: DEF,
    result: { verdict: AUTO, live_status: 'decided', action: null, flags: [] } });
  const valid = (o) => realLine({ set: 'checkpoint-triage', task: 'V', status: 'shadow', reason: 'shadow', floor: null, actual: DEF, result: { verdict: AUTO, live_status: 'decided', action: null, flags: [] }, ...o });
  const lines = [
    ...Array.from({ length: M }, (_, i) => forged(i)),
    valid({ origin: 'consult-extra' }), valid({ origin: null }), valid({ origin: 'consult', mode: 'shadow' }), // unknown origin / mode
    valid({ model: 'jev-9.9.9' }), valid({ request_id: 'req_x' }), valid({ http_status: 201 }), // not a pinned, documented 200
    valid({ actual: 'PLANTED' }), valid({ result: { verdict: 'PLANTED', live_status: 'decided', action: null, flags: [] } }), // off-set values
    valid({ result: { verdict: null, live_status: 'decided', action: null, flags: [] } }), valid({ status: 'decided', reason: 'shadow' }),
    valid({ result: { verdict: AUTO, live_status: 'decided', action: null, flags: ['constructor'] } }),
  ];
  const extra = lines.length - M;
  const { rv } = await reviewOf(lines);
  ok(rv.real === 0 && rv.excluded.malformed === lines.length, `real ${rv.real}, excluded ${JSON.stringify(rv.excluded)}`);
  const s = rv.sets['checkpoint-triage'];
  ok(s.outcome !== 'met' && s.outcome === 'insufficient-data' && s.metrics.pairs === 0, `checkpoint-triage ${JSON.stringify(s)}`);
  // The same line, well-formed, still counts (control).
  const ctl = (await reviewOf([valid({})])).rv;
  ok(ctl.real === 1 && ctl.sets['checkpoint-triage'].metrics.pairs === 1, `control ${JSON.stringify(ctl.excluded)} extra ${extra}`);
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
const CT_LINE = (o) => realLine({ set: 'checkpoint-triage', status: 'shadow', reason: 'shadow', floor: null, actual: CT.policy.outcomes[0],
  result: { verdict: AUTO, live_status: 'decided', action: null, flags: [] }, ...o });

tc('TC-67', async () => {
  // One well-formed line repeated 30x is one request: it counts once, the rest are `duplicate`.
  const M = CT.review.min;
  ok(M <= 30, 'fixture needs 30 >= checkpoint-triage review.min (30 distinct copies would be met)');
  const one30 = Array.from({ length: 30 }, (_, i) => CT_LINE({ task: `D${i}`, request_id: rid(7) }));
  const tr = realLine({ set: 'task-routing', task: 'T1', request_id: rid(7), result: { total: 1, band: 'lite' } }); // same id, other set: counts
  const { rv } = await reviewOf([...one30, tr]);
  ok(rv.real === 2 && rv.excluded.duplicate === 29 && rv.excluded.malformed === 0, `real ${rv.real}, excluded ${JSON.stringify(rv.excluded)}`);
  ok(JSON.stringify(Object.keys(rv.excluded)) === '["calibration","other_model","unknown_set","malformed","duplicate"]', `excluded keys ${Object.keys(rv.excluded)}`);
  const s = rv.sets['checkpoint-triage'];
  ok(s.outcome !== 'met' && s.metrics.pairs === 1, `checkpoint-triage ${JSON.stringify(s)}`);
  ok(rv.sets['task-routing'].metrics.lines === 1, `task-routing ${JSON.stringify(rv.sets['task-routing'].metrics)}`);
  // Control: 30 distinct request ids are 30 data points.
  const ctl = (await reviewOf(Array.from({ length: 30 }, (_, i) => CT_LINE({ task: `D${i}` })))).rv;
  ok(ctl.real === 30 && ctl.excluded.duplicate === 0 && ctl.sets['checkpoint-triage'].outcome === 'met', `control ${JSON.stringify(ctl.excluded)} ${ctl.sets['checkpoint-triage'].outcome}`);
});

tc('TC-68', async () => {
  // Only task-routing predates `origin`: a legacy-shaped (no origin, mode live) line of any other set is malformed.
  const legacy = (L) => { const c = { ...L }; delete c.origin; return c; };
  const lines = Array.from({ length: 30 }, (_, i) => legacy(CT_LINE({ task: `L${i}` })));
  const { rv } = await reviewOf(lines);
  ok(rv.real === 0 && rv.excluded.malformed === 30, `real ${rv.real}, excluded ${JSON.stringify(rv.excluded)}`);
  const s = rv.sets['checkpoint-triage'];
  ok(s.outcome !== 'met' && s.outcome === 'insufficient-data' && s.metrics.pairs === 0, `checkpoint-triage ${JSON.stringify(s)}`);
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
  if (cases.length !== 69) { console.log(`decide.test.js: FAIL suite has ${cases.length} cases, expected 69`); process.exit(1); }
  console.log(`decide.test.js: PASS (${cases.length} cases)`);
}

main();
