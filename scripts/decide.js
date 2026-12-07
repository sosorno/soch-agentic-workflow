#!/usr/bin/env node
/**
 * decide.js — the D-019 decision layer: typed, logged first-pass judgments from
 * TypeSafe's Jev System One model, over question sets in ../decisions/<set>.json.
 *
 *   node decide.js --status
 *   node decide.js --review [--log <file>]...
 *   node decide.js <set> [--in <file>] [--shadow [--model <id>] [--repeat <n>] [--replay <log.jsonl>]]
 *   node decide.js <set> --outcome [--in <file>]
 *   node decide.js <set> --pending
 *   node decide.js <set> --public [--in <file>]
 *
 * --public (D-027) is for the steward workflow only (refused unless GITHUB_ACTIONS is "true"), on a set with policy.public (curate-score):
 * it scores issue text that is already public but untrusted. The summary is normalized and capped
 * (publicText), the redaction guard is skipped (only `empty` stays), `ref` is optional, and nothing
 * is ever logged; stdout never carries the text.
 *
 * Input (stdin or --in): {"tasks":[{"id":"T1","summary":"..."}]}. Output: exactly ONE JSON
 * line on stdout. Exit 0 on every runtime path; exit 2 only on usage errors (stderr).
 * Per-set evaluation (D-021): policy.evaluate band (default; task-routing) | nouls | choice | each.
 * nouls/choice items may carry `floor` (required by raise_only sets, ∈ policy.order), logged and
 * never sent. Raise-only: `action` is never below `floor`.
 * `each` (D-022) judges every question on its own: a `firm` map (null where Jev was unsure), the
 * Nouls off their `clear_when` side as `flags`, and the Score `total`; no composite verdict.
 * Items of sets with `policy.ref` carry `ref`: the non-Jev answer to those questions (the ledger's
 * declared type, the session's own rubric or pick), logged next to Jev's and never sent.
 * D-027: a set with `policy.proceed` takes `options` (logged, never sent) and adds `pick`, `margin`,
 * `probabilities`, `action` and `ask` (proceedOf, autonomy). --outcome logs answers to known decisions; it never sends.
 * Autonomy is off unless the project's own profile says "autonomy": true (1.0's default, D-027 fourth amendment), and
 * every .soch from the cwd, PWD, its real path or a link target up can turn it off (autonomy; `autonomy_off` names the
 * source, --status reports it); the log lives in logRoot; a proceed set asks (no-log) unless its line was appended.
 * --pending lists decisions taken without asking that have no outcome yet, with their guard-checked summary (read-only).
 * Every log line carries `origin`: `calibration` (--shadow, or an input item with `expected`),
 * `consult` (a real consult, including one under policy.mode shadow) or `outcome`.
 * --review is read-only: it never sends, never needs the key and never writes. It classifies the
 * log's lines (by `origin`; legacy lines without it by `mode`, and a legacy live line is real only
 * for task-routing, the one set that predates `origin`), keeps real lines of the pinned model, and
 * applies each set's pre-registered top-level `review` criteria. It prints numbers only. `excluded`
 * counts calibration, other_model, unknown_set, malformed, duplicate (a repeated (set, request_id):
 * a consult counts once, the LAST outcome wins) and unmatched (an outcome with no counted line) lines.
 * The log is trusted input; override_rate is a lower bound (an unanswered decision counts as kept).
 * --replay rebuilds each item's `baseline` from validated result fields only (numbers and strings
 * the set enumerates); a replayed result that fails validation gives baseline null.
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
const os = require('os');
const path = require('path');

const MODEL = 'jev-1.13.0';
const DEFAULT_ENDPOINT = 'https://api.typesafe.ai/v1/systemone';
const TIMEOUT_MS = 15000;
const MAX_RETRIES = 2;
const RETRY_AFTER_CAP_MS = 5000;
const EPS = 1e-9;
const SET_DIR = path.join(__dirname, '..', 'decisions');
const LOG_REL = path.join('docs', 'decision-log.jsonl');
const USER_OFF = 'soch-autonomy-off'; // AW2: the user-level off switch, a file in the Claude config directory
const PROFILE_KEYS = ['language', 'agents', 'routing', 'autonomy']; // what bin/install.js accepts
const WORD_RE = /^[a-z0-9|](?:[a-z0-9 |-]{0,30}[a-z0-9-])?\*?$/; // a guardrail_words entry
const SCOPES = ['local', 'shared', 'ask']; // what an Affects value of policy.affects can mean

const REMINDER = 'Jev decision layer off: TYPESAFE_API_KEY is not set, so the session scored tasks as before (D-019). / Capa de decisión Jev apagada: TYPESAFE_API_KEY no está definida, así que la sesión puntuó las tareas como siempre (D-019).';
const OUTCOME_NOKEY = 'Jev decision layer off: TYPESAFE_API_KEY is not set, so these outcomes were NOT logged; set the key and run --outcome again. / Capa de decisión Jev apagada: TYPESAFE_API_KEY no está definida, así que estos resultados NO se registraron; define la clave y vuelve a correr --outcome.';
const AUTH = 'Jev decision layer: TYPESAFE_API_KEY was rejected (HTTP 401), so the session decided as before (D-019). / Capa de decisión Jev: TYPESAFE_API_KEY fue rechazada (HTTP 401), así que la sesión decidió como siempre (D-019).';
const retiredNotice = () => `Jev decision layer: the pinned model ${MODEL} was refused as unknown (retired?), so the session decided as before; upgrade per D-019. / Capa de decisión Jev: el modelo fijado ${MODEL} fue rechazado como desconocido (¿retirado?), así que la sesión decidió como siempre; actualizar según D-019.`;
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
  ['file-name', /\b[\w-]+\.(?:js|mjs|cjs|ts|tsx|jsx|vue|py|rb|go|rs|java|kt|gradle|cs|php|sh|ps1|sql|prisma|tf|md|txt|json|ya?ml|xml|toml|ini|cfg|conf|html|s?css|csv|xlsx?|docx?|pdf|env\w*|pem|key|crt)\b|(?:^|[^\w.])\.env\w*\b|\b(?:Docker|Make)file\b/i, true],
  ['hostname', new RegExp(`\\b[\\w-]+\\.(?:${HOST_TLDS})\\b`, 'i'), true],
  ['token', /[A-Za-z0-9_-]{32,}|AKIA[0-9A-Z]{16}|(?<![\w-])eyJ[\w-]*\./],
  ['digits', /\d(?:[ ._-]?\d){7,}/],
];
const KEY = String(process.env.TYPESAFE_API_KEY || '').trim();

const USAGE = 'usage: node decide.js --status | node decide.js --review [--log <file>]... | node decide.js <set> [--in <file>] [--shadow [--model <id>] [--repeat <n>] [--replay <log.jsonl>]] | node decide.js <set> --outcome [--in <file>] | node decide.js <set> --pending | node decide.js <set> --public [--in <file>]';

class UsageError extends Error {}

// --- helpers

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

/** Own-property access only. Every lookup whose key or object comes from the API, a log line, a
 *  fixture, --in or --replay goes through these, so inherited names (toString, constructor,
 *  valueOf, __proto__...) never resolve through Object.prototype. */
const own = (o, k) => o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const ownGet = (o, k) => (own(o, k) ? o[k] : undefined);
const isMap = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const keysOf = (o) => Object.keys(isMap(o) ? o : {}).sort().join();

/** An API id-like string: accepted only if it matches `re` and shares nothing key-shaped. */
const safeId = (v, re) => (typeof v === 'string' && re.test(v) && !sharesKey(v) ? v : null);
const safeModel = (m) => safeId(m, MODEL_RE);

function parsedBody(text, truncated) {
  if (truncated) return null;
  let b = null;
  try { b = JSON.parse(text); } catch { /* not JSON */ }
  return b && typeof b === 'object' && !Array.isArray(b) ? b : null;
}

/** 4xx body → {error_type, len, truncated, sha256}, JSON or not. No API free text is ever logged:
 *  every scrub of it was beatable by one more transform (encodings, dots, fullwidth, joins). */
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

function guard(summary, max = 600) {
  if (summary.trim() === '') return 'empty';
  // This cap MUST stay before the GUARD regexes: the email, file-name and hostname rules are
  // quadratic on adversarial input and are reachable safely only because of this bound (900 at most: B2).
  if (summary.length > max) return 'too-long';
  const lenient = summary.replace(TECH_NAMES, ' '); // "Node.js script" is not a file name
  for (const [rule, re, allowTech] of GUARD) if (re.test(allowTech ? lenient : summary)) return rule;
  return null;
}

/** EP3 (D-027): --public text — NFKC; control, format, surrogate, private-use, unassigned and
 *  line/paragraph separators become spaces; whitespace collapsed and trimmed; first 4,000 code points. */
const PUBLIC_MAX = 4000;
const publicText = (s) => Array.from(String(s).normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu, ' ')
  .replace(/\s+/g, ' ').trim()).slice(0, PUBLIC_MAX).join('');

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
  // Never echo the parser's message: it quotes the file's text (same as --in).
  catch { throw new UsageError(`set ${name} is not readable, valid JSON`); }
  if (!set || typeof set.questions !== 'object' || typeof set.policy !== 'object') throw new UsageError(`set ${name} lacks questions/policy`);
  checkSchema(set, name);
  return set;
}

/** E1: `state_key` and the per-set evaluator. Absent `policy.evaluate` = band (task-routing, unchanged). */
const kindOf = (set) => set.policy.evaluate || 'band';
const stateKey = (set) => set.state_key || 'task';

function checkSchema(set, name) {
  const p = set.policy;
  const bad = (why) => { throw new UsageError(`set ${name}: ${why}`); };
  if (set.state_key !== undefined && !(typeof set.state_key === 'string' && /^[a-z_]{1,32}$/.test(set.state_key))) bad('state_key must match ^[a-z_]{1,32}$');
  if (p.evaluate !== undefined && !['band', 'nouls', 'choice', 'each'].includes(p.evaluate)) bad('policy.evaluate must be band, nouls, choice or each');
  if (p.outcomes !== undefined) bad('policy.outcomes is retired (D-027): user answers are logged with --outcome');
  const kind = kindOf(set);
  if (p.public !== undefined && (typeof p.public !== 'boolean' || kind !== 'each')) bad('policy.public must be a boolean, on an each set only (D-027)');
  if (kind === 'each') checkEach(set, bad);
  else if (p.proceed !== undefined) bad('policy.proceed is allowed only on an each set');
  else if (kind !== 'band') checkVerdictSet(set, bad);
  // W1, B3 (D-027): the backstop's three lists, the Affects vocabulary and the summary cap, all with policy.proceed only
  const gw = p.guardrail_words; const list = (l) => Array.isArray(l) && l.length && new Set(l).size === l.length && l.every((w) => typeof w === 'string' && WORD_RE.test(w));
  if (p.proceed !== undefined ? !(keysOf(gw) === 'always,destructive,objects' && Object.values(gw).every(list)) : gw !== undefined) {
    bad('policy.guardrail_words must be {always, destructive, objects}: non-empty lists of distinct lowercase words or stems (stem*), with policy.proceed only');
  }
  const af = p.affects; const scopes = isMap(af) ? Object.values(af) : [];
  if (p.proceed !== undefined ? !(scopes.includes('local') && scopes.includes('ask') && scopes.every((v) => SCOPES.includes(v)) && Object.keys(af).every((k) => /^[a-z][a-z ]{2,40}$/.test(k))) : af !== undefined) {
    bad('policy.affects must map lowercase scope phrases to local, shared or ask, with policy.proceed only');
  }
  if (p.max_summary !== undefined && !(p.proceed && Number.isInteger(p.max_summary) && p.max_summary >= 600 && p.max_summary <= 900)) bad('policy.max_summary must be an integer from 600 to 900, with policy.proceed only');
  if (set.review !== undefined) checkReview(set, bad);
}

