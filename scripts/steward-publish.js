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
 *   <in>/prescore.json    optional — {scores:[{number, total: 0-6|null, veto: bool[, error: true]}]} from the prescore
 *                         job (D-027). Re-validated here: an entry counts only for a number in health.untrusted,
 *                         and becomes fixed label names (jev:<n>/6, jev:unsure, jev:veto, jev:error) next to
 *                         needs-maintainer. A pre-score only labels and orders the queue; it never comments,
 *                         closes or accepts.
 *   <out>/report.json     {decisions:[{issue,verdict,reason,scores:{simplicity,universality,value},vetoes:[],
 *                          needs_maintainer}], change:{issue,slug,subject,reason,bug}|null, notes}
 *   <out>/change.patch    optional — the model's edits
 *
 * What happens to a change is decided by scripts/steward-gates.js, never by the model:
 *   PASS       only new curation-log rows or the models list — pull request with auto-merge; GitHub
 *              merges when the checks are green
 *   REVIEW     touches text that agents follow — a ready pull request labeled needs-maintainer; the
 *              maintainer approves and merges it
 *   EXCEPTION  outside the allowlist — nothing is pushed; the issue is labeled needs-maintainer
 *   FAIL       a gate failed — nothing is pushed; the issue is labeled needs-maintainer
 * dry-run: validates, applies the patch on a local branch, runs the gates, prints the plan. Pushes nothing
 *          and calls no GitHub write (it leaves a local branch behind).
 * live:    as above, for real. It never merges by itself and never pushes to main. Auto-merge is enabled
 *          only after checking that main is protected by a ruleset that requires the checks and the review.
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
const say = (m) => console.log(m);
const die = (m) => { console.error(`steward-publish: ${m}`); process.exit(1); };

