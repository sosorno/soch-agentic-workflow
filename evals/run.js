#!/usr/bin/env node
'use strict';
// soch fixed evaluation suite — zero-dependency runner (Node >= 18). See evals/README.md.
// Result format 2, repeated runs and the noise rule of --compare: D-028. The pure logic is exported
// for evals/run.test.js; nothing here spawns claude unless --run is given.

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const EVALS = __dirname;
const REPO = path.resolve(EVALS, '..');
const SUITE_PATH = path.join(EVALS, 'suite.json');
const BASELINE_PATH = path.join(EVALS, 'baseline.json');
const RESULTS_DIR = path.join(EVALS, 'results');
const KINDS = ['kickoff', 'cycle', 'debug', 'verify'];
const BANDS = ['lite', 'standard', 'deep'];
const ALIAS_RE = /^[A-Za-z0-9.[\]_-]+$/;
const MAX_REPEAT = 10;
const EPS = 1e-9;
const CHECK_KEYS = {
  file_exists: ['path'],
  file_matches: ['path', 'regex', 'flags'],
  file_not_matches: ['path', 'regex', 'flags'],
  command: ['argv', 'exit', 'stdout_matches'],
  output_matches: ['regex', 'flags'],
};
const CASE_KEYS = ['id', 'kind', 'project', 'prompt', 'timeout_s', 'max_turns', 'checks'];
const REGRESSION_KEYS = ['rate_drop', 'suite_drop', 'cost_pct', 'time_pct'];
const GATE_KEYS = ['models', 'bands', 'repeat', 'rerun_failed', 'budget_usd', 'max_total_usd'];
const GIT_ID = ['-c', 'user.name=soch-evals', '-c', 'user.email=evals@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false'];

const HELP = `soch evals — fixed evaluation suite (see evals/README.md)

  node evals/run.js --validate [--cases a,b]
      Offline, no credentials (CI). Checks suite.json, fixtures and regexes, then proves every
      case's checks can PASS (fixture + golden/<id>/pass overlay + golden/<id>/output.txt)
      and can FAIL (bare fixture). Exit 0 only if all of that holds.

  node evals/run.js --run --models m1,m2 [--cases a,b] [--repeat n] [--rerun-failed]
                    [--budget usd] [--max-total-usd usd] [--pin-subagents] [--keep] [--out file]
      Runs Claude Code headless per arm (a session model) x case x run, each in a throwaway copy
      of the fixture with soch installed per-project. COSTS REAL MONEY. Writes a format-2 result
      to evals/results/<UTC date>.json (or --out, which must not exist yet) after EVERY run (a temp
      file, then a rename), with "complete": false until every planned run is done. It never
      writes evals/baseline.json: a person copies a complete result there.
      --repeat n          runs per case (default 1, at most ${MAX_REPEAT})
      --rerun-failed      run every case once, then re-run only the cases with a failed run, up
                          to n runs (the gate's mode)
      --budget usd        per-session cap (claude --max-budget-usd)
      --max-total-usd usd hard cap for the whole run; needs --budget. Before each run the runner
                          stops if spent + budget > cap (a run with no reported cost counts as the
                          full budget): exit 3, and the file stays resumable
      --pin-subagents     sets CLAUDE_CODE_SUBAGENT_MODEL=<model> and CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1
                          (Claude Code 2.1.257+); FORCE makes the variable win over the per-call and
                          frontmatter models. Without FORCE a subagent's model is, highest first:
                          the per-call model, the agent's frontmatter model, CLAUDE_CODE_SUBAGENT_MODEL,
                          the session model, so the variable alone pins no soch agent (they all
                          declare a model). Effort is not pinned: CLAUDE_CODE_EFFORT_LEVEL would
                          outrank every per-call effort, so it is never set and effort still follows
                          each band (D-026). Never part of --gate.
      --keep              keep the temp project copies (paths printed) for inspection
      A run lost to an API error, a spawn error or a failed setup is recorded as invalid, retried
      and excluded from rates; an (arm, case) stops after 2 x repeat attempts. A timeout, the turn
      limit or the per-session budget counts as a failure: it is the change's behaviour.

  node evals/run.js --run --gate [--cases a,b] [--keep] [--out file]
      The gate: exactly the preset in suite.json "gate" (arms, repeat, re-runs, budget, cap).

  node evals/run.js --run --resume <file> [--max-total-usd usd] [--keep]
      Runs exactly the missing runs of an incomplete result and keeps writing the same file. It
      refuses a file whose suite.json sha256 differs from today's. --max-total-usd sets a new cap.

  node evals/run.js --plan (--models m1,m2 [--cases a,b] [--repeat n] [--rerun-failed]
                    [--budget usd] [--max-total-usd usd] | --gate [--cases a,b])
                    [--estimate-from f1[,f2]]
      Offline and free: the runs per arm and, with --estimate-from (format 1 or 2 results), the
      projected cost and time. Each (arm, case) uses the first file with a mean for it, else the
      arm's mean per run, else "?" and the total is a lower bound.

  node evals/run.js --compare <result.json> [--baseline evals/baseline.json]
      The noise rule (D-028; thresholds in suite.json "regression"), on complete format-2 files,
      over the arms and cases both share, valid runs only:
        a case regresses when its pass rate drops by more than rate_drop;
        an arm regresses when the mean of its case pass rates drops by more than suite_drop;
        cost or time regress when the sum of per-case means rises by more than cost_pct/time_pct.
      Inconclusive: a case with a failure and fewer than repeat valid runs, an incomplete or
      format-1 file, a missing baseline, or no arm and case in common.

  node evals/run.js --tiers <result.json>
      Model arms only, per case kind: the cheapest model whose success rate equals the best one.

  node evals/run.js --help

Exit codes
  --run       0 complete · 1 the claude CLI is missing · 2 usage or invalid suite ·
              3 stopped at --max-total-usd (resumable with --resume)
  --compare   0 no regression · 1 regression · 4 inconclusive · 2 usage or unreadable file
  --validate  0 ok · 1 a broken case or suite
  --plan, --tiers   0 ok · 2 usage`;

// ---------------------------------------------------------------------------- small helpers

class UsageError extends Error {}
const usage = (msg) => { throw new UsageError(msg); };

function die(msg, code = 2) {
  console.error(`error: ${msg}`);
  process.exit(code);
}

const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const sum = (xs) => xs.reduce((s, x) => s + x, 0);
const mean = (xs) => (xs.length ? sum(xs) / xs.length : null);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const listOf = (s) => String(s).split(',').map((x) => x.trim()).filter(Boolean);
const rel = (p) => path.relative(process.cwd(), p) || p;

