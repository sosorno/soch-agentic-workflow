#!/usr/bin/env node
/**
 * install.test.js — behavioral suite for bin/install.js and the D-023 local layer, IT-0..IT-35.
 * Zero-dependency: every case builds a temp project (cwd) and a temp global dir passed as
 * CLAUDE_CONFIG_DIR, spawns the installer with --no-archify, and cleans up. The repo is
 * never written. Key invariant: installs/updates/uninstalls never touch ./.soch.
 * Last line: `install.test.js: PASS (N cases)` or `install.test.js: FAIL <IT-n>: <why>` (exit 1).
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const INSTALL = path.join(REPO, 'bin', 'install.js');
const CORE_AGENTS = fs.readdirSync(path.join(REPO, 'agents')).filter((f) => f.startsWith('soch-') && f.endsWith('.md'));
const CORE_SKILLS = fs.readdirSync(path.join(REPO, 'skills')).filter((d) => d.startsWith('soch-'));
const CORE_ITEMS = CORE_AGENTS.length + CORE_SKILLS.length + 1; // + soch-decide/
const SRC_EXEC = path.join(REPO, 'agents', 'soch-executor.md');
const SRC_RES = path.join(REPO, 'agents', 'soch-researcher.md');

// --- helpers ---------------------------------------------------------------------
function check(cond, why) { if (!cond) throw new Error(why); }
/** Every file under dir → { relpath: sha256 }, plus directory entries; {} when absent. */
function tree(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const rel = path.relative(dir, p).replace(/\\/g, '/');
      if (e.isDirectory()) { out[`${rel}/`] = 'dir'; walk(p); } else out[rel] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
    }
  })(dir);
  return out;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function write(root, rel, content) {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}
const AGENT = (name) => `---\r\nname: ${name}\r\ndescription: local test agent\r\nmodel: haiku\r\neffort: low\r\n---\r\nLocal body for ${name}.\r\n`;
const SKILL = (name) => `---\nname: ${name}\ndescription: local test skill\n---\nLocal skill ${name}.\n`;

/** Runs fn({ proj, glob, run }) in fresh temp dirs; run(...args) spawns the installer. */
function withEnv(fn) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'soch-it-'));
  const proj = path.join(base, 'proj');
  const glob = path.join(base, 'global');
  fs.mkdirSync(proj); fs.mkdirSync(glob);
  const run = (...args) => {
    const r = spawnSync(process.execPath, [INSTALL, ...args, '--no-archify'], {
      cwd: proj, encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: glob },
    });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  try { return fn({ proj, glob, run, claude: path.join(proj, '.claude'), soch: path.join(proj, '.soch') }); } finally { fs.rmSync(base, { recursive: true, force: true }); }
}
const doneCount = (out) => Number((out.match(/Done: (\d+) item\(s\)/) || [])[1]);
const MARKER = /^<!-- \.soch\/profile\.json override: [^\r\n]*-->\r?\n/m;
const SKIP = '(skipped: no symlink privilege)';
/** Directory link that needs no privilege on Windows (junction); a plain symlink elsewhere. */
const linkDir = (target, at) => { fs.mkdirSync(path.dirname(at), { recursive: true }); fs.symlinkSync(target, at, 'junction'); };
/** An OUTSIDE folder (sibling of the project) with one file, for "untouched" assertions. */
function outside(proj, name = 'outside') {
  const dir = path.join(path.dirname(proj), name);
  write(dir, 'mydata/keep.txt', 'precious');
  return dir;
}
const refused = (r, why) => check(r.code === 1 && r.out.includes('symbolic link or junction') && r.out.includes('nothing was written'), `${why}: not refused (${r.code}): ${r.out}`);
const fm = (text, key) => (text.match(new RegExp(`^${key}: *([^\\r\\n]*)`, 'm')) || [])[1];

// --- cases ---------------------------------------------------------------------------
const cases = [];
const it = (fn) => cases.push(fn);

// IT-0 negative self-check: the helpers must detect a wrong expectation.
it(() => {
  let caught = false;
  try { check(1 === 2, 'deliberately wrong'); } catch { caught = true; }
  check(caught, 'check() did not fail on a false condition');
  withEnv(({ proj }) => {
    write(proj, 'a.txt', 'x'); const before = tree(proj);
    write(proj, 'a.txt', 'y');
    check(!same(before, tree(proj)), 'tree() did not detect a changed file');
  });
});

// IT-1 plain --project, no .soch: same item count and layout as before D-023.
it(() => withEnv(({ run, claude }) => {
  const r = run('--project');
  check(r.code === 0, `exit ${r.code}: ${r.out}`);
  check(doneCount(r.out) === CORE_ITEMS, `Done count ${doneCount(r.out)} != ${CORE_ITEMS}`);
  check(same(fs.readdirSync(path.join(claude, 'agents')).sort(), [...CORE_AGENTS].sort()), 'agents differ from core');
  check(same(fs.readdirSync(path.join(claude, 'skills')).sort(), [...CORE_SKILLS].sort()), 'skills differ from core');
  check(fs.existsSync(path.join(claude, 'soch-decide', 'scripts', 'decide.js')), 'soch-decide missing');
  check(!/^ {2}[~^!=] /m.test(r.out), 'local-layer lines printed without .soch');
  const installed = fs.readFileSync(path.join(claude, 'agents', 'soch-executor.md'));
  check(installed.equals(fs.readFileSync(SRC_EXEC)), 'core agent not a byte copy');
}));

