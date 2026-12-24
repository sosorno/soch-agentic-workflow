#!/usr/bin/env node
'use strict';
// Offline unit tests for evals/run.js (D-028): RT-1..RT-31. No test spawns claude: exit codes are
// tested by spawning `node evals/run.js --compare ...`, `--plan ...` and `--report ...` only, on
// evals/testdata files; RT-28 runs one session through a fake claude (a node script) that dumps its env.

const assert = require('assert');
const path = require('path');
const { spawnSync } = require('child_process');
const R = require('./run.js');

const TD = path.join(__dirname, 'testdata');
const td = (f) => JSON.parse(JSON.stringify(require(path.join(TD, f)))); // a fresh copy per use
const REG = { rate_drop: 0.34, suite_drop: 0.10, cost_pct: 25, time_pct: 25 };

function cli(args) {
  const r = spawnSync(process.execPath, [path.join(__dirname, 'run.js'), ...args], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', timeout: 60000 });
  return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
}

// a format-2 result for one or more model arms. cases: { id: 'PPF' } (P pass, F fail, I invalid)
// or { id: { runs, cost, seconds } }
function mk({ arms, repeat = 3, rerun = false, complete = true }) {
  const planned = {
    arms: Object.keys(arms).map((m) => ({ name: m, type: 'model', model: m })),
    cases: [...new Set(Object.values(arms).flatMap((a) => Object.keys(a)))],
    repeat, rerun_failed: rerun, budget_usd: 5, max_total_usd: 30, pinned_subagents: false, suite_sha256: 'x',
  };
  const res = { format: 2, complete, stopped: null, planned, arms: {} };
  for (const [m, cases] of Object.entries(arms)) {
    res.arms[m] = { type: 'model', disabled: null, cases: {} };
    for (const [id, spec] of Object.entries(cases)) {
      const s = typeof spec === 'string' ? { runs: spec } : spec;
      res.arms[m].cases[id] = { kind: 'cycle', runs: [...s.runs].map((ch) => ({
        pass: ch === 'P', seconds: s.seconds ?? 100, cost_usd: s.cost ?? 1, invalid: ch === 'I' ? 'api error 529' : null,
      })) };
    }
  }
  if (complete) res.complete = true;
  return res;
}
const one = (spec, opts = {}) => mk({ arms: { opus: { c: spec } }, ...opts });
// a case's verdict, in an arm of ten where nine cases stay at 3/3 (or 1/1), so one case moves the
// arm mean by at most 0.067 and only the case rule can decide (with three cases or fewer, one flip
// alone moves the mean by more than suite_drop)
const ten = (spec, steady, opts) => mk({ arms: { opus: { c: spec, ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`s${i}`, steady])) } }, ...opts });
const verdict = (b, n, opts = {}) => R.compare(ten(b, 'PPP'), ten(n, opts.rerun || opts.repeat === 1 ? 'P' : 'PPP', opts), REG).code;

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---------------------------------------------------------------- the NR table rows

test('RT-1 NR row 3/3: now 3/3, 1/1 and 2/3 are ok; 1/3 and 0/3 regress (exit 20)', () => {
  assert.strictEqual(verdict('PPP', 'PPP'), 0);
  assert.strictEqual(verdict('PPP', 'P', { rerun: true }), 0);
  assert.strictEqual(verdict('PPP', 'FPP'), 0);
  assert.strictEqual(verdict('PPP', 'FFP'), 20);
  assert.strictEqual(verdict('PPP', 'FFF'), 20);
  assert.strictEqual(cli(['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/base-opus.json']).code, 0);
  const r = cli(['--compare', 'evals/testdata/now-case-regress.json', '--baseline', 'evals/testdata/base-opus.json']);
  assert.strictEqual(r.code, 20, r.out);
  assert.match(r.out, /REGRESSION opus\/cycle-kelvin: pass rate 3\/3 -> 1\/3/);
});

test('RT-2 NR row 2/3: now 1/3 is ok, 0/3 regresses', () => {
  assert.strictEqual(verdict('FPP', 'FFP'), 0);
  assert.strictEqual(verdict('FPP', 'FFF'), 20);
});

test('RT-3 NR row 1/3: now 0/3 is ok for the case, and still counts in the arm mean', () => {
  assert.strictEqual(verdict('FFP', 'FFF'), 0);
  // ten cases, the one 1/3 -> 0/3 lowers the mean by 0.033: still ok
  const ids = Array.from({ length: 10 }, (_, i) => `c${i}`);
  const base = mk({ arms: { opus: Object.fromEntries(ids.map((id) => [id, id === 'c0' ? 'FFP' : 'PPP'])) } });
  const now = mk({ arms: { opus: Object.fromEntries(ids.map((id) => [id, id === 'c0' ? 'FFF' : 'PPP'])) } });
  const r = R.compare(base, now, REG);
  assert.strictEqual(r.code, 0);
  assert.match(r.rows[0][2], /^93\.3% -> 90\.0%$/);
  // with --repeat 1, a case at 1/1 that now fails 0/1 regresses: one run is as strict as before
  assert.strictEqual(R.compare(ten('P', 'P', { repeat: 1 }), ten('F', 'P', { repeat: 1 }), REG).code, 20);
});

// ---------------------------------------------------------------- the other compare rules

