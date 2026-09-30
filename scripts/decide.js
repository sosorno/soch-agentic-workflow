#!/usr/bin/env node
/**
 * decide.js — the D-019 decision layer: typed, logged first-pass judgments from
 * TypeSafe's Jev System One model, over question sets in ../decisions/<set>.json.
 *
 *   node decide.js --status
 *   node decide.js <set> [--in <file>] [--shadow [--model <id>] [--repeat <n>] [--replay <log.jsonl>]]
 *
 * Input (stdin or --in): {"tasks":[{"id":"T1","summary":"..."}]}. Output: exactly ONE JSON
 * line on stdout. Exit 0 on every runtime path; exit 2 only on usage errors (stderr).
 *
 * Optional by design: without TYPESAFE_API_KEY nothing is sent, nothing is logged, no file
 * is created — every result falls back (no-key) and the notice is the bilingual REMINDER.
 * The model is pinned (never an alias). Zero dependencies: Node >= 18 builtins + global fetch.
 * The key is read once, sent only in the Authorization header, and never printed or logged.
 * SOCH_DECIDE_ENDPOINT (test hook) is honored only for loopback URLs; redirects are refused.
 * API-controlled values are validated (documented id shapes, finite in-range numbers, whitelisted
 * usage) and dropped if they share >= 8 chars with the key. Responses are read up to 64 KB only;
 * 4xx error bodies are logged as {error_type, len, truncated, sha256} only: no API free text, ever.
 * Not a hook (D-013): skills call it at decision time. The log is APPEND-only (D-005).
 */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MODEL = 'jev-1.13.0';
const DEFAULT_ENDPOINT = 'https://api.typesafe.ai/v1/systemone';
const TIMEOUT_MS = 15000;
const MAX_RETRIES = 2;
const RETRY_AFTER_CAP_MS = 5000;
const EPS = 1e-9;
const SET_DIR = path.join(__dirname, '..', 'decisions');
const LOG_REL = path.join('docs', 'decision-log.jsonl');

const REMINDER = 'Jev decision layer off: TYPESAFE_API_KEY is not set, so the session scored tasks as before (D-019). / Capa de decisión Jev apagada: TYPESAFE_API_KEY no está definida, así que la sesión puntuó las tareas como siempre (D-019).';
const AUTH = 'Jev decision layer: TYPESAFE_API_KEY was rejected (HTTP 401), so the session scored tasks as before (D-019). / Capa de decisión Jev: TYPESAFE_API_KEY fue rechazada (HTTP 401), así que la sesión puntuó las tareas como siempre (D-019).';
const retiredNotice = () => `Jev decision layer: the pinned model ${MODEL} was refused as unknown (retired?), so the session scored tasks as before; upgrade per D-019. / Capa de decisión Jev: el modelo fijado ${MODEL} fue rechazado como desconocido (¿retirado?), así que la sesión puntuó las tareas como siempre; actualizar según D-019.`;
// `returned` is null unless it passed MODEL_RE and the key-overlap check, so an API-controlled string is never echoed unchecked.
const mismatchNotice = (returned) => `Jev decision layer: answered by ${returned || 'an unrecognized model'}, not the pinned ${MODEL}; its verdicts were not used (D-019). / Capa de decisión Jev: respondió ${returned || 'un modelo no reconocido'}, no el fijado ${MODEL}; sus veredictos no se usaron (D-019).`;

// Task ids: short, printable, no separators beyond . _ -
const ID_RE = /^[\w.-]{1,64}$/;
// API-controlled ids are accepted only in their documented shapes; anything else becomes null.
const MODEL_RE = /^jev-\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const REQUEST_ID_RE = /^req_[0-9a-f]{32}$/;
// 4xx error_type: kept only in this shape, else null. It is the only API-chosen text a 4xx logs.
const ERROR_TYPE_RE = /^[a-z_]{1,40}$/;
const USAGE_KEYS = ['input_tokens', 'output_tokens', 'total_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens'];
const MAX_TEXT = 600; // cap for notice / warning / error strings
const MAX_RESPONSE = 64 * 1024; // response bytes read; the rest is never processed
const KEY_WINDOW = 8; // an API string sharing >= this many consecutive chars with the key is dropped

