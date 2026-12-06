#!/usr/bin/env node
/**
 * soch-harvest redaction check (D-023): candidate issues are PUBLIC. A heuristic backstop — the
 * rewrite to generic names is the real redaction. Output: categories + line numbers, never text.
 *   node redact.js <draft.md>         0 clean · 1 findings/setup problem · 2 usage
 *   node redact.js <draft.md> --file  if clean, files exactly the checked title/body via
 *     `gh issue create` (argv, no shell); no gh / gh fails → <root>/docs/harvest-outbox/, exit 3
 * Draft: `# [candidate] <title>`, blank line, body; UTF-8. Root: git toplevel, else nearest .soch/.
 * Requires <root>/.soch/redact.txt: client/company/project/people names, one per line (`# none` =
 * nothing to protect). Matches them and the repo's own names on a folded whole-text view (accents,
 * case, zero-width, markdown, separators, Greek/Cyrillic look-alikes); flags mixed-script words,
 * emails, scheme://, hosts, IPs, non-soch paths, UNC, phones, money, 4+ digit figures, tokens.
 * Allowed: exact core-repo URL forms, soch ids, ISO dates, versions, #refs, x/y/z, %, years.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const die = (code, msg) => { console.error(msg); process.exit(code); };
const args = process.argv.slice(2);
const drafts = args.filter((a) => !a.startsWith('-'));
if (drafts.length !== 1 || args.some((a) => a.startsWith('-') && a !== '--file')) die(2, 'usage: node redact.js <draft.md> [--file]');

const git = (...a) => { try { return execFileSync('git', a, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
let root = git('rev-parse', '--show-toplevel');
for (let d = process.cwd(); !root; d = path.dirname(d)) {
  if (fs.existsSync(path.join(d, '.soch'))) root = d; else if (d === path.dirname(d)) root = process.cwd();
}

let buf;
try { buf = fs.readFileSync(drafts[0]); } catch { die(2, 'redact: cannot read the draft'); }
const text = buf.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
if ((buf[0] === 0xff && buf[1] === 0xfe) || (buf[0] === 0xfe && buf[1] === 0xff) || buf.includes(0) || text.includes('\uFFFD')) die(1, 'redact: encoding: save the draft as UTF-8');

// Folding: accents, Greek/Cyrillic look-alikes, case, zero-width + soft hyphen, markdown * _ ` ~.
const F = 'АВЕКМНОРСТХУІЅЈаеорсхуіѕјΑΒΕΖΗΙΚΜΝΟΡΤΥΧαοικνρτυχ';
const T = 'ABEKMHOPCTXYISJaeopcxyisjABEZHIKMNOPTYXaoikvptux';
const fold = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[\u0370-\u04FF]/g, (c) => T[F.indexOf(c)] || c)
  .toLowerCase().replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF*_`~]/g, '');
const A = (s) => ` ${fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `; // any separator → one space
const B = (s) => fold(s).replace(/[^\p{L}\p{N}]/gu, ''); // no separators at all

const GENERIC = /^ (soch|soch agentic workflow|sosorno|docs|src|app|main|origin|client|project|test) $/;
let list;
try { list = fs.readFileSync(path.join(root, '.soch', 'redact.txt'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.trim()); } catch {
  die(1, `redact: no deny-list. Create ${path.join(root, '.soch', 'redact.txt')} listing this project's client, company, project and people names, one per line (ask the user). Only "# none" means nothing to protect.`);
}
const terms = [];
const errs = [];
list.forEach((l, i) => {
  if (!l || l.startsWith('#')) return;
  if (A(l).length < 5 || GENERIC.test(A(l))) errs.push(`  .soch/redact.txt line ${i + 1}: too short or generic to match safely`);
  else terms.push(l);
});
if (errs.length) die(1, `redact: deny-list problem(s):\n${errs.join('\n')}`);
if (!terms.length && list.filter(Boolean).join() !== '# none') die(1, 'redact: .soch/redact.txt lists no names (or make "# none" its only line).');
const add = (t) => { t = String(t || ''); if (A(t).length >= 5 && !GENERIC.test(A(t))) terms.push(t); };
add(path.basename(root));
git('config', '--get', 'remote.origin.url').replace(/\.git$/, '').split(/[/:]/).filter(Boolean).slice(-2).forEach(add);
const user = git('config', 'user.name');
[user, ...user.split(/\s+/)].forEach(add);
const TERMS = terms.map((t) => ({ a: A(t), b: B(t) }));
const denied = (s, a = A(s), b = B(s)) => TERMS.filter((t) => a.includes(t.a) || (t.b.length > 4 && b.includes(t.b)));

const END = String.raw`(?![\w/@?#&=%+~:-]|\.\w)`; // nothing glued to an exempt core URL
const CORE = new RegExp(String.raw`(?:https:\/\/github\.com\/|(?<![\w/.@:%-]))sosorno\/soch-agentic-workflow(?:(?:\/(?:issues|pull)\/\d+)?${END}|\/blob\/main\/(?=[\w.-]+(?:\/[\w.-]+)*${END}))`, 'g');
const OK = /(?<![\d.])(?:19|20)\d\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?:T\d\d:\d\d(?::\d\d)?Z?)?\b|\b(?:19|20)\d\d[-–](?:19|20)\d\d\b|(?<![\d.])v?\d{1,2}(?:\.\d{1,3}){2}(?:-[a-z][\w.]*)?(?![.\d])|\b[A-Z]{1,3}-\d{1,4}\b|#\d{1,5}\b|\b\d{1,2}(?:\/\d{1,2})+\b|\b\d{1,3}(?:\.\d+)?%/g;
const EXT = /^(md|m?js|cjs|tsx?|jsx|jsonl?|ya?ml|toml|py|rb|go|rs|sh|ps1|txt|html|css|sql|lock|env|cfg|ini)$/i;
const SOCH_DIR = /^(?:<[\w -]+>\/|\.\/)?(?:docs|skills|agents|scripts|\.soch|\.claude|src|test)\//;
const CUR = 'usd|eur|cop|mxn|gbp|aud|cad|brl|ars|clp|pen|dollars?|d[oó]lares|euros?|pesos?|pounds?|reais';
const TOK = /[^\s`'"()[\]{},;|]*/.source;
const RULES = [ // [category, regex, run on the line with allowed tokens blanked?, keep(match, line)]
  ['email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ['email', /\w\s*[[(]?\s*\bat\b\s*[\])]?\s*[\w-]+\s*[[(]?\s*\bdot\b\s*[\])]?\s*[a-z]{2,}\b/gi],
  ['url', /\b[a-z][a-z\d+.-]*:\/\//gi],
  ['ip', /(?<![\w.])\d{1,3}(?:\.\d{1,3}){3}(?!\w|\.\d)/g],
  ['hostname', /(?<![\w./@-])(?:[a-z\d-]+\.)+([a-z]{2,24})\b(?!\(|\.\w)/gi, false, (m) => !EXT.test(m[1]) && !/[a-z][A-Z]/.test(m[1]) && !/^(agents|skills)\.local$/.test(m[0])],
  ['path', /\\\\[\w.$-]+\\|\b[A-Za-z]:[\\/]|(?<![\w.])~[\\/]|\/(?:Users|home|var|etc|opt|srv|mnt|root|tmp)\//g],
  ['path', new RegExp(`${TOK}/${TOK}/${TOK}`, 'g'), false, (m) => !SOCH_DIR.test(m[0]) && !/^[\d/.:-]*$/.test(m[0]) && !m[0].includes('://')],
  ['phone', /(?<![\w.])\+?\(?\d(?:[\s().-]{0,2}\d){6,}/g, true],
  ['money', new RegExp(`[$€£¥]\\s?\\d|\\b(?:${CUR})\\s?\\d|\\d\\s?(?:k|mm?|bn)?\\s?(?:${CUR})\\b|\\b\\d+(?:[.,]\\d+)?\\s?(?:k|thousand|million|billion|mil|mill[oó]n|millones)\\b`, 'gi'), true],
  ['money', /\b\d{1,3}(?:[ \u00a0\u202f]\d{3})+\b/g, true, (m, l) => new RegExp(`[$€£¥]|\\b(?:${CUR})\\b`, 'i').test(l)],
  ['figure', /\b\d{1,3}(?:[.,]\d{3})+\b|\b(?!(?:19|20)\d\d\b)\d{4,}\b/g, true],
  ['token', /\b(?:sk|pk|rk|ghp|gho|ghu|ghs|ghr|github_pat|glpat|xox[abpr])[-_][\w-]{8,}|\bAKIA[\dA-Z]{16}\b|\beyJ[\w-]{10,}\.[\w-]+|\bAIza[\w-]{30,}/g],
  ['token', /[\w+/=-]{20,}/g, false, ([s]) => !SOCH_DIR.test(s) && /\d/.test(s) && /[a-z]/i.test(s) && ((/[a-z]/.test(s) && /[A-Z]/.test(s)) || /^[\da-f]+$/i.test(s) || s.length >= 32)],
  ['mixed-script', /\p{L}+/gu, false, ([w]) => /\p{Script=Latin}/u.test(w) && /[\p{Script=Greek}\p{Script=Cyrillic}]/u.test(w)],
];

const raw = text.split('\n');
const lines = raw.map((l) => l.replace(CORE, ' '));
const found = [];
if (!/^# \[candidate\] \S/.test(raw[0]) || raw[1] !== '' || !raw.slice(2).join('').trim()) found.push([1, 'draft format (line 1 "# [candidate] <title>", a blank line, then the body)']);
const hit = new Set();
lines.forEach((line, i) => {
  const blanked = line.replace(OK, ';');
  for (const [cat, re, useBlanked, keep] of RULES) {
    for (const m of (useBlanked === true ? blanked : line).matchAll(re)) if (!keep || keep(m, line)) { found.push([i + 1, cat]); break; }
  }
  const d = denied(line);
  d.forEach((t) => hit.add(t));
  if (d.length) found.push([i + 1, 'deny-list term']);
});
if (denied(lines.join('\n')).some((t) => !hit.has(t))) found.push([0, 'deny-list term (somewhere in the text, split across lines)']);

if (found.length) {
  const out = [...new Set(found.sort((x, y) => x[0] - y[0]).map(([n, c]) => `  ${n ? `${n}:` : ''}${c}`))];
  die(1, `redact: NOT CLEAN — ${out.length} finding(s). Use generic placeholders (client-a, project-x, <path>, "a large number") and run again:\n${out.join('\n')}`);
}
console.log('redact: clean');
if (!args.includes('--file')) process.exit(0);

const title = raw[0].slice(2).trim();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soch-harvest-'));
let r;
try {
  fs.writeFileSync(path.join(tmp, 'body.md'), raw.slice(2).join('\n'));
  r = spawnSync('gh', ['issue', 'create', '--repo', 'sosorno/soch-agentic-workflow', '--label', 'candidate', '--title', title, '--body-file', path.join(tmp, 'body.md')], { encoding: 'utf8' });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (!r.error && r.status === 0) { console.log(`redact: filed ${String(r.stdout).trim().split('\n').pop()}`); process.exit(0); }
const dir = path.join(root, 'docs', 'harvest-outbox');
let out = path.join(dir, `${title.slice(12).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'candidate'}.md`);
if (fs.existsSync(out)) out = out.replace(/\.md$/, `-${Date.now()}.md`);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(out, text);
die(3, `redact: gh ${r.error ? 'is not available' : `failed (exit ${r.status})`} — the checked draft is saved at ${path.relative(root, out).replace(/\\/g, '/')}; file it later with: node redact.js <that file> --file`);
