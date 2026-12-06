#!/usr/bin/env node
'use strict';
// soch fixed evaluation suite — zero-dependency runner (Node >= 18). See evals/README.md.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const EVALS = __dirname;
const REPO = path.resolve(EVALS, '..');
const SUITE_PATH = path.join(EVALS, 'suite.json');
const KINDS = ['kickoff', 'cycle', 'debug', 'verify'];
const CHECK_KEYS = {
  file_exists: ['path'],
  file_matches: ['path', 'regex', 'flags'],
  file_not_matches: ['path', 'regex', 'flags'],
  command: ['argv', 'exit', 'stdout_matches'],
  output_matches: ['regex', 'flags'],
};
const CASE_KEYS = ['id', 'kind', 'project', 'prompt', 'timeout_s', 'max_turns', 'checks'];
const GIT_ID = ['-c', 'user.name=soch-evals', '-c', 'user.email=evals@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false'];

const HELP = `soch evals — fixed evaluation suite (see evals/README.md)

  node evals/run.js --validate [--cases a,b]
      Offline, no credentials (CI). Checks suite.json, fixtures and regexes, then proves every
      case's checks can PASS (fixture + golden/<id>/pass overlay + golden/<id>/output.txt)
      and can FAIL (bare fixture). Exit 0 only if all of that holds.

  node evals/run.js --run --models sonnet,opus [--cases a,b] [--out file]
                    [--budget <usd per session>] [--pin-subagents] [--keep]
      Runs Claude Code headless per model x case in a throwaway copy of the fixture with soch
      installed per-project. COSTS REAL MONEY. Writes evals/results/<UTC date>.json (or --out).
      --pin-subagents  also run subagents on the model under test (CLAUDE_CODE_SUBAGENT_MODEL, which may override the per-call model; see the Claude Code docs; effort still follows the band, D-026)
      --keep           keep the temp project copies (paths printed) for inspection

  node evals/run.js --compare <result.json> [--baseline evals/baseline.json]
      Exit 1 if, for a model in both files, success rate dropped or total cost/time rose more
      than suite.json "regression" allows (compared over the cases both files share).

  node evals/run.js --tiers <result.json>
      Per case kind: the cheapest model whose success rate equals the best one.

  node evals/run.js --help`;

// ---------------------------------------------------------------------------- args

const FLAG_ARITY = {
  '--validate': 0, '--run': 0, '--compare': 1, '--tiers': 1, '--help': 0, '-h': 0,
  '--models': 1, '--cases': 1, '--out': 1, '--baseline': 1, '--budget': 1, '--pin-subagents': 0, '--keep': 0,
};
const MODE_OPTS = {
  '--validate': ['--cases'],
  '--run': ['--models', '--cases', '--out', '--budget', '--pin-subagents', '--keep'],
  '--compare': ['--baseline'],
  '--tiers': [],
};

function die(msg, code = 2) {
  console.error(`error: ${msg}`);
  process.exit(code);
}

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!(a in FLAG_ARITY)) die(`unknown argument "${a}" (see --help)`);
    if (a in o) die(`${a} given twice`);
    if (FLAG_ARITY[a]) {
      const v = argv[++i];
      if (v === undefined || v.startsWith('-')) die(`${a} needs a value`);
      o[a] = v;
    } else o[a] = true;
  }
  if (o['--help'] || o['-h']) return { mode: '--help', o };
  const modes = Object.keys(MODE_OPTS).filter((m) => m in o);
  if (modes.length !== 1) die('choose exactly one of --validate, --run, --compare, --tiers (see --help)');
  const mode = modes[0];
  for (const k of Object.keys(o)) if (k !== mode && !MODE_OPTS[mode].includes(k)) die(`${k} is not valid with ${mode}`);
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

function validateSuite(suite) {
  const errs = [];
  const r = suite.regression || {};
  for (const k of ['cost_pct', 'time_pct']) if (typeof r[k] !== 'number' || r[k] < 0) errs.push(`regression.${k} must be a number >= 0`);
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

function selectCases(suite, list) {
  if (!list) return suite.cases;
  const want = list.split(',').map((s) => s.trim()).filter(Boolean);
  for (const id of want) if (!suite.cases.some((c) => c.id === id)) die(`unknown case "${id}"`);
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

function resolveFiles(dir, rel) {
  const segs = rel.split('/');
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

// ---------------------------------------------------------------------------- output

function table(rows) {
  const w = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length)));
  rows.forEach((r, n) => {
    console.log(r.map((c, i) => String(c).padEnd(w[i])).join('  ').trimEnd());
    if (n === 0) console.log(w.map((x) => '-'.repeat(x)).join('  '));
  });
}

const pct = (a, b) => (b > 0 ? ((a - b) / b) * 100 : 0);
const fmt = (n, d = 2) => (typeof n === 'number' ? n.toFixed(d) : '-');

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