const run = (cmd, argv, opts = {}) => spawnSync(cmd, argv, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
const must = (cmd, argv, opts) => { const r = run(cmd, argv, opts); if (r.status !== 0) die(`${cmd} ${argv[0]} failed: ${(r.stderr || '').trim().split('\n').pop()}`); return (r.stdout || '').trim(); };
const gh = (argv, what) => { if (!LIVE) { say(`  would: ${what}`); return ''; } return must('gh', argv); };
const readJson = (p, fallback) => {
  try { const t = fs.readFileSync(p, 'utf8'); return JSON.parse(t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t); } catch (e) { if (fallback !== undefined) return fallback; return die(`${path.basename(p)}: ${e.message}`); }
};
// Model text is shown on GitHub. One line, bounded, Latin text only; nothing that links, mentions, embeds,
// or references another issue.
const clean = (s, max) => String(s == null ? '' : s)
  .replace(/[^\x20-\x7e\xa1-\xff]/g, ' ').replace(/[@<>\[\]()`!|#]/g, ' ')
  .replace(/[a-z][a-z0-9+.-]*:\/\//gi, ' ').replace(/\bwww\./gi, ' ').replace(/\bGH-\d+/gi, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, max);

const candidates = readJson(path.join(IN, 'candidates.json'), []);
const health = readJson(path.join(IN, 'health.json'), {});
const trusted = new Map(candidates.map((c) => [Number(c.number), c]));
const today = new Date().toISOString().slice(0, 10);
const baseSha = must('git', ['rev-parse', 'HEAD']);
const pkg = () => readJson(path.join(ROOT, 'package.json'));
const bump = (v) => { const p = v.split('.').map(Number); return `${p[0]}.${p[1]}.${p[2] + 1}`; };
const setVersion = (v) => {
  for (const f of ['package.json', '.claude-plugin/plugin.json']) {
    const p = path.join(ROOT, f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/("version"\s*:\s*")\d+\.\d+\.\d+(")/, `$1${v}$2`));
  }
};
const regular = (f) => { if (!fs.lstatSync(path.join(ROOT, f)).isFile()) die(`${f} is not a regular file`); };
const logRow = (cells) => { regular('CURATION_LOG.md'); fs.appendFileSync(path.join(ROOT, 'CURATION_LOG.md'), `| ${cells.join(' | ')} |\n`); };
const changelog = (v, text) => {
  regular('CHANGELOG.md');
  const p = path.join(ROOT, 'CHANGELOG.md'); const t = fs.readFileSync(p, 'utf8'); const at = t.indexOf('\n## [');
  fs.writeFileSync(p, `${t.slice(0, at + 1)}## [${v}] — ${today}\n\n${text}\n\n${t.slice(at + 1)}`);
};

// the gates always run from a copy made before anything is applied
const gateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'steward-gates-'));
for (const f of ['steward-gates.js', 'budget.js', 'budgets.json']) fs.copyFileSync(path.join(ROOT, 'scripts', f), path.join(gateDir, f));
const gates = () => { const r = run(process.execPath, [path.join(gateDir, 'steward-gates.js'), '--base', baseSha, '--json']); let j = {}; try { j = JSON.parse(r.stdout); } catch { /* keep {} */ } return { code: r.status, ...j }; };
const budgetLine = () => {
  try {
    const { measure, shippedLine } = require(path.join(gateDir, 'budget.js')); const b = readJson(path.join(gateDir, 'budgets.json')).core; const m = measure(ROOT);
    return `${Object.keys(m.agents).length}/${b.max_agents} agents, ${Object.keys(m.skills).length}/${b.max_skills} skills, ${shippedLine(m, b)} bytes`;
  } catch { return 'n/a'; }
};
// auto-merge without protection would merge at once: check the ruleset first
const protectedMain = () => {
  const r = run('gh', ['api', 'repos/{owner}/{repo}/rules/branches/main']);
  if (r.status !== 0) return false;
  try {
    const rules = JSON.parse(r.stdout);
    const pr = rules.find((x) => x.type === 'pull_request'); const checks = rules.find((x) => x.type === 'required_status_checks');
    const names = ((checks && checks.parameters && checks.parameters.required_status_checks) || []).map((c) => c.context);
    if (!(pr && pr.parameters && pr.parameters.require_code_owner_review && ['verify', 'gates', 'evals'].every((n) => names.includes(n)))) return false;
    // nobody but the repository admin may bypass those rules
    for (const id of new Set(rules.map((x) => x.ruleset_id).filter(Boolean))) {
      const d = run('gh', ['api', `repos/{owner}/{repo}/rulesets/${id}`]);
      if (d.status !== 0) return false;
      const actors = JSON.parse(d.stdout).bypass_actors;
      if (Array.isArray(actors) && actors.some((x) => !(x.actor_type === 'RepositoryRole' && x.actor_id === 5))) return false;
    }
    return true;
  } catch { return false; }
};

/** Commits the working tree on the current branch, runs the gates and, in live mode, opens the pull request. */
function ship(branch, subject, body) {
  must('git', ['add', '-A']);
  must('git', ['-c', 'user.name=soch-steward', '-c', 'user.email=soch-steward@users.noreply.github.com', 'commit', '-q', '-m', `${subject}\n\n${body}`]);
  const g = gates();
  const verdict = g.verdict || 'ERROR';
  say(`  gates: ${verdict}${(g.failures || []).concat(g.exceptions || []).map((x) => `\n    - ${x}`).join('')}`);
  if (verdict !== 'PASS' && verdict !== 'REVIEW') return { verdict, why: (g.failures || []).concat(g.exceptions || []).slice(0, 4).map((x) => clean(x, 160)) };
  const review = verdict === 'REVIEW';
  if (!LIVE) { say(`  would: push ${branch}, open the pull request${review ? ' labeled needs-maintainer (the maintainer approves and merges it)' : ' with auto-merge'}, dispatch gates + verify`); return { verdict }; }
  if (run('git', ['ls-remote', '--exit-code', '--heads', 'origin', branch]).status === 0) { say(`  ${branch} already exists on the remote: left as it is`); return { verdict }; }
  must('git', ['push', 'origin', `HEAD:refs/heads/${branch}`]);
  must('gh', ['pr', 'create', '--head', branch, '--base', 'main', '--title', subject, '--body', body, '--label', review ? 'steward,needs-maintainer' : 'steward']);
  for (const wf of ['gates.yml', 'verify.yml']) must('gh', ['workflow', 'run', wf, '--ref', branch]);
  // A person merges anything that agents follow, which also lets the release and the checks on main run.
  if (review) say(`  pushed ${branch}; it waits for the maintainer to approve and merge it`);
  else if (protectedMain()) { must('gh', ['pr', 'merge', branch, '--squash', '--auto', '--subject', subject, '--body', body]); say(`  pushed ${branch}; it merges when the required checks are green`); }
  else say(`  pushed ${branch}; auto-merge NOT enabled: main has no ruleset that requires the checks verify, gates, evals and code-owner review with admin-only bypass`);
  return { verdict };
}