// IT-2 profile rewrites model+effort of the INSTALLED copy; repo source byte-identical; EOLs kept.
it(() => withEnv(({ run, proj, claude }) => {
  const srcBefore = fs.readFileSync(SRC_RES);
  write(proj, '.soch/profile.json', JSON.stringify({ agents: { 'soch-researcher': { model: 'sonnet', effort: 'high' }, 'soch-planner': { effort: 'max' } } }));
  const r = run('--project');
  check(r.code === 0, `exit ${r.code}: ${r.out}`);
  check(r.out.includes('~ agents/soch-researcher.md  (profile: model sonnet, effort high)'), 'profile line not printed');
  check(doneCount(r.out) === CORE_ITEMS, 'profile rewrite changed the item count');
  const got = fs.readFileSync(path.join(claude, 'agents', 'soch-researcher.md'), 'utf8').replace(MARKER, '');
  check(fm(got, 'model') === 'sonnet' && fm(got, 'effort') === 'high', 'model/effort not rewritten');
  const src = srcBefore.toString('utf8');
  check(got.replace(/^model: .*$/m, '').replace(/^effort: .*$/m, '') === src.replace(/^model: .*$/m, '').replace(/^effort: .*$/m, ''), 'more than model/effort (+ marker line) changed');
  check((got.match(/\r\n/g) || []).length === (src.match(/\r\n/g) || []).length, 'line endings changed');
  const planner = fs.readFileSync(path.join(claude, 'agents', 'soch-planner.md'), 'utf8');
  const plannerSrc = fs.readFileSync(path.join(REPO, 'agents', 'soch-planner.md'), 'utf8');
  check(fm(planner, 'effort') === 'max' && fm(planner, 'model') === fm(plannerSrc, 'model'), 'effort-only entry wrong');
  check(fs.readFileSync(SRC_RES).equals(srcBefore), 'repo source file modified');
}));

// IT-3 local agent overrides a core agent by name; the profile does not alter it.
it(() => withEnv(({ run, proj, claude }) => {
  write(proj, '.soch/agents.local/soch-researcher.md', AGENT('soch-researcher'));
  write(proj, '.soch/profile.json', JSON.stringify({ agents: { 'soch-researcher': { model: 'opus' } } }));
  const r = run('--project');
  check(r.code === 0, `exit ${r.code}: ${r.out}`);
  check(r.out.includes('^ agents/soch-researcher.md  (local)'), 'local line not printed');
  check(r.out.includes('profile not applied'), 'skip note not printed');
  check(fs.readFileSync(path.join(claude, 'agents', 'soch-researcher.md'), 'utf8') === AGENT('soch-researcher'), 'local agent not byte-copied');
}));

// IT-4 new local agent and new local skill (with nested file) are added; core skill overridable.
it(() => withEnv(({ run, proj, claude }) => {
  write(proj, '.soch/agents.local/my-reviewer.md', AGENT('my-reviewer'));
  write(proj, '.soch/skills.local/my-skill/SKILL.md', SKILL('my-skill'));
  write(proj, '.soch/skills.local/my-skill/ref/notes.md', 'nested');
  write(proj, '.soch/skills.local/soch-close/SKILL.md', SKILL('soch-close'));
  const r = run('--project');
  check(r.code === 0, `exit ${r.code}: ${r.out}`);
  check(fs.readFileSync(path.join(claude, 'agents', 'my-reviewer.md'), 'utf8') === AGENT('my-reviewer'), 'local agent missing');
  check(fs.readFileSync(path.join(claude, 'skills', 'my-skill', 'ref', 'notes.md'), 'utf8') === 'nested', 'nested skill file missing');
  check(same(Object.keys(tree(path.join(claude, 'skills', 'soch-close'))), ['SKILL.md']), 'core skill not replaced by local one');
  check(doneCount(r.out) === CORE_ITEMS + 2, `Done count ${doneCount(r.out)}`);
}));

// IT-5 key invariant: .soch byte-identical across install, re-install, --local, dry-run, uninstalls.
it(() => withEnv(({ run, proj, soch }) => {
  write(proj, '.soch/profile.json', '﻿{"language":"es","agents":{"soch-scribe":{"model":"haiku"}},"routing":{"cutoffs":[2.5,7]}}\r\n');
  write(proj, '.soch/agents.local/soch-debugger.md', AGENT('soch-debugger'));
  write(proj, '.soch/agents.local/extra.md', AGENT('extra'));
  write(proj, '.soch/skills.local/extra-skill/SKILL.md', SKILL('extra-skill'));
  write(proj, '.soch/notes.txt', 'user notes');
  const before = tree(soch);
  for (const args of [['--project'], ['--project'], ['--local'], ['--project', '--dry-run'], ['--local', '--uninstall'], ['--project', '--uninstall'], ['--local'], ['--project', '--uninstall', '--dry-run']]) {
    const r = run(...args);
    check(r.code === 0, `${args.join(' ')} exit ${r.code}: ${r.out}`);
    check(same(before, tree(soch)), `.soch changed after ${args.join(' ')}`);
  }
}));