/** E3.1 — an `each` set: score/choice/noul questions judged one by one; no order or raise_only. */
function checkEach(set, bad) {
  const p = set.policy;
  const qs = Object.entries(set.questions);
  if (!qs.length || !qs.every(([, q]) => q && ['score', 'choice', 'noul'].includes(q.type))) bad('an each set holds score, choice or noul questions');
  for (const [id, q] of qs) {
    if (q.type === 'score' && !(Array.isArray(q.criteria) && q.criteria.length >= 2)) bad(`score '${id}' needs >= 2 criteria`);
    if (q.type === 'choice' && !(q.criteria && typeof q.criteria === 'object' && !Array.isArray(q.criteria) && Object.keys(q.criteria).length >= 2)) bad(`choice '${id}' needs >= 2 criteria keys`);
  }
  if (typeof p.min_confidence !== 'number' || typeof p.confidence_margin !== 'number') bad('policy.min_confidence and confidence_margin must be numbers');
  for (const k of ['order', 'raise_only']) if (p[k] !== undefined) bad(`policy.${k} is not allowed on an each set`);
  const noulIds = qs.filter(([, q]) => q.type === 'noul').map(([id]) => id);
  if (noulIds.length) {
    if (typeof p.noul_threshold !== 'number') bad('policy.noul_threshold must be a number');
    const cw = p.clear_when;
    if (!cw || typeof cw !== 'object' || Array.isArray(cw) || Object.keys(cw).sort().join() !== noulIds.slice().sort().join()
      || !Object.values(cw).every((v) => typeof v === 'boolean')) bad('policy.clear_when must map every noul id to true|false');
  } else if (p.clear_when !== undefined) bad('policy.clear_when is allowed only when the set has noul questions');
  if (p.ref !== undefined && !(Array.isArray(p.ref) && p.ref.length && p.ref.every((q) => typeof q === 'string' && own(set.questions, q))
    && new Set(p.ref).size === p.ref.length)) bad('policy.ref must be a non-empty array of distinct question ids');
  const pr = p.proceed; // ED2 (D-027)
  if (pr !== undefined) {
    const Q = ownGet(set.questions, ownGet(pr, 'choice')); const L = Array.isArray(ownGet(pr, 'labels')) ? pr.labels : [];
    const keys = isMap(Q) && Q.type === 'choice' ? Object.keys(Q.criteria) : [];
    if (keysOf(pr) !== 'choice,labels,min_margin,sum_tolerance' || !(p.ref || []).includes(pr.choice) || L.length > 9 || L.length !== keys.length - 1
      || JSON.stringify(L) !== JSON.stringify(keys.filter((k) => L.includes(k))) || typeof pr.min_margin !== 'number'
      || !(pr.min_margin > 0 && pr.min_margin <= 1) || typeof pr.sum_tolerance !== 'number' || !(pr.sum_tolerance >= 0 && pr.sum_tolerance <= 0.1)) {
      bad('policy.proceed must be {choice, labels, min_margin, sum_tolerance} as D-027 defines');
    }
  }
}

/** E3.11 vocabulary: the metrics --review computes for this set (and that `review` may name). */
function reviewVocab(set) {
  const p = set.policy; const kind = kindOf(set);
  const v = ['lines', 'answered', 'mismatches', 'fallback_share', 'decided_share'];
  if ((kind === 'nouls' || kind === 'choice') && p.raise_only === true) v.push('agreement', 'raise_share');
  if (kind === 'each' && Array.isArray(p.ref)) v.push('agreement', 'score_agreement', 'noul_agreement');
  if (kind === 'each' && p.proceed) v.push('pairs', 'proceed_share', 'override_rate');
  return [...new Set(v)];
}

/** E3.2 — top-level `review` (any kind): {basis, min, conditions: [[metric, op, value], ...]}. */
function checkReview(set, bad) {
  const r = set.review;
  const vocab = reviewVocab(set);
  if (!r || typeof r !== 'object' || Array.isArray(r)) bad('review must be an object');
  if (!['lines', 'answered', 'pairs'].includes(r.basis) || !vocab.includes(r.basis)) bad('review.basis must be lines, answered or pairs, and a metric of this set');
  if (!Number.isInteger(r.min) || r.min < 1) bad('review.min must be an integer >= 1');
  if (!Array.isArray(r.conditions)) bad('review.conditions must be an array');
  r.conditions.forEach((c, i) => {
    if (!Array.isArray(c) || c.length !== 3 || !vocab.includes(c[0]) || !['>=', '<=', '=='].includes(c[1])
      || typeof c[2] !== 'number' || !Number.isFinite(c[2])) bad(`review.conditions[${i}] must be [<metric of this set>, ">=" | "<=" | "==", <finite number>]`);
  });
}

/** The D-021 nouls/choice policy shape. */
function checkVerdictSet(set, bad) {
  const p = set.policy;
  const kind = kindOf(set);
  const qs = Object.entries(set.questions);
  if (!Array.isArray(p.order) || p.order.length < 2 || !p.order.every((v) => typeof v === 'string' && v) || new Set(p.order).size !== p.order.length) bad('policy.order must list >= 2 distinct verdict names');
  if (typeof p.raise_only !== 'boolean') bad('policy.raise_only must be boolean');
  if (typeof p.min_confidence !== 'number' || typeof p.confidence_margin !== 'number') bad('policy.min_confidence and confidence_margin must be numbers');
  if (kind === 'nouls') {
    if (typeof p.noul_threshold !== 'number') bad('policy.noul_threshold must be a number');
    if (!qs.length || !qs.every(([, q]) => q && q.type === 'noul')) bad('a nouls set holds noul questions only');
    const cw = p.clear_when;
    if (!cw || typeof cw !== 'object' || Object.keys(cw).sort().join() !== qs.map(([id]) => id).sort().join()
      || !Object.values(cw).every((v) => typeof v === 'boolean')) bad('policy.clear_when must map every noul id to true|false');
  } else {
    if (qs.length !== 1 || !qs[0][1] || qs[0][1].type !== 'choice') bad('a choice set holds exactly one choice question');
    const keys = Object.keys(qs[0][1].criteria || {});
    if (keys.slice().sort().join() !== p.order.slice().sort().join()) bad('the choice criteria keys must equal policy.order');
  }
}

function parseArgs(argv) {
  const o = { status: false, review: false, logs: [], set: null, in: null, shadow: false, model: null, repeat: null, replay: null };
  if (argv.length === 1 && argv[0] === '--status') { o.status = true; return o; }
  const need = (i, flag) => {
    if (i >= argv.length || argv[i].startsWith('--')) throw new UsageError(`${flag} needs a value`);
    return argv[i];
  };
  if (argv[0] === '--review') {
    // E3.11: --review first; the only other flag is --log <file>, which may repeat.
    o.review = true;
    for (let i = 1; i < argv.length; i++) {
      if (argv[i] === '--log') o.logs.push(need(++i, '--log'));
      else throw new UsageError(`--review takes only --log <file>: ${argv[i]}`);
    }
    return o;
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--status') throw new UsageError('--status takes no other arguments');
    if (a === '--review') throw new UsageError('--review must come first and takes only --log <file>');
    else if (a === '--in') o.in = need(++i, a);
    else if (a === '--shadow') o.shadow = true;
    else if (a === '--model') o.model = need(++i, a);
    else if (a === '--repeat') o.repeat = need(++i, a);
    else if (a === '--replay') o.replay = need(++i, a);
    else if (a === '--outcome') o.outcome = true;
    else if (a === '--pending') o.pending = true;
    else if (a === '--public') o.public = true;
    else if (a.startsWith('--')) throw new UsageError(`unknown flag: ${a}`);
    else if (o.set === null) o.set = a;
    else throw new UsageError(`unexpected argument: ${a}`);
  }
  if (!o.set) throw new UsageError('missing <set>');
  if (o.public && (o.outcome || o.shadow || o.model !== null || o.repeat !== null || o.replay !== null)) throw new UsageError('--public takes only <set> and --in <file>');
  if (o.outcome && o.shadow) throw new UsageError('--outcome takes only --in <file>');
  if (o.pending && argv.length !== 2) throw new UsageError('--pending takes only <set>');
  if (!o.shadow && (o.model !== null || o.repeat !== null || o.replay !== null)) throw new UsageError('--model, --repeat and --replay are valid only with --shadow');
  if (o.model !== null && !/^[A-Za-z0-9][\w.-]{0,63}$/.test(o.model)) throw new UsageError(`bad --model: ${o.model}`);
  if (o.repeat !== null) {
    if (!/^\d+$/.test(o.repeat) || +o.repeat < 1 || +o.repeat > 10) throw new UsageError('--repeat must be an integer 1..10');
    o.repeat = +o.repeat;
  }
  if (o.replay !== null && o.in !== null) throw new UsageError('use --in or --replay, not both');
  return o;
}

/** E2: `floor` (raise_only sets, required, ∈ order), logged, never sent. Returns an error or null. */
function itemFieldsError(t, set, pub) {
  const p = set.policy; const kind = kindOf(set);
  if (pub && (own(t, 'options') || own(t, 'expected'))) return 'options and expected are not allowed with --public';
  const raiseOnly = kind !== 'band' && p.raise_only === true;
  if (raiseOnly) {
    if (typeof t.floor !== 'string' || !p.order.includes(t.floor)) return `needs a floor, one of ${p.order.join('|')}`;
  } else if (t.floor !== undefined) return 'floor is allowed only for raise_only sets';
  if (own(t, 'actual')) return 'actual is retired (D-027): log answers with --outcome';
  return (pub && t.ref === undefined ? null : refError(t, set)) || optionsError(t, set); // EP3: ref optional
}

/** ED3 (D-027): `options` and the ref pick of a proceed set. */
function optionsError(t, set) {
  const pr = set.policy.proceed; const n = ownGet(t, 'options');
  if (!pr) return n !== undefined ? 'options is allowed only for sets with policy.proceed' : null;
  if (!Number.isInteger(n) || n < 2 || n > pr.labels.length) return `needs options, an integer 2..${pr.labels.length}`;
  return pr.labels.slice(0, n).includes(ownGet(ownGet(t, 'ref'), pr.choice)) ? null : `ref.${pr.choice} must be one of the first ${n} labels`;
}

/** E3.3: `ref` is required on sets with policy.ref (keys exactly policy.ref) and rejected elsewhere.
 *  Score → integer 0..levels-1, Choice → a criteria key, Noul → boolean. Never sent; logged only. */