// ---------------------------------------------------------------------------- args

const FLAG_ARITY = {
  '--validate': 0, '--run': 0, '--plan': 0, '--compare': 1, '--tiers': 1, '--help': 0, '-h': 0,
  '--models': 1, '--cases': 1, '--repeat': 1, '--rerun-failed': 0, '--budget': 1, '--max-total-usd': 1,
  '--pin-subagents': 0, '--keep': 0, '--out': 1, '--gate': 0, '--resume': 1, '--estimate-from': 1, '--baseline': 1,
};
const SELECTION = ['--models', '--repeat', '--rerun-failed', '--budget', '--max-total-usd'];
const MODE_OPTS = {
  '--validate': ['--cases'],
  '--run': [...SELECTION, '--cases', '--pin-subagents', '--keep', '--out', '--gate', '--resume'],
  '--plan': [...SELECTION, '--cases', '--gate', '--estimate-from'],
  '--compare': ['--baseline'],
  '--tiers': [],
};

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!(a in FLAG_ARITY)) usage(`unknown argument "${a}" (see --help)`);
    if (a in o) usage(`${a} given twice`);
    if (FLAG_ARITY[a]) {
      const v = argv[++i];
      if (v === undefined || v.startsWith('-')) usage(`${a} needs a value`);
      o[a] = v;
    } else o[a] = true;
  }
  if (o['--help'] || o['-h']) return { mode: '--help', o };
  const modes = Object.keys(MODE_OPTS).filter((m) => m in o);
  if (modes.length !== 1) usage('choose exactly one of --validate, --run, --plan, --compare, --tiers (see --help)');
  const mode = modes[0];
  for (const k of Object.keys(o)) if (k !== mode && !MODE_OPTS[mode].includes(k)) usage(`${k} is not valid with ${mode}`);
  if (o['--gate']) {
    for (const k of [...SELECTION, '--pin-subagents', '--resume']) if (k in o) usage(`${k} is not valid with --gate: the preset is suite.json "gate"`);
  }
  if (o['--resume']) {
    for (const k of SELECTION.filter((x) => x !== '--max-total-usd').concat('--cases', '--pin-subagents', '--out')) {
      if (k in o) usage(`${k} is not valid with --resume: the plan is read from the file`);
    }
  }
  if ((mode === '--run' || mode === '--plan') && !o['--gate'] && !o['--resume'] && !o['--models']) {
    usage(`${mode} needs --models${mode === '--run' ? ', --gate or --resume' : ' or --gate'} (see --help)`);
  }
  if ('--models' in o) {
    const ms = listOf(o['--models']);
    if (!ms.length) usage('--models needs at least one model alias');
    for (const m of ms) if (!ALIAS_RE.test(m)) usage(`bad model alias "${m}"`);
    if (new Set(ms).size !== ms.length) usage('--models lists a model twice');
  }
  if ('--repeat' in o && !(/^\d+$/.test(o['--repeat']) && Number(o['--repeat']) >= 1 && Number(o['--repeat']) <= MAX_REPEAT)) {
    usage(`--repeat must be an integer from 1 to ${MAX_REPEAT}`);
  }
  for (const k of ['--budget', '--max-total-usd']) {
    if (k in o && !(isNum(Number(o[k])) && Number(o[k]) > 0)) usage(`${k} must be a positive number`);
  }
  if ('--max-total-usd' in o && !('--budget' in o) && !o['--resume']) {
    usage('--max-total-usd needs --budget: the cap is checked as spent + one session budget <= cap');
  }
  return { mode, o };
}

// ---------------------------------------------------------------------------- suite

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    die(`cannot read ${file}: ${e.message}`);
  }
}

function compile(src, flags = '') {
  if (typeof flags !== 'string' || !/^[imsu]*$/.test(flags)) throw new Error(`bad regex flags "${flags}" (allowed: imsu)`);
  return new RegExp(src, flags);
}

function checkPath(p) {
  if (typeof p !== 'string' || !p) return 'path must be a non-empty string';
  if (path.isAbsolute(p) || p.includes('\\') || p.split('/').includes('..')) return `path "${p}" must be relative, "/"-separated, without ".."`;
  if (p.split('/').slice(0, -1).some((s) => s.includes('*'))) return `path "${p}": "*" is only allowed in the last segment`;
  return null;
}

function validateBlocks(suite) {
  const errs = [];
  const r = suite.regression;
  if (!r || typeof r !== 'object' || Array.isArray(r)) errs.push('regression must be an object');
  else {
    for (const k of Object.keys(r)) if (!REGRESSION_KEYS.includes(k)) errs.push(`regression: unknown key "${k}"`);
    for (const k of ['rate_drop', 'suite_drop']) if (!isNum(r[k]) || r[k] <= 0 || r[k] > 1) errs.push(`regression.${k} must be a number in (0, 1]`);
    for (const k of ['cost_pct', 'time_pct']) if (!isNum(r[k]) || r[k] < 0) errs.push(`regression.${k} must be a number >= 0`);
  }
  const g = suite.gate;
  if (!g || typeof g !== 'object' || Array.isArray(g)) return errs.concat('gate must be an object (the --gate preset)');
  for (const k of Object.keys(g)) if (!GATE_KEYS.includes(k)) errs.push(`gate: unknown key "${k}"`);
  const models = Array.isArray(g.models) && g.models.every((m) => typeof m === 'string' && ALIAS_RE.test(m));
  const bands = Array.isArray(g.bands) && g.bands.every((b) => BANDS.includes(b));
  if (!models) errs.push('gate.models must be an array of model aliases');
  else if (new Set(g.models).size !== g.models.length) errs.push('gate.models lists a model twice');
  if (!bands) errs.push(`gate.bands must be an array with values from ${BANDS.join(', ')}`);
  else if (new Set(g.bands).size !== g.bands.length) errs.push('gate.bands lists a band twice');
  if (models && bands && !g.models.length && !g.bands.length) errs.push('gate needs at least one model or band');
  if (!Number.isInteger(g.repeat) || g.repeat < 1 || g.repeat > MAX_REPEAT) errs.push(`gate.repeat must be an integer from 1 to ${MAX_REPEAT}`);
  if (typeof g.rerun_failed !== 'boolean') errs.push('gate.rerun_failed must be true or false');
  if (!isNum(g.budget_usd) || g.budget_usd <= 0) errs.push('gate.budget_usd must be a positive number');
  if (!isNum(g.max_total_usd) || g.max_total_usd <= 0) errs.push('gate.max_total_usd must be a positive number');
  else if (isNum(g.budget_usd) && g.max_total_usd < g.budget_usd) errs.push('gate.max_total_usd must be at least gate.budget_usd');
  return errs;
}