// IT-6 each validation failure exits 1, names the problem, writes nothing.
it(() => {
  const bad = [
    ['{not json', 'not valid JSON'],
    ['[]', 'must be a JSON object'],
    ['{"langauge":"en"}', 'unknown key "langauge"'],
    ['{"language":"fr"}', 'language "fr"'],
    ['{"agents":{"soch-nope":{"model":"opus"}}}', 'not a core agent'],
    ['{"agents":{"soch-researcher":{"model":"gpt"}}}', 'agents.soch-researcher.model "gpt"'],
    ['{"agents":{"soch-researcher":{"effort":"extreme"}}}', 'agents.soch-researcher.effort "extreme"'],
    ['{"agents":{"soch-researcher":{"tools":"Read"}}}', 'unknown key "tools"'],
    ['{"agents":{"soch-researcher":{}}}', 'must be an object setting model and/or effort'],
    ['{"agents":[]}', 'agents must be an object'],
    ['{"routing":{"cutoffs":[7.5,3]}}', 'routing.cutoffs'],
    ['{"routing":{"cutoffs":[3]}}', 'routing.cutoffs'],
    ['{"routing":{"cutoffs":[3,9]}}', 'routing.cutoffs'],
    ['{"routing":{"cutoffs":["3",7]}}', 'routing.cutoffs'],
    ['{"routing":{"cut":[3,7]}}', 'unknown key "cut"'],
  ];
  for (const [json, msg] of bad) {
    for (const mode of ['--project', '--local']) {
      withEnv(({ run, proj, claude }) => {
        write(proj, '.soch/profile.json', json);
        const r = run(mode);
        check(r.code === 1, `${json} ${mode}: exit ${r.code}`);
        check(r.out.includes(msg), `${json}: message lacks ${JSON.stringify(msg)}: ${r.out}`);
        check(r.out.includes('nothing was written'), `${json}: no "nothing was written"`);
        check(!fs.existsSync(claude), `${json} ${mode}: .claude was written`);
      });
    }
  }
  // Several problems → one line each.
  withEnv(({ run, proj }) => {
    write(proj, '.soch/profile.json', '{"language":"x","routing":{"cutoffs":[1]}}');
    const r = run('--project');
    check(r.code === 1 && (r.out.match(/^ {2}x /gm) || []).length === 2, `expected 2 problem lines: ${r.out}`);
  });
});

// IT-7 traversal-style / malformed overlay names are rejected, nothing written.
it(() => {
  const bad = [
    ['.soch/agents.local/..md', '..md'],
    ['.soch/agents.local/a.b.md', 'a.b.md'],
    ['.soch/agents.local/Upper.md', 'Upper.md'],
    ['.soch/agents.local/notes.txt', 'notes.txt'],
    ['.soch/agents.local/sub/x.md', 'agents.local/sub'],
    ['.soch/skills.local/..x/SKILL.md', '..x'],
    ['.soch/skills.local/my.skill/SKILL.md', 'my.skill'],
    ['.soch/skills.local/stray.md', 'stray.md'],
    ['.soch/skills.local/no-skill/README.md', 'missing SKILL.md'],
  ];
  for (const [rel, msg] of bad) {
    withEnv(({ run, proj, claude }) => {
      write(proj, rel, 'x');
      const r = run('--project');
      check(r.code === 1 && r.out.includes(msg), `${rel}: exit ${r.code}: ${r.out}`);
      check(!fs.existsSync(claude), `${rel}: .claude was written`);
    });
  }
});

// IT-8 --local writes only local-layer items (no core, no soch-decide).
it(() => withEnv(({ run, proj, claude }) => {
  write(proj, '.soch/profile.json', JSON.stringify({ language: 'auto', agents: { 'soch-researcher': { model: 'sonnet' } } }));
  write(proj, '.soch/agents.local/my-agent.md', AGENT('my-agent'));
  write(proj, '.soch/skills.local/my-skill/SKILL.md', SKILL('my-skill'));
  const r = run('--local');
  check(r.code === 0, `exit ${r.code}: ${r.out}`);
  check(same(Object.keys(tree(claude)).sort(), ['agents/', 'agents/my-agent.md', 'agents/soch-researcher.md', 'skills/', 'skills/my-skill/', 'skills/my-skill/SKILL.md']), `unexpected tree: ${Object.keys(tree(claude))}`);
  const got = fs.readFileSync(path.join(claude, 'agents', 'soch-researcher.md'), 'utf8');
  check(fm(got, 'model') === 'sonnet', 'profile not applied in --local');
  check(!/archify/.test(r.out), 'archify step ran in --local');
  check(doneCount(r.out) === 3, `Done count ${doneCount(r.out)}`);
}));

// IT-9 global-skill shadow warning (and none when there is no global copy).
it(() => withEnv(({ run, proj, glob }) => {
  write(proj, '.soch/skills.local/my-skill/SKILL.md', SKILL('my-skill'));
  write(proj, '.soch/skills.local/other-skill/SKILL.md', SKILL('other-skill'));
  write(glob, 'skills/my-skill/SKILL.md', SKILL('my-skill'));
  for (const mode of ['--project', '--local']) {
    const r = run(mode);
    check(r.code === 0, `exit ${r.code}`);
    check(/! skills\/my-skill: .*GLOBAL one will win.*Rename the local skill or uninstall the global copy/.test(r.out), `${mode}: no shadow warning: ${r.out}`);
    check(!r.out.includes('! skills/other-skill'), `${mode}: spurious warning`);
  }
}));

// IT-10 --project --uninstall removes soch-* and materialized local items; keeps .soch and user files.
it(() => withEnv(({ run, proj, claude, soch }) => {
  write(proj, '.soch/agents.local/my-agent.md', AGENT('my-agent'));
  write(proj, '.soch/skills.local/my-skill/SKILL.md', SKILL('my-skill'));
  check(run('--project').code === 0, 'install failed');
  write(proj, '.claude/agents/user-own.md', 'mine');
  write(proj, '.claude/settings.json', '{}');
  const before = tree(soch);
  const r = run('--project', '--uninstall');
  check(r.code === 0, `exit ${r.code}: ${r.out}`);
  check(same(Object.keys(tree(claude)).sort(), ['agents/', 'agents/user-own.md', 'settings.json', 'skills/']), `left: ${Object.keys(tree(claude))}`);
  check(doneCount(r.out) === CORE_ITEMS + 2, `Done count ${doneCount(r.out)}`);
  check(same(before, tree(soch)), '.soch changed');
}));