function refError(t, set) {
  const ids = kindOf(set) === 'each' && Array.isArray(set.policy.ref) ? set.policy.ref : null;
  if (!ids) return t.ref !== undefined ? 'ref is allowed only for sets with policy.ref' : null;
  const r = t.ref;
  if (!r || typeof r !== 'object' || Array.isArray(r) || Object.keys(r).sort().join() !== ids.slice().sort().join()) {
    return `needs a ref object with exactly the keys ${ids.join('|')}`;
  }
  for (const q of ids) {
    const Q = set.questions[q]; const v = r[q];
    if (Q.type === 'score') {
      const top = Q.criteria.length - 1;
      if (!Number.isInteger(v) || v < 0 || v > top) return `ref.${q} must be an integer 0..${top}`;
    } else if (Q.type === 'choice') {
      if (typeof v !== 'string' || !Object.keys(Q.criteria).includes(v)) return `ref.${q} must be one of ${Object.keys(Q.criteria).join('|')}`;
    } else if (typeof v !== 'boolean') return `ref.${q} must be true or false`;
  }
  return null;
}

/** The logged copy of a valid ref, in policy.ref order. */
const refCopy = (r, set) => Object.fromEntries(set.policy.ref.map((q) => [q, r[q]]));

/** A replayed line's baseline, from resultOk-validated fields only (numbers, strings the set
 *  enumerates), else null: band → {total, low, high, band, flags[, signals]}; nouls/choice → {verdict}; each → {firm}. */
function replayBaseline(L, set) {
  const r = ownGet(L, 'result');
  if (!resultOk(r, set)) return null;
  const kind = kindOf(set); const qs = set.questions; const qids = Object.keys(qs);
  const setIds = (f) => (Array.isArray(f) ? f.map((q) => qids.find((x) => x === q)) : null); // the set's own strings
  if (kind === 'each') return { firm: Object.fromEntries(qids.map((q) => [q, r.firm[q]])) };
  if (kind !== 'band') return { verdict: none(r.verdict) ? null : set.policy.order.find((x) => x === r.verdict) };
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const b = { total: r.total, low: num(r.low), high: num(r.high), band: bandOf(r.total), flags: setIds(r.flags) };
  const A = ownGet(L, 'answers');
  if (isMap(A)) {
    b.signals = SIGNAL_KEYS.map((k) => {
      const a = ownGet(A, k); const Q = ownGet(qs, k);
      const top = Q && Array.isArray(Q.criteria) ? Q.criteria.length - 1 : 2;
      return isMap(a) && inRange(a.score, 0, top) ? a.score : null;
    });
  }
  return b;
}

/** Returns the task items; for --replay, `items.skipped` counts lines dropped for a malformed task id
 *  (and, for raise_only sets, lines without a valid floor — E9). */
function readTasks(o, set) {
  const setName = set.set;
  const kind = kindOf(set);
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
      if (kind === 'each') {
        // E3.10: baseline = the logged would-be firm map; the item carries the logged ref.
        const it = { id: L.task, summary: L.summary };
        if (L.ref !== undefined && L.ref !== null) it.ref = L.ref;
        if (!none(ownGet(L, 'options'))) it.options = L.options;
        if (itemFieldsError(it, set)) { items.skipped++; return; }
        if (it.ref !== undefined) it.ref = refCopy(it.ref, set);
        it.baseline = replayBaseline(L, set);
        items.push(it);
        return;
      }
      if (kind !== 'band') {
        const it = { id: L.task, summary: L.summary };
        if (L.floor !== undefined && L.floor !== null) it.floor = L.floor;
        if (itemFieldsError(it, set)) { items.skipped++; return; }
        it.baseline = replayBaseline(L, set);
        items.push(it);
        return;
      }
      items.push({ id: L.task, summary: L.summary, baseline: replayBaseline(L, set) });
    });
    return items;
  }
  const data = readInput(o);
  if (!data || !Array.isArray(data.tasks)) throw new UsageError('input needs {"tasks":[...]}');
  return data.tasks.map((t, i) => {
    if (!t || typeof t.id !== 'string' || !ID_RE.test(t.id) || typeof t.summary !== 'string') throw new UsageError(`tasks[${i}] needs an id matching [A-Za-z0-9_.-]{1,64} and a string summary`);
    const why = itemFieldsError(t, set, o.public);
    if (why) throw new UsageError(`tasks[${i}] ${why}`);
    const item = { id: t.id, summary: o.public ? publicText(t.summary) : t.summary };
    if (t.floor !== undefined) item.floor = t.floor;
    if (t.ref !== undefined) item.ref = refCopy(t.ref, set);
    if (own(t, 'options')) item.options = t.options;
    if (t.expected && typeof t.expected === 'object') item.expected = t.expected;
    if (t.expected !== undefined) item.fixture = true; // E3.8: a fixture item logs origin calibration
    return item;
  });
}

/** --in or stdin as JSON. Never echo the parser's message: it quotes the input. */
function readInput(o) {
  let text;
  try { text = o.in !== null ? fs.readFileSync(o.in, 'utf8') : fs.readFileSync(0, 'utf8'); }
  catch (e) { throw new UsageError(`cannot read input: ${e.message}`); }
  try { return JSON.parse(text); } catch { throw new UsageError('input is not valid JSON'); }
}

/** ED8 (D-027): 1-50 {request_id, actual: a label | redirect}. */
function readOutcomes(o, set) {
  const pr = set.policy.proceed;
  if (!pr) throw new UsageError('--outcome needs a set with policy.proceed');
  const data = readInput(o); const list = ownGet(data, 'outcomes');
  if (keysOf(data) !== 'outcomes' || !Array.isArray(list) || !list.length || list.length > 50) throw new UsageError('input needs {"outcomes":[...]} (1-50)');
  return list.map((e, i) => {
    if (keysOf(e) !== 'actual,request_id' || typeof e.request_id !== 'string' || !REQUEST_ID_RE.test(e.request_id)
      || !(pr.labels.includes(e.actual) || e.actual === 'redirect')) throw new UsageError(`outcomes[${i}] is invalid`);
    return { request_id: e.request_id, actual: e.actual };
  });
}

/** The directories from `start` (the cwd) up to the filesystem root, nearest first. */
const ancestors = (start = process.cwd()) => {
  const out = [];
  for (let d = path.resolve(start); ; d = path.dirname(d)) { out.push(d); if (path.dirname(d) === d) return out; }
};
const exists = (p) => { try { return Boolean(fs.lstatSync(p, { throwIfNoEntry: false })); } catch { return true; } };
/** B1 (round 3): the cwd with every junction and symbolic link resolved; null when it cannot be resolved. */
let realCwd;
const realOf = () => { if (realCwd === undefined) { try { realCwd = fs.realpathSync.native(process.cwd()); } catch { realCwd = null; } } return realCwd; };

/** R1 (D-027 amendment, round 2), B1: the log's directory — the nearest directory, from the cwd's real path up to the
 *  nearest one holding .git (folder or file; with none, the cwd only), that holds .soch or docs; else null. */
let logDirCache;
function logRoot() {
  if (logDirCache !== undefined) return logDirCache;
  const all = realOf() ? ancestors(realOf()) : []; const top = all.findIndex((d) => exists(path.join(d, '.git')));
  const scope = top < 0 ? all.slice(0, 1) : all.slice(0, top + 1);
  logDirCache = scope.find((d) => exists(path.join(d, '.soch')) || exists(path.join(d, 'docs'))) || null;
  return logDirCache;
}

/** W4 (round 3): where the user's switch file counts; the OS's own home directory ignores HOME/USERPROFILE.
 *  W5 (round 4): `homeUnknown` when the OS has no user record for it (--status says so; nothing turns on). */
let homeUnknown = false;
function offDirs() {
  const d = [process.env.CLAUDE_CONFIG_DIR, path.join(os.homedir(), '.claude')];
  try { d.push(path.join(os.userInfo().homedir, '.claude')); } catch { homeUnknown = true; /* the other two still count */ }
  return d.filter(Boolean);
}

/** B5 (round 4): where a .soch above the cwd can sit — the cwd's ancestors as given and, hop by hop, the ancestors of
 *  the target of every link or junction met on the way (at most MAX_LINKS links, each read once); null when a link
 *  cannot be read or there are more. */
const MAX_LINKS = 32;
/** W1 (round 5): on Linux and macOS process.cwd() has its links resolved already; the shell's PWD keeps the path the user
 *  went through. It is a start too (off only) when it is absolute and resolves to the cwd's real path; else ignored. */
let pwdCache;
function pwdStart() {
  if (pwdCache !== undefined) return pwdCache;
  const p = process.env.PWD; pwdCache = [];
  if (!p || !path.isAbsolute(p) || path.resolve(p) === path.resolve(process.cwd())) return pwdCache;
  try { if (realOf() && fs.realpathSync.native(p) === realOf()) pwdCache = [path.resolve(p)]; } catch { /* does not resolve: ignored */ }
  return pwdCache;
}
function scanStarts() {
  const starts = [process.cwd(), ...pwdStart()]; const seen = new Set();
  for (let i = 0; i < starts.length; i++) {
    for (const d of ancestors(starts[i])) {
      try {
        if (!fs.lstatSync(d).isSymbolicLink()) continue;
        const k = process.platform === 'win32' ? d.toLowerCase() : d;
        if (seen.has(k)) continue;
        seen.add(k);
        if (seen.size > MAX_LINKS) return null;
        const t = fs.readlinkSync(d);
        starts.push(path.resolve(path.isAbsolute(t) ? '' : fs.realpathSync.native(path.dirname(d)), t));
      } catch { return null; }
    }
  }
  return starts;
}

/** ED4, W2, R1, B1, W4, D-027 fourth amendment: {on, source}. Off by SOCH_AUTONOMY not on/true/1 (env), the switch
 *  file (user-file), a real path or link chain that cannot be resolved (realpath), ANY .soch that profileOf rejects
 *  from the cwd up, PWD up (` (PWD)`, pwdStart), its real path up (` (real path)`) or any link target up (` (link target)`) — named by its
 *  directory relative to that start, e.g. ../.. — and, with none of those, unless the project's own profile (in
 *  logRoot) says "autonomy": true (default). Off at any level wins. */
function autonomy() {
  const env = String(process.env.SOCH_AUTONOMY || '').trim().toLowerCase();
  if (env && !['on', 'true', '1'].includes(env)) return { on: false, source: 'env' };
  if (offDirs().some((d) => exists(path.join(d, USER_OFF)))) return { on: false, source: 'user-file' };
  const links = realOf() && scanStarts();
  if (!links) return { on: false, source: 'realpath' };
  const pw = pwdStart().length;
  const starts = [[links[0], ''], ...links.slice(1, 1 + pw).map((s) => [s, ' (PWD)']), [realOf(), ' (real path)'], ...links.slice(1 + pw).map((s) => [s, ' (link target)'])];
  for (const [start, tag] of starts) {
    const i = ancestors(start).findIndex((d) => !profileOn(path.join(d, '.soch')));
    if (i >= 0) return { on: false, source: `${i ? Array(i).fill('..').join('/') : '.'}${tag}` };
  }
  const mine = logRoot() && profileOf(path.join(logRoot(), '.soch'));
  return mine && mine.autonomy === true ? { on: true, source: null } : { on: false, source: 'default' };
}
/** A project that never opted in asks with its own code (Jev's pick still shows); every off switch with autonomy-off. */
const offCode = (a) => (a.source === 'default' ? 'autonomy-not-enabled' : 'autonomy-off');
const OFF_REASONS = ['autonomy-off', 'autonomy-not-enabled'];