function validateSuite(suite) {
  const errs = validateBlocks(suite);
  if (!Array.isArray(suite.cases) || !suite.cases.length) return errs.concat('cases must be a non-empty array');
  const ids = new Set();
  suite.cases.forEach((c, i) => {
    const at = `case ${c && c.id ? c.id : `#${i}`}`;
    for (const k of Object.keys(c)) if (!CASE_KEYS.includes(k)) errs.push(`${at}: unknown key "${k}"`);
    if (typeof c.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(c.id)) errs.push(`${at}: id must match [a-z0-9-]+`);
    else if (ids.has(c.id)) errs.push(`${at}: duplicate id`);
    ids.add(c.id);
    if (!KINDS.includes(c.kind)) errs.push(`${at}: kind must be one of ${KINDS.join('|')}`);
    if (typeof c.project !== 'string' || !/^[a-z0-9-]+$/.test(c.project)) errs.push(`${at}: project must be a fixture dir name`);
    else if (!fs.existsSync(path.join(EVALS, 'projects', c.project))) errs.push(`${at}: fixture projects/${c.project} missing`);
    if (typeof c.prompt !== 'string' || !c.prompt.trim()) errs.push(`${at}: prompt must be a non-empty string`);
    else if (c.prompt.startsWith('-')) errs.push(`${at}: prompt must not start with "-" (would parse as a CLI flag)`);
    for (const k of ['timeout_s', 'max_turns']) if (!Number.isInteger(c[k]) || c[k] <= 0) errs.push(`${at}: ${k} must be a positive integer`);
    if (!Array.isArray(c.checks) || !c.checks.length) {
      errs.push(`${at}: checks must be a non-empty array`);
      return;
    }
    c.checks.forEach((k, j) => {
      const ct = `${at} check #${j}`;
      const allowed = CHECK_KEYS[k && k.type];
      if (!allowed) return errs.push(`${ct}: type must be one of ${Object.keys(CHECK_KEYS).join('|')}`);
      for (const key of Object.keys(k)) if (key !== 'type' && !allowed.includes(key)) errs.push(`${ct}: unknown key "${key}"`);
      if (allowed.includes('path')) {
        const e = checkPath(k.path);
        if (e) errs.push(`${ct}: ${e}`);
      }
      for (const key of ['regex', 'stdout_matches']) {
        if (key === 'regex' && allowed.includes('regex') && typeof k.regex !== 'string') errs.push(`${ct}: regex must be a string`);
        if (typeof k[key] === 'string') {
          try { compile(k[key], key === 'regex' ? k.flags : ''); } catch (e) { errs.push(`${ct}: ${key} does not compile: ${e.message}`); }
        }
      }
      if (k.type === 'command') {
        if (!Array.isArray(k.argv) || !k.argv.length || !k.argv.every((a) => typeof a === 'string')) errs.push(`${ct}: argv must be a non-empty string array`);
        if (!Number.isInteger(k.exit)) errs.push(`${ct}: exit must be an integer`);
      }
    });
    if (typeof c.id === 'string') {
      const g = path.join(EVALS, 'golden', c.id);
      if (!fs.existsSync(path.join(g, 'pass'))) errs.push(`${at}: golden/${c.id}/pass/ missing`);
      if (c.checks.some((k) => k.type === 'output_matches') && !fs.existsSync(path.join(g, 'output.txt'))) errs.push(`${at}: has output_matches checks but golden/${c.id}/output.txt is missing`);
    }
  });
  for (const k of KINDS) if (!suite.cases.some((c) => c.kind === k)) errs.push(`no case covers kind "${k}"`);
  return errs;
}

function loadSuite() {
  const suite = readJson(SUITE_PATH);
  const errs = validateSuite(suite);
  if (errs.length) die(`suite.json invalid — run --validate (${errs[0]})`);
  return suite;
}

// sha256 of suite.json with CRLF→LF, so a Windows checkout and CI agree
const suiteSha = () => crypto.createHash('sha256').update(fs.readFileSync(SUITE_PATH, 'utf8').replace(/\r\n/g, '\n')).digest('hex');

function selectCases(suite, list) {
  if (!list) return suite.cases;
  const want = listOf(list);
  for (const id of want) if (!suite.cases.some((c) => c.id === id)) usage(`unknown case "${id}"`);
  return suite.cases.filter((c) => want.includes(c.id));
}

// ---------------------------------------------------------------------------- checks

let pythonBin;
function resolveBin(name) {
  if (name === 'node') return process.execPath;
  if (name !== 'python3' && name !== 'python') return name;
  if (pythonBin === undefined) {
    pythonBin = ['python3', 'python'].find((b) => spawnSync(b, ['--version'], { encoding: 'utf8' }).status === 0) || name;
  }
  return pythonBin;
}