function run(o) {
  const suite = readJson(SUITE_PATH);
  const errs = validateSuite(suite);
  if (errs.length) die(`suite.json invalid — run --validate (${errs[0]})`);
  if (!o['--models']) die('--run needs --models (e.g. --models sonnet,opus)');
  const models = o['--models'].split(',').map((s) => s.trim()).filter(Boolean);
  for (const m of models) if (!/^[A-Za-z0-9.[\]_-]+$/.test(m)) die(`bad model alias "${m}"`);
  if (o['--budget'] !== undefined && !(Number(o['--budget']) > 0)) die('--budget must be a positive number');
  const cases = selectCases(suite, o['--cases']);
  const ver = spawnSync('claude', ['--version'], { encoding: 'utf8', windowsHide: true });
  if (ver.error || ver.status !== 0) die('the claude CLI was not found on PATH (needed for --run)', 1);

  const result = {
    date: new Date().toISOString(),
    soch_version: readJson(path.join(REPO, 'package.json')).version,
    claude_version: ver.stdout.trim().split('\n')[0],
    pinned_subagents: Boolean(o['--pin-subagents']),
    models: {},
  };
  console.log(`soch ${result.soch_version} · ${result.claude_version} · ${models.length} model(s) x ${cases.length} case(s) — this spends real money`);

  for (const model of models) {
    const env = childEnv(o['--pin-subagents'] ? { CLAUDE_CODE_SUBAGENT_MODEL: model } : {});
    const per = {};
    for (const c of cases) {
      process.stdout.write(`  [${model}] ${c.id} ... `);
      const rec = { kind: c.kind, pass: false, failed_checks: [], seconds: 0, cost_usd: null, turns: null, error: null };
      let prep;
      try {
        prep = prepare(c, { install: true, env });
        const args = ['-p', c.prompt, '--model', model, '--output-format', 'json', '--max-turns', String(c.max_turns),
          '--permission-mode', 'bypassPermissions', '--permission-prompts', 'none', '--setting-sources', 'project,local',
          '--no-session-persistence'];
        if (o['--budget']) args.push('--max-budget-usd', String(o['--budget']));
        args.push('--disallowedTools', 'AskUserQuestion'); // variadic: keep last
        const t0 = Date.now();
        const r = spawnSync('claude', args, { cwd: prep.proj, env, encoding: 'utf8', timeout: c.timeout_s * 1000, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
        rec.seconds = Math.round((Date.now() - t0) / 100) / 10;
        const j = parseResult(r.stdout);
        if (j) {
          rec.cost_usd = typeof j.total_cost_usd === 'number' ? j.total_cost_usd : null;
          rec.turns = typeof j.num_turns === 'number' ? j.num_turns : null;
          if (j.is_error || (j.subtype && j.subtype !== 'success')) rec.error = String(j.subtype || 'error') + (j.api_error_status ? ` (api ${j.api_error_status})` : '');
        }
        if (r.error && r.error.code === 'ETIMEDOUT') rec.error = `timeout after ${c.timeout_s}s`;
        else if (r.error) rec.error = `spawn: ${r.error.code || r.error.message}`;
        else if (!j) rec.error = `no JSON result (exit ${r.status})`;
        const checks = runChecks(prep.proj, j && typeof j.result === 'string' ? j.result : '', c.checks, env);
        rec.failed_checks = checks.filter((k) => !k.ok).map((k) => k.label);
        rec.pass = !rec.failed_checks.length && !(r.error && r.error.code === 'ETIMEDOUT');
      } catch (e) {
        rec.error = e.message;
        rec.failed_checks = ['(setup failed)'];
      } finally {
        if (prep && o['--keep']) console.log(`\n      kept: ${prep.proj}`);
        else if (prep) cleanup(prep.tmp);
      }
      console.log(`${rec.pass ? 'PASS' : 'FAIL'}  ${rec.seconds}s  $${fmt(rec.cost_usd, 4)}  turns ${rec.turns ?? '-'}${rec.error ? `  (${rec.error})` : ''}`);
      per[c.id] = rec;
    }
    const recs = Object.values(per);
    result.models[model] = {
      success_rate: Math.round((recs.filter((r) => r.pass).length / recs.length) * 1000) / 1000,
      total_cost_usd: Math.round(recs.reduce((s, r) => s + (r.cost_usd || 0), 0) * 10000) / 10000,
      total_seconds: Math.round(recs.reduce((s, r) => s + r.seconds, 0) * 10) / 10,
      cases: per,
    };
  }

  let out = o['--out'];
  if (!out) {
    const dir = path.join(EVALS, 'results');
    fs.mkdirSync(dir, { recursive: true });
    out = path.join(dir, `${result.date.slice(0, 10)}.json`);
    if (fs.existsSync(out)) out = path.join(dir, `${result.date.slice(0, 19).replace(/[:T]/g, '-')}.json`);
  }
  fs.writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
  const rows = [['model', 'success', 'cost $', 'seconds', 'failed cases']];
  for (const [m, s] of Object.entries(result.models)) {
    rows.push([m, `${Math.round(s.success_rate * 100)}%`, fmt(s.total_cost_usd, 4), fmt(s.total_seconds, 1),
      Object.entries(s.cases).filter(([, r]) => !r.pass).map(([id]) => id).join(',') || '-']);
  }
  console.log('');
  table(rows);
  console.log(`\nwrote ${path.relative(process.cwd(), out) || out}`);
  return 0;
}

function aggregate(cases, ids) {
  const recs = ids.map((id) => cases[id]);
  return {
    rate: recs.filter((r) => r.pass).length / recs.length,
    cost: recs.reduce((s, r) => s + (r.cost_usd || 0), 0),
    time: recs.reduce((s, r) => s + (r.seconds || 0), 0),
  };
}

function compare(o) {
  const cur = readJson(o['--compare']);
  const basePath = o['--baseline'] || path.join(EVALS, 'baseline.json');
  if (!fs.existsSync(basePath)) {
    console.log(`no baseline (${path.relative(process.cwd(), basePath) || basePath}) — nothing to compare`);
    return 0;
  }
  const base = readJson(basePath);
  const { cost_pct: costMax, time_pct: timeMax } = readJson(SUITE_PATH).regression;
  const rows = [['model', 'cases', 'success base->now', `cost $ (max +${costMax}%)`, `time s (max +${timeMax}%)`, 'status']];
  let regressed = 0;
  for (const m of Object.keys(cur.models || {})) {
    if (!base.models || !base.models[m]) continue;
    const ids = Object.keys(cur.models[m].cases).filter((id) => id in base.models[m].cases);
    if (!ids.length) continue;
    const a = aggregate(base.models[m].cases, ids);
    const b = aggregate(cur.models[m].cases, ids);
    const why = [];
    if (b.rate < a.rate - 1e-9) why.push('success dropped');
    if (pct(b.cost, a.cost) > costMax) why.push('cost');
    if (pct(b.time, a.time) > timeMax) why.push('time');
    if (why.length) regressed++;
    rows.push([m, ids.length, `${Math.round(a.rate * 100)}% -> ${Math.round(b.rate * 100)}%`,
      `${fmt(a.cost, 4)} -> ${fmt(b.cost, 4)} (${pct(b.cost, a.cost) >= 0 ? '+' : ''}${fmt(pct(b.cost, a.cost), 0)}%)`,
      `${fmt(a.time, 0)} -> ${fmt(b.time, 0)} (${pct(b.time, a.time) >= 0 ? '+' : ''}${fmt(pct(b.time, a.time), 0)}%)`,
      why.length ? `REGRESSION: ${why.join(', ')}` : 'ok']);
  }
  if (rows.length === 1) {
    console.log('no model/case in common with the baseline — nothing to compare');
    return 0;
  }
  table(rows);
  console.log(regressed ? `\ncompare: ${regressed} model(s) regressed` : '\ncompare: no regression');
  return regressed ? 1 : 0;
}

function tiers(o) {
  const res = readJson(o['--tiers']);
  const rows = [['kind', 'best success', 'cheapest at best', 'its cost $', 'all models (success, $)']];
  for (const kind of KINDS) {
    const stats = Object.entries(res.models || {}).map(([m, s]) => {
      const ids = Object.keys(s.cases).filter((id) => s.cases[id].kind === kind);
      return ids.length ? { m, ...aggregate(s.cases, ids) } : null;
    }).filter(Boolean);
    if (!stats.length) continue;
    const best = Math.max(...stats.map((s) => s.rate));
    const pick = stats.filter((s) => Math.abs(s.rate - best) < 1e-9).sort((x, y) => x.cost - y.cost)[0];
    rows.push([kind, `${Math.round(best * 100)}%`, best > 0 ? pick.m : '(none succeeds)', fmt(pick.cost, 4),
      stats.map((s) => `${s.m} ${Math.round(s.rate * 100)}% $${fmt(s.cost, 3)}`).join('; ')]);
  }
  if (rows.length === 1) {
    console.log('no cases in this result file');
    return 0;
  }
  table(rows);
  return 0;
}

// ---------------------------------------------------------------------------- main

const { mode, o } = parseArgs(process.argv.slice(2));
if (mode === '--help') {
  console.log(HELP);
  process.exit(0);
}
process.exitCode = { '--validate': validate, '--run': run, '--compare': compare, '--tiers': tiers }[mode](o);
