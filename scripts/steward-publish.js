#!/usr/bin/env node
/**
 * soch-steward publisher (docs/constitution.md, D-024). The deterministic half of the steward.
 * The model job has no write token and no shell: it leaves a report and a patch. This script, running
 * from main's checkout, validates both and is the only thing that talks to GitHub.
 *
 *   node scripts/steward-publish.js --in <dir> --out <dir> --mode dry-run|live
 *
 *   <in>/candidates.json  [{number,title,body}]   trusted candidates (filed by the repository owner)
 *   <in>/health.json      {main_failed, head_is_steward, regressed, weekly, untrusted:[numbers]}
 *   <in>/tiers.txt        optional — output of evals/run.js --tiers
 *   <out>/report.json     {decisions:[{issue,verdict,reason,scores:{simplicity,universality,value},vetoes:[]}],
 *                          change:{issue,slug,subject,reason,bug}|null, notes}
 *   <out>/change.patch    optional — the model's edits
 *
 * dry-run: validates, applies the patch on a local branch, runs the gates, prints the plan. Writes nothing.
 * live:    comments and labels the candidates, pushes steward/<issue>-<slug>, opens the pull request,
 *          enables auto-merge and dispatches the required checks. It never merges, and never pushes to main.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const [IN, OUT, MODE] = [arg('--in'), arg('--out'), arg('--mode')];
if (!IN || !OUT || !['dry-run', 'live'].includes(MODE)) { console.error('usage: node scripts/steward-publish.js --in <dir> --out <dir> --mode dry-run|live'); process.exit(1); }
const LIVE = MODE === 'live';
const ROOT = process.cwd();
const plan = [];
const say = (m) => { plan.push(m); console.log(m); };
const die = (m) => { console.error(`steward-publish: ${m}`); process.exit(1); };

const run = (cmd, argv, opts = {}) => spawnSync(cmd, argv, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
const must = (cmd, argv, opts) => { const r = run(cmd, argv, opts); if (r.status !== 0) die(`${cmd} ${argv[0]} failed: ${(r.stderr || '').trim().split('\n').pop()}`); return (r.stdout || '').trim(); };
const gh = (argv, what) => { if (!LIVE) { say(`  would: gh ${what || argv.slice(0, 3).join(' ')}`); return ''; } return must('gh', argv); };
const readJson = (p, fallback) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { if (fallback !== undefined) return fallback; die(`${path.basename(p)}: ${e.message}`); } };
// model text is shown on GitHub: one line, bounded, no control characters, no mentions, no markup that links or embeds
const clean = (s, max) => String(s == null ? '' : s).replace(/[^\x20-\x7e\u00a1-\u024f\u2010-\u2027]/g, ' ').replace(/[@<>\[\]()`!|]/g, ' ').replace(/[a-z][a-z0-9+.-]*:\/\//gi, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

const candidates = readJson(path.join(IN, 'candidates.json'), []);
const health = readJson(path.join(IN, 'health.json'), {});
const trusted = new Map(candidates.map((c) => [Number(c.number), c]));
const today = new Date().toISOString().slice(0, 10);
const baseSha = must('git', ['rev-parse', 'HEAD']);
const pkg = () => readJson(path.join(ROOT, 'package.json'));
const bump = (v) => { const p = v.split('.').map(Number); return `${p[0]}.${p[1]}.${p[2] + 1}`; };
const setVersion = (v) => {
  for (const f of ['package.json', '.claude-plugin/plugin.json']) {
    const p = path.join(ROOT, f); const t = fs.readFileSync(p, 'utf8');
    fs.writeFileSync(p, t.replace(/("version"\s*:\s*")\d+\.\d+\.\d+(")/, `$1${v}$2`));
  }
};
const logRow = (cells) => fs.appendFileSync(path.join(ROOT, 'CURATION_LOG.md'), `| ${cells.join(' | ')} |\n`);
const changelog = (v, text) => {
  const p = path.join(ROOT, 'CHANGELOG.md'); const t = fs.readFileSync(p, 'utf8'); const at = t.indexOf('\n## [');
  fs.writeFileSync(p, `${t.slice(0, at + 1)}## [${v}] — ${today}\n\n${text}\n\n${t.slice(at + 1)}`);
};

// gates always run from a copy made before anything is applied
const gateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'steward-gates-'));
for (const f of ['steward-gates.js', 'budget.js', 'budgets.json']) fs.copyFileSync(path.join(ROOT, 'scripts', f), path.join(gateDir, f));
const gates = () => { const r = run(process.execPath, [path.join(gateDir, 'steward-gates.js'), '--base', baseSha, '--json']); let j = {}; try { j = JSON.parse(r.stdout); } catch { /* keep {} */ } return { code: r.status, ...j }; };

