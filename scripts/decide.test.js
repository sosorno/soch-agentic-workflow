#!/usr/bin/env node
/**
 * decide.test.js — behavioral suite for scripts/decide.js (D-019), TC-1..TC-36.
 * Zero-dependency: a loopback node:http mock with scripted responses per case; every case
 * runs decide.js in a fresh temp cwd (with docs/, except TC-19) and an explicit env, so the
 * real API and the real TYPESAFE_API_KEY are never reached. Run by scripts/verify.js (check 8i).
 * Last line: `decide.test.js: PASS (36 cases)` or `decide.test.js: FAIL <TC-n>: <why>` (exit 1).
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
const AUTH = 'Jev decision layer: TYPESAFE_API_KEY was rejected (HTTP 401), so the session scored tasks as before (D-019). / Capa de decisión Jev: TYPESAFE_API_KEY fue rechazada (HTTP 401), así que la sesión puntuó las tareas como siempre (D-019).';
const RETIRED = `Jev decision layer: the pinned model ${MODEL} was refused as unknown (retired?), so the session scored tasks as before; upgrade per D-019. / Capa de decisión Jev: el modelo fijado ${MODEL} fue rechazado como desconocido (¿retirado?), así que la sesión puntuó las tareas como siempre; actualizar según D-019.`;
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
  const logFile = path.join(__dirname, '..', 'docs', 'decision-log.jsonl');
  if (fs.existsSync(logFile)) {
    for (const l of fs.readFileSync(logFile, 'utf8').split(/\r?\n/).filter(Boolean).map((x) => JSON.parse(x))) {
      if (typeof l.summary === 'string' && !l.summary.startsWith('[withheld')) ok(guard(l.summary) === null, `log ${l.task} blocked: ${guard(l.summary)}`);
    }
  }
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
  if (cases.length !== 36) { console.log(`decide.test.js: FAIL suite has ${cases.length} cases, expected 36`); process.exit(1); }
  console.log(`decide.test.js: PASS (${cases.length} cases)`);
}

main();
