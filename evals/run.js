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
const KINDS = ['kickoff', 'cycle', 'debug', 'verify', 'execute'];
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
const CASE_KEYS = ['id', 'kind', 'project', 'agent', 'difficulty', 'expect', 'defect', 'seed', 'remove', 'prompt', 'timeout_s', 'max_turns', 'checks'];
const SEEDS = path.join(EVALS, 'seeds');
const ROUTING_PATH = path.join(REPO, 'scripts', 'routing.json');
// an agent case runs the role itself (claude -p --agent); its kind and its band role in routing.json
const AGENT_KIND = { 'soch-code-verifier': 'verify', 'soch-executor': 'execute' };
const AGENT_ROLE = { 'soch-code-verifier': 'verifier', 'soch-executor': 'executor' };
const EXPECTS = ['PASS', 'FAIL'];
const DEFECTS = ['exists', 'substantive', 'wired', 'data_flows'];
const OUTCOMES = ['caught', 'wrong_reason', 'false_pass', 'correct', 'false_fail', 'no_verdict'];
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const BAND_MISS = 'band model not used';
const BARE_FAIL = 'VERDICT: FAIL (1 blockers)';
const REGRESSION_KEYS = ['rate_drop', 'suite_drop', 'cost_pct', 'time_pct'];
// W7 (round 3): --compare's regression exit code, one Node never uses on its own (it exits 1 on a syntax error or a missing file)
const REGRESSION = 20; // W3 (round 4): outside the 1-14 Node uses for its own failures
const GATE_KEYS = ['models', 'bands', 'repeat', 'rerun_failed', 'budget_usd', 'max_total_usd'];
const GIT_ID = ['-c', 'user.name=soch-evals', '-c', 'user.email=evals@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false'];