/** AW1: an `autonomy` key below the top level (any case, any spacing), at any depth. */
const nestedAutonomy = (v, depth = 0) => isMap(v) || Array.isArray(v) ? Object.entries(v).some(([k, x]) =>
  (depth > 0 && !Array.isArray(v) && k.trim().toLowerCase() === 'autonomy') || nestedAutonomy(x, depth + 1)) : false;

/** One .soch directory → its profile ({} when the directory or its profile.json is absent), or null when it says off
 *  or is ambiguous. AW1: a file named profile* other than exactly profile.json, or `autonomy` below the top level, is off.
 *  W3 (round 5): as for the log, a profile.json that is a symbolic link, a junction or a hard link (link count > 1) is off. */
function profileOf(dir) {
  const f = path.join(dir, 'profile.json');
  try {
    const d = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (!d) return {};
    if (!d.isDirectory()) return null;
    if (fs.readdirSync(dir).some((n) => n.toLowerCase().startsWith('profile') && n !== 'profile.json')) return null;
    const st = fs.lstatSync(f, { throwIfNoEntry: false });
    if (!st) return {};
    if (!st.isFile() || st.nlink > 1 || st.size > 65536) return null;
    const o = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
    const text = fs.readFileSync(f, 'utf8'); // the raw text, BOM included: JSON tokens only
    const dup = [...text.matchAll(/("(?:[^"\\]|\\.)*")\s*(:?)/g)].filter((m) => m[2] && JSON.parse(m[1]) === 'autonomy').length > 1;
    return isMap(o) && Object.keys(o).every((k) => PROFILE_KEYS.includes(k)) && !dup && !nestedAutonomy(o) && (!own(o, 'autonomy') || o.autonomy === true) ? o : null;
  } catch { return null; }
}
const profileOn = (dir) => profileOf(dir) !== null;

// --- policy P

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
  lite: ['soch-executor', 'soch-code-verifier'],
  standard: ['soch-executor', 'soch-code-verifier'],
  deep: ['soch-executor', 'soch-code-verifier'],
};

const inRange = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo - EPS && x <= hi + EPS;

/** Shape AND range check of every answer; anything else is a malformed response (→ fallback). */
function validAnswers(body, questions) {
  if (!isMap(body) || !isMap(own(body, 'answers') ? body.answers : null)) return false;
  for (const [qid, q] of Object.entries(questions)) {
    const a = ownGet(body.answers, qid); // own only: an inherited name never stands in for an answer
    if (!isMap(a)) return false;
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
      // E4: probabilities is an object whose keys ⊆ the criteria keys, each value in [0, 1].
      const p = a.probabilities;
      if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
      for (const k of Object.keys(p)) if (!allowed.includes(k) || !inRange(p[k], 0, 1)) return false;
    }
  }
  return true;
}

/** The validated answers, keyed by the set's own question ids only (call after validAnswers).
 *  Extra answer keys in the response (inherited names, __proto__, anything else) are ignored. */
const pickAnswers = (body, set) => Object.fromEntries(Object.keys(set.questions).map((q) => [q, ownGet(body.answers, q)]));

/** The labels of `labels` present as own keys of `p`, in `labels` order, with their values. The
 *  logged key is always the set's own string (never the API's), and a label sharing a key window
 *  is dropped (D-019 KEY_WINDOW). */
const labelled = (p, labels) => Object.fromEntries(labels.filter((l) => own(p, l) && !sharesKey(l)).map((l) => [l, p[l]]));

/** B1: the logged answers, rebuilt ONLY from the set's own question ids and only from fields
 *  validAnswers checked, in their validated types. No other API text reaches the log. */
