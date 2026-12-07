#!/usr/bin/env node
'use strict';
// Offline unit tests for evals/run.js (D-028): RT-1..RT-15. No test spawns claude: exit codes are
// tested by spawning `node evals/run.js --compare ...` and `--plan ...` only, on evals/testdata files.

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

test('RT-1 NR row 3/3: now 3/3, 1/1 and 2/3 are ok; 1/3 and 0/3 regress (exit 1)', () => {
  assert.strictEqual(verdict('PPP', 'PPP'), 0);
  assert.strictEqual(verdict('PPP', 'P', { rerun: true }), 0);
  assert.strictEqual(verdict('PPP', 'FPP'), 0);
  assert.strictEqual(verdict('PPP', 'FFP'), 1);
  assert.strictEqual(verdict('PPP', 'FFF'), 1);
  assert.strictEqual(cli(['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/base.json']).code, 0);
  const r = cli(['--compare', 'evals/testdata/now-case-regress.json', '--baseline', 'evals/testdata/base.json']);
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /REGRESSION opus\/cycle-kelvin: pass rate 3\/3 -> 1\/3/);
});

test('RT-2 NR row 2/3: now 1/3 is ok, 0/3 regresses', () => {
  assert.strictEqual(verdict('FPP', 'FFP'), 0);
  assert.strictEqual(verdict('FPP', 'FFF'), 1);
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
  assert.strictEqual(R.compare(ten('P', 'P', { repeat: 1 }), ten('F', 'P', { repeat: 1 }), REG).code, 1);
});

// ---------------------------------------------------------------- the other compare rules

test('RT-4 4 of 10 cases 3/3 -> 2/3 (mean -0.133): an arm regression with no case regression', () => {
  const r = cli(['--compare', 'evals/testdata/now-suite-regress.json', '--baseline', 'evals/testdata/base.json']);
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /REGRESSION: mean pass rate drop > 0\.1/);
  assert.doesNotMatch(r.out, /REGRESSION opus\//);
  // three such cases (-0.100) are not more than suite_drop
  const ids = Array.from({ length: 10 }, (_, i) => `c${i}`);
  const base = mk({ arms: { opus: Object.fromEntries(ids.map((id) => [id, 'PPP'])) } });
  const now = mk({ arms: { opus: Object.fromEntries(ids.map((id, i) => [id, i < 3 ? 'FPP' : 'PPP'])) } });
  assert.strictEqual(R.compare(base, now, REG).code, 0);
});

test('RT-5 cost: per-case means +26% regress, +24% is ok; base n=3 against now n=1', () => {
  const r = cli(['--compare', 'evals/testdata/now-cost.json', '--baseline', 'evals/testdata/base.json']);
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, /REGRESSION: cost > \+25%/);
  const base = one({ runs: 'PPP', cost: 1 });
  assert.strictEqual(R.compare(base, one({ runs: 'P', cost: 1.26 }, { rerun: true }), REG).code, 1);
  assert.strictEqual(R.compare(base, one({ runs: 'P', cost: 1.24 }, { rerun: true }), REG).code, 0);
  // means, not totals: three runs at 1.0 against one run at 1.0 is +0%
  assert.strictEqual(R.compare(base, one({ runs: 'P', cost: 1 }, { rerun: true }), REG).code, 0);
});

test('RT-6 time: the same boundaries', () => {
  const base = one({ runs: 'PPP', seconds: 100 });
  const r = R.compare(base, one({ runs: 'P', seconds: 126 }, { rerun: true }), REG);
  assert.strictEqual(r.code, 1);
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
  const f = cli(['--compare', 'evals/testdata/now-inconclusive.json', '--baseline', 'evals/testdata/base.json']);
  assert.strictEqual(f.code, 4, f.out);
});

test('RT-8 exit 4, each with its own message: incomplete file, format-1 baseline, missing baseline, no common arm', () => {
  const cases = [
    [['--compare', 'evals/testdata/incomplete.json', '--baseline', 'evals/testdata/base.json'], /the result is incomplete \(stopped: max-total\)/],
    [['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/incomplete.json'], /the baseline is incomplete/],
    [['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/format1.json'], /the baseline is format 1/],
    [['--compare', 'evals/testdata/now-ok.json', '--baseline', 'evals/testdata/no-such-file.json'], /no baseline to compare with/],
    [['--compare', 'evals/testdata/format1.json', '--baseline', 'evals/testdata/base.json'], /the result is not format 2/],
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

test('RT-11 budgetAllows: spent + budget <= cap, boundaries; a null cost counts as the budget', () => {
  assert.strictEqual(R.budgetAllows(25, 5, 30), true);
  assert.strictEqual(R.budgetAllows(25.01, 5, 30), false);
  assert.strictEqual(R.budgetAllows(0, 5, 4.99), false);
  assert.strictEqual(R.budgetAllows(1e6, 5, null), true);
  const r = mk({ arms: { opus: { a: 'PP' } } });
  r.arms.opus.cases.a.runs[1].cost_usd = null;
  assert.strictEqual(R.spentUsd(r, 5), 6);
  assert.strictEqual(R.budgetAllows(R.spentUsd(r, 5), 5, 11), true);
  assert.strictEqual(R.budgetAllows(R.spentUsd(r, 5), 5, 10.99), false);
  // the run loop stops before the run that could cross the cap, and the file stays resumable
  const p = td('partial.json'); // $2 spent, budget $5, 3 runs missing
  p.planned.max_total_usd = 6.99;
  const stop = R.nextStep(p.planned, p);
  assert.strictEqual(stop.stop, 'max-total');
  assert.strictEqual(stop.spent, 2);
  assert.notStrictEqual(R.pending(p.planned, p), null);
  p.planned.max_total_usd = 7;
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
  const r = cli(['--plan', '--models', 'opus,haiku', '--repeat', '3', '--rerun-failed', '--budget', '5', '--max-total-usd', '40',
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
