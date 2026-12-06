#!/usr/bin/env node
/**
 * soch-harvest redaction check (D-023). Candidate issues on the core repo are PUBLIC, so the text
 * must carry no client data. This script reads a draft and reports anything that still looks like it.
 *
 *   node redact.js <draft.md>      exit 0 = clean, 1 = findings (printed as line:category), 2 = usage error
 *
 * What it flags:
 *   - terms from the project's deny-list  .soch/redact.txt  (one per line; client, project, people names)
 *   - names this project gives away by itself: the folder name, the git remote owner/repo, the git user
 *   - emails, URLs and hostnames (the core repo's own URL is allowed), absolute and home paths
 *   - secrets-shaped tokens, money amounts and long figures (5+ digits, or with thousands separators)
 * ISO dates, versions, issue numbers and soch ids (D-012, S-004, AM-3) are fine.
 * Zero dependencies. Never sends anything anywhere.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const CORE = /(?:https?:\/\/)?(?:github\.com\/)?sosorno\/soch-agentic-workflow[^\s)>\]"'`]*/gi;
const file = process.argv[2];
if (!file || process.argv.length > 3) { console.error('usage: node redact.js <draft.md>'); process.exit(2); }
let text;
try { text = fs.readFileSync(file, 'utf8'); } catch { console.error('redact: cannot read the draft'); process.exit(2); }

const git = (...a) => { try { return execFileSync('git', a, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const terms = new Set();
const add = (t) => { t = String(t || '').trim(); if (t.length >= 3 && !/^(soch|soch-agentic-workflow|sosorno|docs|src|app|main|origin)$/i.test(t)) terms.add(t.toLowerCase()); };
try { fs.readFileSync(path.join(process.cwd(), '.soch', 'redact.txt'), 'utf8').split(/\r?\n/).forEach((l) => { if (!l.startsWith('#')) add(l); }); } catch { /* no deny-list */ }
add(path.basename(git('rev-parse', '--show-toplevel') || process.cwd()));
const remote = git('config', '--get', 'remote.origin.url').replace(/\.git$/, '').split(/[/:]/).filter(Boolean);
remote.slice(-2).forEach(add);
add(git('config', 'user.name'));
git('config', 'user.name').split(/\s+/).forEach(add);

const RULES = [
  ['email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ['url', /\bhttps?:\/\/[^\s)>\]"'`]+/gi],
  ['hostname', /\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|ai|co|dev|app|cloud|internal|local)\b/gi],
  ['path', /(?:\b[A-Za-z]:[\\/]|(?<![\w.])~[\\/]|\/(?:Users|home|var|etc|opt|srv|mnt)\/)[^\s)"'`]*/g],
  ['token', /\b(?:sk|pk|ghp|gho|ghs|github_pat|xox[abp])[-_][A-Za-z0-9_-]{8,}|\bAKIA[0-9A-Z]{16}\b|\beyJ[\w-]{10,}\.[\w-]+|\b[A-Za-z0-9_-]{32,}\b/g],
  ['money', /(?:[$€£]\s?\d[\d.,]*|\b\d[\d.,]*\s?(?:USD|EUR|COP|MXN|AUD|GBP|k\s?USD)\b)/gi],
  ['figure', /\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{5,}\b/g],
];

const findings = [];
text.split(/\r?\n/).forEach((raw, i) => {
  const line = raw.replace(CORE, '');
  const low = line.toLowerCase();
  for (const t of terms) if (low.includes(t)) findings.push(`${i + 1}:deny-list term`);
  for (const [cat, re] of RULES) if (re.test(line)) findings.push(`${i + 1}:${cat}`);
  for (const [, re] of RULES) re.lastIndex = 0;
});

if (findings.length) {
  console.error(`redact: NOT CLEAN — ${findings.length} finding(s). Replace each with a generic placeholder (client-a, project-x, <path>, "a large number") and run again:`);
  for (const f of [...new Set(findings)]) console.error(`  ${f}`);
  process.exit(1);
}
console.log('redact: clean');