// Redaction guard G — in order; the first hit names the rule. G is a backstop: the session's
// redaction instruction is the control (names and data values are not regex-detectable).
// Path rules are path-SHAPED (a root, ./ ~/ ../, a drive, backslashes, or a segment with a file
// extension), so prose like "client/server/db errors" or "1/1/1 callers" passes.
// Tech names that look like file or host names; blanked out before the file-name/hostname rules only.
const TECH_NAMES = /\b(?:node|next|nuxt|vue|react|express|three|d3|chart|ember|backbone|angular|nest|svelte|alpine|socket)\.(?:js|io)\b|\basp\.net\b/gi;
const HOST_TLDS = 'com|co|net|org|io|ai|dev|app|es|us|uk|de|eu|ca|fr|me|biz|tv|mx|ar|cl|pe|br|ec|uy|ve|bo|py|gt|cr|pa|do|hn|sv|ni|lat|gov|gob|edu|mil|int|info|xyz|cloud|online|site|tech|internal|local|localhost|lan|corp|test|example|invalid';
const GUARD = [
  ['control', /[\x00-\x1F\x7F]/],
  ['non-ascii', /[^\x00-\x7F]/],
  ['email', /[\w.+-]+@[\w-]+/],
  ['url', /\b(?:https?|ftp):\/\/|\bwww\./i],
  ['ip', /\b\d{1,3}(?:\.\d{1,3}){3}\b|\b(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b|(?<![\w:])(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?(?![\w:])/i],
  ['path', /[A-Za-z]:[\\/]|(?:^|[\s("'=,;[])(?:~|\.{1,2})?\/[\w.-]|\\[\w.-]+\\|[\w-]\/[\w-]+\.[A-Za-z]\w{0,5}\b/],
  ['file-name', /\b[\w-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|rb|go|rs|java|cs|php|sh|ps1|sql|md|json|ya?ml|toml|ini|cfg|conf|html|css|csv|xlsx?|docx?|pdf|env\w*|pem|key|crt)\b|(?:^|[^\w.])\.env\w*\b/i, true],
  ['hostname', new RegExp(`\\b[\\w-]+\\.(?:${HOST_TLDS})\\b`, 'i'), true],
  ['token', /[A-Za-z0-9_-]{32,}|AKIA[0-9A-Z]{16}|(?<![\w-])eyJ[\w-]*\./],
  ['digits', /\d(?:[ ._-]?\d){7,}/],
];
const KEY = String(process.env.TYPESAFE_API_KEY || '').trim();

class UsageError extends Error {}

// --- helpers ---------------------------------------------------------------

const r2 = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 100) / 100 + 0 : null);

function scrub(s) {
  // Belt and braces: the key never reaches stdout, stderr or the log, even if echoed back.
  return KEY ? String(s).split(KEY).join('[redacted]') : String(s);
}

const cap = (s, n = MAX_TEXT) => (typeof s === 'string' && s.length > n ? `${s.slice(0, n - 3)}...` : s);

/** True if `s` shares a run of >= KEY_WINDOW consecutive chars with the key (case-insensitive). */
function sharesKey(s) {
  if (!KEY || typeof s !== 'string' || s.length < KEY_WINDOW) return false;
  const hay = s.toLowerCase(); const k = KEY.toLowerCase();
  for (let i = 0; i + KEY_WINDOW <= k.length; i++) if (hay.includes(k.slice(i, i + KEY_WINDOW))) return true;
  return false;
}

/** An API id-like string: accepted only if it matches `re` and shares nothing key-shaped. */
const safeId = (v, re) => (typeof v === 'string' && re.test(v) && !sharesKey(v) ? v : null);
const safeModel = (m) => safeId(m, MODEL_RE);

function parsedBody(text, truncated) {
  if (truncated) return null;
  let b = null;
  try { b = JSON.parse(text); } catch { /* not JSON */ }
  return b && typeof b === 'object' && !Array.isArray(b) ? b : null;
}

/** 4xx body → {error_type, len, truncated, sha256}, JSON or not. No API free text (message,
 *  detail, error string) is ever logged: every scrub of it was beatable by one more transform
 *  (double percent-encoding, interleaved dots, fullwidth chars, spacing, detail[] joins). */
function errorBody(text, truncated) {
  const b = parsedBody(text, truncated);
  const e = b && b.error && typeof b.error === 'object' ? b.error : {};
  const type = b ? [b.error_type, e.type, b.type].find((x) => typeof x === 'string') : undefined;
  return {
    error_type: safeId(type, ERROR_TYPE_RE),
    len: Buffer.byteLength(text),
    truncated: Boolean(truncated),
    sha256: crypto.createHash('sha256').update(text).digest('hex').slice(0, 12),
  };
}

/** True if a parsed 400 body's message says "Unknown model". Checked in memory only: the text is
 *  never logged or echoed; the caller emits only the fixed RETIRED notice. */
function saysUnknownModel(text, truncated) {
  const b = parsedBody(text, truncated);
  if (!b) return false;
  const e = b.error && typeof b.error === 'object' ? b.error : {};
  const msgs = [b.message, e.message, b.detail, b.error];
  if (Array.isArray(b.detail)) for (const x of b.detail) if (x && typeof x === 'object') msgs.push(x.msg);
  return msgs.some((m) => typeof m === 'string' && m.includes('Unknown model'));
}

/** Reads at most MAX_RESPONSE bytes of the body; the rest is cancelled unread. */
async function readCapped(res) {
  if (!res.body || typeof res.body.getReader !== 'function') return { text: '', truncated: false };
  const reader = res.body.getReader();
  const chunks = []; let n = 0; let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const room = MAX_RESPONSE - n;
    if (value.length > room) { chunks.push(Buffer.from(value.subarray(0, room))); truncated = true; reader.cancel().catch(() => {}); break; }
    chunks.push(Buffer.from(value)); n += value.length;
  }
  return { text: Buffer.concat(chunks).toString('utf8'), truncated };
}

function safeUsage(u) {
  if (!u || typeof u !== 'object' || Array.isArray(u)) return null;
  const out = {};
  for (const k of USAGE_KEYS) if (typeof u[k] === 'number' && Number.isFinite(u[k]) && u[k] >= 0) out[k] = u[k];
  return out;
}

function guard(summary) {
  if (summary.trim() === '') return 'empty';
  // This cap MUST stay before the GUARD regexes: the email, file-name and hostname rules are
  // quadratic on adversarial input and are reachable safely only because of this bound.
  if (summary.length > 600) return 'too-long';
  const lenient = summary.replace(TECH_NAMES, ' '); // "Node.js script" is not a file name
  for (const [rule, re, allowTech] of GUARD) if (re.test(allowTech ? lenient : summary)) return rule;
  return null;
}

function endpoint() {
  const e = process.env.SOCH_DECIDE_ENDPOINT;
  if (e === undefined || e === '') return { url: DEFAULT_ENDPOINT };
  if (!/^http:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}(?:\/|$)/.test(e)) return { bad: true };
  try {
    const u = new URL(e);
    if (u.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(u.hostname) || u.username || u.password) return { bad: true };
  } catch { return { bad: true }; }
  return { url: e };
}

function listSets() {
  try {
    return fs.readdirSync(SET_DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  } catch { return []; }
}

function loadSet(name) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || !listSets().includes(name)) throw new UsageError(`unknown set: ${name}`);
  let set;
  try { set = JSON.parse(fs.readFileSync(path.join(SET_DIR, `${name}.json`), 'utf8')); }
  catch (e) { throw new UsageError(`set ${name} is not valid JSON: ${e.message}`); }
  if (!set || typeof set.questions !== 'object' || typeof set.policy !== 'object') throw new UsageError(`set ${name} lacks questions/policy`);
  return set;
}

function parseArgs(argv) {
  const o = { status: false, set: null, in: null, shadow: false, model: null, repeat: null, replay: null };
  if (argv.length === 1 && argv[0] === '--status') { o.status = true; return o; }
  const need = (i, flag) => {
    if (i >= argv.length || argv[i].startsWith('--')) throw new UsageError(`${flag} needs a value`);
    return argv[i];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--status') throw new UsageError('--status takes no other arguments');
    else if (a === '--in') o.in = need(++i, a);
    else if (a === '--shadow') o.shadow = true;
    else if (a === '--model') o.model = need(++i, a);
    else if (a === '--repeat') o.repeat = need(++i, a);
    else if (a === '--replay') o.replay = need(++i, a);
    else if (a.startsWith('--')) throw new UsageError(`unknown flag: ${a}`);
    else if (o.set === null) o.set = a;
    else throw new UsageError(`unexpected argument: ${a}`);
  }
  if (!o.set) throw new UsageError('missing <set>');
  if (!o.shadow && (o.model !== null || o.repeat !== null || o.replay !== null)) throw new UsageError('--model, --repeat and --replay are valid only with --shadow');
  if (o.model !== null && !/^[A-Za-z0-9][\w.-]{0,63}$/.test(o.model)) throw new UsageError(`bad --model: ${o.model}`);
  if (o.repeat !== null) {
    if (!/^\d+$/.test(o.repeat) || +o.repeat < 1 || +o.repeat > 10) throw new UsageError('--repeat must be an integer 1..10');
    o.repeat = +o.repeat;
  }
  if (o.replay !== null && o.in !== null) throw new UsageError('use --in or --replay, not both');
  return o;
}

/** Returns the task items; for --replay, `items.skipped` counts lines dropped for a malformed task id. */
function readTasks(o, setName) {
  if (o.replay !== null) {
    let text;
    try { text = fs.readFileSync(o.replay, 'utf8'); } catch (e) { throw new UsageError(`cannot read ${o.replay}: ${e.message}`); }
    const items = [];
    items.skipped = 0;
    text.split(/\r?\n/).forEach((line, n) => {
      if (!line.trim()) return;
      let L;
      try { L = JSON.parse(line); } catch { throw new UsageError(`${o.replay}:${n + 1} is not JSON`); }
      if (!L || L.mode !== 'live' || L.set !== setName) return;
      if (typeof L.summary !== 'string' || L.summary.startsWith('[withheld')) return;
      if (typeof L.task !== 'string' || !ID_RE.test(L.task)) { items.skipped++; return; }
      const baseline = L.result && typeof L.result === 'object' ? { ...L.result } : null;
      if (baseline && L.answers) {
        baseline.signals = ['steps', 'ambiguity', 'blast_radius', 'retry_cost'].map((k) => (L.answers[k] ? L.answers[k].score : null));
      }
      items.push({ id: L.task, summary: L.summary, baseline });
    });
    return items;
  }
  let text;
  try { text = o.in !== null ? fs.readFileSync(o.in, 'utf8') : fs.readFileSync(0, 'utf8'); }
  catch (e) { throw new UsageError(`cannot read input: ${e.message}`); }
  let data;
  // Never echo the parser's message: it quotes the offending input.
  try { data = JSON.parse(text); } catch { throw new UsageError('input is not valid JSON'); }
  if (!data || !Array.isArray(data.tasks)) throw new UsageError('input needs {"tasks":[...]}');
  return data.tasks.map((t, i) => {
    if (!t || typeof t.id !== 'string' || !ID_RE.test(t.id) || typeof t.summary !== 'string') throw new UsageError(`tasks[${i}] needs an id matching [A-Za-z0-9_.-]{1,64} and a string summary`);
    const item = { id: t.id, summary: t.summary };
    if (t.expected && typeof t.expected === 'object') item.expected = t.expected;
    return item;
  });
}

// --- policy P ----------------------------------------------------------------

function levelRange(ans, floor) {
  const lv = Object.keys(ans.probabilities).filter((k) => ans.probabilities[k] + EPS >= floor).map(Number).filter(Number.isFinite);
  if (!lv.length) return [ans.score, ans.score];
  return [Math.min(...lv), Math.max(...lv)];
}

function bandOf(total) {
  if (total < 3) return 'lite';
  if (total <= 7.5) return 'standard';
  return 'deep';
}
const ROLES = {
  lite: ['soch-executor-lite', 'soch-code-verifier-lite'],
  standard: ['soch-executor', 'soch-code-verifier'],
  deep: ['soch-executor-deep', 'soch-code-verifier-deep'],
};

const inRange = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo - EPS && x <= hi + EPS;

/** Shape AND range check of every answer; anything else is a malformed response (→ fallback). */
function validAnswers(body, questions) {
  if (!body || typeof body !== 'object' || !body.answers || typeof body.answers !== 'object') return false;
  for (const [qid, q] of Object.entries(questions)) {
    const a = body.answers[qid];
    if (!a || typeof a !== 'object') return false;
    if (q.type === 'score') {
      const top = (Array.isArray(q.criteria) ? q.criteria.length : 3) - 1;
      if (!inRange(a.score, 0, top) || !inRange(a.confidence, 0, 1)) return false;
      const p = a.probabilities;
      if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
      const keys = Object.keys(p);
      if (!keys.length) return false;
      for (const k of keys) {
        if (!/^(?:0|[1-9]\d?)$/.test(k) || Number(k) > top || !inRange(p[k], 0, 1)) return false;
      }
    } else if (q.type === 'noul') {
      if (!inRange(a.noul, 0, 1)) return false;
    } else if (q.type === 'choice') {
      const allowed = q.criteria && typeof q.criteria === 'object' ? Object.keys(q.criteria) : [];
      if (typeof a.choice !== 'string' || !allowed.includes(a.choice) || !inRange(a.confidence, 0, 1)) return false;
    }
  }
  return true;
}

/** Applies P. Returns {total, low, high, band, signals, confidence, flags, robust}. */
function evaluate(body, set) {
  const p = set.policy;
  const firmAt = p.min_confidence + p.confidence_margin;
  const scoreIds = Object.keys(set.questions).filter((k) => set.questions[k].type === 'score');
  const nounIds = Object.keys(set.questions).filter((k) => set.questions[k].type === 'noul');
  let total = 0; let low = 0; let high = 0;
  const signals = {}; const confidence = {};
  for (const k of scoreIds) {
    const a = body.answers[k];
    total += a.score;
    signals[k] = a.score;
    confidence[k] = a.confidence;
    if (a.confidence + EPS >= firmAt) { low += a.score; high += a.score; }
    else { const [lo, hi] = levelRange(a, p.range_floor); low += lo; high += hi; }
  }
  const flags = nounIds.filter((k) => body.answers[k].noul + EPS >= p.noul_threshold + p.confidence_margin);
  const lo = low - p.band_margin; const hi = high + p.band_margin;
  const robust = !(p.cutoffs || []).some((c) => c >= lo - EPS && c <= hi + EPS);
  return { total, low, high, band: bandOf(total), signals, confidence, flags, robust };
}

// --- HTTP ----------------------------------------------------------------------

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

function retryDelay(res, attempt) {
  const h = res && res.headers ? res.headers.get('retry-after') : null;
  if (h !== null && h !== undefined && h.trim() !== '') {
    let ms = null;
    if (/^\d+(\.\d+)?$/.test(h.trim())) ms = parseFloat(h) * 1000;
    else { const t = Date.parse(h); if (!Number.isNaN(t)) ms = Math.max(0, t - Date.now()); }
    if (ms !== null) return Math.min(ms, RETRY_AFTER_CAP_MS);
  }
  return attempt === 1 ? 1000 : 2000;
}

async function post(url, payload) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify(payload),
      redirect: 'error', // a redirect would re-send the Authorization header elsewhere → network fallback
      signal: ctrl.signal,
    });
    const { text, truncated } = await readCapped(res); // capped BEFORE any processing (W4)
    return { res, text, truncated };
  } finally { clearTimeout(timer); }
}