function logAnswers(picked, set, kind) {
  const out = {};
  for (const [qid, q] of Object.entries(set.questions)) {
    const a = picked[qid];
    if (q.type === 'noul') out[qid] = { noul: a.noul };
    else if (q.type === 'choice') {
      const allowed = Object.keys(q.criteria);
      const choice = allowed.find((x) => x === a.choice && !sharesKey(x));
      out[qid] = kind === 'band' ? { choice: choice === undefined ? null : choice, confidence: a.confidence }
        : { choice: choice === undefined ? null : choice, confidence: a.confidence, probabilities: labelled(a.probabilities, allowed) };
    } else if (q.type === 'score') {
      const top = (Array.isArray(q.criteria) ? q.criteria.length : 3) - 1;
      out[qid] = { score: a.score, confidence: a.confidence, probabilities: labelled(a.probabilities, Array.from({ length: top + 1 }, (_, i) => String(i))) };
    } else out[qid] = null; // an unknown question type: nothing validated, nothing logged
  }
  return out;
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

/** E3: firm yes iff noul >= cut, firm no iff noul <= 1 - cut, loose otherwise (cut = threshold + margin).
 *  Verdict order[1] on any caution-side Noul, order[0] when every Noul is on the clear side, else null. */
function evaluateNouls(body, set) {
  const p = set.policy;
  const cut = p.noul_threshold + p.confidence_margin;
  const flags = []; let allClear = true;
  for (const qid of Object.keys(set.questions)) {
    const v = body.answers[qid].noul;
    const firm = v + EPS >= cut ? true : v <= 1 - cut + EPS ? false : null;
    if (firm === null) { allClear = false; continue; }
    if (firm === p.clear_when[qid]) continue;
    allClear = false; flags.push(qid);
  }
  const verdict = flags.length ? p.order[1] : allClear ? p.order[0] : null;
  return { verdict, flags, choice: null, confidence: null };
}

/** E4: the answer's choice is the verdict iff its confidence >= min_confidence + margin. */
function evaluateChoice(body, set) {
  const p = set.policy;
  const a = body.answers[Object.keys(set.questions)[0]];
  const verdict = a.confidence + EPS >= p.min_confidence + p.confidence_margin ? a.choice : null;
  return { verdict, flags: null, choice: a.choice, confidence: a.confidence };
}

/** E3.4: every question on its own. Score firm (r2) / Choice firm iff confidence >= min_confidence +
 *  margin; Noul true iff >= noul_threshold + margin, false iff <= 1 - that, else null. `flags` = firm
 *  Nouls opposite `clear_when` (question order); `total` = r2 sum of the Scores when every one is firm. */
function evaluateEach(body, set) {
  const p = set.policy;
  const firmAt = p.min_confidence + p.confidence_margin;
  const cut = p.noul_threshold + p.confidence_margin;
  const firm = {}; const flags = [];
  let hasScore = false; let scoresFirm = true; let total = 0;
  for (const [qid, q] of Object.entries(set.questions)) {
    const a = body.answers[qid];
    if (q.type === 'score') {
      hasScore = true;
      firm[qid] = a.confidence + EPS >= firmAt ? r2(a.score) : null;
      if (firm[qid] === null) scoresFirm = false; else total += firm[qid];
    } else if (q.type === 'choice') {
      firm[qid] = a.confidence + EPS >= firmAt ? a.choice : null;
    } else {
      firm[qid] = a.noul + EPS >= cut ? true : a.noul <= 1 - cut + EPS ? false : null;
      if (firm[qid] !== null && firm[qid] !== p.clear_when[qid]) flags.push(qid);
    }
  }
  const allFirm = Object.values(firm).every((v) => v !== null);
  return { firm, flags, total: hasScore && scoresFirm ? r2(total) : null, allFirm };
}

/** The Nouls of a firm map that sit opposite `clear_when` (for reports built from a would-be map). */
const flagsOfFirm = (firm, set) => Object.keys(set.questions)
  .filter((q) => set.questions[q].type === 'noul' && firm[q] !== null && firm[q] !== undefined && firm[q] !== set.policy.clear_when[q]);

/** E3.6 fallback / no-key shape for each sets. */
const eachBase = (item, set) => ({ id: item.id, status: 'fallback', reason: null, request_id: null, model: null, firm: null, flags: null, total: null,
  ...(set.policy.proceed ? { pick: null, margin: null, probabilities: null, action: 'ask', ask: ['fallback'] } : {}) });

/** B1 (rounds 4, 5): the forms of a word, built here so the lists name base forms only. A verb: -s, -es, -ing, a doubled
 *  last consonant and, from four letters, -ed, -d, a final e dropped before -ing, y → ies/ied, and its IRREGULAR forms (a
 *  stem: those of every verb it starts). A noun: -s, -es, y → ies and its PLURAL. Other forms are not matched. */
const IRREGULAR = { send: 'sent', spend: 'spent', pay: 'paid', buy: 'bought', shut: 'shut', cost: 'cost', put: 'put', make: 'made',
  go: 'went|gone', tell: 'told', sell: 'sold', hold: 'held', write: 'wrote|written', rewrite: 'rewrote|rewritten', overwrite: 'overwrote|overwritten',
  override: 'overrode|overridden', give: 'gave|given', take: 'took|taken', throw: 'threw|thrown', withdraw: 'withdrew|withdrawn', freeze: 'froze|frozen' };
const PLURAL = { money: 'monies' };
/** The last words of phrases that take no plural. */
const FUNCTION_WORDS = ['a', 'an', 'the', 'to', 'on', 'in', 'it', 'as', 'by', 'up', 'out', 'all', 'down', 'back', 'away', 'more'];
const formsOf = (w, verb, noun, stem) => {
  if (!/^[a-z]+$/.test(w)) return w.replace(/\|/g, '\\|\\s*');
  const long = w.length > 3; const alt = [w];
  if (verb) {
    alt.push(`${w}(?:s|es|ing|${w.slice(-1)}ed|${w.slice(-1)}ing${long ? '|ed|d' : ''})`);
    if (long && w.endsWith('e')) alt.push(`${w.slice(0, -1)}ing`);
    if (long && /[^aeiou]y$/.test(w)) alt.push(`${w.slice(0, -1)}(?:ies|ied)`);
    alt.push(...Object.keys(IRREGULAR).filter((v) => (stem ? v.startsWith(w) : v === w)).map((v) => IRREGULAR[v]));
  }
  if (noun) {
    alt.push(`${w}(?:s|es)`);
    if (/[^aeiou]y$/.test(w)) alt.push(`${w.slice(0, -1)}ies`);
    if (own(PLURAL, w)) alt.push(PLURAL[w]);
  }
  return `(?:${alt.join('|')})`;
};

/** W1, AW3, B3, B1 (rounds 4, 5): a guardrail_words list, any case, at a word start: `stem*` any word with that start
 *  (also after un/re/pre unless `objects`), a plain entry the whole word or phrase. The first word of a verb entry takes
 *  the verb forms (formsOf); the last word of an object or of a phrase, and a one-word verb entry, the noun forms (not a
 *  FUNCTION_WORDS one). A space also matches a hyphen; `|` any spacing after it. */
const wordsRe = (list, objects) => new RegExp(list.map((w) => {
  const stem = w.endsWith('*'); const ws = w.replace(/\*$/, '').split(' '); const last = ws.length - 1;
  const s = ws.map((x, i) => formsOf(x, !objects && i === 0, i === last && (objects || !FUNCTION_WORDS.includes(x)), stem && i === last))
    .join('[\\s-]+');
  return `${/^[a-z0-9]/.test(w) ? '(?<![a-z0-9])' : ''}${stem ? `${objects ? '' : '(?:un|re|pre)?'}${s}` : `${s}(?![a-z0-9])`}`;
}).map((x) => `(?:${x})`).join('|'), 'i');

/** B3 (round 3), B2 (round 4), the two-tier backstop over the Fork and every option (`parts` from optionText): an
 *  `always` entry asks; a `destructive` verb asks when any of those segments names one of the `objects`, or when
 *  Affects is not local. Undo and Owner are never read. */
function guardrailWord(set, parts) {
  const g = set.policy.guardrail_words; const segs = [parts.fork, ...parts.options];
  const hit = (list, objects) => { const re = wordsRe(list, objects); return segs.some((t) => re.test(t)); };
  return hit(g.always) || (hit(g.destructive) && (set.policy.affects[parts.affects] !== 'local' || hit(g.objects, true)));
}

/** AW3, W1, B2: the option-pick summary shape — `Fork: … Option A: … [Option B-D: …] Undo: … Affects: … Owner: …`,
 *  each label once, in order, the first at the start, none empty, one Option per listed option, Affects one key of
 *  policy.affects (any case, a final period allowed). B3 (round 4): labels are found in any letter case and spacing,
 *  and each must be exactly the canonical one. → {fork, options, affects}, or null. */
const SHAPE_LABEL = /(?<![a-z])(?:fork|option\s*[a-z]|undo|affects|owner)\s*:/gi;
function optionText(item, set) {
  const want = ['Fork', ...set.policy.proceed.labels.slice(0, item.options).map((l) => `Option ${l}`), 'Undo', 'Affects', 'Owner'];
  const found = [...item.summary.matchAll(SHAPE_LABEL)];
  if (found.length !== want.length || found[0].index !== 0 || found.some((m, i) => m[0] !== `${want[i]}:`)) return null;
  const seg = found.map((m, i) => item.summary.slice(m.index + m[0].length, i + 1 < found.length ? found[i + 1].index : undefined).trim());
  const affects = seg[seg.length - 2].replace(/\.$/, '').toLowerCase();
  return seg.every((x) => /[A-Za-z0-9]/.test(x)) && own(set.policy.affects, affects) ? { fork: seg[0], options: seg.slice(1, 1 + item.options), affects } : null;
}

/** ED5 (D-027), the proceed rule; `codes` = its failing conditions. A missing probability counts 0
 *  in the margin; W3 `probs`: each listed label and `none` in [0, 1], summing to 1 ± sum_tolerance. */
function proceedOf(set, item, ev, picked, mismatch, requestId) {
  const pr = set.policy.proceed;
  if (mismatch) return { out: { pick: null, margin: null, probabilities: null }, live: 'ask', codes: ['mismatch'] };
  const keys = Object.keys(set.questions[pr.choice].criteria); const a = picked[pr.choice];
  const P = (k) => ownGet(a.probabilities, k) || 0;
  const lead = P(a.choice) - Math.max(...keys.filter((k) => k !== a.choice).map(P)); // none too
  const pick = keys.find((k) => k === ev.firm[pr.choice]) ?? null;
  const inWin = pr.labels.slice(0, item.options || 0).includes(pick);
  const need = [...pr.labels.slice(0, item.options || 0), ...keys.filter((k) => !pr.labels.includes(k))];
  // VW-5 (round 2): the listed options and `none` sum to 1, and an unlisted label holds at most sum_tolerance in all
  const sum = (ks) => ks.reduce((s, k) => s + P(k), 0);
  const probs = need.every((k) => inRange(ownGet(a.probabilities, k), 0, 1)) && Math.abs(sum(need) - 1) <= pr.sum_tolerance + EPS
    && sum(keys.filter((k) => !need.includes(k))) <= pr.sum_tolerance + EPS;
  const opts = optionText(item, set);
  const codes = [[!ev.allFirm, 'loose'], [pick !== null && !inWin, 'label'], [!probs, 'probs'], [!(lead + EPS >= pr.min_margin), 'margin'],
    [ev.flags.length, 'flag'], [inWin && pick !== item.ref[pr.choice], 'disagree'], [opts === null, 'shape'],
    [opts !== null && set.policy.affects[opts.affects] === 'ask', 'affects'], [opts !== null && guardrailWord(set, opts), 'guardrail-word'],
    [!requestId, 'request-id']].filter(([c]) => c).map(([, n]) => n);
  const probabilities = Object.fromEntries(Object.entries(labelled(a.probabilities, keys)).map(([k, v]) => [k, r2(v)]));
  return { out: { pick, margin: r2(lead), probabilities }, live: codes.length || pick === null ? 'ask' : 'proceed', codes };
}

/** E6 action: raise_only → the more cautious of floor and a decided verdict, else floor;
 *  otherwise the decided verdict, else null. `decidedVerdict` is null unless status is decided. */
function actionOf(set, decidedVerdict, floor) {
  const p = set.policy;
  if (p.raise_only === true) {
    if (decidedVerdict === null) return floor;
    return p.order.indexOf(decidedVerdict) > p.order.indexOf(floor) ? decidedVerdict : floor;
  }
  return decidedVerdict;
}

/** E6 fallback / no-key shape for nouls and choice sets. */
function verdictBase(item, set) {
  const floor = item.floor !== undefined ? item.floor : null;
  return {
    id: item.id, status: 'fallback', reason: null, request_id: null, model: null,
    verdict: null, action: actionOf(set, null, floor), floor, flags: null, choice: null, confidence: null,
  };
}

// --- HTTP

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

/** One task → {result, log}. Throws only on a set/code fault in evaluation, carrying the logged line (W1). */
async function runTask(item, ctx) {
  const { set, opts, ep } = ctx;
  const modelRequested = opts.shadow && opts.model ? opts.model : MODEL;
  const kind = kindOf(set);
  const base = kind === 'band' ? {
    id: item.id, status: 'fallback', reason: null, request_id: null, model: null,
    total: null, low: null, high: null, band: null, executor: null, verifier: null,
    signals: null, confidence: null, flags: null,
  } : kind === 'each' ? eachBase(item, set) : verdictBase(item, set);
  if (item.expected) base.expected = item.expected;
  if (item.baseline !== undefined) base.baseline = item.baseline;
  const log = {
    ts: new Date().toISOString(), set: set.set, mode: opts.shadow ? 'shadow' : 'live',
    origin: opts.shadow || item.fixture ? 'calibration' : 'consult', task: item.id, // E3.8
    model_requested: modelRequested, model: null, request_id: null, usage: null, http_status: null,
    attempts: 0, status: 'fallback', reason: null, warning: null, summary: item.summary, answers: null,
    result: null, policy: set.policy,
  };
  if (kind === 'each') { // E3.7, ED7: logged, never sent
    log.ref = item.ref !== undefined ? item.ref : null;
    if (set.policy.proceed) log.options = item.options;
  } else if (kind !== 'band') log.floor = item.floor !== undefined ? item.floor : null; // E7: logged, never sent
  const done = (patch, logPatch = {}) => {
    const result = { ...base, ...patch };
    Object.assign(log, { status: result.status, reason: result.reason }, logPatch);
    return { result, log };
  };

  const rule = opts.public ? (item.summary === '' ? 'empty' : null) : guard(item.summary, set.policy.max_summary); // EP4
  if (rule) return done({ reason: 'redaction-guard', rule }, { summary: `[withheld: ${rule}]`, rule });
  if (ep.bad) return done({ reason: 'bad-endpoint' });
  if (ctx.networkDown) return done({ reason: 'network' });

  // T-9: the body is exactly {model, state: {<state_key>: summary}, questions}; nothing else.
  const payload = { model: modelRequested, state: { [stateKey(set)]: item.summary }, questions: set.questions };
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
  // W1 (round 4): under --public (never logged) the result also carries the HTTP status, so the pre-score can tell
  // a refusal of the issue's own text (400, 413, 422) from an account-level one
  const failed = (reason, extra = {}) => done({ reason, request_id: requestId, ...(opts.public ? { http_status: res.status } : {}) }, { ...http, ...extra });

  if (res.status === 401) { ctx.notices.add('AUTH'); return failed('auth'); }
  if (res.status === 429) return failed('rate-limit');
  if (res.status === 529) return failed('overloaded');
  if (res.status === 400 && saysUnknownModel(text, truncated)) { ctx.notices.add('RETIRED'); return failed('unknown-model'); }
  if (res.status >= 400 && res.status < 500) return failed('http-4xx', { error_body: errorBody(text, truncated) }); // incl. after a size overflow
  if (res.status >= 500) return failed('server');
  if (res.status !== 200) return failed('bad-response');

  let body = null; let judging = false;
  try {
    if (!truncated) { try { body = JSON.parse(text); } catch { /* handled below */ } }
    if (!validAnswers(body, set.questions)) return failed('bad-response', bodyMeta(body));
    const picked = pickAnswers(body, set);
    const answers = logAnswers(picked, set, kind);
    judging = true;
    return judge(body, { set, opts, ctx, kind, base, http, done, requestId, modelRequested, picked, answers, item });
  } catch (e) {
    // W1: an answered request is always logged, as bad-response if post-processing broke: the item
    // falls back; a throw inside evaluation (a set/code fault) is then surfaced as the internal-error line.
    const f = failed('bad-response', bodyMeta(body));
    if (!judging) return f;
    const err = e instanceof Error ? e : new Error(String(e));
    err.decideLog = f.log;
    throw err;
  }
}

/** The model and usage of a response body, validated; {} when there is no usable body. Never throws. */
function bodyMeta(b) {
  try { return isMap(b) ? { model: safeModel(ownGet(b, 'model')), usage: safeUsage(ownGet(b, 'usage')) } : {}; }
  catch { return {}; }
}

/** A valid 200 body → {result, log}. Reads the answers only through the set's own question ids. */
function judge(body, c) {
  const { set, opts, ctx, kind, base, http, done, requestId, modelRequested, picked, answers, item } = c;
  const returned = safeModel(ownGet(body, 'model'));
  const usage = safeUsage(ownGet(body, 'usage'));
  const vbody = { answers: picked }; // what the evaluators see: validated answers, own ids only
  const mismatch = returned !== modelRequested;
  let status; let reason; let warning = null;
  if (mismatch) {
    warning = cap(returned
      ? `returned model ${returned} is not the requested ${modelRequested}`
      : `returned model id is missing, malformed or unrecognized (not shown); requested ${modelRequested}`);
  }
  if (kind === 'each') {
    // E3.4 + E3.5 precedence ("verdict null" = not all firm) + E3.6 result + E3.7 log.
    const ev = evaluateEach(vbody, set);
    const pr = set.policy.proceed;
    if (opts.shadow || (pr && item.fixture)) { status = 'shadow'; reason = 'shadow'; } // a calibration item never acts
    else if (mismatch) { status = 'low-confidence'; reason = 'model-mismatch'; ctx.notices.add('MISMATCH'); ctx.returned = returned; }
    else if (set.policy.mode !== 'live') { status = 'shadow'; reason = 'shadow'; }
    else if (pr && !ctx.autonomy.on) { status = 'shadow'; reason = offCode(ctx.autonomy); } // ED5 (D-027)
    else if (!ev.allFirm) { status = 'low-confidence'; reason = 'loose-verdict'; }
    else { status = 'decided'; reason = null; }
    const liveStatus = mismatch || !ev.allFirm ? 'low-confidence' : 'decided';
    const would = mismatch ? { firm: null, flags: null, total: null } : ev; // the would-be values
    const usable = status === 'decided' || reason === 'loose-verdict' || OFF_REASONS.includes(reason);
    const patch = {
      status, reason, request_id: requestId, model: returned,
      firm: usable ? ev.firm : null, flags: usable ? ev.flags : null, total: usable ? ev.total : null,
    };
    if (reason === 'shadow') { patch.shadow_firm = would.firm; patch.live_status = liveStatus; }
    const result = { firm: would.firm, live_status: liveStatus, flags: would.flags, total: would.total };
    if (pr) { // ED5-ED7 (D-027)
      const g = proceedOf(set, item, ev, picked, mismatch, requestId);
      const ask = [...(reason === 'shadow' ? ['shadow'] : []), ...(ctx.autonomy.on ? [] : [offCode(ctx.autonomy)]), ...g.codes];
      const action = status === 'decided' && g.live === 'proceed' && !ask.length ? 'proceed' : 'ask';
      Object.assign(patch, g.out, { action, ask }, ctx.autonomy.on ? {} : { autonomy_off: ctx.autonomy.source }); // W8: the would-be action goes to the log only
      Object.assign(result, { pick: g.out.pick, margin: g.out.margin, action: g.live });
    }
    if (warning) patch.warning = warning;
    return done(patch, { ...http, model: returned, usage, warning, answers, result });
  }
  if (kind !== 'band') {
    // E3/E4 + E5 precedence + E6 result + E7 log.
    const ev = kind === 'nouls' ? evaluateNouls(vbody, set) : evaluateChoice(vbody, set);
    if (opts.shadow) { status = 'shadow'; reason = 'shadow'; }
    else if (mismatch) { status = 'low-confidence'; reason = 'model-mismatch'; ctx.notices.add('MISMATCH'); ctx.returned = returned; }
    else if (set.policy.mode !== 'live') { status = 'shadow'; reason = 'shadow'; }
    else if (ev.verdict === null) { status = 'low-confidence'; reason = 'loose-verdict'; }
    else { status = 'decided'; reason = null; }
    const liveStatus = mismatch || ev.verdict === null ? 'low-confidence' : 'decided';
    const wouldBe = liveStatus === 'decided' ? ev.verdict : null;
    const verdict = status === 'decided' ? ev.verdict : null;
    const action = actionOf(set, verdict, base.floor);
    const patch = {
      status, reason, request_id: requestId, model: returned, verdict, action, floor: base.floor,
      flags: ev.flags, choice: ev.choice, confidence: r2(ev.confidence),
    };
    if (status === 'shadow') { patch.shadow_verdict = wouldBe; patch.live_status = liveStatus; }
    if (warning) patch.warning = warning;
    return done(patch, {
      ...http, model: returned, usage, warning, answers,
      result: { verdict: wouldBe, live_status: liveStatus, action, flags: ev.flags, choice: ev.choice, confidence: ev.confidence },
    });
  }
  const ev = evaluate(vbody, set);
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
    ...http, model: returned, usage, warning, answers,
    result: { total: r2(ev.total), low: r2(ev.low), high: r2(ev.high), band: ev.band, flags: ev.flags },
  });
}

