#!/usr/bin/env node
/**
 * steward-prescore.js — the community pre-score (D-027). Runs only in steward.yml's `prescore` job:
 * no model, a read-only token, and TYPESAFE_API_KEY in this one step.
 *
 *   node scripts/steward-prescore.js --issues-dir <dir> --numbers '<json array>' --out <dir>
 *
 *   <dir>/<n>.json      {number, title, body} as `gh issue view <n> --json number,title,body` wrote it:
 *                       public, UNTRUSTED text (issues filed by anyone but the maintainer)
 *   <out>/prescore.json {"scores":[{"number":<int>,"total":<int 0-6>|null,"veto":<bool>[,"error":true]}]}, sorted by
 *                       number: an entry for an issue Jev really answered (total null = a genuine unsure), and an
 *                       `error` entry (total null, veto false) for one whose own text was refused (HTTP 400, 413 or
 *                       422 only), so it gets jev:error and leaves the window, even when every other call of the batch
 *                       failed too (an account-wide 422 would label a small batch); any other failure — another 4xx (an
 *                       account-level refusal such as 402, 403 or 404), a malformed or non-JSON answer, a network,
 *                       5xx, rate-limit, auth or model failure, a timeout or a crash — leaves no entry, so the next
 *                       run tries it again (an issue that always times out is retried on every run and holds one of
 *                       the 20 slots). When every call of a batch of 3 or more fails and none for the issue's own
 *                       text, it is an outage: no entry at all, and every issue is tried again on the next run.
 *
 * The issue text goes from those files to a temporary input file and to `decide.js curate-score
 * --public --in <file>` (normalized, capped, never logged), one call per issue with its own timeout,
 * run from an empty temporary directory. The label's number is the sum of the three firm scores rounded
 * to a whole number; with any score not firm it is null (jev:unsure).
 * Nothing else ever holds it: this script never prints, logs or writes issue text, never prints
 * decide.js's output, and writes only numbers and booleans to prescore.json. It decides nothing:
 * the publisher turns the numbers into a label that orders the maintainer's queue.
 * Exit 0 on every runtime path (prescore.json is always written when <out> is writable); exit 2 on
 * usage errors. Node built-ins only.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const DECIDE = path.join(__dirname, 'decide.js');
const USAGE = "usage: node scripts/steward-prescore.js --issues-dir <dir> --numbers '<json array>' --out <dir>";
const MAX_ISSUES = 20;
const MAX_FILE = 1024 * 1024;
const VETOES = ['already_provided', 'duplicates', 'weakens_contract'];
const SCORES = ['simplicity', 'universality', 'value'];
const PER_CALL_MS = 60000; // one issue: decide.js's own 15 s per attempt, two retries and their waits fit
const ISSUE_FAULT = [400, 413, 422]; // W1 (round 4): the HTTP statuses that mean the issue's own text was refused
const OUTAGE_MIN = 3; // a batch of at least this many calls that all fail, none for the issue's own text, is an outage

function usage(why) {
  process.stderr.write(`steward-prescore: ${why}\n${USAGE}\n`);
  process.exitCode = 2;
}

function parseArgs(argv) {
  const o = {};
  const flags = { '--issues-dir': 'dir', '--numbers': 'numbers', '--out': 'out' };
  for (let i = 0; i < argv.length; i += 2) {
    const k = flags[argv[i]];
    if (!k || o[k] !== undefined || i + 1 >= argv.length) return null;
    o[k] = argv[i + 1];
  }
  if (!o.dir || !o.out || o.numbers === undefined) return null;
  let list;
  try { list = JSON.parse(o.numbers); } catch { return null; }
  if (!Array.isArray(list)) return null;
  o.numbers = [...new Set(list.filter((n) => Number.isInteger(n) && n > 0 && n < 1e9))].slice(0, MAX_ISSUES);
  return o;
}

/** <dir>/<n>.json → a summary string, or null (missing, not a regular file, too big, wrong shape). */
function readIssue(dir, n) {
  const file = path.join(dir, `${n}.json`);
  try {
    const st = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!st || !st.isFile() || st.size > MAX_FILE) return null;
    let t = fs.readFileSync(file, 'utf8');
    if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
    const j = JSON.parse(t);
    if (!j || typeof j !== 'object' || j.number !== n || typeof j.title !== 'string') return null;
    if (j.body !== null && j.body !== undefined && typeof j.body !== 'string') return null;
    return `Title: ${j.title}\n\n${j.body || ''}`;
  } catch { return null; }
}