/** One task → {result, log}. Never throws. */
async function runTask(item, ctx) {
  const { set, opts, ep } = ctx;
  const modelRequested = opts.shadow && opts.model ? opts.model : MODEL;
  const base = {
    id: item.id, status: 'fallback', reason: null, request_id: null, model: null,
    total: null, low: null, high: null, band: null, executor: null, verifier: null,
    signals: null, confidence: null, flags: null,
  };
  if (item.expected) base.expected = item.expected;
  if (item.baseline !== undefined) base.baseline = item.baseline;
  const log = {
    ts: new Date().toISOString(), set: set.set, mode: opts.shadow ? 'shadow' : 'live', task: item.id,
    model_requested: modelRequested, model: null, request_id: null, usage: null, http_status: null,
    attempts: 0, status: 'fallback', reason: null, warning: null, summary: item.summary, answers: null,
    result: null, policy: set.policy,
  };
  const done = (patch, logPatch = {}) => {
    const result = { ...base, ...patch };
    Object.assign(log, { status: result.status, reason: result.reason }, logPatch);
    return { result, log };
  };

  const rule = guard(item.summary);
  if (rule) return done({ reason: 'redaction-guard', rule }, { summary: `[withheld: ${rule}]`, rule });
  if (ep.bad) return done({ reason: 'bad-endpoint' });
  if (ctx.networkDown) return done({ reason: 'network' });

  const payload = { model: modelRequested, state: { task: item.summary }, questions: set.questions };
  let res = null; let text = ''; let truncated = false; let attempts = 0;
  for (;;) {
    attempts++;
    try { ({ res, text, truncated } = await post(ep.url, payload)); }
    catch {
      ctx.networkDown = true; // later tasks would wait out the same timeout; fall back without a request
      return done({ reason: 'network' }, { attempts });
    }
    if ((res.status === 429 || res.status === 529) && attempts <= MAX_RETRIES) { await sleep(retryDelay(res, attempts)); continue; }
    break;
  }
  const requestId = safeId(res.headers.get('x-typesafe-request-id'), REQUEST_ID_RE);
  const http = { attempts, http_status: res.status, request_id: requestId };
  const failed = (reason, extra = {}) => done({ reason, request_id: requestId }, { ...http, ...extra });

  if (res.status === 401) { ctx.notices.add('AUTH'); return failed('auth'); }
  if (res.status === 429) return failed('rate-limit');
  if (res.status === 529) return failed('overloaded');
  if (res.status === 400 && saysUnknownModel(text, truncated)) { ctx.notices.add('RETIRED'); return failed('unknown-model'); }
  if (res.status >= 400 && res.status < 500) return failed('http-4xx', { error_body: errorBody(text, truncated) }); // incl. after a size overflow
  if (res.status >= 500) return failed('server');
  if (res.status !== 200) return failed('bad-response');

  let body = null;
  if (!truncated) { try { body = JSON.parse(text); } catch { /* handled below */ } }
  if (!validAnswers(body, set.questions)) {
    return failed('bad-response', body && typeof body === 'object' ? { model: safeModel(body.model), usage: safeUsage(body.usage) } : {});
  }
  const returned = safeModel(body.model);
  const ev = evaluate(body, set);
  const answers = {};
  for (const [k, a] of Object.entries(body.answers)) {
    if (!set.questions[k]) continue;
    const t = set.questions[k].type;
    // Rebuilt from validated fields only — nothing else the API sent reaches the log.
    answers[k] = t === 'noul' ? { noul: a.noul }
      : t === 'choice' ? { choice: a.choice, confidence: a.confidence }
        : { score: a.score, confidence: a.confidence, probabilities: Object.fromEntries(Object.keys(a.probabilities).map((l) => [l, a.probabilities[l]])) };
  }
  const mismatch = returned !== modelRequested;
  let status; let reason; let warning = null;
  if (mismatch) {
    warning = cap(returned
      ? `returned model ${returned} is not the requested ${modelRequested}`
      : `returned model id is missing, malformed or unrecognized (not shown); requested ${modelRequested}`);
  }
  if (opts.shadow) { status = 'shadow'; reason = 'shadow'; }
  else if (mismatch) { status = 'low-confidence'; reason = 'model-mismatch'; ctx.notices.add('MISMATCH'); ctx.returned = returned; }
  else if (set.policy.mode !== 'live') { status = 'shadow'; reason = 'shadow'; }
  else if (!ev.robust) { status = 'low-confidence'; reason = 'loose-band'; }
  else { status = 'decided'; reason = null; }
  // What the live policy would say (reported by --shadow for calibration).
  const liveStatus = mismatch ? 'low-confidence' : ev.robust ? 'decided' : 'low-confidence';

  const [executor, verifier] = ROLES[ev.band];
  const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r2(v)]));
  const patch = {
    status, reason, request_id: requestId, model: returned,
    total: r2(ev.total), low: r2(ev.low), high: r2(ev.high), band: ev.band, executor, verifier,
    signals: round(ev.signals), confidence: round(ev.confidence), flags: ev.flags,
  };
  if (opts.shadow) patch.live_status = liveStatus;
  if (warning) patch.warning = warning;
  return done(patch, {
    ...http, model: returned, usage: safeUsage(body.usage), warning, answers,
    result: { total: r2(ev.total), low: r2(ev.low), high: r2(ev.high), band: ev.band, flags: ev.flags },
  });
}