// 1. candidates from other accounts are set aside; the model never saw them. A Jev pre-score (D-027) only
//    adds a label that orders the queue: label names are built from validated integers alone.
const untrusted = [...new Set((Array.isArray(health.untrusted) ? health.untrusted : []).filter((n) => Number.isInteger(n) && n > 0))];
const prescore = readJson(path.join(IN, 'prescore.json'), { scores: [] });
const pre = new Map();
let ignored = 0;
for (const s of prescore && Array.isArray(prescore.scores) ? prescore.scores.slice(0, 100) : []) {
  const okEntry = s && typeof s === 'object' && Number.isInteger(s.number) && untrusted.includes(s.number) && !pre.has(s.number)
    && (s.total === null || (Number.isInteger(s.total) && s.total >= 0 && s.total <= 6)) && typeof s.veto === 'boolean'
    && (s.error === undefined || (s.error === true && s.total === null && s.veto === false)); // W5 (round 3): the issue's own text failed
  if (okEntry) pre.set(s.number, { total: s.total, veto: s.veto, error: s.error === true }); else ignored++;
}
if (pre.size || ignored) say(`pre-score: ${pre.size} entries used, ${ignored} ignored`);
const upserted = new Set();
for (const n of untrusted) {
  const p = pre.get(n);
  const labels = ['needs-maintainer', ...(p ? [p.error ? 'jev:error' : p.total === null ? 'jev:unsure' : `jev:${p.total}/6`, ...(p.veto ? ['jev:veto'] : [])] : [])];
  for (const l of labels.slice(1).filter((x) => !upserted.has(x))) {
    upserted.add(l);
    gh(['label', 'create', l, '--color', 'c5def5', '--description', 'Jev pre-score (D-027): orders the queue, never a verdict', '--force'], `upsert label ${l}`);
  }
  gh(['issue', 'edit', String(n), '--add-label', labels.join(',')], `label #${n} ${labels.join(',')} (not filed by the maintainer)`);
}

// 2. health: a failing main or a regressed suite right after a steward merge is reverted; the cycle stops there
const headSubject = must('git', ['log', '-1', '--format=%s']);
if ((health.main_failed || health.regressed) && health.head_is_steward && headSubject.startsWith('revert:')) { say('main is still failing after a steward revert — left for the maintainer; nothing done.'); process.exit(0); }
if ((health.main_failed || health.regressed) && health.head_is_steward) {
  const short = baseSha.slice(0, 7); const v = bump(pkg().version); const why = health.main_failed ? 'CI failed on main' : 'the evaluation suite regressed';
  say(`revert: ${why} after steward commit ${short}`);
  must('git', ['checkout', '-q', '-b', `steward/revert-${short}`]);
  must('git', ['revert', '--no-commit', 'HEAD']);
  must('git', ['checkout', 'HEAD', '--', 'package.json', '.claude-plugin/plugin.json', 'CHANGELOG.md', 'CURATION_LOG.md']);
  setVersion(v);
  changelog(v, `### Reverted\n- Reverted ${short}: ${why} after the merge.`);
  logRow([today, short, 'REVERT', `${why} after the merge`, 'gates', `v${v}`]);
  const r = ship(`steward/revert-${short}`, `revert: ${short} (steward)`, `Reverts ${short}: ${why} after the merge.\n\nBug: reverts ${short}\n\nSteward: true`);
  if (r.verdict !== 'PASS' && r.verdict !== 'REVIEW') {
    say('  the revert did not pass the gates — the maintainer is needed');
    if (LIVE) must('gh', ['issue', 'create', '--title', `Steward: revert of ${short} needs the maintainer`, '--label', 'needs-maintainer', '--body', `${why} after steward commit ${short}, and the automatic revert did not pass the gates (${r.verdict}).`]);
  }
  process.exit(0);
}
if (health.main_failed) { say('main CI is failing and the last commit is not the steward\'s — left for the maintainer; nothing done.'); process.exit(0); }