function resolveFiles(dir, relPath) {
  const segs = relPath.split('/');
  const last = segs.pop();
  const base = path.join(dir, ...segs);
  if (!last.includes('*')) return fs.existsSync(path.join(base, last)) ? [path.join(base, last)] : [];
  const re = new RegExp(`^${last.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isFile() && re.test(e.name)).map((e) => path.join(base, e.name));
}

const readText = (f) => {
  try { return fs.readFileSync(f, 'utf8'); } catch { return null; }
};

function label(k) {
  const what = k.type === 'command' ? k.argv.join(' ') : k.path || '';
  const re = k.regex || k.stdout_matches;
  const s = `${k.type} ${what}${re ? ` /${re}/` : ''}${k.type === 'command' ? ` -> ${k.exit}` : ''}`;
  return s.length > 90 ? `${s.slice(0, 87)}...` : s;
}

function runChecks(dir, output, checks, env) {
  return checks.map((k) => {
    let ok = false;
    if (k.type === 'file_exists') ok = resolveFiles(dir, k.path).length > 0;
    else if (k.type === 'file_matches' || k.type === 'file_not_matches') {
      const re = compile(k.regex, k.flags);
      const hit = resolveFiles(dir, k.path).some((f) => {
        const t = readText(f);
        return t !== null && re.test(t);
      });
      ok = k.type === 'file_matches' ? hit : !hit;
    } else if (k.type === 'output_matches') ok = compile(k.regex, k.flags).test(output || '');
    else if (k.type === 'command') {
      // checks run project code: they never see a credential
      const safeEnv = Object.fromEntries(Object.entries(env || process.env).filter(([n]) => !/TOKEN|KEY|SECRET|PASSWORD|CREDENTIAL/i.test(n)));
      const r = spawnSync(resolveBin(k.argv[0]), k.argv.slice(1), { cwd: dir, env: safeEnv, encoding: 'utf8', timeout: 120000, windowsHide: true });
      ok = !r.error && r.status === k.exit && (!k.stdout_matches || compile(k.stdout_matches).test(r.stdout || ''));
    }
    return { label: label(k), ok };
  });
}

// ---------------------------------------------------------------------------- project copies

function git(dir, args) {
  const r = spawnSync('git', [...GIT_ID, ...args], { cwd: dir, encoding: 'utf8', windowsHide: true });
  if (r.error || r.status !== 0) throw new Error(`git ${args[0]} failed: ${r.error ? r.error.message : (r.stderr || '').trim().split('\n')[0]}`);
}

function prepare(c, { install, env }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soch-eval-'));
  const proj = path.join(tmp, 'project');
  fs.cpSync(path.join(EVALS, 'projects', c.project), proj, { recursive: true });
  if (install) {
    const r = spawnSync(process.execPath, [path.join(REPO, 'bin', 'install.js'), '--project', '--no-archify'], { cwd: proj, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    if (r.error || r.status !== 0) throw new Error(`soch install failed (exit ${r.status}): ${(r.stderr || '').trim().split('\n')[0]}`);
  }
  git(proj, ['init', '-q']);
  for (const [k, v] of [['user.name', 'soch-evals'], ['user.email', 'evals@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git(proj, ['config', k, v]);
  git(proj, ['add', '-A']);
  git(proj, ['commit', '-q', '--allow-empty', '-m', 'eval-base']);
  git(proj, ['tag', 'eval-base']);
  return { tmp, proj };
}

const cleanup = (tmp) => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });

function childEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.TYPESAFE_API_KEY; // evals measure core soch: the optional Jev layer stays off
  return env;
}

// ---------------------------------------------------------------------------- result format 2 (pure)

// a model arm runs the session cases; a band arm (T2) runs the agent cases
const armTakes = (arm, c) => (arm.type === 'band' ? Boolean(c.agent) : !c.agent);

// n, passes, pass_rate and the means count valid runs only (invalid null)
function caseStats(C) {
  const v = ((C && C.runs) || []).filter((r) => !r.invalid);
  const passes = v.filter((r) => r.pass).length;
  const costs = v.map((r) => r.cost_usd).filter(isNum);
  const secs = v.map((r) => r.seconds).filter(isNum);
  return {
    n: v.length,
    passes,
    pass_rate: v.length ? round(passes / v.length, 4) : null,
    mean_seconds: secs.length ? round(mean(secs), 1) : null,
    mean_cost_usd: costs.length ? round(mean(costs), 4) : null,
  };
}

// success_rate = mean of case pass rates; totals count every run, invalid ones included
function armSummary(A) {
  const runs = Object.values(A.cases).flatMap((C) => C.runs || []);
  const valid = runs.filter((r) => !r.invalid);
  const rates = Object.values(A.cases).map(caseStats).filter((s) => s.n > 0).map((s) => s.passes / s.n);
  const costs = runs.map((r) => r.cost_usd).filter(isNum);
  const secs = runs.map((r) => r.seconds).filter(isNum);
  return {
    runs: runs.length,
    valid_runs: valid.length,
    invalid_runs: runs.length - valid.length,
    success_rate: rates.length ? round(mean(rates), 4) : null,
    total_cost_usd: round(sum(costs), 4),
    total_seconds: round(sum(secs), 1),
    mean_cost_usd_per_run: costs.length ? round(mean(costs), 4) : null,
    mean_seconds_per_run: secs.length ? round(mean(secs), 1) : null,
  };
}

// The next (arm, case) slot to run, or null when the plan is done. Rounds go in order, so an
// interrupted run has balanced data. Plain mode: a slot is pending while the case has fewer than r
// valid runs. Rerun mode: rounds 2..repeat cover only cases with a failed valid run. An (arm, case)
// stops after 2 x repeat attempts; a disabled arm gets no more slots.
function pending(planned, result) {
  for (let r = 1; r <= planned.repeat; r++) {
    for (const arm of planned.arms) {
      const A = result.arms[arm.name];
      if (!A || A.disabled) continue;
      for (const id of planned.cases) {
        const C = A.cases[id];
        if (!C) continue;
        const runs = C.runs || [];
        if (runs.length >= 2 * planned.repeat) continue;
        const valid = runs.filter((x) => !x.invalid);
        if (valid.length >= r) continue;
        if (planned.rerun_failed && r >= 2 && !valid.some((x) => !x.pass)) continue;
        return { arm: arm.name, case: id, round: r };
      }
    }
  }
  return null;
}

function refresh(result) {
  for (const A of Object.values(result.arms)) {
    for (const C of Object.values(A.cases)) Object.assign(C, caseStats(C));
    A.summary = armSummary(A);
  }
  result.complete = pending(result.planned, result) === null;
  return result;
}

function newCase(c) {
  return { kind: c.kind, difficulty: c.difficulty ?? null, expect: c.expect ?? null, defect: c.defect ?? null, runs: [], ...caseStats({ runs: [] }) };
}

function initResult(planned, suite, meta) {
  const byId = new Map(suite.cases.map((c) => [c.id, c]));
  const arms = {};
  for (const arm of planned.arms) {
    const cases = {};
    for (const id of planned.cases) if (armTakes(arm, byId.get(id))) cases[id] = newCase(byId.get(id));
    arms[arm.name] = { type: arm.type, disabled: null, cases, summary: null };
  }
  return refresh({
    format: 2, complete: false, stopped: null,
    date: meta.date, soch_version: meta.soch_version, claude_version: meta.claude_version,
    planned, arms,
  });
}

function buildPlan(o, suite, sha) {
  const g = suite.gate;
  const s = o['--gate']
    ? { models: g.models, bands: g.bands, repeat: g.repeat, rerun_failed: g.rerun_failed, budget_usd: g.budget_usd, max_total_usd: g.max_total_usd, pinned_subagents: false }
    : {
      models: listOf(o['--models']), bands: [],
      repeat: '--repeat' in o ? Number(o['--repeat']) : 1,
      rerun_failed: Boolean(o['--rerun-failed']),
      budget_usd: '--budget' in o ? Number(o['--budget']) : null,
      max_total_usd: '--max-total-usd' in o ? Number(o['--max-total-usd']) : null,
      pinned_subagents: Boolean(o['--pin-subagents']),
    };
  if (s.bands.length) usage('band arms (suite.json gate.bands) are not supported by this runner yet');
  return {
    arms: s.models.map((m) => ({ name: m, type: 'model', model: m })),
    cases: selectCases(suite, o['--cases']).map((c) => c.id),
    repeat: s.repeat, rerun_failed: s.rerun_failed,
    budget_usd: s.budget_usd, max_total_usd: s.max_total_usd, pinned_subagents: s.pinned_subagents,
    suite_sha256: sha,
  };
}

function resumeCheck(result, sha) {
  if (!result || result.format !== 2 || !result.planned || !result.arms) usage('only a format-2 result written by this runner can be resumed');
  if (result.planned.suite_sha256 !== sha) usage('suite.json changed since this run started (sha256 differs): start a new run instead of resuming');
  return true;
}

// money already spent; a run with no reported cost counts as the full session budget
function spentUsd(result, budget) {
  let s = 0;
  for (const A of Object.values(result.arms)) for (const C of Object.values(A.cases)) for (const r of C.runs || []) s += isNum(r.cost_usd) ? r.cost_usd : (budget || 0);
  return s;
}

// the total cap holds before every run: spent + one more session budget must stay within it
function budgetAllows(spent, budget, cap) {
  if (cap === null || cap === undefined) return true;
  return spent + (budget || 0) <= cap + EPS;
}

// the run loop's decision before each run: the next slot, null when done, or a stop at the total cap
function nextStep(planned, result) {
  const slot = pending(planned, result);
  if (!slot) return null;
  const spent = spentUsd(result, planned.budget_usd);
  if (!budgetAllows(spent, planned.budget_usd, planned.max_total_usd)) return { stop: 'max-total', spent };
  return slot;
}

// a format-1 file (one run per model x case) seen through the format-2 shape, for --tiers and --plan
function normalize(res) {
  if (res && res.format === 2) return res;
  const arms = {};
  for (const [m, M] of Object.entries((res && res.models) || {})) {
    const cases = {};
    for (const [id, r] of Object.entries(M.cases || {})) {
      cases[id] = { kind: r.kind, runs: [{ pass: Boolean(r.pass), seconds: r.seconds, cost_usd: r.cost_usd, invalid: null }] };
    }
    arms[m] = { type: 'model', disabled: null, cases };
  }
  return { format: 1, complete: true, arms };
}

// ---------------------------------------------------------------------------- noise rule (pure)

function compare(base, now, reg) {
  const inconclusive = (why) => ({ code: 4, rows: [], findings: [], message: `inconclusive: ${why}` });
  if (!now) return inconclusive('the result file is missing');
  if (now.format !== 2) return inconclusive('the result is not format 2: produce it with this runner');
  if (now.complete !== true) return inconclusive(`the result is incomplete${now.stopped ? ` (stopped: ${now.stopped})` : ''}: finish it with --run --resume`);
  if (!base) return inconclusive('no baseline to compare with');
  if (base.format !== 2) return inconclusive('the baseline is format 1 (one run per case): re-measure it as format 2 (D-028)');
  if (base.complete !== true) return inconclusive('the baseline is incomplete');
  const rows = [];
  const findings = [];
  let shared = 0;
  let regressed = 0;
  let undecided = 0;
  for (const [name, A] of Object.entries(now.arms)) {
    const B = base.arms && base.arms[name];
    if (!B) continue;
    const ids = Object.keys(A.cases).filter((id) => id in (B.cases || {}));
    if (!ids.length) continue;
    shared += ids.length;
    const judged = [];
    const why = [];
    let caseRegs = 0;
    let held = 0;
    for (const id of ids) {
      const b = caseStats(B.cases[id]);
      const a = caseStats(A.cases[id]);
      const hold = [[b, base.planned.repeat, 'baseline'], [a, now.planned.repeat, 'now']]
        .find(([s, rep]) => s.n === 0 || (s.passes < s.n && s.n < rep));
      if (hold) {
        held++;
        findings.push(`INCONCLUSIVE ${name}/${id}: ${hold[2]} has ${hold[0].passes}/${hold[0].n} valid runs (a failure or none, and fewer than ${hold[1]})`);
        continue;
      }
      if (b.passes / b.n - a.passes / a.n - reg.rate_drop > EPS) {
        caseRegs++;
        findings.push(`REGRESSION ${name}/${id}: pass rate ${b.passes}/${b.n} -> ${a.passes}/${a.n} (drop > ${reg.rate_drop})`);
      }
      judged.push({ b, a });
    }
    if (caseRegs) why.push(`${caseRegs} case(s)`);
    const mb = mean(judged.map((x) => x.b.passes / x.b.n));
    const ma = mean(judged.map((x) => x.a.passes / x.a.n));
    if (judged.length && mb - ma - reg.suite_drop > EPS) why.push(`mean pass rate drop > ${reg.suite_drop}`);
    const sums = (key) => {
      const both = judged.filter((x) => isNum(x.b[key]) && isNum(x.a[key]));
      return [sum(both.map((x) => x.b[key])), sum(both.map((x) => x.a[key]))];
    };
    const [cb, ca] = sums('mean_cost_usd');
    const [tb, ta] = sums('mean_seconds');
    if (pct(ca, cb) - reg.cost_pct > EPS) why.push(`cost > +${reg.cost_pct}%`);
    if (pct(ta, tb) - reg.time_pct > EPS) why.push(`time > +${reg.time_pct}%`);
    if (why.length) regressed++;
    if (held) undecided++;
    const sign = (x) => `${x >= 0 ? '+' : ''}${fmt(x, 0)}%`;
    rows.push([name, `${judged.length}/${ids.length}`,
      judged.length ? `${fmt(mb * 100, 1)}% -> ${fmt(ma * 100, 1)}%` : '-',
      `${fmt(cb, 4)} -> ${fmt(ca, 4)} (${sign(pct(ca, cb))})`,
      `${fmt(tb, 0)} -> ${fmt(ta, 0)} (${sign(pct(ta, tb))})`,
      why.length ? `REGRESSION: ${why.join(', ')}` : held ? `inconclusive (${held} case(s))` : 'ok']);
  }
  if (!shared) return inconclusive('no arm and case in common with the baseline');
  const code = regressed ? 1 : undecided ? 4 : 0;
  const message = code === 1 ? `regression in ${regressed} arm(s)` : code === 4 ? 'inconclusive: a case has a failure and too few valid runs to judge' : 'no regression';
  return { code, rows, findings, message };
}

// ---------------------------------------------------------------------------- tiers and plan (pure)

function tiersTable(res) {
  const r = normalize(res);
  const arms = Object.entries(r.arms || {}).filter(([, A]) => A.type === 'model');
  const kinds = [...KINDS];
  for (const [, A] of arms) for (const C of Object.values(A.cases)) if (C.kind && !kinds.includes(C.kind)) kinds.push(C.kind);
  const out = [];
  for (const kind of kinds) {
    const stats = arms.map(([m, A]) => {
      const ss = Object.values(A.cases).filter((C) => C.kind === kind).map(caseStats).filter((s) => s.n > 0);
      if (!ss.length) return null;
      return { m, rate: mean(ss.map((s) => s.passes / s.n)), cost: sum(ss.map((s) => s.mean_cost_usd || 0)) };
    }).filter(Boolean);
    if (!stats.length) continue;
    const best = Math.max(...stats.map((s) => s.rate));
    const pick = stats.filter((s) => Math.abs(s.rate - best) < EPS).sort((x, y) => x.cost - y.cost)[0];
    out.push({ kind, best, pick: best > 0 ? pick.m : null, cost: pick.cost, all: stats });
  }
  return out;
}

function lookupEstimate(srcs, arm, id) {
  for (const s of srcs) {
    const C = s.arms && s.arms[arm] && s.arms[arm].cases[id];
    if (!C) continue;
    const st = caseStats(C);
    if (st.n && isNum(st.mean_cost_usd) && isNum(st.mean_seconds)) return { cost: st.mean_cost_usd, seconds: st.mean_seconds, rate: st.passes / st.n };
  }
  for (const s of srcs) {
    const A = s.arms && s.arms[arm];
    if (!A) continue;
    const v = Object.values(A.cases).flatMap((C) => C.runs || []).filter((r) => !r.invalid && isNum(r.cost_usd) && isNum(r.seconds));
    if (v.length) return { cost: mean(v.map((r) => r.cost_usd)), seconds: mean(v.map((r) => r.seconds)), rate: v.filter((r) => r.pass).length / v.length };
  }
  return null;
}

// Per arm: runs (plain: cases x repeat; rerun: one pass minimum, repeat passes maximum, and the
// expected value sum of 1 + (repeat - 1) x (1 - rate)), and, with sources, cost and seconds.
function planEstimate(planned, armCases, sources = []) {
  const srcs = sources.map(normalize);
  return planned.arms.map((arm) => {
    const ids = armCases[arm.name] || [];
    const e = { arm: arm.name, cases: ids.length, runs_min: 0, runs_max: 0, runs_expected: 0, cost_min: 0, cost_max: 0, cost_expected: 0, seconds_min: 0, seconds_max: 0, seconds_expected: 0, unknown: 0 };
    for (const id of ids) {
      const est = srcs.length ? lookupEstimate(srcs, arm.name, id) : null;
      const lo = planned.rerun_failed ? 1 : planned.repeat;
      const hi = planned.repeat;
      const ex = planned.rerun_failed ? 1 + (planned.repeat - 1) * (1 - (est ? est.rate : 1)) : planned.repeat;
      e.runs_min += lo;
      e.runs_max += hi;
      e.runs_expected += ex;
      if (!est) { e.unknown++; continue; }
      e.cost_min += est.cost * lo; e.cost_max += est.cost * hi; e.cost_expected += est.cost * ex;
      e.seconds_min += est.seconds * lo; e.seconds_max += est.seconds * hi; e.seconds_expected += est.seconds * ex;
    }
    e.estimated = srcs.length > 0;
    e.lower_bound = e.estimated && e.unknown > 0;
    return e;
  });
}

// ---------------------------------------------------------------------------- output

function table(rows) {
  const w = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length)));
  rows.forEach((r, n) => {
    console.log(r.map((c, i) => String(c).padEnd(w[i])).join('  ').trimEnd());
    if (n === 0) console.log(w.map((x) => '-'.repeat(x)).join('  '));
  });
}

function pct(a, b) { return b > 0 ? ((a - b) / b) * 100 : 0; }
function fmt(n, d = 2) { return typeof n === 'number' ? n.toFixed(d) : '-'; }

// ---------------------------------------------------------------------------- modes

function validate(o) {
  const suite = readJson(SUITE_PATH);
  const errs = validateSuite(suite);
  if (errs.length) {
    errs.forEach((e) => console.error(`  x ${e}`));
    console.error(`suite.json: ${errs.length} problem(s)`);
    return 1;
  }
  const env = childEnv();
  const rows = [['case', 'kind', 'checks', 'golden', 'bare fixture']];
  let bad = 0;
  for (const c of selectCases(suite, o['--cases'])) {
    const g = prepare(c, { install: false, env });
    let golden;
    try {
      fs.cpSync(path.join(EVALS, 'golden', c.id, 'pass'), g.proj, { recursive: true, force: true });
      const out = readText(path.join(EVALS, 'golden', c.id, 'output.txt')) || '';
      golden = runChecks(g.proj, out, c.checks, env).filter((r) => !r.ok);
    } finally { cleanup(g.tmp); }
    const b = prepare(c, { install: false, env });
    let bare;
    try { bare = runChecks(b.proj, '', c.checks, env).filter((r) => !r.ok); } finally { cleanup(b.tmp); }
    const ok = !golden.length && bare.length > 0;
    if (!ok) bad++;
    rows.push([c.id, c.kind, c.checks.length,
      golden.length ? `FAIL: ${golden[0].label}` : 'pass',
      bare.length ? `fails ${bare.length}/${c.checks.length} (ok)` : 'PASSES (bad: checks cannot fail)']);
  }
  table(rows);
  console.log(bad ? `\nvalidate: ${bad} case(s) broken` : `\nvalidate: ok (${rows.length - 1} cases, kinds: ${KINDS.join(', ')})`);
  return bad ? 1 : 0;
}

function parseResult(stdout) {
  const t = (stdout || '').trim();
  for (const cand of [t, t.split('\n').filter((l) => l.trim().startsWith('{')).pop()]) {
    try { if (cand) return JSON.parse(cand); } catch { /* try next */ }
  }
  return null;
}

const samePath = (a, b) => (process.platform === 'win32' ? path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase() : path.resolve(a) === path.resolve(b));

function refuseBaseline(p) {
  if (samePath(p, BASELINE_PATH)) usage('run.js never writes evals/baseline.json: write the result elsewhere and copy a complete one there by hand');
}

function outPath(given, date) {
  if (given) {
    const p = path.resolve(given);
    refuseBaseline(p);
    if (fs.existsSync(p)) usage(`${given} exists: choose a new file, or continue that run with --run --resume ${given}`);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    return p;
  }
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  let p = path.join(RESULTS_DIR, `${date.slice(0, 10)}.json`);
  if (fs.existsSync(p)) p = path.join(RESULTS_DIR, `${date.slice(0, 19).replace(/[:T]/g, '-')}.json`);
  if (fs.existsSync(p)) usage(`${rel(p)} exists: pass --out`);
  return p;
}

// write a temp file, then rename it: an interrupted write never leaves a torn result
function writeAtomic(file, obj) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(obj, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

function runOnce(arm, c, planned, o) {
  // --pin-subagents: the variable alone loses to every frontmatter model; FORCE makes it win (2.1.257+)
  const env = childEnv(planned.pinned_subagents && arm.type === 'model' ? { CLAUDE_CODE_SUBAGENT_MODEL: arm.model, CLAUDE_CODE_SUBAGENT_MODEL_FORCE: '1' } : {});
  const rec = { pass: false, verdict: null, outcome: null, failed_checks: [], seconds: 0, cost_usd: null, turns: null, error: null, invalid: null, models_used: [] };
  let prep;
  try {
    prep = prepare(c, { install: true, env });
  } catch (e) {
    rec.error = e.message;
    rec.invalid = 'setup failed';
    rec.failed_checks = ['(setup failed)'];
    rec.cost_usd = 0; // claude never started
    return rec;
  }
  try {
    const args = ['-p', c.prompt, '--model', arm.model, '--output-format', 'json', '--max-turns', String(c.max_turns),
      '--permission-mode', 'bypassPermissions', '--permission-prompts', 'none', '--setting-sources', 'project,local',
      '--no-session-persistence'];
    if (planned.budget_usd) args.push('--max-budget-usd', String(planned.budget_usd));
    args.push('--disallowedTools', 'AskUserQuestion'); // variadic: keep last
    const t0 = Date.now();
    const r = spawnSync('claude', args, { cwd: prep.proj, env, encoding: 'utf8', timeout: c.timeout_s * 1000, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    rec.seconds = Math.round((Date.now() - t0) / 100) / 10;
    const j = parseResult(r.stdout);
    if (j) {
      rec.cost_usd = isNum(j.total_cost_usd) ? j.total_cost_usd : null;
      rec.turns = isNum(j.num_turns) ? j.num_turns : null;
      rec.models_used = Object.keys(j.modelUsage || {});
      if (j.is_error || (j.subtype && j.subtype !== 'success')) rec.error = String(j.subtype || 'error') + (j.api_error_status ? ` (api ${j.api_error_status})` : '');
      if (j.api_error_status !== undefined && j.api_error_status !== null) rec.invalid = `api error ${j.api_error_status}`;
    }
    const timedOut = Boolean(r.error && r.error.code === 'ETIMEDOUT');
    if (timedOut) rec.error = `timeout after ${c.timeout_s}s`;
    else if (r.error) {
      rec.error = `spawn: ${r.error.code || r.error.message}`;
      rec.invalid = rec.error;
    } else if (!j) rec.error = `no JSON result (exit ${r.status})`;
    const checks = runChecks(prep.proj, j && typeof j.result === 'string' ? j.result : '', c.checks, env);
    rec.failed_checks = checks.filter((k) => !k.ok).map((k) => k.label);
    rec.pass = !rec.failed_checks.length && !timedOut && !rec.invalid;
  } finally {
    if (o['--keep']) console.log(`\n      kept: ${prep.proj}`);
    else cleanup(prep.tmp);
  }
  return rec;
}

function summarize(result) {
  const rows = [['arm', 'cases', 'runs (invalid)', 'success', 'cost $', 'seconds', 'cases with a failure']];
  for (const [name, A] of Object.entries(result.arms)) {
    const s = A.summary;
    rows.push([name, Object.keys(A.cases).length, `${s.runs} (${s.invalid_runs})`,
      s.success_rate === null ? '-' : `${fmt(s.success_rate * 100, 1)}%`, fmt(s.total_cost_usd, 4), fmt(s.total_seconds, 1),
      Object.entries(A.cases).filter(([, C]) => C.passes < C.n).map(([id, C]) => `${id} ${C.passes}/${C.n}`).join(', ') || '-']);
  }
  console.log('');
  table(rows);
}

function run(o) {
  const suite = loadSuite();
  const sha = suiteSha();
  let result = null;
  let planned;
  let out;
  if (o['--resume']) {
    out = path.resolve(o['--resume']);
    refuseBaseline(out);
    if (!fs.existsSync(out)) usage(`no such file: ${o['--resume']}`);
    result = readJson(out);
    resumeCheck(result, sha);
    planned = result.planned;
    if ('--max-total-usd' in o) {
      if (!planned.budget_usd) usage('--max-total-usd needs a per-session budget, and this run has none');
      planned.max_total_usd = Number(o['--max-total-usd']);
    }
  } else planned = buildPlan(o, suite, sha);
  const date = new Date().toISOString();
  if (!result) out = outPath(o['--out'], date);
  const ver = spawnSync('claude', ['--version'], { encoding: 'utf8', windowsHide: true });
  if (ver.error || ver.status !== 0) die('the claude CLI was not found on PATH (needed for --run)', 1);
  const claudeVersion = ver.stdout.trim().split('\n')[0];
  if (!result) {
    result = initResult(planned, suite, { date, soch_version: readJson(path.join(REPO, 'package.json')).version, claude_version: claudeVersion });
  } else if (result.claude_version !== claudeVersion) console.log(`note: this run started on ${result.claude_version}; resuming on ${claudeVersion}`);
  result.stopped = null;
  refresh(result);
  writeAtomic(out, result);
  const byId = new Map(suite.cases.map((c) => [c.id, c]));
  console.log(`soch ${result.soch_version} · ${claudeVersion} · arms ${planned.arms.map((a) => a.name).join(',')} · ${planned.cases.length} case(s) · repeat ${planned.repeat}${planned.rerun_failed ? ' (re-run failed cases)' : ''} · ${planned.budget_usd ? `$${planned.budget_usd}/session` : 'no session budget'} · ${planned.max_total_usd ? `cap $${planned.max_total_usd}` : 'no total cap'} — this spends real money`);
  for (;;) {
    const slot = nextStep(planned, result);
    if (!slot) break;
    if (slot.stop) {
      result.stopped = slot.stop;
      writeAtomic(out, result);
      summarize(result);
      console.log(`\nstopped: $${fmt(slot.spent, 2)} spent + $${planned.budget_usd} for the next session would pass the $${planned.max_total_usd} cap.`);
      console.log(`the file is incomplete and resumable: node evals/run.js --run --resume ${rel(out)} [--max-total-usd <higher>]`);
      return 3;
    }
    const arm = planned.arms.find((a) => a.name === slot.arm);
    const C = result.arms[arm.name].cases[slot.case];
    process.stdout.write(`  [${arm.name}] ${slot.case} run ${C.runs.length + 1} (round ${slot.round}) ... `);
    const rec = runOnce(arm, byId.get(slot.case), planned, o);
    C.runs.push(rec);
    refresh(result);
    writeAtomic(out, result);
    console.log(`${rec.invalid ? 'INVALID' : rec.pass ? 'PASS' : 'FAIL'}  ${rec.seconds}s  $${fmt(rec.cost_usd, 4)}  turns ${rec.turns ?? '-'}${rec.error ? `  (${rec.error})` : ''}`);
  }
  summarize(result);
  console.log(`\nwrote ${rel(out)} (complete)`);
  return 0;
}

function plan(o) {
  const suite = loadSuite();
  const planned = buildPlan(o, suite, suiteSha());
  const byId = new Map(suite.cases.map((c) => [c.id, c]));
  const armCases = Object.fromEntries(planned.arms.map((a) => [a.name, planned.cases.filter((id) => armTakes(a, byId.get(id)))]));
  const files = o['--estimate-from'] ? listOf(o['--estimate-from']) : [];
  const est = planEstimate(planned, armCases, files.map((f) => readJson(path.resolve(f))));
  console.log(`plan: ${planned.arms.length} arm(s) · ${planned.cases.length} case(s) · repeat ${planned.repeat}${planned.rerun_failed ? ', failed cases re-run' : ''} · ${planned.budget_usd ? `$${planned.budget_usd}/session` : 'no session budget'} · ${planned.max_total_usd ? `hard cap $${planned.max_total_usd}` : 'no total cap'}`);
  const rr = (e) => (planned.rerun_failed ? `${e.runs_min}-${e.runs_max} (expected ${fmt(e.runs_expected, 1)})` : String(e.runs_max));
  const head = ['arm', 'cases', 'runs'];
  if (files.length) head.push('cost $ min / expected / max', 'minutes min / expected / max');
  const rows = [head];
  const tot = { runs_min: 0, runs_max: 0, runs_expected: 0, cost_min: 0, cost_max: 0, cost_expected: 0, seconds_min: 0, seconds_max: 0, seconds_expected: 0, cases: 0 };
  for (const e of est) {
    for (const k of Object.keys(tot)) tot[k] += e[k];
    const row = [e.arm, e.cases, rr(e)];
    if (files.length) {
      const lb = e.lower_bound ? ` (lower bound: ${e.unknown} case(s) "?")` : '';
      row.push(`${fmt(e.cost_min)} / ${fmt(e.cost_expected)} / ${fmt(e.cost_max)}${lb}`,
        `${fmt(e.seconds_min / 60, 0)} / ${fmt(e.seconds_expected / 60, 0)} / ${fmt(e.seconds_max / 60, 0)}`);
    }
    rows.push(row);
  }
  const totRow = ['total', tot.cases, rr(tot)];
  if (files.length) {
    const lb = est.some((e) => e.lower_bound) ? ' (lower bound)' : '';
    totRow.push(`${fmt(tot.cost_min)} / ${fmt(tot.cost_expected)} / ${fmt(tot.cost_max)}${lb}`,
      `${fmt(tot.seconds_min / 60, 0)} / ${fmt(tot.seconds_expected / 60, 0)} / ${fmt(tot.seconds_max / 60, 0)}`);
  }
  rows.push(totRow);
  table(rows);
  if (planned.max_total_usd) console.log(`\nthe run stops before any session that could take the spend past $${planned.max_total_usd} (exit 3, resumable).`);
  if (files.length) console.log(`estimated from ${files.join(', ')}; offline, nothing was run.`);
  return 0;
}

function compareMode(o) {
  const nowPath = path.resolve(o['--compare']);
  const basePath = path.resolve(o['--baseline'] || BASELINE_PATH);
  const now = fs.existsSync(nowPath) ? readJson(nowPath) : null;
  const base = fs.existsSync(basePath) ? readJson(basePath) : null;
  const suite = readJson(SUITE_PATH);
  const errs = validateBlocks(suite);
  if (errs.length) die(`suite.json invalid — run --validate (${errs[0]})`);
  const r = compare(base, now, suite.regression);
  const reg = suite.regression;
  if (r.rows.length) {
    console.log(`noise rule (D-028): case drop > ${reg.rate_drop}, arm mean drop > ${reg.suite_drop}, cost > +${reg.cost_pct}%, time > +${reg.time_pct}% (valid runs, shared arms and cases)`);
    table([['arm', 'judged cases', 'mean pass rate base -> now', 'cost $ (sum of case means)', 'time s (sum of case means)', 'status'], ...r.rows]);
  }
  for (const f of r.findings) console.log(`  ${f}`);
  console.log(`\ncompare: ${r.message}${r.code === 4 && !now ? ` (${rel(nowPath)})` : r.code === 4 && !base ? ` (${rel(basePath)})` : ''}`);
  return r.code;
}

function tiers(o) {
  const res = readJson(o['--tiers']);
  if (res.format === 2 && !res.complete) console.log('note: this result is incomplete; rates cover the runs it has');
  const t = tiersTable(res);
  if (!t.length) {
    console.log('no model-arm cases in this result file');
    return 0;
  }
  table([['kind', 'best success', 'cheapest at best', 'its cost $ (sum of case means)', 'all models (success, $)'],
    ...t.map((x) => [x.kind, `${fmt(x.best * 100, 0)}%`, x.pick || '(none succeeds)', fmt(x.cost, 4),
      x.all.map((s) => `${s.m} ${fmt(s.rate * 100, 0)}% $${fmt(s.cost, 3)}`).join('; ')])]);
  return 0;
}

// ---------------------------------------------------------------------------- main

function main(argv) {
  try {
    const { mode, o } = parseArgs(argv);
    if (mode === '--help') {
      console.log(HELP);
      return 0;
    }
    return { '--validate': validate, '--run': run, '--plan': plan, '--compare': compareMode, '--tiers': tiers }[mode](o);
  } catch (e) {
    if (e instanceof UsageError) {
      console.error(`error: ${e.message}`);
      return 2;
    }
    throw e;
  }
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = {
  parseArgs, validateSuite, pending, caseStats, armSummary, compare, budgetAllows, planEstimate, tiersTable,
  spentUsd, nextStep, refresh, initResult, resumeCheck, normalize, UsageError, KINDS, BANDS,
};