// IT-11 --dry-run writes nothing (project, local, uninstall).
it(() => withEnv(({ run, proj, claude, glob }) => {
  write(proj, '.soch/profile.json', JSON.stringify({ agents: { 'soch-researcher': { model: 'sonnet' } } }));
  write(proj, '.soch/agents.local/my-agent.md', AGENT('my-agent'));
  for (const args of [['--project', '--dry-run'], ['--local', '--dry-run'], ['--dry-run']]) {
    const r = run(...args);
    check(r.code === 0 && r.out.includes('would be installed'), `${args}: ${r.out}`);
    check(!fs.existsSync(claude), `${args}: .claude written`);
    check(same(tree(glob), {}), `${args}: global dir written`);
  }
  check(run('--project').code === 0, 'install failed');
  const snap = tree(claude);
  for (const args of [['--project', '--uninstall', '--dry-run'], ['--local', '--uninstall', '--dry-run']]) {
    const r = run(...args);
    check(r.code === 0 && r.out.includes('would be removed'), `${args}: ${r.out}`);
    check(same(snap, tree(claude)), `${args}: .claude changed`);
  }
}));

// IT-12 a global install run from a project containing .soch ignores it completely.
it(() => withEnv(({ run, proj, claude, glob }) => {
  write(proj, '.soch/profile.json', JSON.stringify({ agents: { 'soch-researcher': { model: 'sonnet' } } }));
  write(proj, '.soch/agents.local/my-agent.md', AGENT('my-agent'));
  write(proj, '.soch/skills.local/my-skill/SKILL.md', SKILL('my-skill'));
  const r = run();
  check(r.code === 0, `exit ${r.code}: ${r.out}`);
  check(!fs.existsSync(claude), 'project .claude written by a global install');
  check(doneCount(r.out) === CORE_ITEMS, `Done count ${doneCount(r.out)}`);
  check(fs.readFileSync(path.join(glob, 'agents', 'soch-researcher.md')).equals(fs.readFileSync(SRC_RES)), 'profile applied globally');
  check(!fs.existsSync(path.join(glob, 'agents', 'my-agent.md')) && !fs.existsSync(path.join(glob, 'skills', 'my-skill')), 'overlay applied globally');
  // An invalid .soch must not block a global install either.
  write(proj, '.soch/profile.json', '{bad');
  check(run().code === 0, 'global install blocked by invalid .soch');
}));

// IT-13 --local without .soch: says so, exit 0, writes nothing.
it(() => withEnv(({ run, claude }) => {
  const r = run('--local');
  check(r.code === 0 && r.out.includes('no ./.soch folder'), `${r.code}: ${r.out}`);
  check(!fs.existsSync(claude), '.claude written');
}));

// IT-14 --local --uninstall removes only the overlay items; a profiled core agent is kept (one note line).
it(() => withEnv(({ run, proj, claude }) => {
  write(proj, '.soch/profile.json', JSON.stringify({ agents: { 'soch-researcher': { model: 'sonnet' } } }));
  write(proj, '.soch/agents.local/my-agent.md', AGENT('my-agent'));
  write(proj, '.soch/skills.local/my-skill/SKILL.md', SKILL('my-skill'));
  check(run('--local').code === 0, 'local install failed');
  write(proj, '.claude/agents/soch-planner.md', 'not materialized by --local');
  write(proj, '.claude/agents/user-own.md', 'mine');
  const r = run('--local', '--uninstall');
  check(r.code === 0, `exit ${r.code}: ${r.out}`);
  check(same(Object.keys(tree(claude)).sort(), ['agents/', 'agents/soch-planner.md', 'agents/soch-researcher.md', 'agents/user-own.md', 'skills/']), `left: ${Object.keys(tree(claude))}`);
  check((r.out.match(/kept soch-researcher: profile values stay until the next --project install/g) || []).length === 1, `no single kept line: ${r.out}`);
  check(doneCount(r.out) === 2, `Done count ${doneCount(r.out)}`);
}));

// IT-15 BOM + CRLF profile.json accepted; re-install is idempotent.
it(() => withEnv(({ run, proj, claude }) => {
  write(proj, '.soch/profile.json', '﻿{\r\n  "language": "en",\r\n  "agents": { "soch-mapper": { "model": "inherit", "effort": "inherit" } },\r\n  "routing": { "cutoffs": [0, 8] }\r\n}\r\n');
  check(run('--project').code === 0, 'BOM profile rejected');
  const first = tree(claude);
  check(run('--project').code === 0, 're-install failed');
  check(same(first, tree(claude)), 're-install not idempotent');
  check(fm(fs.readFileSync(path.join(claude, 'agents', 'soch-mapper.md'), 'utf8'), 'model') === 'inherit', 'inherit not applied');
}));

// IT-16 --help documents --local and the local layer; unknown options still rejected.
it(() => withEnv(({ run }) => {
  const h = spawnSync(process.execPath, [INSTALL, '--help'], { encoding: 'utf8' }).stdout;
  check(h.includes('--local') && h.includes('.soch/profile.json') && h.includes('agents.local') && h.includes('skills.local'), 'help lacks local layer');
  const r = run('--bogus');
  check(r.code === 1 && r.out.includes('Unknown option(s): --bogus'), `unknown option: ${r.out}`);
}));

// IT-17 the installer source still ships soch-decide (D-019 guard).
it(() => {
  const src = fs.readFileSync(INSTALL, 'utf8');
  check(src.includes('soch-decide'), 'soch-decide missing from installer');
});