// 3. the model's report, validated against the trusted set
const report = readJson(path.join(OUT, 'report.json'), { decisions: [], change: null });
const notes = clean(report.notes, 800);
const decisions = [];
for (const d of Array.isArray(report.decisions) ? report.decisions.slice(0, 50) : []) {
  const n = Number(d && d.issue);
  if (!trusted.has(n) || decisions.some((x) => x.issue === n)) die(`report names issue ${JSON.stringify(d && d.issue)}, which is not a trusted candidate of this run`);
  if (!['ACCEPT', 'ITERATE', 'REJECT'].includes(d.verdict)) die(`issue ${n}: verdict must be ACCEPT, ITERATE or REJECT`);
  const sc = d.scores || {}; const score = ['simplicity', 'universality', 'value'].map((k) => ([0, 1, 2].includes(sc[k]) ? sc[k] : die(`issue ${n}: score ${k} must be 0, 1 or 2`)));
  decisions.push({ issue: n, verdict: d.verdict, score, reason: clean(d.reason, 400) || die(`issue ${n}: a reason is required`), vetoes: (Array.isArray(d.vetoes) ? d.vetoes : []).slice(0, 3).map((x) => clean(x, 120)), parked: d.needs_maintainer === true });
}
const patchFile = path.join(OUT, 'change.patch');
const patch = fs.existsSync(patchFile) ? fs.readFileSync(patchFile, 'utf8') : '';
if (/^(new file |old |new |deleted file )?mode (120|160)\d{3}$/m.test(patch) || /^index [0-9a-f]+\.\.[0-9a-f]+ (120|160)\d{3}$/m.test(patch)) die('the patch creates or changes a link or a submodule');
const touched = [...patch.matchAll(/^diff --git a\/(.+) b\/\1$/gm)].map((m) => m[1]);
let change = report.change || null;
if (change) {
  const d = decisions.find((x) => x.issue === Number(change.issue));
  if (!d || d.verdict !== 'ACCEPT' || d.parked) die('the change must belong to a candidate this run accepted and did not park');
  if (decisions.filter((x) => x.verdict === 'ACCEPT' && !x.parked).length !== 1) die('at most one ACCEPT per run may carry a change; leave the others out of the report until their turn');
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(String(change.slug))) die('change.slug must be 3-40 characters of a-z, 0-9 and -');
  change = { issue: d.issue, slug: change.slug, subject: clean(change.subject, 72) || die('change.subject is required'), reason: clean(change.reason, 600) || die('change.reason is required'), bug: change.bug ? clean(change.bug, 200) : null };
  if (!patch) die('the report announces a change but there is no patch');
} else {
  if (decisions.some((x) => x.verdict === 'ACCEPT' && !x.parked)) die('an ACCEPT needs a change, or needs_maintainer: true');
  // the one edit that needs no candidate: the known-models list
  if (patch && (touched.length !== 1 || touched[0] !== 'evals/models.json')) die('there is a patch but the report announces no change (only evals/models.json may change without a candidate)');
}
if (!decisions.length && !patch) { say('no decisions and no new model: nothing to do, no commits.'); writeSummary(); process.exit(0); }