// --- shadow report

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

/** E8 — shadow report for nouls/choice sets. `runs[i]` = results of item i (one per repeat);
 *  `answersRuns[i]` = the validated answers of each of those runs (null on fallback). Anchors
 *  (`A-` ids) are reported separately and excluded from every statistic. */
function verdictReport(items, runs, answersRuns, set) {
  const order = set.policy.order;
  const kind = kindOf(set);
  const qids = Object.keys(set.questions);
  const repeats = Math.max(0, ...runs.map((r) => r.length));
  const spread = (xs) => (xs.length >= 2 ? Math.max(...xs) - Math.min(...xs) : 0);
  let n = 0; let agree = 0; let raises = 0; let lowerings = 0; let undecided = 0;
  let judged = 0; let decided = 0; let vFlips = 0; let cFlips = 0; let jNoul = 0; let jConf = 0;
  const anchors = [];
  items.forEach((item, i) => {
    const rs = runs[i];
    const r1 = rs[0];
    const wouldBe = (r) => (r && r.status !== 'fallback' ? (r.shadow_verdict !== undefined ? r.shadow_verdict : r.verdict) : null);
    if (item.id.startsWith('A-')) {
      anchors.push({ id: item.id, verdict: wouldBe(r1), live_status: r1 && r1.live_status !== undefined ? r1.live_status : null });
      return;
    }
    rs.forEach((r) => { judged++; if (r.live_status === 'decided') decided++; });
    const okIdx = rs.map((r, j) => (r.status !== 'fallback' ? j : -1)).filter((j) => j >= 0);
    if (okIdx.length >= 2) {
      if (new Set(okIdx.map((j) => wouldBe(rs[j]))).size > 1) vFlips++;
      const ans = okIdx.map((j) => answersRuns[i][j]);
      if (kind === 'nouls') for (const q of qids) jNoul = Math.max(jNoul, spread(ans.map((a) => a[q].noul)));
      else {
        const a = ans.map((x) => x[qids[0]]);
        jConf = Math.max(jConf, spread(a.map((x) => x.confidence)));
        if (new Set(a.map((x) => x.choice)).size > 1) cFlips++;
      }
    }
    const ref = item.expected && typeof item.expected.verdict === 'string' ? item.expected.verdict
      : item.baseline && typeof item.baseline.verdict === 'string' ? item.baseline.verdict : null;
    if (!r1 || r1.status === 'fallback' || ref === null || !order.includes(ref)) return;
    n++;
    const v = wouldBe(r1);
    if (v === null) undecided++;
    else if (v === ref) agree++;
    else if (order.indexOf(v) > order.indexOf(ref)) raises++;
    else lowerings++;
  });
  const multi = repeats >= 2;
  return {
    n,
    verdict_agreement: `${agree}/${n}`,
    raises,
    lowerings,
    undecided,
    decided_share: judged ? r2(decided / judged) : null,
    verdict_flips: multi ? vFlips : null,
    max_jitter_noul: multi && kind === 'nouls' ? r2(jNoul) : null,
    max_jitter_confidence: multi && kind === 'choice' ? r2(jConf) : null,
    choice_flips: multi && kind === 'choice' ? cFlips : null,
    anchors,
  };
}

/** E3.9 — shadow report for each sets, against the item's `expected` map (fixtures) or
 *  `baseline.firm` (replay). Anchors (`A-` ids) are reported separately, excluded from statistics. */
function eachReport(items, runs, answersRuns, set) {
  const qs = set.questions; const qids = Object.keys(qs); const cw = set.policy.clear_when || {};
  const has = (type) => qids.some((q) => qs[q].type === type);
  const repeats = Math.max(0, ...runs.map((r) => r.length));
  const spread = (xs) => (xs.length >= 2 ? Math.max(...xs) - Math.min(...xs) : 0);
  const wouldFirm = (r) => (r && r.status !== 'fallback' ? (r.shadow_firm !== undefined ? r.shadow_firm : r.firm) : null);
  let n = 0; let k = 0; let m = 0; let falseFlags = 0; let missed = 0; let undecided = 0;
  let judged = 0; let decided = 0; let jNoul = 0; let jConf = 0; let jScore = 0; let cFlips = 0;
  const anchors = [];
  items.forEach((item, i) => {
    const rs = runs[i];
    const r1 = rs[0];
    if (item.id.startsWith('A-')) {
      const f = wouldFirm(r1);
      anchors.push({ id: item.id, firm: f, flags: f ? flagsOfFirm(f, set) : null, live_status: r1 && r1.live_status !== undefined ? r1.live_status : null });
      return;
    }
    rs.forEach((r) => { judged++; if (r.live_status === 'decided') decided++; });
    const okIdx = rs.map((r, j) => (r.status !== 'fallback' && answersRuns[i][j] ? j : -1)).filter((j) => j >= 0);
    if (okIdx.length >= 2) {
      const ans = okIdx.map((j) => answersRuns[i][j]);
      let flipped = false;
      for (const q of qids) {
        const a = ans.map((x) => x[q]);
        if (qs[q].type === 'noul') jNoul = Math.max(jNoul, spread(a.map((x) => x.noul)));
        else {
          jConf = Math.max(jConf, spread(a.map((x) => x.confidence)));
          if (qs[q].type === 'score') jScore = Math.max(jScore, spread(a.map((x) => x.score)));
          else if (new Set(a.map((x) => x.choice)).size > 1) flipped = true;
        }
      }
      if (flipped) cFlips++;
    }
    const ref = item.expected && typeof item.expected === 'object' ? item.expected
      : item.baseline && item.baseline.firm && typeof item.baseline.firm === 'object' ? item.baseline.firm : null;
    if (!r1 || r1.status === 'fallback' || !ref) return;
    n++;
    const f1 = wouldFirm(r1) || {};
    // The set's own question ids drive the loop; the fixture/replayed map is read by own key only,
    // so an inherited name ("constructor": true) in `expected` or `baseline.firm` counts nothing.
    for (const q of qids) {
      if (!own(ref, q) || ref[q] === null || ref[q] === undefined) continue;
      const v = own(f1, q) && f1[q] !== undefined ? f1[q] : null;
      const want = qs[q].type === 'score' && typeof ref[q] === 'number' ? Math.round(ref[q]) : ref[q];
      if (v === null) undecided++;
      else { m++; if ((qs[q].type === 'score' ? Math.round(v) : v) === want) k++; }
      if (qs[q].type === 'noul') {
        if (v !== null && v !== cw[q] && ref[q] === cw[q]) falseFlags++;
        if (ref[q] !== cw[q] && v === cw[q]) missed++;
      }
    }
  });
  const multi = repeats >= 2;
  return {
    n,
    agreement: `${k}/${m}`,
    false_flags: falseFlags,
    missed_flags: missed,
    undecided,
    decided_share: judged ? r2(decided / judged) : null,
    max_jitter_noul: multi && has('noul') ? r2(jNoul) : null,
    max_jitter_confidence: multi && (has('score') || has('choice')) ? r2(jConf) : null,
    max_jitter_score: multi && has('score') ? r2(jScore) : null,
    choice_flips: multi && has('choice') ? cFlips : null,
    anchors,
  };
}

// --- review (E3.11)

const div = (a, b) => (b ? r2(a / b) : null);

// Fallback reasons runTask logs; the first three never reach the API (no status, no request id).
const HEALTHY_OUTCOMES = 3; const HEALTHY_SHARE = 0.2; // VW-2/VW-4: healthy needs >= 3 outcomes and >= 20% of proceeds
const FALLBACK_REASONS = ['redaction-guard', 'bad-endpoint', 'network', 'auth', 'rate-limit', 'overloaded', 'unknown-model', 'http-4xx', 'server', 'bad-response'];
const NO_REQUEST = ['redaction-guard', 'bad-endpoint', 'network'];
const LIVE = ['decided', 'low-confidence'];