// IT-18 link at .claude → outside: every project-mode run is refused; outside byte-identical.
it(() => withEnv(({ run, proj, claude }) => {
  const out = outside(proj);
  write(proj, '.soch/skills.local/mydata/SKILL.md', SKILL('mydata'));
  write(out, 'agents/soch-executor.md', 'outside agent'); // so the uninstalls have something to delete
  write(out, 'skills/mydata/SKILL.md', 'outside skill');
  linkDir(out, claude);
  const before = tree(out);
  for (const args of [['--project'], ['--local'], ['--project', '--uninstall'], ['--local', '--uninstall']]) {
    refused(run(...args), args.join(' '));
    check(same(before, tree(out)), `${args.join(' ')}: outside changed`);
  }
}));

// IT-19 the demonstrated attack: .claude/skills is a junction outside + skills.local/mydata.
it(() => withEnv(({ run, proj, claude }) => {
  const out = outside(proj);
  write(proj, '.soch/skills.local/mydata/SKILL.md', SKILL('mydata'));
  linkDir(out, path.join(claude, 'skills'));
  const before = tree(out);
  for (const args of [['--local'], ['--project'], ['--local', '--uninstall'], ['--project', '--uninstall']]) {
    refused(run(...args), args.join(' '));
    check(same(before, tree(out)), `${args.join(' ')}: outside changed`);
  }
  check(!fs.existsSync(path.join(claude, 'agents')), 'core agents were written before the refusal');
}));

// IT-20 link at the final entry (directory): project skill, global skill, global agents entry untouched.
it(() => withEnv(({ run, proj, claude, glob }) => {
  const out = outside(proj);
  write(proj, '.soch/skills.local/mydata/SKILL.md', SKILL('mydata'));
  linkDir(path.join(out, 'mydata'), path.join(claude, 'skills', 'mydata'));
  const before = tree(out);
  refused(run('--local'), '--local, final entry');
  check(same(before, tree(out)), 'outside changed (project)');
  fs.rmSync(path.join(claude), { recursive: true, force: true });
  linkDir(path.join(out, 'mydata'), path.join(glob, 'skills', 'soch-close'));
  refused(run(), 'global, final entry');
  refused(run('--uninstall'), 'global uninstall, final entry');
  check(same(before, tree(out)), 'outside changed (global)');
  check(!fs.existsSync(path.join(glob, 'agents')), 'global agents written before the refusal');
}));

// IT-21 link at the final entry (file): copyFileSync must not overwrite the link's target.
it(() => withEnv(({ run, proj, claude }) => {
  const out = outside(proj);
  write(proj, '.soch/agents.local/my-agent.md', AGENT('my-agent'));
  fs.mkdirSync(path.join(claude, 'agents'), { recursive: true });
  try { fs.symlinkSync(path.join(out, 'mydata', 'keep.txt'), path.join(claude, 'agents', 'my-agent.md'), 'file'); } catch (e) {
    if (e.code === 'EPERM') return SKIP;
    throw e;
  }
  const before = tree(out);
  refused(run('--local'), '--local, file link');
  refused(run('--project'), '--project, file link');
  check(same(before, tree(out)), 'outside file overwritten');
}));

// IT-22 a link inside a local skill is refused before anything is written; never copied as a link.
it(() => withEnv(({ run, proj, claude }) => {
  const out = outside(proj);
  write(proj, '.soch/skills.local/my-skill/SKILL.md', SKILL('my-skill'));
  linkDir(path.join(out, 'mydata'), path.join(proj, '.soch', 'skills.local', 'my-skill', 'ref'));
  const before = tree(out);
  for (const mode of ['--local', '--project']) {
    const r = run(mode);
    check(r.code === 1 && r.out.includes('my-skill: contains a symbolic link or junction') && r.out.includes('nothing was written'), `${mode}: ${r.out}`);
    check(!fs.existsSync(claude), `${mode}: .claude written`);
  }
  check(same(before, tree(out)), 'outside changed');
}));

// IT-23 an unknown / traversal-shaped agent name in profile.json → exactly one message, no path.
it(() => {
  for (const name of ['soch-nope', '../x', '..\\\\x']) {
    withEnv(({ run, proj, claude }) => {
      write(proj, '.soch/profile.json', JSON.stringify({ agents: { [name]: { model: 'opus' } } }));
      const r = run('--project');
      check(r.code === 1 && (r.out.match(/^ {2}x /gm) || []).length === 1 && r.out.includes('is not a core agent'), `${name}: ${r.out}`);
      check(!/core file unusable|agents[\\/]\.\./.test(r.out), `${name}: second confusing error: ${r.out}`);
      check(!fs.existsSync(claude), `${name}: .claude written`);
    });
  }
});

// IT-24 profile marker: one line right after the frontmatter, naming only the overridden keys.
it(() => withEnv(({ run, proj, claude }) => {
  write(proj, '.soch/profile.json', JSON.stringify({ agents: { 'soch-researcher': { model: 'sonnet', effort: 'high' }, 'soch-planner': { effort: 'max' } } }));
  check(run('--project').code === 0, 'install failed');
  for (const [agent, what] of [['soch-researcher', 'model sonnet, effort high'], ['soch-planner', 'effort max']]) {
    const got = fs.readFileSync(path.join(claude, 'agents', `${agent}.md`), 'utf8');
    const src = fs.readFileSync(path.join(REPO, 'agents', `${agent}.md`), 'utf8');
    const end = got.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/)[0].length;
    const line = `<!-- .soch/profile.json override: ${what} — the note below describes the core default -->`;
    check(got.slice(end).startsWith(line), `${agent}: marker missing or misplaced`);
    check((got.match(/profile\.json override/g) || []).length === 1, `${agent}: marker not unique`);
    check(got.slice(end).replace(MARKER, '') === src.slice(src.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/)[0].length), `${agent}: body changed`);
  }
  check(!/profile\.json override/.test(fs.readFileSync(path.join(claude, 'agents', 'soch-mapper.md'), 'utf8')), 'marker on an unprofiled agent');
}));