// 4. one pull request: the change (if any) plus the log rows of this run
const v0 = pkg().version;
const branch = change ? `steward/${change.issue}-${change.slug}` : patch ? `steward/models-${today}` : `steward/log-${today}`;
must('git', ['checkout', '-q', '-b', branch]);
if (patch) {
  const r = run('git', ['apply', '--index', '--whitespace=nowarn', patchFile]);
  if (r.status !== 0) die(`the patch does not apply to main: ${(r.stderr || '').trim().split('\n').pop()}`);
}
const v1 = pkg().version;
const rows = (outcome, ok) => {
  for (const d of decisions) {
    const mine = change && d.issue === change.issue;
    logRow([today, `issue ${d.issue}`, d.verdict, d.reason, mine ? outcome : '—', mine && ok && v1 !== v0 ? `v${v1}` : d.parked || (mine && !ok) ? 'exception queue' : '—']);
  }
};
const verdicts = decisions.map((d) => `issue ${d.issue} ${d.verdict}`).join(', ') || 'none';
rows('gates passed; checks and review on the pull request', true);
const subject = change ? change.subject : patch ? `chore: known models ${today}` : `docs: curation log ${today}`;
const body = change
  ? `${change.reason}\n\nCloses #${change.issue}${change.bug ? `\n\nBug: ${change.bug}` : ''}\n\nSteward: true`
  : `${patch ? 'Updates the known-models list. ' : ''}Verdicts of ${today}: ${verdicts}.\n\nSteward: true`;
const result = ship(branch, subject, body);
const shipped = result.verdict === 'PASS' || result.verdict === 'REVIEW';
if (!shipped && decisions.length) {
  // the change did not pass: keep the record anyway, as a log-only pull request
  must('git', ['checkout', '-q', '--detach', baseSha]);
  must('git', ['checkout', '-q', '-b', `steward/log-${today}-b`]);
  rows(`gates ${result.verdict}: not merged`, false);
  ship(`steward/log-${today}-b`, `docs: curation log ${today}`, `Verdicts of ${today}: ${verdicts}.\n\nSteward: true`);
}

// 5. verdicts on the issues — after the gates, so the labels say what really happened
for (const d of decisions) {
  const mine = change && d.issue === change.issue;
  say(`issue ${d.issue} ${d.verdict} (${d.score.join('/')}) — ${d.reason}`);
  let outcome = '';
  if (mine && shipped) outcome = result.verdict === 'REVIEW' ? '\n\nA pull request is ready and tested. It changes text that agents follow, so the maintainer approves and merges it.' : '\n\nA pull request is open and merges when the required checks are green.';
  if (mine && !shipped) outcome = `\n\nThe change did not pass the merge gates (${result.verdict}), so nothing was pushed. It is in the exception queue for the maintainer.${(result.why || []).map((x) => `\n- ${x}`).join('')}`;
  if (d.parked) outcome = '\n\nThis needs work outside what the steward may change. It is in the exception queue for the maintainer.';
  gh(['issue', 'comment', String(d.issue), '--body', `**soch-steward: ${d.verdict}** — simplicity ${d.score[0]}/2 · universality ${d.score[1]}/2 · value ${d.score[2]}/2${d.vetoes.length ? `\n\nVetoes: ${d.vetoes.join('; ')}` : ''}\n\n${d.reason}${outcome}\n\nScored with the /soch-curate rubric against docs/constitution.md.`], `comment on issue ${d.issue}`);
  if (d.verdict === 'ITERATE') gh(['issue', 'edit', String(d.issue), '--add-label', 'iterating'], `label issue ${d.issue} iterating (the maintainer removes the label when new evidence is added)`);
  if (d.verdict === 'REJECT') gh(['issue', 'close', String(d.issue), '--reason', 'not planned'], `close issue ${d.issue}`);
  if (d.verdict === 'ACCEPT' && (d.parked || (mine && !shipped))) gh(['issue', 'edit', String(d.issue), '--add-label', 'accepted,needs-maintainer'], `label issue ${d.issue} accepted + needs-maintainer`);
  else if (d.verdict === 'ACCEPT' && mine && shipped) gh(['issue', 'edit', String(d.issue), '--add-label', 'accepted'], `label issue ${d.issue} accepted`);
}
writeSummary();