/** 'calibration', 'outcome', 'real' (origin consult; legacy: no origin, mode live, task-routing only —
 *  the one set that predates `origin`) or 'malformed'. */
const LEGACY_SETS = ['task-routing'];
function lineClass(L) {
  if (own(L, 'origin')) {
    if (L.origin === 'calibration' || L.origin === 'outcome') return L.origin;
    return L.origin === 'consult' && L.mode === 'live' ? 'real' : 'malformed';
  }
  if (L.mode === 'shadow') return 'calibration';
  return L.mode === 'live' && LEGACY_SETS.includes(L.set) ? 'real' : 'malformed';
}

const none = (v) => v === null || v === undefined;
/** ED9 (D-027): a valid outcome line (else malformed). */
function outcomeOk(L, sets) {
  const g = (k) => ownGet(L, k); const s = g('set'); const id = g('request_id');
  const pr = typeof s === 'string' && own(sets, s) && sets[s].policy.proceed;
  return Boolean(pr) && g('mode') === 'live' && g('status') === 'outcome' && g('model_requested') === MODEL
    && typeof id === 'string' && REQUEST_ID_RE.test(id) && [...pr.labels, 'redirect'].includes(g('actual'));
}
/** `f` is null/absent or an array of the set's own noul ids. */
const flagsOk = (f, qs) => none(f) || (Array.isArray(f) && f.every((q) => typeof q === 'string' && own(qs, q) && qs[q].type === 'noul'));

/** W2: is a real line structurally what runTask writes? A fallback: a known reason, no result. An answered
 *  line: HTTP 200, a documented request id, the pinned model (mismatch: another or null), a resultOk result. */
function realLineOk(L, set) {
  const p = set.policy; const kind = kindOf(set);
  if (L.model_requested !== MODEL) return false;
  if (kind === 'nouls' || kind === 'choice') {
    if (p.raise_only === true ? !(typeof L.floor === 'string' && p.order.includes(L.floor)) : !none(L.floor)) return false;
  }
  if (kind === 'each') {
    if (Array.isArray(p.ref) ? refError({ ref: L.ref }, set) !== null : !none(L.ref)) return false;
    if (p.proceed && optionsError({ ref: L.ref, options: ownGet(L, 'options') }, set)) return false;
  }
  if (L.status === 'fallback') {
    if (!FALLBACK_REASONS.includes(L.reason) || !none(L.result)) return false;
    if (NO_REQUEST.includes(L.reason)) return none(L.http_status) && none(L.request_id);
    return Number.isInteger(L.http_status) && L.http_status >= 100 && L.http_status <= 599
      && (none(L.request_id) || (typeof L.request_id === 'string' && REQUEST_ID_RE.test(L.request_id)));
  }
  if (L.http_status !== 200 || typeof L.request_id !== 'string' || !REQUEST_ID_RE.test(L.request_id)) return false;
  const r = L.result;
  if (!isMap(r)) return false;
  if (L.reason === 'model-mismatch') {
    return L.status === 'low-confidence' && L.model !== MODEL && (L.model === null || (typeof L.model === 'string' && MODEL_RE.test(L.model)));
  }
  if (L.model !== MODEL) return false;
  const loose = kind === 'band' ? 'loose-band' : 'loose-verdict';
  const want = L.status === 'decided' ? (L.reason === null ? 'decided' : null)
    : L.status === 'low-confidence' ? (L.reason === loose ? 'low-confidence' : null)
      : L.status === 'shadow' ? (L.reason === 'shadow' || (p.proceed && OFF_REASONS.includes(L.reason)) ? 'any' : null) : null;
  if (want === null) return false;
  if (want !== 'any' && !none(r.live_status) && r.live_status !== want) return false;
  return resultOk(r, set);
}

/** A logged `result`'s per-kind shape (--review and --replay): band, nouls/choice or each fields in
 *  range and of the set's own values; live_status, when required or present, decided | low-confidence. */
function resultOk(r, set) {
  const p = set.policy; const kind = kindOf(set); const qs = set.questions;
  const qids = Object.keys(qs);
  if (!isMap(r)) return false;
  const live = r.live_status;
  if (!none(live) && !LIVE.includes(live)) return false;
  if (kind === 'band') {
    if (typeof r.total !== 'number' || !Number.isFinite(r.total) || r.total < 0 || bandOf(r.total) !== r.band) return false;
    return ['low', 'high'].every((k) => none(r[k]) || (typeof r[k] === 'number' && Number.isFinite(r[k]))) && flagsOk(r.flags, qs);
  }
  if (!LIVE.includes(live)) return false;
  if (kind === 'each') {
    const f = r.firm;
    if (!isMap(f) || Object.keys(f).sort().join() !== qids.slice().sort().join()) return false;
    for (const q of qids) {
      const v = f[q]; const Q = qs[q];
      if (v === null) continue;
      if (Q.type === 'score' ? !inRange(v, 0, Q.criteria.length - 1)
        : Q.type === 'choice' ? !(typeof v === 'string' && Object.keys(Q.criteria).includes(v)) : typeof v !== 'boolean') return false;
    }
    if ((live === 'decided') !== qids.every((q) => f[q] !== null)) return false;
    const m = ownGet(r, 'margin'); // ED9 (D-027)
    if (p.proceed && (ownGet(r, 'pick') !== f[p.proceed.choice] || !['proceed', 'ask'].includes(ownGet(r, 'action')) || !(none(m) || inRange(m, -1, 1)))) return false;
    return flagsOk(r.flags, qs) && (none(r.total) || (typeof r.total === 'number' && Number.isFinite(r.total)));
  }
  // nouls / choice: the would-be verdict is set exactly when the live policy would decide.
  const v = r.verdict;
  if (!none(v) && !p.order.includes(v)) return false;
  if ((live === 'decided') !== !none(v)) return false;
  if (!none(r.action) && !p.order.includes(r.action)) return false;
  if (!none(r.confidence) && !inRange(r.confidence, 0, 1)) return false;
  if (kind === 'choice') {
    const allowed = Object.keys(qs[qids[0]].criteria);
    return none(r.flags) && (none(r.choice) || (typeof r.choice === 'string' && allowed.includes(r.choice)));
  }
  return flagsOk(r.flags, qs) && none(r.choice);
}

/** Metrics of one set over its real lines (E3.11). */
function reviewMetrics(set, lines, outs) {
  const p = set.policy; const kind = kindOf(set);
  const res = (l) => (l.result && typeof l.result === 'object' && !Array.isArray(l.result) ? l.result : {});
  const answered = lines.filter((l) => l.status !== 'fallback' && l.reason !== 'model-mismatch');
  const wouldStatus = (l) => (typeof res(l).live_status === 'string' ? res(l).live_status : l.status);
  const m = {
    lines: lines.length,
    answered: answered.length,
    mismatches: lines.filter((l) => l.reason === 'model-mismatch').length,
    fallback_share: div(lines.filter((l) => l.status === 'fallback').length, lines.length),
    decided_share: div(answered.filter((l) => wouldStatus(l) === 'decided').length, answered.length),
  };
  let agreement = null;
  const verdictOf = (l) => (typeof res(l).verdict === 'string' ? res(l).verdict : null);
  if ((kind === 'nouls' || kind === 'choice') && p.raise_only === true) {
    const withV = answered.filter((l) => verdictOf(l) !== null);
    agreement = div(withV.filter((l) => verdictOf(l) === l.floor).length, withV.length);
    m.raise_share = div(answered.filter((l) => verdictOf(l) !== null && p.order.includes(l.floor)
      && p.order.indexOf(verdictOf(l)) > p.order.indexOf(l.floor)).length, answered.length);
  }
  if (kind === 'each' && p.proceed) { // ED9 (D-027)
    const oc = (l) => outs.get(`${set.set}\n${ownGet(l, 'request_id')}`);
    const pro = answered.filter((l) => ownGet(res(l), 'action') === 'proceed');
    const counted = pro.filter((l) => l.status === 'decided' || (l.status === 'shadow' && oc(l)));
    m.pairs = answered.filter((l) => oc(l)).length;
    m.proceed_share = div(pro.length, answered.length);
    // B-1: silence is no evidence (no outcome at all → null)
    m.override_rate = counted.some(oc) ? div(counted.filter((l) => oc(l) && oc(l) !== ownGet(res(l), 'pick')).length, counted.length) : null;
    const taken = pro.filter((l) => l.status === 'decided');
    Object.assign(m, { proceeds: taken.length, with_outcome: taken.filter(oc).length, without_outcome: taken.filter((l) => !oc(l)).length });
    // D-027 fourth amendment: with autonomy off, Jev's would-be proceeds against the user's own answers (1.1's evidence)
    const rec = pro.filter((l) => l.status === 'shadow' && OFF_REASONS.includes(l.reason)); const recPairs = rec.filter(oc);
    Object.assign(m, { recommended: rec.length, recommendation_pairs: recPairs.length,
      recommendation_agreement: div(recPairs.filter((l) => oc(l) === ownGet(res(l), 'pick')).length, recPairs.length) });
  }
  if (kind === 'each' && Array.isArray(p.ref)) {
    const c = { all: [0, 0], score: [0, 0], noul: [0, 0] };
    for (const l of answered) {
      const ref = l.ref && typeof l.ref === 'object' && !Array.isArray(l.ref) ? l.ref : null;
      const firm = res(l).firm && typeof res(l).firm === 'object' ? res(l).firm : null;
      if (!ref || !firm) continue;
      for (const q of p.ref) {
        const v = ownGet(firm, q); const want = ownGet(ref, q);
        if (v === null || v === undefined || want === null || want === undefined) continue;
        const type = set.questions[q].type;
        const same = type === 'score' ? typeof v === 'number' && Math.round(v) === want : v === want;
        for (const key of ['all', type]) if (c[key]) { c[key][1]++; if (same) c[key][0]++; }
      }
    }
    agreement = div(...c.all);
    m.score_agreement = div(...c.score);
    m.noul_agreement = div(...c.noul);
  }
  m.agreement = agreement;
  return m;
}

/** E3.11 — read-only: never sends, never needs the key, never writes. Prints numbers, set names and paths
 *  only. `raw` (--pending): the counted lines and outcomes. */