// --- shadow report ---------------------------------------------------------------

const BAND_RANK = { lite: 0, standard: 1, deep: 2 };
const SIGNAL_KEYS = ['steps', 'ambiguity', 'blast_radius', 'retry_cost'];

function shadowReport(items, runs) {
  // runs: array (per item) of arrays of results (one per repeat)
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  let n = 0; let agree = 0; let down = 0; let up = 0; let decided = 0; let judged = 0;
  const dTotal = []; const dSig = Object.fromEntries(SIGNAL_KEYS.map((k) => [k, []]));
  let jitterT = null; let jitterC = null;
  const anchors = [];
  items.forEach((item, i) => {
    const ok = runs[i].filter((r) => r.total !== null);
    if (ok.length >= 2) {
      const ts = ok.map((r) => r.total);
      jitterT = Math.max(jitterT || 0, Math.max(...ts) - Math.min(...ts));
      for (const k of SIGNAL_KEYS) {
        const cs = ok.map((r) => r.confidence[k]);
        jitterC = Math.max(jitterC || 0, Math.max(...cs) - Math.min(...cs));
      }
    }
    if (!ok.length) return;
    const total = mean(ok.map((r) => r.total));
    const band = bandOf(total);
    if (item.id.startsWith('A-')) { anchors.push({ id: item.id, total: r2(total), band }); return; }
    ok.forEach((r) => { judged++; if (r.live_status === 'decided') decided++; });
    const ref = item.expected ? { total: item.expected.score, signals: item.expected.signals }
      : item.baseline && typeof item.baseline.total === 'number' ? { total: item.baseline.total, signals: item.baseline.signals } : null;
    if (!ref) return;
    n++;
    const refBand = bandOf(ref.total);
    if (band === refBand) agree++;
    else if (BAND_RANK[band] < BAND_RANK[refBand]) down++;
    else up++;
    dTotal.push(Math.abs(total - ref.total));
    if (Array.isArray(ref.signals)) {
      SIGNAL_KEYS.forEach((k, j) => {
        if (typeof ref.signals[j] === 'number') dSig[k].push(Math.abs(mean(ok.map((r) => r.signals[k])) - ref.signals[j]));
      });
    }
  });
  const repeats = Math.max(0, ...runs.map((r) => r.length));
  return {
    n,
    band_agreement: `${agree}/${n}`,
    downgrades: down,
    upgrades: up,
    mean_abs_delta_total: r2(mean(dTotal)),
    mean_abs_delta_signals: Object.fromEntries(SIGNAL_KEYS.map((k) => [k, r2(mean(dSig[k]))])),
    decided_share: judged ? r2(decided / judged) : null,
    max_jitter_total: repeats >= 2 ? r2(jitterT) : null,
    max_jitter_confidence: repeats >= 2 ? r2(jitterC) : null,
    anchors,
  };
}