// 6. weekly summary: numbers only, never third-party text. The issue queue is in Jev pre-score order (D-027):
//    score descending, then unsure, then unscored or jev:error; ties by number. Only our own label names are read.
function jevQueue(json) {
  let items = [];
  try { items = JSON.parse(json || '[]'); } catch { items = []; }
  const rows = [];
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || !Number.isInteger(it.number) || it.number <= 0) continue;
    const names = (Array.isArray(it.labels) ? it.labels : []).map((l) => (l && typeof l.name === 'string' ? l.name : ''));
    const scores = names.map((x) => /^jev:([0-6])\/6$/.exec(x)).filter(Boolean).map((m) => Number(m[1]));
    const score = scores.length ? Math.max(...scores) : null;
    const unsure = score === null && names.includes('jev:unsure');
    rows.push({ n: it.number, score, unsure, veto: names.includes('jev:veto'), error: score === null && !unsure && names.includes('jev:error') });
  }
  const rank = (r) => (r.score !== null ? 10 - r.score : r.unsure ? 20 : 30);
  rows.sort((a, b) => rank(a) - rank(b) || a.n - b.n);
  return rows.map((r) => {
    const tags = [r.score !== null ? `jev ${r.score}/6` : r.unsure ? 'jev unsure' : r.error ? 'jev error' : null, r.veto ? 'veto' : null].filter(Boolean);
    return tags.length ? `#${r.n} (${tags.join(', ')})` : `#${r.n}`;
  }).join(', ');
}

function writeSummary() {
  if (!health.weekly) return;
  const tiers = fs.existsSync(path.join(IN, 'tiers.txt')) ? fs.readFileSync(path.join(IN, 'tiers.txt'), 'utf8').slice(0, 3000).replace(/[^\x20-\x7e\n]/g, '').replace(/`/g, "'") : '';
  const list = (kind) => (LIVE ? must('gh', [kind, 'list', '--label', 'needs-maintainer', '--state', 'open', '--limit', '50', '--json', 'number', '--jq', '[.[].number] | map("#\\(.)") | join(", ")']) : '(listed in live mode)');
  const [queue, prs] = [LIVE ? jevQueue(must('gh', ['issue', 'list', '--label', 'needs-maintainer', '--state', 'open', '--limit', '50', '--json', 'number,labels'])) : list('issue'), list('pr')];
  const text = `## ${today}\n\n**EN** — Nothing is required from you except the exception queue.\n**ES** — No se requiere nada de ti salvo la cola de excepciones.\n\n- Decisions this run / Decisiones de esta corrida: ${decisions.length ? decisions.map((d) => `issue ${d.issue} ${d.verdict}`).join(', ') : 'none / ninguna'}\n- Budgets / Presupuestos: ${budgetLine()}\n- Exception queue / Cola de excepciones: issues ${queue || 'empty / vacía'} · pull requests ${prs || 'empty / vacía'}\n- Notes (model watch, routing) / Notas (modelos, ruteo): ${notes || 'none / ninguna'}\n- Full record / Registro completo: CURATION_LOG.md${tiers ? `\n\nModel tiers (evals --tiers):\n\n\`\`\`\n${tiers}\n\`\`\`` : ''}`;
  if (!LIVE) { say('  would: update the "Steward weekly summary" issue'); return; }
  const open = must('gh', ['issue', 'list', '--label', 'steward-summary', '--state', 'open', '--limit', '1', '--json', 'number', '--jq', '.[0].number // empty']);
  if (open) must('gh', ['issue', 'comment', open, '--body', text]);
  else must('gh', ['issue', 'create', '--title', 'Steward weekly summary', '--label', 'steward-summary', '--body', text]);
}