function ship(branch, subject, body, issue) {
  must('git', ['add', '-A']);
  must('git', ['-c', 'user.name=soch-steward', '-c', 'user.email=soch-steward@users.noreply.github.com', 'commit', '-q', '-m', `${subject}\n\n${body}`]);
  const g = gates();
  say(`  gates: ${g.verdict || `exit ${g.code}`}${(g.failures || []).concat(g.exceptions || []).map((x) => `\n    - ${x}`).join('')}`);
  if (g.code !== 0) {
    if (issue) {
      gh(['issue', 'comment', String(issue), '--body', `soch-steward: the change for this candidate did not pass the merge gates (${g.verdict || 'error'}). ${g.code === 2 ? 'It is in the exception queue for the maintainer.' : 'It will be retried or dropped.'}\n\n${(g.failures || []).concat(g.exceptions || []).map((x) => `- ${clean(x, 200)}`).join('\n')}`], `issue comment #${issue} (gates ${g.verdict})`);
      if (g.code === 2) gh(['issue', 'edit', String(issue), '--add-label', 'needs-maintainer'], `label #${issue} needs-maintainer`);
    }
    return false;
  }
  if (!LIVE) { say(`  would: push ${branch}, open the pull request, enable auto-merge, dispatch gates + verify`); return true; }
  must('git', ['push', 'origin', `HEAD:refs/heads/${branch}`]);
  must('gh', ['pr', 'create', '--head', branch, '--base', 'main', '--title', subject, '--body', body, '--label', 'steward']);
  for (const wf of ['gates.yml', 'verify.yml']) must('gh', ['workflow', 'run', wf, '--ref', branch]);
  must('gh', ['pr', 'merge', branch, '--squash', '--auto', '--subject', subject, '--body', body]);
  say(`  pushed ${branch}; auto-merge enabled — GitHub merges when the required checks are green`);
  return true;
}

// 1. health: a failing main or a regressed suite after a steward merge is reverted, and the cycle stops
if ((health.main_failed || health.regressed) && health.head_is_steward) {
  const short = baseSha.slice(0, 7); const v = bump(pkg().version);
  say(`revert: main ${health.main_failed ? 'CI failed' : 'evaluation suite regressed'} after steward commit ${short}`);
  must('git', ['checkout', '-q', '-b', `steward/revert-${short}`]);
  must('git', ['revert', '--no-commit', 'HEAD']);
  must('git', ['checkout', 'HEAD', '--', 'package.json', '.claude-plugin/plugin.json', 'CHANGELOG.md', 'CURATION_LOG.md']);
  setVersion(v);
  changelog(v, `### Reverted\n- Reverted ${short}: ${health.main_failed ? 'CI failed on main' : 'the evaluation suite regressed'} after the merge.`);
  logRow([today, short, 'REVERT', health.main_failed ? 'CI failed on main after the merge' : 'evaluation suite regressed after the merge', 'gates', `v${v}`]);
  ship(`steward/revert-${short}`, `revert: ${short} (steward)`, `Reverts ${short}: ${health.main_failed ? 'CI failed on main' : 'the evaluation suite regressed'} after the merge.\n\nSteward: true`, null);
  process.exit(0);
}
if (health.main_failed) { say('main CI is failing and the last commit is not the steward\'s — left for the maintainer; nothing done.'); process.exit(0); }

// 2. untrusted candidates are set aside, never read by the model
for (const n of (health.untrusted || []).map(Number).filter(Number.isInteger)) gh(['issue', 'edit', String(n), '--add-label', 'needs-maintainer'], `label #${n} needs-maintainer (not filed by the maintainer)`);

// 3. the model's report, validated against the trusted set
const report = readJson(path.join(OUT, 'report.json'), { decisions: [], change: null });
const decisions = [];
const notes = clean(report.notes, 800);
for (const d of Array.isArray(report.decisions) ? report.decisions.slice(0, 50) : []) {
  const n = Number(d && d.issue);
  if (!trusted.has(n) || decisions.some((x) => x.issue === n)) die(`report names issue ${JSON.stringify(d && d.issue)}, which is not a trusted candidate of this run`);
  if (!['ACCEPT', 'ITERATE', 'REJECT'].includes(d.verdict)) die(`issue ${n}: verdict must be ACCEPT, ITERATE or REJECT`);
  const sc = d.scores || {}; const score = ['simplicity', 'universality', 'value'].map((k) => ([0, 1, 2].includes(sc[k]) ? sc[k] : die(`issue ${n}: score ${k} must be 0, 1 or 2`)));
  decisions.push({ issue: n, verdict: d.verdict, score, reason: clean(d.reason, 400) || die(`issue ${n}: a reason is required`), vetoes: (Array.isArray(d.vetoes) ? d.vetoes : []).slice(0, 3).map((x) => clean(x, 120)) });
}
let change = report.change || null;
const patchFile = path.join(OUT, 'change.patch');
const hasPatch = fs.existsSync(patchFile) && fs.statSync(patchFile).size > 0;
if (change) {
  const d = decisions.find((x) => x.issue === Number(change.issue));
  if (!d || d.verdict !== 'ACCEPT') die('the change must belong to a candidate this run accepted');
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(String(change.slug))) die('change.slug must be 3-40 characters of a-z, 0-9 and -');
  change = { issue: d.issue, slug: change.slug, subject: clean(change.subject, 72) || die('change.subject is required'), reason: clean(change.reason, 600) || die('change.reason is required'), bug: change.bug ? clean(change.bug, 200) : null };
  if (!hasPatch) die('the report announces a change but there is no patch');
} else if (hasPatch) die('there is a patch but the report announces no change');
if (!decisions.length) { say('no decisions: nothing to curate, no commits.'); writeSummary(); process.exit(0); }