// IT-25 --help: no shebang line, the npx github: form, accurate scope wording.
it(() => {
  const h = spawnSync(process.execPath, [INSTALL, '--help'], { encoding: 'utf8' }).stdout;
  check(!h.includes('#!'), 'help prints the #! line');
  check(h.includes('npx github:sosorno/soch-agentic-workflow') && !/npx soch-agentic/.test(h), 'help lacks the npx github: form');
  check(!/Only soch-\* files are ever/.test(h) && h.includes('symbolic link'), 'help scope wording not updated');
});

// D-025 retired items. Both states of the core pass: soch-retro still shipped (its copy is
// replaced, no "(retired)" line) or retired (the stale copy is removed and reported).
const RETIRED_RE = /^(skills\/soch-[a-z0-9-]+|agents\/soch-[a-z0-9-]+\.md)$/;
const RETRO_SHIPPED = fs.existsSync(path.join(REPO, 'skills', 'soch-retro'));
const RETRO_SRC = path.join(REPO, 'skills', 'soch-retro', 'SKILL.md');

// IT-26 global and --project update: a retired item goes, user and unknown soch-* items stay.
it(() => {
  for (const mode of [[], ['--project']]) {
    withEnv(({ run, glob, claude }) => {
      const target = mode.length ? claude : glob;
      write(target, 'skills/soch-retro/SKILL.md', 'old');
      write(target, 'skills/soch-mine/SKILL.md', SKILL('soch-mine'));
      write(target, 'skills/other/SKILL.md', SKILL('other'));
      write(target, 'agents/other.md', AGENT('other'));
      write(target, 'agents/soch-mine.md', AGENT('soch-mine'));
      const keep = (t) => Object.fromEntries(Object.entries(tree(t)).filter(([k]) => /^(skills\/(soch-mine|other)\/|agents\/(other|soch-mine)\.md$)/.test(k)));
      const before = keep(target);
      const r = run(...mode);
      const tag = mode.join(' ') || 'global';
      check(r.code === 0, `${tag}: exit ${r.code}: ${r.out}`);
      check(doneCount(r.out) === CORE_ITEMS, `${tag}: Done count ${doneCount(r.out)} != ${CORE_ITEMS}`);
      check(Object.keys(before).length === 6 && same(before, keep(target)), `${tag}: user or unknown soch-* items changed`);
      const retro = path.join(target, 'skills', 'soch-retro');
      if (RETRO_SHIPPED) {
        check(fs.readFileSync(path.join(retro, 'SKILL.md')).equals(fs.readFileSync(RETRO_SRC)), `${tag}: shipped soch-retro not the core copy`);
        check(!r.out.includes('(retired)'), `${tag}: (retired) line for a current core item: ${r.out}`);
      } else {
        check(!fs.existsSync(retro), `${tag}: retired soch-retro not removed`);
        check(r.out.includes('- skills/soch-retro  (retired)') && r.out.includes('1 retired core item(s) removed.'), `${tag}: retired output missing: ${r.out}`);
      }
    });
  }
});

// IT-27 the local layer wins: a local soch-retro is installed, never removed; --local removes nothing.
it(() => withEnv(({ run, proj, claude, soch }) => {
  write(proj, '.soch/skills.local/soch-retro/SKILL.md', SKILL('soch-retro'));
  write(proj, '.claude/skills/soch-retro/SKILL.md', 'stale');
  const before = tree(soch);
  const r = run('--project');
  check(r.code === 0, `--project exit ${r.code}: ${r.out}`);
  check(fs.readFileSync(path.join(claude, 'skills', 'soch-retro', 'SKILL.md'), 'utf8') === SKILL('soch-retro'), 'local soch-retro not installed');
  check(!r.out.includes('(retired)'), `--project: (retired) line for a local item: ${r.out}`);
  check(same(before, tree(soch)), '.soch changed');
  for (const overlay of [true, false]) {
    if (!overlay) fs.rmSync(path.join(soch, 'skills.local', 'soch-retro'), { recursive: true, force: true });
    write(proj, '.soch/skills.local/my-skill/SKILL.md', SKILL('my-skill'));
    write(proj, '.claude/skills/soch-retro/SKILL.md', 'stale');
    const l = run('--local');
    check(l.code === 0, `--local exit ${l.code}: ${l.out}`);
    check(!l.out.includes('(retired)') && !/retired core item/.test(l.out), `--local (overlay ${overlay}): removal reported: ${l.out}`);
    if (!overlay) check(fs.readFileSync(path.join(claude, 'skills', 'soch-retro', 'SKILL.md'), 'utf8') === 'stale', '--local removed a stale copy');
  }
}));

// IT-28 dry run writes nothing; a junction at the retired entry is refused, outside untouched.
it(() => withEnv(({ run, proj, glob }) => {
  write(glob, 'skills/soch-retro/SKILL.md', 'old');
  const snap = tree(glob);
  const r = run('--dry-run');
  check(r.code === 0, `dry run exit ${r.code}: ${r.out}`);
  check(same(snap, tree(glob)), 'dry run changed the target');
  if (RETRO_SHIPPED) check(!r.out.includes('(retired)'), `dry run: (retired) line for a current core item: ${r.out}`);
  else check(r.out.includes('- skills/soch-retro  (retired)') && r.out.includes('1 retired core item(s) would be removed.'), `dry run: ${r.out}`);
  fs.rmSync(path.join(glob, 'skills'), { recursive: true, force: true });
  const out = outside(proj);
  linkDir(path.join(out, 'mydata'), path.join(glob, 'skills', 'soch-retro'));
  const before = tree(out);
  refused(run(), 'global, retired entry is a junction');
  check(same(before, tree(out)), 'outside changed');
  check(!fs.existsSync(path.join(glob, 'agents')), 'global agents written before the refusal');
}));