function review(opts, raw) {
  const logs = []; let text = '';
  if (opts.logs.length) {
    for (const f of opts.logs) {
      try { text += `${fs.readFileSync(f, 'utf8')}\n`; } catch (e) { throw new UsageError(`cannot read ${f}: ${e.code || 'unreadable'}`); }
      logs.push(f);
    }
  } else {
    try { const f = logFile(); if (f) { text = fs.readFileSync(f, 'utf8'); logs.push(LOG_REL.split(path.sep).join('/')); } }
    catch { /* a missing default log means no lines */ }
  }
  const names = listSets();
  const sets = Object.fromEntries(names.map((s) => [s, loadSet(s)]));
  const byset = Object.fromEntries(names.map((s) => [s, []]));
  const excluded = { calibration: 0, other_model: 0, unknown_set: 0, malformed: 0, duplicate: 0, unmatched: 0 };
  const seen = new Set(); // (set, request_id) of every real line counted so far
  const outs = new Map(); // ED9: outcomes by (set, request_id)
  let lines = 0; let real = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    lines++;
    let L = null;
    try { L = JSON.parse(line); } catch { /* malformed */ }
    if (!L || typeof L !== 'object' || Array.isArray(L)) { excluded.malformed++; continue; }
    const cls = lineClass(L);
    if (cls === 'calibration') { excluded.calibration++; continue; }
    if (cls === 'outcome') { // ED9: never real
      const k = `${L.set}\n${L.request_id}`;
      if (!outcomeOk(L, sets)) excluded.malformed++; else { if (outs.has(k)) excluded.duplicate++; outs.set(k, L.actual); } // W5: the last wins
      continue;
    }
    if (cls === 'malformed') { excluded.malformed++; continue; } // an unknown origin never counts as real
    if (typeof L.set !== 'string' || !own(byset, L.set)) { excluded.unknown_set++; continue; }
    if (L.model_requested !== MODEL) { excluded.other_model++; continue; }
    if (!realLineOk(L, sets[L.set])) { excluded.malformed++; continue; } // W2: forged or broken lines
    // One request is one data point: a repeated (set, request_id) counts once. A null request id
    // (a fallback that never reached the API, or got no id back) has nothing to key on and is kept.
    if (typeof L.request_id === 'string') {
      const k = `${L.set}\n${L.request_id}`;
      if (seen.has(k)) { excluded.duplicate++; continue; }
      seen.add(k);
    }
    real++;
    byset[L.set].push(L);
  }
  if (raw) return { byset, outs };
  for (const k of outs.keys()) if (!seen.has(k)) excluded.unmatched++;
  const out = {};
  for (const s of names) {
    const set = sets[s]; const metrics = reviewMetrics(set, byset[s], outs); const rv = set.review;
    const mode = set.policy.mode;
    if (!rv) { out[s] = { mode, basis: null, min: null, count: null, outcome: 'no-criteria', metrics, conditions: [] }; continue; }
    const count = metrics[rv.basis];
    const enough = typeof count === 'number' && count >= rv.min;
    const conditions = rv.conditions.map(([metric, op, value]) => {
      const actual = metrics[metric] === undefined ? null : metrics[metric];
      const holds = actual !== null && (op === '>=' ? actual >= value - EPS : op === '<=' ? actual <= value + EPS : Math.abs(actual - value) <= EPS);
      return { metric, op, value, actual, pass: enough && actual !== null ? holds : null };
    });
    const allPass = conditions.every((c) => c.pass === true);
    // VW-2/VW-4 (round 2): a proceed set reads healthy only when the outcomes are evidence, not one among many silences
    const evidence = !set.policy.proceed || (metrics.with_outcome >= HEALTHY_OUTCOMES && metrics.with_outcome >= HEALTHY_SHARE * metrics.proceeds - EPS);
    // W3 (round 5): no decision taken without asking, no verdict on them; the recommendation metrics stand on their own
    const outcome = !enough || conditions.some((c) => c.actual === null) || (set.policy.proceed && !metrics.proceeds) ? 'insufficient-data' // W-9
      : mode === 'shadow' ? (allPass ? 'met' : 'not-met') : (allPass ? (evidence ? 'healthy' : 'insufficient-data') : 're-review-due');
    out[s] = { mode, basis: rv.basis, min: rv.min, count, outcome, metrics, conditions };
    if (metrics.without_outcome) out[s].note = 'override_rate is a lower bound: a decision taken without asking that has no outcome counts as kept';
    if (set.policy.proceed) out[s].recommendation = 'recommendation_agreement = of the recommendation_pairs (decisions Jev would have taken without asking while autonomy was off, answered with --outcome), the share where the user chose Jev\'s pick; recommended counts them with or without an answer';
  }
  return { review: { model: MODEL, logs, lines, real, excluded, sets: out } };
}

/** B-1: decided proceeds with no outcome, newest first (max 50). */
function pending(set) {
  const { byset, outs } = review({ logs: [] }, true);
  const ts = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]{8,12}Z$/.test(v) ? v : null);
  const list = byset[set.set].filter((l) => l.status === 'decided' && ownGet(l.result, 'action') === 'proceed' && !outs.has(`${set.set}\n${l.request_id}`));
  return { pending: { set: set.set, model: MODEL, decisions: list.reverse().slice(0, 50).map((l) => ({ request_id: l.request_id, ts: ts(l.ts), pick: l.result.pick,
    summary: typeof l.summary === 'string' && guard(l.summary, set.policy.max_summary) === null ? l.summary : null })) } }; // VW-3: guard-checked again
}

// --- main

function emit(obj) {
  // No process.exit(): on Windows it can abort (libuv assertion) while fetch handles are closing.
  process.stdout.write(scrub(JSON.stringify(obj)) + '\n');
  process.exitCode = 0;
}

/** W6, W9 (round 3): the log's path at the project root, or null — no root, no docs/ directory, or docs/ or the log
 *  a symbolic link, a junction or (the log) a hard link: refused for appending and for reading alike. */
function logFile() {
  if (!logRoot()) return null;
  const docs = path.join(logRoot(), 'docs'); const file = path.join(logRoot(), LOG_REL);
  try {
    const d = fs.lstatSync(docs, { throwIfNoEntry: false }); const f = fs.lstatSync(file, { throwIfNoEntry: false });
    if (d && d.isDirectory() && (!f || (f.isFile() && f.nlink <= 1))) return file;
    if ((d && d.isSymbolicLink()) || (f && (f.isSymbolicLink() || f.nlink > 1))) process.stderr.write(`decide.js: ${LOG_REL}: a link or junction, not used\n`);
  } catch { /* unreadable: refused */ }
  return null;
}

/** → lines appended at the project root, else 0. */
function appendLog(lines) {
  if (!KEY || !lines.length) return 0;
  const file = logFile();
  if (!file) return 0;
  try { fs.appendFileSync(file, lines.map((l) => scrub(JSON.stringify(l))).join('\n') + '\n'); return lines.length; }
  catch (e) { process.stderr.write(scrub(`decide.js: could not append ${LOG_REL}: ${e.message}`) + '\n'); return 0; }
}

async function main() {
  let opts; let set; let items; let reviewOut = null; let outcomes = null;
  try {
    opts = parseArgs(process.argv.slice(2));
    // AW5 (round 2): --public sends unredacted public text and logs nothing, so it runs only in the steward workflow
    if (opts.public && process.env.GITHUB_ACTIONS !== 'true') throw new UsageError('--public runs only in the steward workflow on GitHub Actions (D-027)');
    if (opts.status) {
      const a = autonomy(); offDirs(); // W5 (round 4): say when the OS reports no home directory for the switch file
      return emit({ enabled: Boolean(KEY), model: MODEL, sets: listSets(), autonomy: { ...a, ...(homeUnknown ? { home: 'unknown' } : {}) }, notice: KEY ? null : REMINDER });
    }
    if (opts.review) reviewOut = review(opts);
    else if (opts.pending) {
      set = loadSet(opts.set);
      if (!set.policy.proceed) throw new UsageError('--pending needs a set with policy.proceed');
      reviewOut = pending(set);
    }
    else {
      set = loadSet(opts.set);
      if (opts.public && set.policy.public !== true) throw new UsageError(`set ${set.set} does not accept --public`); // EP1
      if (opts.outcome) outcomes = readOutcomes(opts, set);
      else items = readTasks(opts, set);
    }
  } catch (e) {
    if (e instanceof UsageError) {
      process.stderr.write(`${cap(scrub(`decide.js: ${e.message}`))}\n${USAGE}\n`);
      process.exitCode = 2;
      return;
    }
    throw e;
  }
  if (reviewOut) return emit(reviewOut); // E3.11: keyless or not, nothing is sent or written
  if (outcomes) { // ED8 (D-027): never sends
    const ts = new Date().toISOString();
    // VW-3 (round 2): ids with no counted consult line in the log, and a keyless notice that says nothing was logged;
    // W5 (round 3): only an outcome for a known decision is appended
    const known = new Set(review({ logs: [] }, true).byset[set.set].map((l) => l.request_id));
    const unmatched = [...new Set(outcomes.map((x) => x.request_id).filter((id) => !known.has(id)))];
    const logged = appendLog(outcomes.filter((x) => known.has(x.request_id)).map((x) => ({ ts, set: set.set, mode: 'live', origin: 'outcome', status: 'outcome', model_requested: MODEL, ...x })));
    return emit({ set: set.set, model: MODEL, notice: KEY ? null : OUTCOME_NOKEY, logged, unmatched });
  }

  const out = { set: set.set, model: MODEL, notice: null, results: [] };
  if (!KEY) {
    // OQ-2: no key → no request, no log line, no file; the reminder is the record.
    out.notice = REMINDER;
    // E11: raise_only items carry action === floor. E3.6: each sets carry firm/flags/total null.
    out.results = items.map((item) => (kindOf(set) === 'band' ? {
      id: item.id, status: 'fallback', reason: 'no-key', request_id: null, model: null, total: null, low: null, high: null,
      band: null, executor: null, verifier: null, signals: null, confidence: null, flags: null,
    } : kindOf(set) === 'each' ? { ...eachBase(item, set), reason: 'no-key' } : { ...verdictBase(item, set), reason: 'no-key' }));
    return emit(out);
  }

  const ctx = { set, opts, ep: endpoint(), notices: new Set(), returned: null, networkDown: false, autonomy: set.policy.proceed ? autonomy() : { on: true } };
  const repeat = opts.shadow ? opts.repeat || 1 : 1;
  const runs = items.map(() => []);
  const answersRuns = items.map(() => []);
  for (let rep = 0; rep < repeat; rep++) {
    for (let i = 0; i < items.length; i++) {
      let r;
      try { r = await runTask(items[i], ctx); }
      catch (e) { if (e && e.decideLog && !opts.public) appendLog([e.decideLog]); throw e; } // W1: an answered request is always logged (EP5: never --public)
      const { result, log } = r;
      const logged = !opts.public && appendLog([log]) > 0; // per request, so an interrupted run keeps what it sent
      if (set.policy.proceed && !logged) { result.action = 'ask'; result.ask.push('no-log'); } // B1: no record, no proceed
      if (repeat > 1) result.run = rep + 1;
      runs[i].push(result);
      answersRuns[i].push(log.answers);
      out.results.push(result);
    }
  }
  if (ctx.notices.has('AUTH')) out.notice = AUTH;
  else if (ctx.notices.has('RETIRED')) out.notice = retiredNotice();
  else if (ctx.notices.has('MISMATCH')) out.notice = mismatchNotice(ctx.returned);
  out.notice = cap(out.notice);
  if (opts.shadow) {
    const kind = kindOf(set);
    out.shadow_report = kind === 'band' ? shadowReport(items, runs)
      : kind === 'each' ? eachReport(items, runs, answersRuns, set) : verdictReport(items, runs, answersRuns, set);
    // lines with a malformed task id (and, for raise_only sets, without a valid floor — E9)
    if (opts.replay !== null) out.shadow_report.replay_skipped = items.skipped || 0;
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
  module.exports = { guard, optionText, guardrailWord, offDirs }; // decide.test.js runs the guard tables, the option-pick shape and the switch paths in-process
}