// --- main ----------------------------------------------------------------------------

function emit(obj) {
  // No process.exit(): on Windows it can abort (libuv assertion) while fetch handles are closing.
  process.stdout.write(scrub(JSON.stringify(obj)) + '\n');
  process.exitCode = 0;
}

function appendLog(lines) {
  if (!KEY || !lines.length) return;
  const docs = path.join(process.cwd(), 'docs');
  try { if (!fs.statSync(docs).isDirectory()) return; } catch { return; }
  try { fs.appendFileSync(path.join(process.cwd(), LOG_REL), lines.map((l) => scrub(JSON.stringify(l))).join('\n') + '\n'); }
  catch (e) { process.stderr.write(scrub(`decide.js: could not append ${LOG_REL}: ${e.message}`) + '\n'); }
}

async function main() {
  let opts; let set; let items;
  try {
    opts = parseArgs(process.argv.slice(2));
    if (opts.status) {
      return emit({ enabled: Boolean(KEY), model: MODEL, sets: listSets(), notice: KEY ? null : REMINDER });
    }
    set = loadSet(opts.set);
    items = readTasks(opts, opts.set);
  } catch (e) {
    if (e instanceof UsageError) {
      process.stderr.write(`${cap(scrub(`decide.js: ${e.message}`))}\nusage: node decide.js --status | node decide.js <set> [--in <file>] [--shadow [--model <id>] [--repeat <n>] [--replay <log.jsonl>]]\n`);
      process.exitCode = 2;
      return;
    }
    throw e;
  }

  const out = { set: set.set, model: MODEL, notice: null, results: [] };
  if (!KEY) {
    // OQ-2: no key → no request, no log line, no file; the reminder is the record.
    out.notice = REMINDER;
    out.results = items.map((item) => ({
      id: item.id, status: 'fallback', reason: 'no-key', request_id: null, model: null, total: null, low: null, high: null,
      band: null, executor: null, verifier: null, signals: null, confidence: null, flags: null,
    }));
    return emit(out);
  }

  const ctx = { set, opts, ep: endpoint(), notices: new Set(), returned: null, networkDown: false };
  const repeat = opts.shadow ? opts.repeat || 1 : 1;
  const runs = items.map(() => []);
  for (let rep = 0; rep < repeat; rep++) {
    for (let i = 0; i < items.length; i++) {
      const { result, log } = await runTask(items[i], ctx);
      if (repeat > 1) result.run = rep + 1;
      runs[i].push(result);
      out.results.push(result);
      appendLog([log]); // per request, so an interrupted run keeps what it sent
    }
  }
  if (ctx.notices.has('AUTH')) out.notice = AUTH;
  else if (ctx.notices.has('RETIRED')) out.notice = retiredNotice();
  else if (ctx.notices.has('MISMATCH')) out.notice = mismatchNotice(ctx.returned);
  out.notice = cap(out.notice);
  if (opts.shadow) {
    out.shadow_report = shadowReport(items, runs);
    if (opts.replay !== null) out.shadow_report.replay_skipped = items.skipped || 0; // lines with a malformed task id
  }
  return emit(out);
}

if (require.main === module) {
  main().catch((e) => {
    // Runtime failure: never block the caller — one JSON line, exit 0, the session scores as before.
    process.stdout.write(scrub(JSON.stringify({ set: null, model: MODEL, notice: null, results: [], error: cap(scrub(String((e && e.message) || e)), 200) })) + '\n');
    process.exitCode = 0;
  });
} else {
  module.exports = { guard }; // decide.test.js runs the guard tables in-process
}