// IT-29 static RETIRED shape; every decisions/ file ships under soch-decide/decisions/.
it(() => withEnv(({ run, claude }) => {
  const line = fs.readFileSync(INSTALL, 'utf8').split(/\r?\n/).find((l) => /^const RETIRED = \[/.test(l));
  check(line, 'no RETIRED line in the installer');
  const entries = [...line.matchAll(/'([^']*)'/g)].map((m) => m[1]);
  check(entries.length && entries.every((e) => RETIRED_RE.test(e)), `bad RETIRED entries: ${line}`);
  check(run('--project').code === 0, 'install failed');
  const src = tree(path.join(REPO, 'decisions'));
  const got = tree(path.join(claude, 'soch-decide', 'decisions'));
  const missing = Object.keys(src).filter((k) => got[k] !== src[k]);
  check(Object.keys(src).length && !missing.length, `decisions/ not shipped byte-identical: ${missing.join(', ')}`);
}));

// D-026: the four variant agents of v0.17.0 are retired; the band sets model/effort per call.
const VARIANTS = ['soch-executor-lite', 'soch-executor-deep', 'soch-code-verifier-lite', 'soch-code-verifier-deep'];

// IT-30 update from a v0.17.0 layout: the variants go (global, --project); a local one is kept, with a note.
it(() => {
  withEnv(({ run, glob }) => {
    for (const v of VARIANTS) write(glob, `agents/${v}.md`, 'old');
    write(glob, 'agents/soch-mine.md', AGENT('soch-mine'));
    write(glob, 'agents/other.md', AGENT('other'));
    const keep = (t) => Object.fromEntries(Object.entries(tree(t)).filter(([k]) => /^agents\/(soch-mine|other)\.md$/.test(k)));
    const before = keep(glob);
    const r = run();
    check(r.code === 0, `global: exit ${r.code}: ${r.out}`);
    check(doneCount(r.out) === CORE_ITEMS, `global: Done count ${doneCount(r.out)} != ${CORE_ITEMS}`);
    for (const v of VARIANTS) {
      check(!fs.existsSync(path.join(glob, 'agents', `${v}.md`)), `global: ${v} not removed`);
      check(r.out.includes(`- agents/${v}.md  (retired)`), `global: no (retired) line for ${v}: ${r.out}`);
    }
    check(r.out.includes('4 retired core item(s) removed.'), `global: retired count line missing: ${r.out}`);
    check(Object.keys(before).length === 2 && same(before, keep(glob)), 'global: user or unknown soch-* agents changed');
  });
  withEnv(({ run, proj, claude, soch }) => {
    write(proj, '.soch/agents.local/soch-executor-deep.md', AGENT('soch-executor-deep'));
    write(proj, '.claude/agents/soch-executor-deep.md', 'stale');
    const before = tree(soch);
    const r = run('--project');
    check(r.code === 0, `--project: exit ${r.code}: ${r.out}`);
    check(fs.readFileSync(path.join(claude, 'agents', 'soch-executor-deep.md'), 'utf8') === AGENT('soch-executor-deep'), '--project: local agent not installed');
    check(!r.out.includes('soch-executor-deep.md  (retired)'), `--project: (retired) line for a local agent: ${r.out}`);
    check((r.out.match(/names an agent retired in 1\.0\.0/g) || []).length === 1, `--project: retired-name note not printed once: ${r.out}`);
    check(same(before, tree(soch)), '--project: .soch changed');
  });
});

// IT-31 routing.bands: a valid profile writes nothing band-related; each malformed shape → one message, nothing written.
it(() => {
  withEnv(({ run, proj, claude }) => {
    write(proj, '.soch/profile.json', '{"routing":{"cutoffs":[3,7.5],"bands":{"lite":{"executor":{"model":"haiku"}},"deep":{"verifier":{"model":"opus","effort":"xhigh"}}}}}');
    const r = run('--project');
    check(r.code === 0, `valid bands: exit ${r.code}: ${r.out}`);
    for (const a of ['soch-executor', 'soch-code-verifier']) {
      check(fs.readFileSync(path.join(claude, 'agents', `${a}.md`)).equals(fs.readFileSync(path.join(REPO, 'agents', `${a}.md`))), `valid bands: ${a} not a byte copy`);
    }
    check(!r.out.includes('~ agents/'), `valid bands: a profile write was printed: ${r.out}`);
  });
  const bad = [
    ['{"routing":{"bands":[]}}', 'routing.bands must be an object'],
    ['{"routing":{"bands":{"medium":{}}}}', 'unknown band "medium"'],
    ['{"routing":{"bands":{"deep":{}}}}', 'routing.bands.deep must be an object setting executor and/or verifier'],
    ['{"routing":{"bands":{"deep":{"auditor":{"model":"opus"}}}}}', 'unknown role "auditor"'],
    ['{"routing":{"bands":{"lite":{"executor":{}}}}}', 'routing.bands.lite.executor must be an object setting model and/or effort'],
    ['{"routing":{"bands":{"lite":{"executor":{"tools":"x"}}}}}', 'unknown key "tools"'],
    ['{"routing":{"bands":{"lite":{"executor":{"model":"inherit"}}}}}', 'routing.bands.lite.executor.model "inherit"'],
    ['{"routing":{"bands":{"deep":{"verifier":{"effort":"extreme"}}}}}', 'routing.bands.deep.verifier.effort "extreme"'],
    ['{"agents":{"soch-executor":{"model":"sonnet"}}}', 'routing.bands.<lite|standard|deep>.executor'],
    ['{"agents":{"soch-code-verifier":{"effort":"high"}}}', 'routing.bands.<lite|standard|deep>.verifier'],
    ['{"agents":{"soch-executor-lite":{"model":"haiku"}}}', 'routing.bands.lite.executor'],
    ['{"agents":{"soch-code-verifier-deep":{"model":"opus"}}}', 'routing.bands.deep.verifier'],
  ];
  for (const [json, msg] of bad) {
    withEnv(({ run, proj, claude }) => {
      write(proj, '.soch/profile.json', json);
      const r = run('--project');
      check(r.code === 1, `${json}: exit ${r.code}`);
      const lines = r.out.match(/^ {2}x .*$/gm) || [];
      check(lines.length === 1 && lines[0].includes(msg), `${json}: expected one line with ${JSON.stringify(msg)}: ${r.out}`);
      check(!fs.existsSync(claude), `${json}: .claude was written`);
    });
  }
});

// IT-32 profiles/no-fable.json: no fable, maps every fable slot of routing.json, installs without fable.
it(() => withEnv(({ run, proj, claude }) => {
  const text = fs.readFileSync(path.join(REPO, 'profiles', 'no-fable.json'), 'utf8');
  const prof = JSON.parse(text);
  check(!/fable/.test(text), 'no-fable profile names fable');
  const routing = JSON.parse(fs.readFileSync(path.join(REPO, 'scripts', 'routing.json'), 'utf8'));
  for (const [name, [model]] of Object.entries(routing.agents)) {
    if (model === 'fable') check(prof.agents?.[name]?.model, `no-fable profile lacks agents.${name}.model`);
  }
  for (const band of ['lite', 'standard', 'deep']) {
    for (const [role, [model]] of Object.entries(routing.bands[band])) {
      if (model === 'fable') check(prof.routing?.bands?.[band]?.[role]?.model, `no-fable profile lacks routing.bands.${band}.${role}.model`);
    }
  }
  write(proj, '.soch/profile.json', text);
  const r = run('--project');
  check(r.code === 0, `--project with no-fable: exit ${r.code}: ${r.out}`);
  const fableAgents = fs.readdirSync(path.join(claude, 'agents')).filter((f) => f.endsWith('.md') && fm(fs.readFileSync(path.join(claude, 'agents', f), 'utf8'), 'model') === 'fable');
  check(!fableAgents.length, `installed agents still declare fable: ${fableAgents.join(', ')}`);
}));

// IT-33 autonomy false (D-027): valid, read at run time only — installed core agents are byte copies, .soch unchanged.
it(() => withEnv(({ run, proj, claude, soch }) => {
  write(proj, '.soch/profile.json', '{"autonomy": false}');
  const before = tree(soch);
  const r = run('--project');
  check(r.code === 0, `autonomy false: exit ${r.code}: ${r.out}`);
  for (const a of CORE_AGENTS) {
    check(fs.readFileSync(path.join(claude, 'agents', a)).equals(fs.readFileSync(path.join(REPO, 'agents', a))), `autonomy false: ${a} not a byte copy`);
  }
  check(same(before, tree(soch)), 'autonomy false: .soch changed');
}));

// IT-34 a non-boolean autonomy → exit 1 with one message, nothing written (--project and --local).
it(() => {
  for (const json of ['{"autonomy":"no"}', '{"autonomy":0}', '{"autonomy":null}']) {
    for (const mode of ['--project', '--local']) {
      withEnv(({ run, proj, claude }) => {
        write(proj, '.soch/profile.json', json);
        const r = run(mode);
        check(r.code === 1, `${json} ${mode}: exit ${r.code}: ${r.out}`);
        check(r.out.includes('autonomy') && r.out.includes('expected true or false'), `${json} ${mode}: no autonomy message: ${r.out}`);
        check(!fs.existsSync(claude), `${json} ${mode}: .claude was written`);
      });
    }
  }
});

// IT-35 (AW2) the user's off switch <config>/soch-autonomy-off is never created or deleted by an install, an
// update or an uninstall (global and --project).
it(() => {
  withEnv(({ run, glob }) => {
    const off = path.join(glob, 'soch-autonomy-off');
    for (const args of [[], [], ['--uninstall']]) {
      const r = run(...args);
      check(r.code === 0, `${args.join(' ') || 'install'}: exit ${r.code}: ${r.out}`);
      check(!fs.existsSync(off), `${args.join(' ') || 'install'} created soch-autonomy-off`);
    }
  });
  withEnv(({ run, glob, proj }) => {
    write(glob, 'soch-autonomy-off', 'mine');
    write(proj, '.claude/soch-autonomy-off', 'mine too');
    for (const args of [[], [], ['--uninstall'], ['--project'], ['--project'], ['--project', '--uninstall']]) {
      const r = run(...args);
      check(r.code === 0, `${args.join(' ') || 'install'}: exit ${r.code}: ${r.out}`);
      check(fs.readFileSync(path.join(glob, 'soch-autonomy-off'), 'utf8') === 'mine', `${args.join(' ') || 'install'} touched the global switch`);
      check(fs.readFileSync(path.join(proj, '.claude', 'soch-autonomy-off'), 'utf8') === 'mine too', `${args.join(' ') || 'install'} touched a project file`);
    }
  });
});

// --- runner --------------------------------------------------------------------------
let n = 0;
for (const [i, fn] of cases.entries()) {
  try { const note = fn(); n++; console.log(`ok   IT-${i}${typeof note === 'string' ? ` ${note}` : ''}`); } catch (e) {
    console.log(`install.test.js: FAIL IT-${i}: ${e.message}`);
    process.exit(1);
  }
}
console.log(`install.test.js: PASS (${n} cases)`);