// 4. verdicts on the issues
for (const d of decisions) {
  say(`#${d.issue} ${d.verdict} (${d.score.join('/')}) — ${d.reason}`);
  const body = `**soch-steward: ${d.verdict}** — simplicity ${d.score[0]}/2 · universality ${d.score[1]}/2 · value ${d.score[2]}/2${d.vetoes.length ? `\n\nVetoes: ${d.vetoes.join('; ')}` : ''}\n\n${d.reason}\n\nScored with the /soch-curate rubric against docs/constitution.md.`;
  gh(['issue', 'comment', String(d.issue), '--body', body], `issue comment #${d.issue}`);
  if (d.verdict === 'ITERATE') gh(['issue', 'edit', String(d.issue), '--add-label', 'iterating'], `label #${d.issue} iterating`);
  if (d.verdict === 'REJECT') gh(['issue', 'close', String(d.issue), '--reason', 'not planned'], `close #${d.issue}`);
  if (d.verdict === 'ACCEPT') gh(['issue', 'edit', String(d.issue), '--add-label', 'accepted'], `label #${d.issue} accepted`);
}

// 5. one pull request: the accepted change (if any) plus the log rows of this run
const v0 = pkg().version;
const branch = change ? `steward/${change.issue}-${change.slug}` : `steward/log-${today}`;
must('git', ['checkout', '-q', '-b', branch]);
if (change) {
  const r = run('git', ['apply', '--index', '--whitespace=nowarn', patchFile]);
  if (r.status !== 0) die(`the patch does not apply to main: ${(r.stderr || '').trim().split('\n').pop()}`);
}
const v1 = pkg().version;
for (const d of decisions) logRow([today, `#${d.issue}`, d.verdict, d.reason, change && d.issue === change.issue ? 'verify · budgets · gates · evals' : '—', change && d.issue === change.issue ? (v1 !== v0 ? `v${v1}` : 'docs only') : '—']);
const subject = change ? change.subject : `docs: curation log ${today}`;
const body = change
  ? `${change.reason}\n\nCloses #${change.issue}${change.bug ? `\nBug: ${change.bug}` : ''}\n\nSteward: true`
  : `Verdicts of ${today}: ${decisions.map((d) => `#${d.issue} ${d.verdict}`).join(', ')}.\n\nSteward: true`;
ship(branch, subject, body, change ? change.issue : null);
writeSummary();

// 6. weekly summary: numbers and links only, never third-party text
function writeSummary() {
  if (!health.weekly) return;
  const budget = run(process.execPath, [path.join(gateDir, 'budget.js')]).stdout.trim().split('\n')[0] || 'budget: n/a';
  const tiers = fs.existsSync(path.join(IN, 'tiers.txt')) ? fs.readFileSync(path.join(IN, 'tiers.txt'), 'utf8').slice(0, 3000).replace(/[^\x20-\x7e\n]/g, '') : '';
  const queue = LIVE ? must('gh', ['issue', 'list', '--label', 'needs-maintainer', '--state', 'open', '--limit', '50', '--json', 'number', '--jq', '[.[].number] | map("#\\(.)") | join(", ")']) : '(listed in live mode)';
  const prs = LIVE ? must('gh', ['pr', 'list', '--label', 'needs-maintainer', '--state', 'open', '--limit', '50', '--json', 'number', '--jq', '[.[].number] | map("#\\(.)") | join(", ")']) : '';
  const text = `## ${today}\n\n**EN** — Nothing is required from you except the exception queue.\n**ES** — No se requiere nada de ti salvo la cola de excepciones.\n\n- Decisions this run / Decisiones de esta corrida: ${decisions.length ? decisions.map((d) => `#${d.issue} ${d.verdict}`).join(', ') : 'none / ninguna'}\n- Budgets / Presupuestos: ${budget}\n- Exception queue / Cola de excepciones: issues ${queue || 'empty / vacía'}${prs ? ` · pull requests ${prs}` : ''}\n- Notes (model watch, routing) / Notas (modelos, ruteo): ${notes || 'none / ninguna'}
- Full record / Registro completo: CURATION_LOG.md${tiers ? `\n\nModel tiers (evals --tiers):\n\n\`\`\`\n${tiers}\n\`\`\`` : ''}`;
  if (!LIVE) { say('  would: update the "Steward weekly summary" issue'); return; }
  const open = must('gh', ['issue', 'list', '--label', 'steward-summary', '--state', 'open', '--limit', '1', '--json', 'number', '--jq', '.[0].number // empty']);
  if (open) must('gh', ['issue', 'comment', open, '--body', text]);
  else must('gh', ['issue', 'create', '--title', 'Steward weekly summary', '--label', 'steward-summary', '--body', text]);
}