const HELP = `soch evals — fixed evaluation suite (see evals/README.md)

  node evals/run.js --validate [--cases a,b]
      Offline, no credentials (CI). Checks suite.json, fixtures, seeds and regexes, then proves
      every case's checks can PASS (fixture + seed + golden/<id>/pass overlay and/or
      golden/<id>/output.txt) and can FAIL (bare, seeded fixture). For a case with "expect" it
      also proves the checks reject the opposite verdict and, for an agent FAIL case, a FAIL
      that does not name the defect. Then it installs soch once per (agent, band) and proves
      the installed frontmatter equals the band's pair in scripts/routing.json (6 installs).
      Exit 0 only if all of that holds.

  node evals/run.js --run (--models m1,m2 | --bands b1,b2 | both) [--cases a,b] [--repeat n]
                    [--rerun-failed] [--budget usd] [--max-total-usd usd] [--pin-subagents]
                    [--keep] [--out file]
      Runs Claude Code headless per arm x case x run, each in a throwaway copy of the fixture
      with soch installed per-project. A model arm (--models) runs the session cases at that
      session model. A band arm (--bands lite,standard,deep → arm "band:<b>") runs the agent
      cases as "claude -p --agent <agent> --model <m> --effort <e>", with the agent's pair from
      scripts/routing.json also written into the copy's installed frontmatter; a run whose
      modelUsage lacks the band's model is invalid ("${BAND_MISS}"), and an arm whose first
      two runs are both invalid for that reason is disabled. COSTS REAL MONEY. Writes a format-2 result
      to evals/results/<UTC date>.json (or --out, which must not exist yet) after EVERY run (a temp
      file, then a rename), with "complete": false until every planned run is done. It never
      writes evals/baseline.json: a person copies a complete result there.
      --repeat n          runs per case (default 1, at most ${MAX_REPEAT})
      --rerun-failed      run every case once, then re-run only the cases with a failed run, up
                          to n runs (the gate's mode)
      --budget usd        per-session cap (claude --max-budget-usd)
      --max-total-usd usd cap for the whole run; needs --budget. Before each run the runner stops
                          if spent + 1.25 x budget > cap (a run with no reported cost counts as the
                          full budget): exit 3, and the file stays resumable. The 25% margin covers a
                          session that overshoots its own --max-budget-usd; one that overshoots by
                          more can still pass the cap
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

  node evals/run.js --plan (--models m1,m2 [--bands b1,b2] [--cases a,b] [--repeat n] [--rerun-failed]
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
      Inconclusive: a case with a failure and fewer than repeat valid runs, an incomplete,
      malformed or format-1 file, a missing baseline, no arm and case in common, or an arm or
      case of the baseline that the result lacks (named in the output; a case only in the
      result is listed as new and judged nothing).

  node evals/run.js --tiers <result.json>
      Model arms only, per case kind: the cheapest model whose success rate equals the best one.

  node evals/run.js --report <result.json>
      Offline, any format-2 file (an incomplete one says so first). Per arm: runs, valid,
      invalid, success, total and mean cost and time. Case x arm: passes/n, mean s, mean $.
      Band arm x case difficulty, per kind: success, mean s and mean $ per run, one row per
      exact score and one per D-018 band of the score (cut-offs from scripts/routing.json).
      Verifier quality per arm: false-pass rate (false_pass / valid FAIL-expected runs),
      false-fail rate (false_fail / valid PASS-expected runs), wrong_reason and no_verdict
      counts, then the same per defect level. Each run's verdict is the last
      "VERDICT: PASS|FAIL" in the session's final text.

  node evals/run.js --help

Exit codes
  --run       0 complete · 1 the claude CLI is missing · 2 usage or invalid suite ·
              3 stopped at --max-total-usd (resumable with --resume)
  --compare   0 no regression · 20 regression · 4 inconclusive · 2 usage or unreadable file · 5 unexpected error
  --validate  0 ok · 1 a broken case or suite
  --plan, --tiers, --report   0 ok · 2 usage
  any mode    5 an unexpected error (never 20, so it is never read as a regression)`;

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
  '--validate': 0, '--run': 0, '--plan': 0, '--compare': 1, '--tiers': 1, '--report': 1, '--help': 0, '-h': 0,
  '--models': 1, '--bands': 1, '--cases': 1, '--repeat': 1, '--rerun-failed': 0, '--budget': 1, '--max-total-usd': 1,
  '--pin-subagents': 0, '--keep': 0, '--out': 1, '--gate': 0, '--resume': 1, '--estimate-from': 1, '--baseline': 1,
};
const SELECTION = ['--models', '--bands', '--repeat', '--rerun-failed', '--budget', '--max-total-usd'];
const MODE_OPTS = {
  '--validate': ['--cases'],
  '--run': [...SELECTION, '--cases', '--pin-subagents', '--keep', '--out', '--gate', '--resume'],
  '--plan': [...SELECTION, '--cases', '--gate', '--estimate-from'],
  '--compare': ['--baseline'],
  '--tiers': [],
  '--report': [],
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
  if (modes.length !== 1) usage('choose exactly one of --validate, --run, --plan, --compare, --tiers, --report (see --help)');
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
  if ((mode === '--run' || mode === '--plan') && !o['--gate'] && !o['--resume'] && !o['--models'] && !o['--bands']) {
    usage(`${mode} needs --models or --bands${mode === '--run' ? ', --gate or --resume' : ' or --gate'} (see --help)`);
  }
  if ('--bands' in o) {
    const bs = listOf(o['--bands']);
    if (!bs.length) usage('--bands needs at least one band');
    for (const b of bs) if (!BANDS.includes(b)) usage(`unknown band "${b}" (allowed: ${BANDS.join(', ')})`);
    if (new Set(bs).size !== bs.length) usage('--bands lists a band twice');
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

// SC: agent, difficulty, expect, defect, seed, remove (D-028)
function validateAgentKeys(c, at) {
  const errs = [];
  if ('agent' in c) {
    if (!Object.hasOwn(AGENT_KIND, c.agent)) errs.push(`${at}: agent must be one of ${Object.keys(AGENT_KIND).join('|')}`);
    else {
      if (c.kind !== AGENT_KIND[c.agent]) errs.push(`${at}: agent ${c.agent} needs kind "${AGENT_KIND[c.agent]}"`);
      if (!fs.existsSync(path.join(REPO, 'agents', `${c.agent}.md`))) errs.push(`${at}: agents/${c.agent}.md missing`);
    }
    if (!('difficulty' in c)) errs.push(`${at}: an agent case needs "difficulty" (its D-018 score, 0-8)`);
  }
  // kind execute exists only as the executor role run as the session
  if (c.kind === 'execute' && c.agent !== 'soch-executor') errs.push(`${at}: kind execute needs "agent": "soch-executor"`);
  if ('difficulty' in c && !(Number.isInteger(c.difficulty) && c.difficulty >= 0 && c.difficulty <= 8)) errs.push(`${at}: difficulty must be an integer from 0 to 8`);
  if ('expect' in c) {
    if (!EXPECTS.includes(c.expect)) errs.push(`${at}: expect must be PASS or FAIL`);
    if (c.kind !== 'verify') errs.push(`${at}: expect is allowed only on kind verify`);
  } else if (c.kind === 'verify' && 'agent' in c) errs.push(`${at}: an agent verify case needs "expect" (PASS or FAIL)`);
  if ('defect' in c && !DEFECTS.includes(c.defect)) errs.push(`${at}: defect must be one of ${DEFECTS.join('|')}`);
  if (c.expect === 'FAIL' && !('defect' in c)) errs.push(`${at}: expect FAIL needs "defect" (its ladder level)`);
  if ('defect' in c && c.expect !== 'FAIL') errs.push(`${at}: defect is allowed only with expect FAIL`);
  const proj = typeof c.project === 'string' ? path.join(EVALS, 'projects', c.project) : null;
  let seedDir = null;
  if ('seed' in c) {
    if (typeof c.seed !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(c.seed)) errs.push(`${at}: seed must be a directory name under evals/seeds/`);
    else if (!fs.existsSync(path.join(SEEDS, c.seed))) errs.push(`${at}: unknown seed "${c.seed}" (evals/seeds/${c.seed}/ missing)`);
    else seedDir = path.join(SEEDS, c.seed);
  }
  if ('remove' in c) {
    if (!Array.isArray(c.remove) || !c.remove.length) errs.push(`${at}: remove must be a non-empty array of paths`);
    else for (const p of c.remove) {
      const e = checkPath(p) || (p.includes('*') ? `path "${p}" must not contain "*"` : null);
      if (e) errs.push(`${at}: remove: ${e}`);
      else if (proj && !fs.existsSync(path.join(proj, p)) && !(seedDir && fs.existsSync(path.join(seedDir, p)))) errs.push(`${at}: remove: "${p}" is not in the fixture after the seed`);
    }
  }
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
    errs.push(...validateAgentKeys(c, at));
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
      if (!fs.existsSync(path.join(g, 'pass')) && !fs.existsSync(path.join(g, 'output.txt'))) errs.push(`${at}: golden/${c.id}/pass/ or golden/${c.id}/output.txt must exist`);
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

// ---------------------------------------------------------------------------- bands (BA)

// [model, effort] for an agent at a band, from the committed scripts/routing.json
// (bands.<lite|standard|deep>.<executor|verifier>) — the single reader; nothing is hard-coded
function bandPair(routing, agent, band) {
  const role = AGENT_ROLE[agent];
  if (!role) usage(`no band role for agent "${agent}"`);
  if (!BANDS.includes(band)) usage(`unknown band "${band}"`);
  const p = routing && routing.bands && routing.bands[band] && routing.bands[band][role];
  if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== 'string' || !ALIAS_RE.test(p[0]) || !EFFORTS.includes(p[1])) {
    usage(`scripts/routing.json: bands.${band}.${role} must be a [model, effort] pair (effort one of ${EFFORTS.join('|')})`);
  }
  return [p[0], p[1]];
}

let routingCache = null;
const loadRouting = () => routingCache || (routingCache = readJson(ROUTING_PATH));

// the D-018 cut-offs [lo, hi] from scripts/routing.json (bands.cutoffs)
function routingCutoffs(routing = loadRouting()) {
  const c = routing && routing.bands && routing.bands.cutoffs;
  if (!Array.isArray(c) || c.length !== 2 || !c.every(isNum) || !(c[0] < c[1])) usage('scripts/routing.json: bands.cutoffs must be two ascending numbers');
  return c;
}

const bandArm = (routing, band) => ({
  name: `band:${band}`, type: 'band', band,
  pairs: Object.fromEntries(Object.keys(AGENT_ROLE).map((a) => [a, bandPair(routing, a, band)])),
});

const FM_RE = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;

// Sets `model:` and `effort:` in an agent file's leading frontmatter; EOLs kept. The installer
// refuses profile values for the two banded agents (D-026), so a band run sets them in its own
// throwaway copy: frontmatter and the --model/--effort flags then agree.
function setFrontmatter(text, [model, effort]) {
  const m = text.match(FM_RE);
  if (!m) throw new Error('no frontmatter');
  let fm = m[0];
  for (const [k, v] of [['model', model], ['effort', effort]]) {
    const re = new RegExp(`^${k}:[^\\r\\n]*`, 'm');
    if (!re.test(fm)) throw new Error(`no ${k}: line in frontmatter`);
    fm = fm.replace(re, `${k}: ${v}`);
  }
  return fm + text.slice(m[0].length);
}

function readFrontmatter(text) {
  const m = (text || '').match(FM_RE);
  const get = (k) => { const x = m && m[0].match(new RegExp(`^${k}:[ \\t]*([^\\r\\n]*?)[ \\t]*$`, 'm')); return x ? x[1] : null; };
  return { model: get('model'), effort: get('effort') };
}

const installedAgent = (proj, agent) => path.join(proj, '.claude', 'agents', `${agent}.md`);

// alias match against the full model id: "sonnet" is in claude-sonnet-5-5, "opus" is not
const usedModel = (modelsUsed, alias) => (modelsUsed || []).some((id) => id.includes(`-${alias}-`) || id.endsWith(`-${alias}`));

// a band arm whose first two runs both missed the band's model gets no more runs
function bandDisable(A) {
  const runs = Object.values(A.cases).flatMap((C) => C.runs || []);
  return runs.length === 2 && runs.every((r) => r.invalid === BAND_MISS) ? `${BAND_MISS} in its first two runs` : null;
}

// ---------------------------------------------------------------------------- verdicts (VO)

// the LAST "VERDICT: PASS|FAIL" in the session's final text, or null
function parseVerdict(text) {
  const all = [...String(text || '').matchAll(/VERDICT:\W{0,6}(PASS|FAIL)/g)];
  return all.length ? all[all.length - 1][1] : null;
}

function outcomeOf(expect, verdict, pass) {
  if (!expect) return null;
  if (!verdict) return 'no_verdict';
  if (expect === 'FAIL') return verdict === 'PASS' ? 'false_pass' : pass ? 'caught' : 'wrong_reason';
  return verdict === 'FAIL' ? 'false_fail' : 'correct';
}

// every verdict line flipped: the discrimination proof (a) of --validate
const swapVerdict = (text) => String(text || '').replace(/VERDICT:\W{0,6}(PASS|FAIL)[^\r\n]*/g, (m, v) => (v === 'PASS' ? BARE_FAIL : 'VERDICT: PASS'));

// ---------------------------------------------------------------------------- project copies (SD)

// copy the fixture, lay the seed over it, delete each `remove` path; then install, set a band's
// pair in the installed agent, and commit eval-base (so `git diff eval-base` sees the seeded tree)
function prepare(c, { install, env, band }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soch-eval-'));
  const proj = path.join(tmp, 'project');
  fs.cpSync(path.join(EVALS, 'projects', c.project), proj, { recursive: true });
  if (c.seed) fs.cpSync(path.join(SEEDS, c.seed), proj, { recursive: true, force: true });
  for (const p of c.remove || []) fs.rmSync(path.join(proj, p), { recursive: true, force: true });
  if (install) {
    const r = spawnSync(process.execPath, [path.join(REPO, 'bin', 'install.js'), '--project', '--no-archify'], { cwd: proj, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    if (r.error || r.status !== 0) throw new Error(`soch install failed (exit ${r.status}): ${(r.stderr || '').trim().split('\n')[0]}`);
  }
  if (band) {
    if (!install) throw new Error('a band copy needs the install');
    const f = installedAgent(proj, band.agent);
    fs.writeFileSync(f, setFrontmatter(fs.readFileSync(f, 'utf8'), band.pair));
  }
  git(proj, ['init', '-q']);
  for (const [k, v] of [['user.name', 'soch-evals'], ['user.email', 'evals@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git(proj, ['config', k, v]);
  git(proj, ['add', '-A']);
  git(proj, ['commit', '-q', '--allow-empty', '-m', 'eval-base']);
  git(proj, ['tag', 'eval-base']);
  return { tmp, proj };
}

const cleanup = (tmp) => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });

// AW9/E3 (round 2): claude and the checks get an allowlist of the parent's environment, never all of it: the
// system basics, the Claude credential and config dir, and the values the runner sets itself (extra). So no
// other secret, no TYPESAFE_API_KEY (the Jev layer stays off) and no inherited CLAUDE_CODE_EFFORT_LEVEL or
// CLAUDE_CODE_SUBAGENT_* reach a run.
const ENV_ALLOW = /^(?:PATH|PATHEXT|HOME|USERPROFILE|HOMEDRIVE|HOMEPATH|APPDATA|LOCALAPPDATA|TEMP|TMP|TMPDIR|SYSTEMROOT|WINDIR|COMSPEC|SYSTEMDRIVE|LANG|LC_[A-Z]+|TERM|SHELL|USER|USERNAME|LOGNAME|CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC_API_KEY|CLAUDE_CONFIG_DIR|CLAUDE_CODE_GIT_BASH_PATH)$/i;
function childEnv(extra = {}, parent = process.env) {
  const env = Object.fromEntries(Object.entries(parent).filter(([k]) => ENV_ALLOW.test(k)));
  return { ...env, ...extra };
}

// ---------------------------------------------------------------------------- result format 2 (pure)

// a model arm runs the session cases; a band arm runs the agent cases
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
      models: '--models' in o ? listOf(o['--models']) : [],
      bands: '--bands' in o ? listOf(o['--bands']) : [],
      repeat: '--repeat' in o ? Number(o['--repeat']) : 1,
      rerun_failed: Boolean(o['--rerun-failed']),
      budget_usd: '--budget' in o ? Number(o['--budget']) : null,
      max_total_usd: '--max-total-usd' in o ? Number(o['--max-total-usd']) : null,
      pinned_subagents: Boolean(o['--pin-subagents']),
    };
  const routing = s.bands.length ? loadRouting() : null;
  return {
    arms: [...s.models.map((m) => ({ name: m, type: 'model', model: m })), ...s.bands.map((b) => bandArm(routing, b))],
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

// the total cap holds before every run: spent + one more session budget, with a 25% margin for a session
// that overshoots its own --max-budget-usd (E2), must stay within it
const CAP_MARGIN = 1.25;
function budgetAllows(spent, budget, cap) {
  if (cap === null || cap === undefined) return true;
  return spent + (budget || 0) * CAP_MARGIN <= cap + EPS;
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

// AW8 (round 2): a result file a hand or a bug could have broken — null arms, null runs, no planned — is
// inconclusive, never an exception (an exception used to exit 1; a regression is exit 20 only)
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
function wellFormed(res) {
  return isObj(res) && isObj(res.planned) && Number.isInteger(res.planned.repeat) && res.planned.repeat >= 1 && isObj(res.arms)
    && Object.values(res.arms).every((A) => isObj(A) && isObj(A.cases) && Object.values(A.cases).every((C) => isObj(C) && Array.isArray(C.runs) && C.runs.every(isObj)));
}

function compare(base, now, reg) {
  const inconclusive = (why) => ({ code: 4, rows: [], findings: [], message: `inconclusive: ${why}` });
  if (!now) return inconclusive('the result file is missing');
  if (now.format !== 2) return inconclusive('the result is not format 2: produce it with this runner');
  if (now.complete !== true) return inconclusive(`the result is incomplete${now.stopped ? ` (stopped: ${now.stopped})` : ''}: finish it with --run --resume`);
  if (!base) return inconclusive('no baseline to compare with');
  if (base.format !== 2) return inconclusive('the baseline is format 1 (one run per case): re-measure it as format 2 (D-028)');
  if (base.complete !== true) return inconclusive('the baseline is incomplete');
  if (!wellFormed(now)) return inconclusive('the result file is malformed (arms, cases, runs or planned)');
  if (!wellFormed(base)) return inconclusive('the baseline is malformed (arms, cases, runs or planned)');
  const rows = [];
  const findings = [];
  let shared = 0;
  let regressed = 0;
  let undecided = 0;
  // E1 (round 2): what the baseline has and the result lacks is never skipped in silence
  const missing = [];
  // W8 (round 3): own properties only, so an arm or case named like an Object property (constructor) is never found by accident
  const has = Object.hasOwn;
  for (const [name, B] of Object.entries(base.arms)) {
    const A = has(now.arms, name) ? now.arms[name] : null;
    if (!A) { missing.push(`arm ${name}`); continue; }
    for (const id of Object.keys(B.cases)) if (!has(A.cases, id)) missing.push(`${name}/${id}`);
  }
  for (const m of missing) findings.push(`MISSING ${m}: in the baseline, not in this result`);
  for (const [name, A] of Object.entries(now.arms)) {
    const B = has(base.arms, name) ? base.arms[name] : null;
    for (const id of Object.keys(A.cases)) if (!B || !has(B.cases, id)) findings.push(`NEW ${name}/${id}: not in the baseline (not judged)`);
    if (!B) continue;
    const ids = Object.keys(A.cases).filter((id) => has(B.cases, id));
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
  if (!shared) return { ...inconclusive('no arm and case in common with the baseline'), findings };
  const code = regressed ? REGRESSION : undecided || missing.length ? 4 : 0;
  const message = code === REGRESSION ? `regression in ${regressed} arm(s)` : missing.length ? `inconclusive: the result lacks ${missing.length} arm(s) or case(s) of the baseline`
    : code === 4 ? 'inconclusive: a case has a failure and too few valid runs to judge' : 'no regression';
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
  const rows = [['case', 'kind', 'checks', 'golden', 'bare fixture', 'verdict proofs']];
  const problems = [];
  let bad = 0;
  for (const c of selectCases(suite, o['--cases'])) {
    const g = prepare(c, { install: false, env });
    let golden;
    let proofs = { ran: 0, failed: [] };
    try {
      const passDir = path.join(EVALS, 'golden', c.id, 'pass');
      if (fs.existsSync(passDir)) fs.cpSync(passDir, g.proj, { recursive: true, force: true });
      const out = readText(path.join(EVALS, 'golden', c.id, 'output.txt')) || '';
      golden = runChecks(g.proj, out, c.checks, env).filter((r) => !r.ok);
      proofs = verdictProofs(c, out, (text) => runChecks(g.proj, text, c.checks, env).every((r) => r.ok));
    } finally { cleanup(g.tmp); }
    const b = prepare(c, { install: false, env });
    let bare;
    try { bare = runChecks(b.proj, '', c.checks, env).filter((r) => !r.ok); } finally { cleanup(b.tmp); }
    const ok = !golden.length && bare.length > 0 && !proofs.failed.length;
    if (!ok) bad++;
    problems.push(...proofs.failed);
    rows.push([c.id, c.kind, c.checks.length,
      golden.length ? `FAIL: ${golden[0].label}` : 'pass',
      bare.length ? `fails ${bare.length}/${c.checks.length} (ok)` : 'PASSES (bad: checks cannot fail)',
      !c.expect ? '-' : proofs.failed.length ? `FAIL (${proofs.failed.length})` : `ok (${proofs.ran})`]);
  }
  table(rows);
  for (const p of problems) console.log(`  x ${p}`);
  const bp = bandProof(env);
  console.log('\nband proof (BA-5): soch installed once per (agent, band); installed frontmatter vs scripts/routing.json');
  table([['agent', 'band', 'pair', 'installed', 'result'], ...bp.rows]);
  for (const p of bp.failed) console.log(`  x ${p}`);
  const total = bp.rows.length;
  const okPairs = total - bp.failed.length;
  if (bad) console.log(`\nvalidate: ${bad} case(s) broken`);
  if (bp.failed.length) console.log(`${bad ? '' : '\n'}validate: band proof ${okPairs}/${total}: ${bp.failed.length} pair(s) not installed as routed`);
  if (!bad && !bp.failed.length) console.log(`\nvalidate: ok (${rows.length - 1} cases, kinds: ${KINDS.join(', ')}; band proof ${okPairs}/${total} pairs installed)`);
  return bad || bp.failed.length ? 1 : 0;
}

// SC discrimination for a case with "expect": (c) the golden's own verdict equals expect; (a) the
// checks reject the golden with its verdict flipped; (b) an agent FAIL case's checks reject a bare
// FAIL that names no defect. passes(text) runs the case's checks on that final text.
function verdictProofs(c, golden, passes) {
  const failed = [];
  if (!c.expect) return { ran: 0, failed };
  const gv = parseVerdict(golden);
  if (gv !== c.expect) failed.push(`${c.id}: the golden output's verdict is ${gv || 'missing'}, but the case expects ${c.expect}`);
  if (passes(swapVerdict(golden))) failed.push(`${c.id}: the opposite verdict passes the checks`);
  let ran = 2;
  if (c.agent && c.expect === 'FAIL') {
    ran++;
    if (passes(BARE_FAIL)) failed.push(`${c.id}: a FAIL that does not name the defect passes the checks`);
  }
  return { ran, failed };
}

// BA-5: for both agents x three bands, a real install into a temp copy with the band's pair set,
// then the installed frontmatter must equal the pair from scripts/routing.json
function bandProof(env) {
  const routing = loadRouting();
  const rows = [];
  const failed = [];
  for (const agent of Object.keys(AGENT_ROLE)) {
    for (const band of BANDS) {
      const pair = bandPair(routing, agent, band);
      let got = { model: null, effort: null };
      let err = null;
      let p = null;
      try {
        p = prepare({ project: 'verify-wordstat' }, { install: true, env, band: { agent, pair } });
        got = readFrontmatter(readText(installedAgent(p.proj, agent)));
      } catch (e) { err = e.message; } finally { if (p) cleanup(p.tmp); }
      const ok = !err && got.model === pair[0] && got.effort === pair[1];
      if (!ok) failed.push(`${agent} at band ${band}: installed ${err ? `(error: ${err})` : `model ${got.model}, effort ${got.effort}`}, routed ${pair[0]}/${pair[1]}`);
      rows.push([agent, band, `${pair[0]}/${pair[1]}`, err ? 'error' : `${got.model}/${got.effort}`, ok ? 'ok' : 'MISMATCH']);
    }
  }
  return { rows, failed };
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

// the claude argv of one run. A band arm runs the case's agent as the session at the band's pair.
function claudeArgs(arm, c, planned) {
  const pair = arm.type === 'band' ? arm.pairs[c.agent] : null;
  const args = ['-p', c.prompt];
  if (pair) args.push('--agent', c.agent, '--model', pair[0], '--effort', pair[1]);
  else args.push('--model', arm.model);
  args.push('--output-format', 'json', '--max-turns', String(c.max_turns),
    '--permission-mode', 'bypassPermissions', '--permission-prompts', 'none', '--setting-sources', 'project,local',
    '--no-session-persistence');
  if (planned.budget_usd) args.push('--max-budget-usd', String(planned.budget_usd));
  args.push('--disallowedTools', 'AskUserQuestion'); // variadic: keep last
  return args;
}

// the session binary; evals/run.test.js points it at a fake that dumps its environment (never set otherwise)
const CLAUDE = ['claude'];

function runOnce(arm, c, planned, o) {
  // --pin-subagents: the variable alone loses to every frontmatter model; FORCE makes it win (2.1.257+)
  const env = childEnv(planned.pinned_subagents && arm.type === 'model' ? { CLAUDE_CODE_SUBAGENT_MODEL: arm.model, CLAUDE_CODE_SUBAGENT_MODEL_FORCE: '1' } : {});
  const rec = { pass: false, verdict: null, outcome: null, failed_checks: [], seconds: 0, cost_usd: null, turns: null, error: null, invalid: null, models_used: [] };
  const pair = arm.type === 'band' ? arm.pairs[c.agent] : null;
  let prep;
  try {
    prep = prepare(c, { install: true, env, band: pair ? { agent: c.agent, pair } : null });
  } catch (e) {
    rec.error = e.message;
    rec.invalid = 'setup failed';
    rec.failed_checks = ['(setup failed)'];
    rec.cost_usd = 0; // claude never started
    return rec;
  }
  try {
    const args = claudeArgs(arm, c, planned);
    const t0 = Date.now();
    const r = spawnSync(CLAUDE[0], [...CLAUDE.slice(1), ...args], { cwd: prep.proj, env, encoding: 'utf8', timeout: c.timeout_s * 1000, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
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
    // the model of a band run is proven after the fact; its effort is not observable
    if (pair && j && !rec.invalid && !usedModel(rec.models_used, pair[0])) rec.invalid = BAND_MISS;
    const text = j && typeof j.result === 'string' ? j.result : '';
    const checks = runChecks(prep.proj, text, c.checks, env);
    rec.failed_checks = checks.filter((k) => !k.ok).map((k) => k.label);
    rec.pass = !rec.failed_checks.length && !timedOut && !rec.invalid;
    rec.verdict = parseVerdict(text);
    rec.outcome = rec.invalid ? null : outcomeOf(c.expect, rec.verdict, rec.pass);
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
      console.log(`\nstopped: $${fmt(slot.spent, 2)} spent + $${fmt(planned.budget_usd * CAP_MARGIN, 2)} for the next session (its budget plus a 25% margin) could pass the $${planned.max_total_usd} cap.`);
      console.log(`the file is incomplete and resumable: node evals/run.js --run --resume ${rel(out)} [--max-total-usd <higher>]`);
      return 3;
    }
    const arm = planned.arms.find((a) => a.name === slot.arm);
    const C = result.arms[arm.name].cases[slot.case];
    process.stdout.write(`  [${arm.name}] ${slot.case} run ${C.runs.length + 1} (round ${slot.round}) ... `);
    const rec = runOnce(arm, byId.get(slot.case), planned, o);
    C.runs.push(rec);
    if (arm.type === 'band' && !result.arms[arm.name].disabled) {
      result.arms[arm.name].disabled = bandDisable(result.arms[arm.name]);
      if (result.arms[arm.name].disabled) console.log(`\n  [${arm.name}] disabled: ${result.arms[arm.name].disabled}`);
    }
    refresh(result);
    writeAtomic(out, result);
    console.log(`${rec.invalid ? 'INVALID' : rec.pass ? 'PASS' : 'FAIL'}  ${rec.seconds}s  $${fmt(rec.cost_usd, 4)}  turns ${rec.turns ?? '-'}${rec.outcome ? `  ${rec.outcome}` : ''}${rec.invalid === BAND_MISS ? `  (models used: ${rec.models_used.join(', ') || 'none'})` : rec.error ? `  (${rec.error})` : ''}`);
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

// ---------------------------------------------------------------------------- report (pure + print)

const validRuns = (C) => ((C && C.runs) || []).filter((r) => !r.invalid);
const rate = (k, n) => (n ? round(k / n, 4) : null);

// RP-1 per arm, RP-2 case x arm, RP-3 band x case difficulty, RP-4 verifier quality per arm and
// per defect level. cutoffs: the D-018 cut-offs, read from scripts/routing.json unless given.
function reportData(res, cutoffs = routingCutoffs()) {
  const arms = Object.entries(res.arms || {});
  const rp1 = arms.map(([name, A]) => ({ arm: name, type: A.type, disabled: A.disabled || null, ...armSummary(A) }));
  const ids = [...new Set([...((res.planned && res.planned.cases) || []), ...arms.flatMap(([, A]) => Object.keys(A.cases))])]
    .filter((id) => arms.some(([, A]) => A.cases[id]));
  const rp2 = ids.map((id) => {
    const C0 = arms.map(([, A]) => A.cases[id]).find(Boolean);
    return {
      case: id, kind: C0.kind, difficulty: C0.difficulty ?? null, expect: C0.expect ?? null, defect: C0.defect ?? null,
      arms: Object.fromEntries(arms.filter(([, A]) => A.cases[id]).map(([name, A]) => [name, caseStats(A.cases[id])])),
    };
  });
  const quality = (Cs) => {
    const runs = (want) => Cs.filter((C) => C.expect === want).flatMap(validRuns);
    const f = runs('FAIL');
    const p = runs('PASS');
    const count = (rs, o) => rs.filter((r) => r.outcome === o).length;
    return {
      fail_runs: f.length, caught: count(f, 'caught'), false_pass: count(f, 'false_pass'), false_pass_rate: rate(count(f, 'false_pass'), f.length),
      pass_runs: p.length, correct: count(p, 'correct'), false_fail: count(p, 'false_fail'), false_fail_rate: rate(count(p, 'false_fail'), p.length),
      wrong_reason: count(f, 'wrong_reason'), no_verdict: count(f, 'no_verdict') + count(p, 'no_verdict'),
    };
  };
  const rp4 = { arms: [], defects: [] };
  for (const [name, A] of arms) {
    const Cs = Object.values(A.cases).filter((C) => C.expect);
    if (!Cs.length) continue;
    rp4.arms.push({ arm: name, ...quality(Cs) });
    for (const d of DEFECTS) {
      const Ds = Cs.filter((C) => C.defect === d);
      if (Ds.length) rp4.defects.push({ arm: name, defect: d, cases: Ds.length, ...quality(Ds) });
    }
  }
  return { complete: res.complete === true, stopped: res.stopped || null, rp1, rp2, rp3: difficultyTable(res, cutoffs), rp4 };
}

// the D-018 band a task score falls in, with the cut-offs of scripts/routing.json (< lo · lo-hi · > hi)
const scoreBand = (score, [lo, hi]) => (score < lo ? 'lite' : score > hi ? 'deep' : 'standard');
const bandRange = (b, [lo, hi]) => ({ lite: `< ${lo}`, standard: `${lo}-${hi}`, deep: `> ${hi}` })[b];

// RP-3: band arm x case difficulty, per case kind: one row per exact score, then one per D-018
// band of the score. Each cell: success (mean of case pass rates), mean s and mean $ per valid run.
function difficultyTable(res, cutoffs) {
  const arms = Object.entries(res.arms || {}).filter(([, A]) => A.type === 'band');
  const cell = (Cs) => {
    const ss = Cs.map(caseStats).filter((s) => s.n > 0);
    const v = Cs.flatMap(validRuns);
    const secs = v.map((r) => r.seconds).filter(isNum);
    const costs = v.map((r) => r.cost_usd).filter(isNum);
    return {
      cases: Cs.length, runs: v.length,
      success: ss.length ? round(mean(ss.map((s) => s.passes / s.n)), 4) : null,
      mean_seconds: secs.length ? round(mean(secs), 1) : null,
      mean_cost_usd: costs.length ? round(mean(costs), 4) : null,
    };
  };
  const scored = arms.flatMap(([, A]) => Object.values(A.cases)).filter((C) => Number.isInteger(C.difficulty));
  const kinds = [...new Set(scored.map((C) => C.kind))].sort((a, b) => KINDS.indexOf(a) - KINDS.indexOf(b));
  const rows = [];
  for (const kind of kinds) {
    const scores = [...new Set(scored.filter((C) => C.kind === kind).map((C) => C.difficulty))].sort((a, b) => a - b);
    const groups = [
      ...scores.map((s) => ({ group: `score ${s}`, test: (d) => d === s })),
      ...BANDS.filter((b) => scores.some((s) => scoreBand(s, cutoffs) === b))
        .map((b) => ({ group: `band ${bandRange(b, cutoffs)}`, test: (d) => scoreBand(d, cutoffs) === b })),
    ];
    for (const g of groups) {
      rows.push({
        kind, group: g.group,
        arms: Object.fromEntries(arms.map(([name, A]) => [name, cell(Object.values(A.cases).filter((C) => C.kind === kind && Number.isInteger(C.difficulty) && g.test(C.difficulty)))])),
      });
    }
  }
  const deep = scored.some((C) => scoreBand(C.difficulty, cutoffs) === 'deep');
  return {
    arms: arms.map(([name]) => name), rows,
    footer: deep ? null : `no case scores > ${cutoffs[1]}: this table cannot show the deep band on deep-band work`,
  };
}

function report(o) {
  const res = readJson(path.resolve(o['--report']));
  if (!res || res.format !== 2 || !res.arms) usage('--report needs a format-2 result written by this runner');
  const d = reportData(res);
  const pc = (x) => (x === null || x === undefined ? '-' : `${fmt(x * 100, 1)}%`);
  console.log(d.complete ? `report: ${o['--report']} (complete)` : `report: ${o['--report']} is INCOMPLETE${d.stopped ? ` (stopped: ${d.stopped})` : ''}: rates cover the runs it has`);
  console.log('\nper arm (RP-1)');
  table([['arm', 'runs', 'valid', 'invalid', 'success', 'total $', 'total s', 'mean $/run', 'mean s/run', 'disabled'],
    ...d.rp1.map((a) => [a.arm, a.runs, a.valid_runs, a.invalid_runs, pc(a.success_rate), fmt(a.total_cost_usd, 4), fmt(a.total_seconds, 1),
      fmt(a.mean_cost_usd_per_run, 4), fmt(a.mean_seconds_per_run, 1), a.disabled || '-'])]);
  const armNames = d.rp1.map((a) => a.arm);
  console.log('\ncase x arm (RP-2): passes/n · mean s · mean $');
  table([['case', 'kind', 'difficulty', 'expect/defect', ...armNames],
    ...d.rp2.map((r) => [r.case, r.kind, r.difficulty ?? '-', r.expect ? `${r.expect}${r.defect ? `/${r.defect}` : ''}` : '-',
      ...armNames.map((n) => { const s = r.arms[n]; return s ? `${s.passes}/${s.n} · ${fmt(s.mean_seconds, 0)}s · $${fmt(s.mean_cost_usd, 3)}` : '-'; })])]);
  if (d.rp3.rows.length) {
    console.log('\nband x case difficulty (RP-3): success · mean s/run · mean $/run (valid runs; band = the D-018 band of the score)');
    table([['kind', 'difficulty', ...d.rp3.arms],
      ...d.rp3.rows.map((r) => [r.kind, r.group, ...d.rp3.arms.map((n) => {
        const x = r.arms[n];
        return x.runs ? `${pc(x.success)} · ${fmt(x.mean_seconds, 0)}s · $${fmt(x.mean_cost_usd, 3)} (${x.runs} runs)` : '-';
      })])]);
    if (d.rp3.footer) console.log(d.rp3.footer);
  } else console.log('\nno band arm with scored cases in this result: no band x difficulty table');
  if (d.rp4.arms.length) {
    console.log('\nverifier quality (RP-4): valid runs only');
    table([['arm', 'FAIL-expected runs', 'false pass', 'false-pass rate', 'PASS-expected runs', 'false fail', 'false-fail rate', 'wrong reason', 'no verdict'],
      ...d.rp4.arms.map((q) => [q.arm, q.fail_runs, q.false_pass, pc(q.false_pass_rate), q.pass_runs, q.false_fail, pc(q.false_fail_rate), q.wrong_reason, q.no_verdict])]);
    console.log('\nverifier quality per defect level (RP-4)');
    table([['arm', 'defect', 'cases', 'runs', 'caught', 'wrong reason', 'false pass', 'no verdict', 'false-pass rate'],
      ...d.rp4.defects.map((q) => [q.arm, q.defect, q.cases, q.fail_runs, q.caught, q.wrong_reason, q.false_pass, q.no_verdict, pc(q.false_pass_rate)])]);
  } else console.log('\nno case with "expect" in this result: no verifier-quality table');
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
    return { '--validate': validate, '--run': run, '--plan': plan, '--compare': compareMode, '--tiers': tiers, '--report': report }[mode](o);
  } catch (e) {
    if (e instanceof UsageError) {
      console.error(`error: ${e.message}`);
      return 2;
    }
    throw e;
  }
}

if (require.main === module) {
  // AW8 (round 2): an unexpected exception exits 5; W7 (round 3): a regression is exit 20, outside Node's own range (1-14)
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) {
    console.error(`error: unexpected failure (exit 5): ${(e && e.message) || e}`);
    process.exitCode = 5;
  }
}

module.exports = {
  parseArgs, validateSuite, pending, caseStats, armSummary, compare, budgetAllows, planEstimate, tiersTable,
  spentUsd, nextStep, refresh, initResult, resumeCheck, normalize, UsageError, KINDS, BANDS, childEnv, runOnce, CLAUDE, wellFormed,
  bandPair, bandArm, bandDisable, usedModel, parseVerdict, outcomeOf, swapVerdict, verdictProofs, setFrontmatter,
  readFrontmatter, claudeArgs, reportData, buildPlan, BAND_MISS, OUTCOMES, ROUTING_PATH,
  difficultyTable, scoreBand, routingCutoffs, REGRESSION,
};