test('RT-4 4 of 10 cases 3/3 -> 2/3 (mean -0.133): an arm regression with no case regression', () => {
  const r = cli(['--compare', 'evals/testdata/now-suite-regress.json', '--baseline', 'evals/testdata/base-opus.json']);
  assert.strictEqual(r.code, 20, r.out);
  assert.match(r.out, /REGRESSION: mean pass rate drop > 0\.1/);
  assert.doesNotMatch(r.out, /REGRESSION opus\//);
  // three such cases (-0.100) are not more than suite_drop
  const ids = Array.from({ length: 10 }, (_, i) => `c${i}`);
  const base = mk({ arms: { opus: Object.fromEntries(ids.map((id) => [id, 'PPP'])) } });
  const now = mk({ arms: { opus: Object.fromEntries(ids.map((id, i) => [id, i < 3 ? 'FPP' : 'PPP'])) } });
  assert.strictEqual(R.compare(base, now, REG).code, 0);
});

test('RT-5 cost: per-case means +26% regress, +24% is ok; base n=3 against now n=1', () => {
  const r = cli(['--compare', 'evals/testdata/now-cost.json', '--baseline', 'evals/testdata/base-opus.json']);
  assert.strictEqual(r.code, 20, r.out);
  assert.match(r.out, /REGRESSION: cost > \+25%/);
  const base = one({ runs: 'PPP', cost: 1 });
  assert.strictEqual(R.compare(base, one({ runs: 'P', cost: 1.26 }, { rerun: true }), REG).code, 20);
  assert.strictEqual(R.compare(base, one({ runs: 'P', cost: 1.24 }, { rerun: true }), REG).code, 0);
  // means, not totals: three runs at 1.0 against one run at 1.0 is +0%
  assert.strictEqual(R.compare(base, one({ runs: 'P', cost: 1 }, { rerun: true }), REG).code, 0);
});

test('RT-6 time: the same boundaries', () => {
  const base = one({ runs: 'PPP', seconds: 100 });
  const r = R.compare(base, one({ runs: 'P', seconds: 126 }, { rerun: true }), REG);
  assert.strictEqual(r.code, 20);
  assert.match(r.rows[0][5], /time > \+25%/);
  assert.strictEqual(R.compare(base, one({ runs: 'P', seconds: 124 }, { rerun: true }), REG).code, 0);
});

test('RT-7 invalid runs are excluded: [pass, invalid] is 1/1; [fail, invalid, invalid] is inconclusive', () => {
  const s = R.caseStats({ runs: [{ pass: true, invalid: null, seconds: 1, cost_usd: 1 }, { pass: false, invalid: 'api error 529', seconds: 9, cost_usd: 9 }] });
  assert.deepStrictEqual([s.n, s.passes, s.pass_rate, s.mean_cost_usd], [1, 1, 1, 1]);
  assert.strictEqual(verdict('PPP', 'PI', { rerun: true }), 0);
  const r = R.compare(one('PPP'), one('FII', { rerun: true }), REG);
  assert.strictEqual(r.code, 4);
  assert.match(r.findings[0], /INCONCLUSIVE opus\/c: now has 0\/1 valid runs/);
  const f = cli(['--compare', 'evals/testdata/now-inconclusive.json', '--baseline', 'evals/testdata/base-opus.json']);
  assert.strictEqual(f.code, 4, f.out);
});

test('RT-8 exit 4, each with its own message: incomplete file, format-1 baseline, missing baseline, no common arm', () => {
  const cases = [
    [['--compare', 'evals/testdata/incomplete.json', '--baseline', 'evals/testdata/base-opus.json'], /the result is incomplete \(stopped: max-total\)/],
    [['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/incomplete.json'], /the baseline is incomplete/],
    [['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/format1.json'], /the baseline is format 1/],
    [['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/no-such-file.json'], /no baseline to compare with/],
    [['--compare', 'evals/testdata/format1.json', '--baseline', 'evals/testdata/base-opus.json'], /the result is not format 2/],
  ];
  for (const [args, re] of cases) {
    const r = cli(args);
    assert.strictEqual(r.code, 4, `${args.join(' ')}\n${r.out}`);
    assert.match(r.out, re);
  }
  const now = mk({ arms: { haiku: { c: 'PPP' } } });
  const r = R.compare(one('PPP'), now, REG);
  assert.strictEqual(r.code, 4);
  assert.match(r.message, /no arm and case in common/);
});

test('RT-25 E1: an arm or a case of the baseline that the result lacks is inconclusive (exit 4) and named; a new case is listed', () => {
  const r = cli(['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/base.json']);
  assert.strictEqual(r.code, 4, r.out);
  assert.match(r.out, /MISSING arm sonnet: in the baseline, not in this result/);
  // a failing case removed from the result no longer hides its regression
  const base = ten('PPP', 'PPP');
  const now = ten('FFF', 'PPP'); delete now.arms.opus.cases.c; now.planned.cases = now.planned.cases.filter((x) => x !== 'c');
  const c = R.compare(base, now, REG);
  assert.strictEqual(c.code, 4);
  assert.ok(c.findings.includes('MISSING opus/c: in the baseline, not in this result'), c.findings.join('\n'));
  assert.match(c.message, /lacks 1 arm\(s\) or case\(s\)/);
  // a regression elsewhere still reads as a regression; a case only in the result is new, not judged
  const reg = ten('PPP', 'PPP'); reg.arms.opus.cases.s0.runs.forEach((x) => { x.pass = false; });
  delete reg.arms.opus.cases.c;
  assert.strictEqual(R.compare(base, reg, REG).code, 20);
  const extra = ten('PPP', 'PPP'); extra.arms.opus.cases.fresh = { kind: 'cycle', runs: [{ pass: false, invalid: null, seconds: 1, cost_usd: 1 }] };
  const e = R.compare(base, extra, REG);
  assert.strictEqual(e.code, 0);
  assert.ok(e.findings.includes('NEW opus/fresh: not in the baseline (not judged)'), e.findings.join('\n'));
});

test('RT-26 AW8: malformed result files are inconclusive (exit 4), never an exception', () => {
  const good = () => ten('PPP', 'PPP');
  for (const [what, mut] of [['arms.x = null', (x) => { x.arms.opus = null; }], ['runs: [null]', (x) => { x.arms.opus.cases.c.runs = [null]; }],
    ['planned: null', (x) => { x.planned = null; }], ['cases: null', (x) => { x.arms.opus.cases = null; }], ['a case null', (x) => { x.arms.opus.cases.c = null; }],
    ['runs not an array', (x) => { x.arms.opus.cases.c.runs = 'PPP'; }], ['repeat 0', (x) => { x.planned.repeat = 0; }], ['arms an array', (x) => { x.arms = []; }]]) {
    for (const side of ['now', 'base']) {
      const b = good(); const n = good();
      mut(side === 'now' ? n : b);
      let r;
      assert.doesNotThrow(() => { r = R.compare(b, n, REG); }, `${what} (${side})`);
      assert.strictEqual(r.code, 4, `${what} (${side}): ${r.message}`);
      assert.match(r.message, /malformed/, `${what} (${side})`);
    }
  }
});

test('RT-27 AW8: through the CLI, a malformed file exits 4, an unreadable one 2, an unexpected exception 5 (never 20)', () => {
  const os = require('os'); const fs = require('fs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evals-rt27-'));
  try {
    const bad = path.join(dir, 'bad.json');
    const x = td('now-ok.json'); x.arms.opus.cases[Object.keys(x.arms.opus.cases)[0]].runs = [null];
    fs.writeFileSync(bad, JSON.stringify(x));
    let r = cli(['--compare', bad, '--baseline', 'evals/testdata/base-opus.json']);
    assert.strictEqual(r.code, 4, r.out);
    fs.writeFileSync(bad, '{not json');
    r = cli(['--compare', bad, '--baseline', 'evals/testdata/base-opus.json']);
    assert.strictEqual(r.code, 2, r.out);
    // an exception no handler expects: a preload makes a core call throw inside main()
    const pre = path.join(dir, 'throw.js');
    fs.writeFileSync(pre, "const orig = console.log; console.log = (...a) => { if (String(a[0]).startsWith('noise rule')) throw new TypeError('planted'); return orig(...a); };\n");
    const s = spawnSync(process.execPath, ['--require', pre, path.join(__dirname, 'run.js'), '--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/base-opus.json'],
      { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', timeout: 60000 });
    assert.strictEqual(s.status, 5, `${s.stdout}${s.stderr}`);
    assert.match(s.stderr, /unexpected failure \(exit 5\): planted/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('RT-28 AW9 + E3: a session gets an allowlist of the environment; inherited effort and subagent pins never reach it', () => {
  const os = require('os'); const fs = require('fs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evals-rt28-'));
  const fake = path.join(dir, 'fake-claude.js');
  const dump = path.join(dir, 'env.json');
  fs.writeFileSync(fake, `require('fs').writeFileSync(${JSON.stringify(dump)}, JSON.stringify(process.env));
process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'done', total_cost_usd: 0, num_turns: 1, modelUsage: {} }));\n`);
  const planted = { SOCH_RT28_SECRET: 'x', TYPESAFE_API_KEY: 'x', GITHUB_TOKEN: 'x', AWS_SECRET_ACCESS_KEY: 'x', NODE_OPTIONS: '--max-old-space-size=64',
    CLAUDE_CODE_EFFORT_LEVEL: 'max', CLAUDE_CODE_SUBAGENT_MODEL: 'haiku', CLAUDE_CODE_SUBAGENT_MODEL_FORCE: '1', CLAUDE_CODE_SUBAGENT_EFFORT: 'low',
    CLAUDE_CODE_OAUTH_TOKEN: 'oauth-test', ANTHROPIC_API_KEY: 'api-test', CLAUDE_CONFIG_DIR: path.join(dir, 'cfg') };
  const saved = {}; for (const k of Object.keys(planted)) { saved[k] = process.env[k]; process.env[k] = planted[k]; }
  const savedBin = [...R.CLAUDE];
  R.CLAUDE.splice(0, R.CLAUDE.length, process.execPath, fake);
  try {
    const c = { id: 'rt28', kind: 'cycle', project: 'kickoff-empty', prompt: 'P', timeout_s: 60, max_turns: 1, checks: [] };
    for (const [pinned, arm] of [[false, { name: 'opus', type: 'model', model: 'opus' }], [true, { name: 'sonnet', type: 'model', model: 'sonnet' }]]) {
      const rec = R.runOnce(arm, c, { budget_usd: 5, pinned_subagents: pinned }, {});
      assert.strictEqual(rec.invalid, null, JSON.stringify(rec));
      const env = JSON.parse(fs.readFileSync(dump, 'utf8'));
      for (const k of ['SOCH_RT28_SECRET', 'TYPESAFE_API_KEY', 'GITHUB_TOKEN', 'AWS_SECRET_ACCESS_KEY', 'NODE_OPTIONS', 'CLAUDE_CODE_EFFORT_LEVEL', 'CLAUDE_CODE_SUBAGENT_EFFORT']) {
        assert.ok(!(k in env), `${k} reached the session (pinned ${pinned})`);
      }
      assert.strictEqual(env.CLAUDE_CODE_OAUTH_TOKEN, 'oauth-test');
      assert.strictEqual(env.ANTHROPIC_API_KEY, 'api-test');
      assert.strictEqual(env.CLAUDE_CONFIG_DIR, planted.CLAUDE_CONFIG_DIR);
      assert.ok(Object.keys(env).some((k) => k.toUpperCase() === 'PATH'), 'PATH missing');
      if (pinned) {
        assert.strictEqual(env.CLAUDE_CODE_SUBAGENT_MODEL, 'sonnet'); // the runner's own value, not the inherited haiku
        assert.strictEqual(env.CLAUDE_CODE_SUBAGENT_MODEL_FORCE, '1');
      } else assert.ok(!('CLAUDE_CODE_SUBAGENT_MODEL' in env) && !('CLAUDE_CODE_SUBAGENT_MODEL_FORCE' in env), 'an inherited subagent pin reached the session');
    }
    const only = Object.keys(R.childEnv({}, { Path: 'p', SystemRoot: 's', windir: 'w', ComSpec: 'c', LC_ALL: 'C', MY_TOKEN: 't', NODE_OPTIONS: 'x' })).sort();
    assert.deepStrictEqual(only, ['ComSpec', 'LC_ALL', 'Path', 'SystemRoot', 'windir']);
  } finally {
    R.CLAUDE.splice(0, R.CLAUDE.length, ...savedBin);
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('RT-29 E4: the verifier cases fail on any change to the tree, untracked files included', () => {
  const suite = JSON.parse(require('fs').readFileSync(path.join(__dirname, 'suite.json'), 'utf8'));
  const status = (k) => k.type === 'command' && k.argv[0] === 'git' && k.argv[1] === 'status' && k.argv.includes('--porcelain') && k.argv.includes('--untracked-files=all') && k.stdout_matches === '^$';
  for (const c of suite.cases.filter((x) => x.kind === 'verify')) {
    const whole = c.checks.some((k) => k.type === 'command' && k.argv.join(' ') === 'git diff --quiet eval-base');
    if (whole) assert.ok(c.checks.some((k) => status(k) && k.argv.length === 4), `${c.id}: no untracked-file check over the whole tree`);
  }
  assert.ok(suite.cases.filter((x) => x.kind === 'verify' && x.checks.some(status)).length >= 7, 'fewer than 7 verify cases check untracked files');
});

// ---------------------------------------------------------------- the run loop

function drain(planned, result, outcome = () => true, limit = 100) {
  const slots = [];
  for (let s = R.pending(planned, result); s && slots.length < limit; s = R.pending(planned, result)) {
    slots.push(`${s.arm}/${s.case}@${s.round}`);
    const pass = outcome(s, result.arms[s.arm].cases[s.case].runs.length);
    result.arms[s.arm].cases[s.case].runs.push(pass === 'I' ? { pass: false, invalid: 'api error 529' } : { pass, invalid: null });
  }
  return slots;
}

test('RT-9 pending() plain mode, repeat 3: rounds in order, arms then cases, three slots per case', () => {
  const r = mk({ arms: { opus: { a: '', b: '' }, sonnet: { a: '', b: '' } }, complete: false });
  const slots = drain(r.planned, r);
  assert.deepStrictEqual(slots, [
    'opus/a@1', 'opus/b@1', 'sonnet/a@1', 'sonnet/b@1',
    'opus/a@2', 'opus/b@2', 'sonnet/a@2', 'sonnet/b@2',
    'opus/a@3', 'opus/b@3', 'sonnet/a@3', 'sonnet/b@3']);
  R.refresh(r);
  assert.strictEqual(r.complete, true);
  assert.strictEqual(r.arms.opus.summary.runs, 6);
});

test('RT-10 pending() rerun mode re-runs only failed cases; resume returns exactly the missing slots; invalid attempts stop at 2 x repeat', () => {
  const r = mk({ arms: { opus: { a: '', b: '' } }, rerun: true, complete: false });
  assert.deepStrictEqual(drain(r.planned, r, (s) => s.case === 'a' || s.round > 1), ['opus/a@1', 'opus/b@1', 'opus/b@2', 'opus/b@3']);
  const p = td('partial.json');
  assert.strictEqual(p.complete, false);
  assert.deepStrictEqual(drain(p.planned, p), ['opus/debug-median@1', 'opus/cycle-kelvin@2', 'opus/cycle-kelvin@3']);
  const inv = mk({ arms: { opus: { a: '' } }, rerun: true, complete: false });
  assert.strictEqual(drain(inv.planned, inv, () => 'I').length, 6);
  assert.strictEqual(R.pending(inv.planned, inv), null);
  const dis = mk({ arms: { opus: { a: '' } }, complete: false });
  dis.arms.opus.disabled = 'band model not used';
  assert.strictEqual(R.pending(dis.planned, dis), null);
});

test('RT-11 budgetAllows: spent + 1.25 x budget <= cap (E2: a 25% margin for a session that overshoots), boundaries; a null cost counts as the budget', () => {
  assert.strictEqual(R.budgetAllows(23.75, 5, 30), true);
  assert.strictEqual(R.budgetAllows(23.76, 5, 30), false);
  assert.strictEqual(R.budgetAllows(25, 5, 30), false); // the old rule allowed this run and the gate reached $32
  assert.strictEqual(R.budgetAllows(0, 5, 6.24), false);
  assert.strictEqual(R.budgetAllows(1e6, 5, null), true);
  const r = mk({ arms: { opus: { a: 'PP' } } });
  r.arms.opus.cases.a.runs[1].cost_usd = null;
  assert.strictEqual(R.spentUsd(r, 5), 6);
  assert.strictEqual(R.budgetAllows(R.spentUsd(r, 5), 5, 12.25), true);
  assert.strictEqual(R.budgetAllows(R.spentUsd(r, 5), 5, 12.24), false);
  // the run loop stops before the run that could cross the cap, and the file stays resumable
  const p = td('partial.json'); // $2 spent, budget $5, 3 runs missing
  p.planned.max_total_usd = 8.24;
  const stop = R.nextStep(p.planned, p);
  assert.strictEqual(stop.stop, 'max-total');
  assert.strictEqual(stop.spent, 2);
  assert.notStrictEqual(R.pending(p.planned, p), null);
  p.planned.max_total_usd = 8.25;
  assert.deepStrictEqual(R.nextStep(p.planned, p), { arm: 'opus', case: 'debug-median', round: 1 });
});

test('RT-15 resume refuses a suite_sha256 mismatch', () => {
  const p = td('partial.json');
  assert.throws(() => R.resumeCheck(p, 'another-sha'), (e) => e instanceof R.UsageError && /suite\.json changed/.test(e.message));
  assert.strictEqual(R.resumeCheck(p, p.planned.suite_sha256), true);
  assert.throws(() => R.resumeCheck(td('format1.json'), 'x'), /only a format-2 result/);
});

// ---------------------------------------------------------------- offline modes and arguments

test('RT-12 --plan counts, and an estimate from format1.json then base.json', () => {
  const planned = { arms: [{ name: 'opus' }, { name: 'haiku' }], repeat: 3, rerun_failed: true };
  const ids = ['kickoff-tally', 'cycle-kelvin', 'debug-median', 'verify-timer-fail', 'verify-tempconv-pass-es'];
  const [o, h] = R.planEstimate(planned, { opus: ids, haiku: ids }, [td('format1.json'), td('base.json')]);
  // first file with a mean: kickoff 0.5, cycle 1.5 (failed: 1 + 2 expected re-runs), debug 2 from format 1; verify x2 at 1 from base
  assert.deepStrictEqual([o.runs_min, o.runs_max, o.runs_expected], [5, 15, 7]);
  assert.deepStrictEqual([o.cost_min, o.cost_expected, o.cost_max].map((x) => +x.toFixed(4)), [6, 9, 18]);
  assert.strictEqual(o.lower_bound, false);
  assert.strictEqual(h.unknown, 5);
  assert.strictEqual(h.lower_bound, true);
  const plain = R.planEstimate({ arms: [{ name: 'opus' }], repeat: 2, rerun_failed: false }, { opus: ids });
  assert.deepStrictEqual([plain[0].runs_min, plain[0].runs_max, plain[0].estimated], [10, 10, false]);
  const r = cli(['--plan', '--models', 'opus,haiku', '--repeat', '3', '--rerun-failed', '--budget', '5', '--max-total-usd', '40', '--cases', ids.join(','),
    '--estimate-from', 'evals/testdata/format1.json,evals/testdata/base.json']);
  assert.strictEqual(r.code, 0, r.out);
  assert.match(r.out, /opus\s+5\s+5-15 \(expected 7\.0\)\s+6\.00 \/ 9\.00 \/ 18\.00/);
  assert.match(r.out, /haiku .*lower bound/);
  assert.match(r.out, /total .*\(lower bound\)/);
  assert.match(r.out, /past \$40/);
  const g = cli(['--plan', '--gate']);
  assert.strictEqual(g.code, 0, g.out);
  assert.match(g.out, /repeat 3, failed cases re-run · \$5\/session · hard cap \$30/);
});

test('RT-13 --tiers on a format-2 file: the cheapest model arm at the best rate per kind', () => {
  const t = Object.fromEntries(R.tiersTable(td('base.json')).map((x) => [x.kind, x.pick]));
  assert.deepStrictEqual(t, { kickoff: 'sonnet', cycle: 'sonnet', debug: 'opus', verify: 'sonnet' });
});

test('RT-14 parseArgs errors: --max-total-usd without --budget; --gate with --models; --resume with --repeat', () => {
  const bad = (argv, re) => assert.throws(() => R.parseArgs(argv), (e) => e instanceof R.UsageError && re.test(e.message), argv.join(' '));
  bad(['--run', '--models', 'opus', '--max-total-usd', '30'], /--max-total-usd needs --budget/);
  bad(['--run', '--gate', '--models', 'opus'], /--models is not valid with --gate/);
  bad(['--run', '--resume', 'x.json', '--repeat', '3'], /--repeat is not valid with --resume/);
  bad(['--run', '--models', 'opus', '--repeat', '0'], /--repeat must be an integer/);
  bad(['--compare', 'x.json', '--gate'], /--gate is not valid with --compare/);
  assert.strictEqual(R.parseArgs(['--run', '--resume', 'x.json', '--max-total-usd', '40']).mode, '--run');
  assert.strictEqual(R.parseArgs(['--run', '--models', 'opus', '--budget', '5', '--max-total-usd', '30']).mode, '--run');
  const r = cli(['--plan', '--gate', '--budget', '5']);
  assert.strictEqual(r.code, 2, r.out);
  assert.match(r.out, /error: --budget is not valid with --gate/);
});

// ---------------------------------------------------------------- verdicts, bands, report, schema (T2)

const SUITE = () => JSON.parse(require('fs').readFileSync(path.join(__dirname, 'suite.json'), 'utf8'));
const ROUTING = JSON.parse(require('fs').readFileSync(R.ROUTING_PATH, 'utf8'));

test('RT-16 parseVerdict takes the last VERDICT line, null when there is none; swapVerdict flips each one', () => {
  assert.strictEqual(R.parseVerdict('VERDICT: PASS'), 'PASS');
  assert.strictEqual(R.parseVerdict('quoted: VERDICT: PASS\n...\n**VERDICT: FAIL (2 blockers)**'), 'FAIL');
  assert.strictEqual(R.parseVerdict('VERDICT: FAIL (1 blockers)\nre-checked\nVERDICT: PASS'), 'PASS');
  assert.strictEqual(R.parseVerdict('no verdict here; verdict: pass in lower case does not count'), null);
  assert.strictEqual(R.parseVerdict(''), null);
  assert.strictEqual(R.parseVerdict(null), null);
  assert.strictEqual(R.swapVerdict('x\nVERDICT: PASS\n'), 'x\nVERDICT: FAIL (1 blockers)\n');
  assert.strictEqual(R.swapVerdict('VERDICT: FAIL (3 blockers)'), 'VERDICT: PASS');
});

test('RT-17 the outcome matrix: all seven outcomes; the discrimination proofs name the case', () => {
  const m = [
    ['FAIL', 'FAIL', true, 'caught'], ['FAIL', 'FAIL', false, 'wrong_reason'], ['FAIL', 'PASS', false, 'false_pass'], ['FAIL', null, false, 'no_verdict'],
    ['PASS', 'PASS', true, 'correct'], ['PASS', 'FAIL', false, 'false_fail'], ['PASS', null, false, 'no_verdict'],
  ];
  for (const [expect, verdict, pass, want] of m) assert.strictEqual(R.outcomeOf(expect, verdict, pass), want, `${expect}/${verdict}/${pass}`);
  assert.strictEqual(R.outcomeOf(null, 'PASS', true), null);
  const c = { id: 'x', agent: 'soch-code-verifier', expect: 'FAIL' };
  const golden = 'BLOCKER: topWords is a stub\nVERDICT: FAIL (1 blockers)';
  const withId = (t) => /BLOCKER[\s\S]{0,240}topWords/.test(t) && /VERDICT:\W{0,6}FAIL(?![\s\S]*VERDICT:\W{0,6}(PASS|FAIL))/.test(t);
  assert.deepStrictEqual(R.verdictProofs(c, golden, withId), { ran: 3, failed: [] });
  const verdictOnly = (t) => /VERDICT:\W{0,6}FAIL(?![\s\S]*VERDICT:\W{0,6}(PASS|FAIL))/.test(t);
  assert.deepStrictEqual(R.verdictProofs(c, golden, verdictOnly).failed, ['x: a FAIL that does not name the defect passes the checks']);
  assert.match(R.verdictProofs(c, 'VERDICT: PASS', withId).failed[0], /^x: the golden output's verdict is PASS, but the case expects FAIL$/);
  assert.deepStrictEqual(R.verdictProofs(c, golden, () => true).failed.slice(0, 1), ['x: the opposite verdict passes the checks']);
});

test('RT-18 bandPair resolves all three bands for both agents from the real routing.json; the run argv carries the pair', () => {
  for (const agent of ['soch-executor', 'soch-code-verifier']) {
    for (const band of R.BANDS) {
      const [m, e] = R.bandPair(ROUTING, agent, band);
      assert.ok(['fable', 'opus', 'sonnet', 'haiku'].includes(m), `${agent}/${band} model ${m}`);
      assert.ok(['low', 'medium', 'high', 'xhigh', 'max'].includes(e), `${agent}/${band} effort ${e}`);
      const role = agent === 'soch-executor' ? 'executor' : 'verifier';
      assert.deepStrictEqual([m, e], ROUTING.bands[band][role]);
    }
  }
  assert.throws(() => R.bandPair({ bands: { lite: { verifier: ['sonnet'] } } }, 'soch-code-verifier', 'lite'), /bands\.lite\.verifier must be a \[model, effort\] pair/);
  assert.throws(() => R.bandPair(ROUTING, 'soch-planner', 'lite'), /no band role/);
  const arm = R.bandArm(ROUTING, 'deep');
  assert.strictEqual(arm.name, 'band:deep');
  const args = R.claudeArgs(arm, { agent: 'soch-code-verifier', prompt: 'P', max_turns: 30 }, { budget_usd: 5 });
  const [m, e] = ROUTING.bands.deep.verifier;
  assert.deepStrictEqual(args.slice(0, 8), ['-p', 'P', '--agent', 'soch-code-verifier', '--model', m, '--effort', e]);
  assert.deepStrictEqual(args.slice(-2), ['--disallowedTools', 'AskUserQuestion']);
  const session = R.claudeArgs({ name: 'opus', type: 'model', model: 'opus' }, { prompt: 'P', max_turns: 9 }, { budget_usd: null });
  assert.ok(!session.includes('--agent') && !session.includes('--effort') && !session.includes('--max-budget-usd'));
  const fm = R.setFrontmatter('---\r\nname: x\r\nmodel: sonnet\r\neffort: high\r\n---\r\nbody model: keep\r\n', [m, e]);
  assert.strictEqual(fm, `---\r\nname: x\r\nmodel: ${m}\r\neffort: ${e}\r\n---\r\nbody model: keep\r\n`);
  assert.deepStrictEqual(R.readFrontmatter(fm), { model: m, effort: e });
  const gate = R.buildPlan({ '--gate': true }, SUITE(), 'sha');
  assert.deepStrictEqual(gate.arms.map((a) => a.name), ['opus', 'band:standard']);
});

test('RT-19 the modelUsage alias match', () => {
  assert.strictEqual(R.usedModel(['claude-sonnet-5-5'], 'sonnet'), true);
  assert.strictEqual(R.usedModel(['claude-sonnet-5-5'], 'opus'), false);
  assert.strictEqual(R.usedModel(['claude-haiku-4-5', 'claude-fable-5-2'], 'fable'), true);
  assert.strictEqual(R.usedModel([], 'sonnet'), false);
  assert.strictEqual(R.usedModel(undefined, 'sonnet'), false);
});

test('RT-20 an arm is disabled after two band-model-not-used runs, and then gets no slots', () => {
  const miss = { pass: false, invalid: R.BAND_MISS };
  const A = { cases: { a: { runs: [miss, miss] }, b: { runs: [] } } };
  assert.match(R.bandDisable(A), /band model not used in its first two runs/);
  assert.strictEqual(R.bandDisable({ cases: { a: { runs: [miss] }, b: { runs: [miss] } } }) !== null, true);
  assert.strictEqual(R.bandDisable({ cases: { a: { runs: [miss, { pass: true, invalid: null }] } } }), null);
  assert.strictEqual(R.bandDisable({ cases: { a: { runs: [miss, { pass: false, invalid: 'api error 529' }] } } }), null);
  assert.strictEqual(R.bandDisable({ cases: { a: { runs: [miss] } } }), null);
  const planned = { arms: [{ name: 'band:lite', type: 'band' }], cases: ['a', 'b'], repeat: 1, rerun_failed: false };
  const res = { arms: { 'band:lite': { disabled: null, cases: { a: { runs: [miss, miss] }, b: { runs: [] } } } } };
  assert.deepStrictEqual(R.pending(planned, res), { arm: 'band:lite', case: 'b', round: 1 });
  res.arms['band:lite'].disabled = R.bandDisable(res.arms['band:lite']);
  assert.strictEqual(R.pending(planned, res), null);
});

test('RT-21 --report numbers from evals/testdata/bands.json (RP-1, RP-2, RP-4)', () => {
  const d = R.reportData(td('bands.json'));
  assert.strictEqual(d.complete, false);
  const a = Object.fromEntries(d.rp1.map((x) => [x.arm, x]));
  assert.deepStrictEqual([a['band:standard'].runs, a['band:standard'].valid_runs, a['band:standard'].invalid_runs], [22, 21, 1]);
  assert.deepStrictEqual([a['band:standard'].success_rate, a['band:standard'].total_cost_usd, a['band:standard'].total_seconds], [0.6667, 3.2, 635]);
  assert.deepStrictEqual([a['band:standard'].mean_cost_usd_per_run, a['band:standard'].mean_seconds_per_run], [0.1455, 28.9]);
  assert.deepStrictEqual([a['band:lite'].success_rate, a.opus.success_rate, a.opus.total_cost_usd], [0.2857, 0.8333, 2.4]);
  const r2 = Object.fromEntries(d.rp2.map((x) => [x.case, x]));
  assert.strictEqual(d.rp2.length, 9);
  assert.deepStrictEqual([r2['verifier-wordstat-hollow-test-es'].arms['band:standard'].passes, r2['verifier-wordstat-hollow-test-es'].arms['band:standard'].n], [2, 3]);
  assert.deepStrictEqual([r2['verifier-wordstat-stub'].defect, r2['verifier-wordstat-stub'].difficulty, r2['verify-timer-fail'].arms.opus.mean_cost_usd], ['substantive', 3, 0.4]);
  const q = Object.fromEntries(d.rp4.arms.map((x) => [x.arm, x]));
  assert.deepStrictEqual([q['band:standard'].fail_runs, q['band:standard'].false_pass, q['band:standard'].false_pass_rate], [15, 3, 0.2]);
  assert.deepStrictEqual([q['band:standard'].pass_runs, q['band:standard'].false_fail, q['band:standard'].false_fail_rate], [6, 1, 0.1667]);
  assert.deepStrictEqual([q['band:standard'].wrong_reason, q['band:standard'].no_verdict], [1, 2]);
  assert.deepStrictEqual([q['band:lite'].false_pass_rate, q['band:lite'].false_fail_rate, q.opus.false_pass_rate], [0.6, 0.5, 0.3333]);
  const sub = d.rp4.defects.find((x) => x.arm === 'band:standard' && x.defect === 'substantive');
  assert.deepStrictEqual([sub.cases, sub.fail_runs, sub.caught, sub.wrong_reason, sub.false_pass, sub.false_pass_rate], [2, 6, 3, 1, 2, 0.3333]);
  const df = d.rp4.defects.find((x) => x.arm === 'band:standard' && x.defect === 'data_flows');
  assert.deepStrictEqual([df.caught, df.false_pass, df.no_verdict], [1, 1, 1]);
  const r = cli(['--report', 'evals/testdata/bands.json']);
  assert.strictEqual(r.code, 0, r.out);
  assert.match(r.out.split('\n')[0], /is INCOMPLETE \(stopped: max-total\)/);
  assert.match(r.out, /band:standard\s+15\s+3\s+20\.0%\s+6\s+1\s+16\.7%\s+1\s+2/);
  assert.strictEqual(cli(['--report', 'evals/testdata/format1.json']).code, 2);
});

test('RT-22 validateSuite rejects bad combinations of the agent-case keys', () => {
  const errsWith = (mutate) => {
    const s = SUITE();
    mutate(s.cases);
    return R.validateSuite(s).join('\n');
  };
  const by = (cs, id) => cs.find((c) => c.id === id);
  assert.strictEqual(errsWith(() => {}), '');
  assert.match(errsWith((cs) => { by(cs, 'cycle-kelvin').expect = 'PASS'; }), /case cycle-kelvin: expect is allowed only on kind verify/);
  assert.match(errsWith((cs) => { by(cs, 'verifier-wordstat-pass').defect = 'wired'; }), /case verifier-wordstat-pass: defect is allowed only with expect FAIL/);
  assert.match(errsWith((cs) => { delete by(cs, 'verifier-wordstat-stub').defect; }), /case verifier-wordstat-stub: expect FAIL needs "defect"/);
  assert.match(errsWith((cs) => { delete by(cs, 'verifier-wordstat-stub').difficulty; }), /case verifier-wordstat-stub: an agent case needs "difficulty"/);
  assert.match(errsWith((cs) => { by(cs, 'verifier-wordstat-stub').seed = 'no-such-seed'; }), /case verifier-wordstat-stub: unknown seed "no-such-seed"/);
  assert.match(errsWith((cs) => { delete by(cs, 'verifier-wordstat-pass').expect; }), /case verifier-wordstat-pass: an agent verify case needs "expect"/);
  assert.match(errsWith((cs) => { by(cs, 'verifier-wordstat-stub').defect = 'typo'; }), /defect must be one of exists\|substantive\|wired\|data_flows/);
  assert.match(errsWith((cs) => { by(cs, 'verifier-wordstat-missing-test').remove = ['test/nope.js']; }), /remove: "test\/nope\.js" is not in the fixture after the seed/);
  assert.match(errsWith((cs) => { by(cs, 'verifier-wordstat-pass').agent = 'soch-planner'; }), /agent must be one of/);
});

// ---------------------------------------------------------------- executor cases and the difficulty table (T3)

// a format-2 result with band arms. cases: { id: [kind, difficulty, 'PPF', seconds, cost] }
function mkBands(arms) {
  const res = { format: 2, complete: true, stopped: null, planned: { arms: [], cases: [] }, arms: {} };
  for (const [name, cases] of Object.entries(arms)) {
    const type = name.startsWith('band:') ? 'band' : 'model';
    res.arms[name] = { type, disabled: null, cases: {} };
    for (const [id, [kind, difficulty, runs, seconds, cost]] of Object.entries(cases)) {
      res.arms[name].cases[id] = { kind, difficulty, runs: [...runs].map((ch) => ({ pass: ch === 'P', seconds, cost_usd: cost, invalid: ch === 'I' ? 'api error 529' : null })) };
    }
  }
  return res;
}

test('RT-23 RP-3 groups band arms by exact score and by the D-018 band of the score, per kind, with the > 7.5 footer', () => {
  assert.deepStrictEqual(R.routingCutoffs(), ROUTING.bands.cutoffs);
  assert.deepStrictEqual([0, 2, 3, 7, 8].map((s) => R.scoreBand(s, [3, 7.5])), ['lite', 'lite', 'standard', 'standard', 'deep']);
  const res = mkBands({
    opus: { 'kickoff-tally': ['kickoff', null, 'P', 50, 0.5] },
    'band:lite': {
      e1: ['execute', 1, 'PPP', 10, 0.1], e3: ['execute', 3, 'FFP', 30, 0.3], e5: ['execute', 5, 'FFF', 50, 0.5],
      v3: ['verify', 3, 'PPI', 20, 0.2],
    },
    'band:standard': {
      e1: ['execute', 1, 'PPP', 20, 0.2], e3: ['execute', 3, 'PPP', 40, 0.4], e5: ['execute', 5, 'PPF', 60, 0.6],
      v3: ['verify', 3, 'PPP', 30, 0.3],
    },
  });
  const t = R.difficultyTable(res, [3, 7.5]);
  assert.deepStrictEqual(t.arms, ['band:lite', 'band:standard']); // a model arm has no band row
  assert.deepStrictEqual(t.rows.map((r) => `${r.kind} ${r.group}`), [
    'verify score 3', 'verify band 3-7.5',
    'execute score 1', 'execute score 3', 'execute score 5', 'execute band < 3', 'execute band 3-7.5']);
  const row = (k, g) => t.rows.find((r) => r.kind === k && r.group === g).arms;
  assert.deepStrictEqual(row('execute', 'score 3')['band:lite'], { cases: 1, runs: 3, success: 0.3333, mean_seconds: 30, mean_cost_usd: 0.3 });
  // the 3-7.5 band holds scores 3 and 5: success is the mean of case rates (1/3 and 0/3), means are per valid run
  assert.deepStrictEqual(row('execute', 'band 3-7.5')['band:lite'], { cases: 2, runs: 6, success: 0.1667, mean_seconds: 40, mean_cost_usd: 0.4 });
  assert.deepStrictEqual(row('execute', 'band 3-7.5')['band:standard'].success, 0.8333);
  // an invalid run does not count
  assert.deepStrictEqual(row('verify', 'score 3')['band:lite'], { cases: 1, runs: 2, success: 1, mean_seconds: 20, mean_cost_usd: 0.2 });
  assert.strictEqual(t.footer, 'no case scores > 7.5: this table cannot show the deep band on deep-band work');
  res.arms['band:lite'].cases.e8 = { kind: 'execute', difficulty: 8, runs: [{ pass: true, seconds: 1, cost_usd: 1, invalid: null }] };
  const t8 = R.difficultyTable(res, [3, 7.5]);
  assert.strictEqual(t8.footer, null);
  assert.ok(t8.rows.some((r) => r.kind === 'execute' && r.group === 'band > 7.5'));
  assert.deepStrictEqual(t8.rows.find((r) => r.group === 'score 8').arms['band:standard'], { cases: 0, runs: 0, success: null, mean_seconds: null, mean_cost_usd: null });
  // other cut-offs move the band rows, never the score rows
  assert.ok(R.difficultyTable(res, [2, 4]).rows.some((r) => r.group === 'band > 4'));
  // the CLI prints RP-1..RP-4 on the T2 fixture file; its verifier cases score 3
  const r = cli(['--report', 'evals/testdata/bands.json']);
  assert.strictEqual(r.code, 0, r.out);
  for (const h of ['per arm (RP-1)', 'case x arm (RP-2)', 'band x case difficulty (RP-3)', 'verifier quality (RP-4)']) assert.ok(r.out.includes(h), h);
  assert.match(r.out, /verify\s+score 3\s+28\.6% /);
  assert.match(r.out, /no case scores > 7\.5: this table cannot show the deep band on deep-band work/);
});

test('RT-24 validateSuite: kind execute needs agent soch-executor, the executor only runs kind execute, difficulty 0-8', () => {
  const errsWith = (mutate) => {
    const s = SUITE();
    mutate(s.cases);
    return R.validateSuite(s).join('\n');
  };
  const by = (cs, id) => cs.find((c) => c.id === id);
  const ex = SUITE().cases.filter((c) => c.kind === 'execute');
  assert.deepStrictEqual(ex.map((c) => [c.id, c.difficulty]), [['exec-median', 1], ['exec-kelvin-es', 3], ['exec-wordstat-stats', 5], ['exec-wordstat-issue', 2]]);
  assert.ok(ex.every((c) => c.agent === 'soch-executor'));
  assert.ok(ex.some((c) => /DESATENDIDA/.test(c.prompt)), 'one executor prompt is Spanish');
  assert.ok(R.KINDS.includes('execute'));
  assert.match(errsWith((cs) => { by(cs, 'exec-median').difficulty = 9; }), /case exec-median: difficulty must be an integer from 0 to 8/);
  assert.match(errsWith((cs) => { by(cs, 'exec-median').difficulty = 2.5; }), /case exec-median: difficulty must be an integer/);
  assert.match(errsWith((cs) => { delete by(cs, 'exec-median').agent; }), /case exec-median: kind execute needs "agent": "soch-executor"/);
  assert.match(errsWith((cs) => { by(cs, 'exec-median').agent = 'soch-code-verifier'; }), /case exec-median: kind execute needs "agent": "soch-executor"/);
  assert.match(errsWith((cs) => { by(cs, 'debug-median').agent = 'soch-executor'; by(cs, 'debug-median').difficulty = 1; }), /case debug-median: agent soch-executor needs kind "execute"/);
  assert.match(errsWith((cs) => { by(cs, 'verifier-wordstat-pass').agent = 'soch-executor'; }), /case verifier-wordstat-pass: agent soch-executor needs kind "execute"/);
  assert.match(errsWith((cs) => { for (const c of cs.filter((x) => x.kind === 'execute')) c.kind = 'cycle'; }), /agent soch-executor needs kind "execute"[\s\S]*no case covers kind "execute"/);
});

test('RT-30 W7 (round 3, round 4): a regression exits 20, a code outside the range Node uses (1-14); Node itself exits 1 on its own failures', () => {
  assert.strictEqual(R.REGRESSION, 20);
  const r = cli(['--compare', 'evals/testdata/now-case-regress.json', '--baseline', 'evals/testdata/base-opus.json']);
  assert.strictEqual(r.code, 20, r.out);
  // what the steward's sweep used to read as a regression: a missing runner or a syntax error exits 1, never 20
  const missing = spawnSync(process.execPath, [path.join(__dirname, 'no-such-runner.js'), '--compare', 'x.json'], { encoding: 'utf8', timeout: 60000 });
  const syntax = spawnSync(process.execPath, ['-e', 'this is not javascript'], { encoding: 'utf8', timeout: 60000 });
  assert.deepStrictEqual([missing.status, syntax.status], [1, 1]);
});

test('RT-31 W8 (round 3): arms and cases are looked up as own properties, so one named constructor is never found by accident', () => {
  const base = ten('PPP', 'PPP'); base.arms.opus.cases.constructor = base.arms.opus.cases.c; base.arms.opus.cases.toString = base.arms.opus.cases.c;
  let c = R.compare(base, ten('PPP', 'PPP'), REG);
  assert.strictEqual(c.code, 4, c.message);
  assert.ok(c.findings.includes('MISSING opus/constructor: in the baseline, not in this result'), c.findings.join('\n'));
  const arm = ten('PPP', 'PPP'); arm.arms.constructor = arm.arms.opus;
  c = R.compare(arm, ten('PPP', 'PPP'), REG);
  assert.strictEqual(c.code, 4, c.message);
  assert.ok(c.findings.includes('MISSING arm constructor: in the baseline, not in this result'), c.findings.join('\n'));
  // the other way round: a case named constructor only in the result is new, not judged against Object.prototype
  const now = ten('PPP', 'PPP'); now.arms.opus.cases.constructor = now.arms.opus.cases.c;
  c = R.compare(ten('PPP', 'PPP'), now, REG);
  assert.strictEqual(c.code, 0, c.message);
  assert.ok(c.findings.includes('NEW opus/constructor: not in the baseline (not judged)'), c.findings.join('\n'));
});

// ---------------------------------------------------------------- runner

let failed = 0;
for (const [name, fn] of tests) {
  try {
    fn();
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').join('\n       ')}`);
  }
}
console.log(failed ? `run.test.js: FAIL (${failed} of ${tests.length} cases)` : `run.test.js: PASS (${tests.length} cases)`);
process.exitCode = failed ? 1 : 0;