/** One decide.js result → {total, veto}; anything off the expected shape is unsure, never a guess. */
function mapResult(r) {
  const firm = r && r.firm && typeof r.firm === 'object' ? r.firm : null;
  const scoresFirm = firm && SCORES.every((q) => typeof firm[q] === 'number' && Number.isFinite(firm[q]) && firm[q] >= 0 && firm[q] <= 2);
  // Jev's firm scores are expected values (two decimals); the label needs a whole number.
  const t = scoresFirm && typeof r.total === 'number' && Number.isFinite(r.total) ? Math.round(r.total) : null;
  const total = Number.isInteger(t) && t >= 0 && t <= 6 ? t : null;
  const veto = Array.isArray(r && r.flags) && r.flags.some((f) => VETOES.includes(f));
  return { total, veto };
}

function write(out, scores) {
  const body = JSON.stringify({ scores: scores.sort((a, b) => a.number - b.number).map((s) => ({ number: s.number, total: s.total, veto: s.veto, ...(s.error ? { error: true } : {}) })) });
  try {
    fs.mkdirSync(out, { recursive: true });
    const file = path.join(out, 'prescore.json');
    const st = fs.lstatSync(file, { throwIfNoEntry: false });
    if (st && !st.isFile()) { console.log('prescore: <out>/prescore.json is not a regular file, nothing written'); return false; }
    fs.writeFileSync(file, `${body}\n`);
    return true;
  } catch { console.log('prescore: could not write <out>/prescore.json'); return false; }
}

let OUT = null;
function main() {
  const o = parseArgs(process.argv.slice(2));
  if (!o) return usage('bad arguments');
  OUT = o.out;
  if (!String(process.env.TYPESAFE_API_KEY || '').trim()) {
    write(o.out, []);
    console.log('prescore: no key, nothing scored');
    return;
  }
  const tasks = [];
  for (const n of o.numbers) {
    const summary = readIssue(o.dir, n);
    if (summary !== null) tasks.push({ id: `I${n}`, summary });
  }
  if (!tasks.length) { write(o.out, []); console.log('prescore: 0 scored, 0 unsure, 0 left for the next run'); return; }
  // AW7/VW-8 (round 2): one call per issue, each with its own timeout. A real answer — a decided result, or a genuine
  // unsure from answers that were not firm — gives a score entry; W5 (round 3), W1 (round 4): a refusal of the issue's
  // own text (HTTP 400, 413, 422) gives an error entry (jev:error), so an issue that always fails that way cannot hold
  // the oldest-20 window; any other fallback, a timeout or a crash gives none and the issue is tried again next run.
  // No failure stops the batch. W2 (round 5): a batch of OUTAGE_MIN or more where every call fails and none of them for
  // the issue's own text is an outage (the log line says so); when every call fails and some are issue faults, those
  // get jev:error and the rest are left, as in any other batch (an account-wide 422 would label a small batch).
  const scores = []; let left = 0;
  const inDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prescore-in-'));
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prescore-run-'));
  try {
    for (const t of tasks) {
      const n = Number(t.id.slice(1));
      const file = path.join(inDir, 'tasks.json');
      fs.writeFileSync(file, JSON.stringify({ tasks: [t] }));
      const r = spawnSync(process.execPath, [DECIDE, 'curate-score', '--public', '--in', file],
        { cwd: runDir, env: process.env, encoding: 'utf8', timeout: PER_CALL_MS, maxBuffer: 1024 * 1024 });
      let x = null;
      try {
        const lines = String(r.stdout || '').split(/\r?\n/).filter((l) => l.trim());
        const j = JSON.parse(lines[lines.length - 1]);
        const res = j && j.set === 'curate-score' && Array.isArray(j.results) ? j.results : [];
        x = res.length === 1 && res[0] && res[0].id === t.id ? res[0] : null;
      } catch { x = null; }
      if (x && (x.status === 'decided' || (x.status === 'low-confidence' && x.reason === 'loose-verdict'))) { scores.push({ number: n, ...mapResult(x) }); continue; }
      if (!r.error && r.status === 0 && x && x.status === 'fallback' && x.reason === 'http-4xx' && ISSUE_FAULT.includes(x.http_status)) { scores.push({ number: n, total: null, veto: false, error: true }); continue; }
      left++;
    }
  } finally {
    for (const d of [inDir, runDir]) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* best effort */ } }
  }
  const outage = tasks.length >= OUTAGE_MIN && !scores.length;
  write(o.out, scores);
  const k = scores.filter((s) => s.total !== null).length; const e = scores.filter((s) => s.error).length;
  console.log(`prescore: ${k} scored, ${scores.length - k - e} unsure, ${e} failed on their own text, ${left} left for the next run${outage ? ' (every call failed: an outage, nothing labelled)' : ''}`);
}

try { main(); } catch {
  // never the error's message: it could quote an input
  if (OUT !== null) write(OUT, []);
  console.log('prescore: internal error, nothing scored');
  process.exitCode = 0;
}
