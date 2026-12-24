#!/usr/bin/env node
/**
 * soch-agentic-workflow installer.
 * Copies agents/ and skills/ into the Claude Code config directory using the
 * `soch-` namespace. It creates or removes only soch-* entries and, in project mode,
 * the local-layer items named in the project's own .soch/ — nothing else. It never
 * writes or deletes through a symbolic link or junction (exit 1, nothing written):
 * project mode checks every path component under the project root and keeps the
 * real parent inside it; a global install checks the entry it replaces.
 *
 * Usage: npx github:sosorno/soch-agentic-workflow [flags]
 *   (no flag)       install globally (~/.claude)
 *   --project       install into ./.claude of the cwd
 *   --local         materialize ONLY ./.soch (local layer) into ./.claude
 *   --uninstall [--project | --local]
 *   --dry-run       show what would happen
 *   --with-archify  also clone archify (soch-architect's renderer) without asking
 *   --no-archify    skip the archify check/prompt entirely
 *
 * Optional dependency (D-017): soch-architect draws through the external
 * `archify` skill (github.com/tt-a1i/archify, Apache-2.0). After an install or
 * update the installer checks for it and — on an interactive terminal —
 * asks whether to clone it into <target>/skills/archify. This is the ONE
 * non-soch path the installer may create, only with explicit consent, and
 * --uninstall never removes it. Without archify, soch-architect reports the
 * missing dependency and every other soch command works unchanged.
 *
 * Decision layer (D-019): ships scripts/decide.js + decisions/ to <target>/soch-decide/
 * (mirror layout, so decide.js finds ../decisions). Optional at runtime — without
 * TYPESAFE_API_KEY every soch command behaves as before, plus one reminder line.
 *
 * Retired core items (D-025): an install or update (global or --project) also removes the
 * core items a release retired, listed in RETIRED, so a stale copy cannot keep answering its
 * old triggers. Only soch-* names; never a current core item; never a local-layer item named
 * in ./.soch; never through a link. --local never removes one; --uninstall already removes
 * every soch-* entry.
 *
 * Local layer (D-023): per-project customization lives in <project>/.soch/, owned by
 * the user. The installer only READS it — never writes, deletes or renames under it.
 *   .soch/profile.json                  {"language":"auto|en|es",
 *                                         "agents":{"soch-researcher":{"effort":"high"}},
 *                                         "routing":{"cutoffs":[3,7.5],"bands":{"deep":{"verifier":{"model":"opus","effort":"xhigh"}}}},
 *                                         "autonomy":false}
 *                                         (all keys optional)
 *   .soch/agents.local/<name>.md        overrides a core agent of that name, or adds one
 *   .soch/skills.local/<name>/SKILL.md  same for skills (local wins by name)
 * --project applies it after copying the core; --local applies only it (core installed
 * globally); a global install ignores .soch/. Profile model/effort rewrite the INSTALLED
 * copy of the agent, plus a marker line under its frontmatter; a local agent overriding
 * a core one is not touched by the profile. --local --uninstall removes only overlay items
 * (profiled core agents stay until the next --project run). Links in .soch/ are refused.
 * routing.bands is only validated here: the routing steps read it at run time and pass it per
 * Agent call (D-026). agents.soch-executor, agents.soch-code-verifier and retired agent names
 * are errors.
 * autonomy (D-027) is read at run time by soch-decide/scripts/decide.js; the installer only validates it (true or
 * false). Absent means off in 1.0: only "autonomy": true opts a project in, and false anywhere above it wins.
 * Invalid layer → exit 1 before writing anything. Note: a personal ~/.claude skill wins
 * over a project skill of the same name (agents: project wins) — the installer warns.
 *
 * CLAUDE_CONFIG_DIR overrides the global target (also how tests isolate).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const NAMESPACE = 'soch-';
const ARCHIFY_REPO = 'https://github.com/tt-a1i/archify';
// v3.4.0. Pinned to a commit: a tag or a branch can move. Bump it only after running soch-architect on the new one.
const ARCHIFY_COMMIT = '50e924bcff4a9c89feb831b3ba94539e9cd84f72';
const ARCHIFY_MANUAL = 'npx skills add tt-a1i/archify -g   (the skill is the repo\'s archify/ subfolder → ~/.claude/skills/archify; this installs the latest version, not the pinned one)';
// Core items a release retired (D-025); an install/update removes a stale copy. Append-only.
const RETIRED = ['skills/soch-retro', 'agents/soch-executor-lite.md', 'agents/soch-executor-deep.md', 'agents/soch-code-verifier-lite.md', 'agents/soch-code-verifier-deep.md'];
const RETIRED_RE = /^(skills\/soch-[a-z0-9-]+|agents\/soch-[a-z0-9-]+\.md)$/;
if (!RETIRED.every((e) => RETIRED_RE.test(e))) {
  console.error('bug: bad RETIRED entry');
  process.exit(1);
}

const args = process.argv.slice(2);
const flags = {
  project: args.includes('--project'),
  local: args.includes('--local'),
  uninstall: args.includes('--uninstall'),
  dryRun: args.includes('--dry-run'),
  withArchify: args.includes('--with-archify'),
  noArchify: args.includes('--no-archify'),
  help: args.includes('--help') || args.includes('-h'),
};

if (flags.help) {
  console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^#!.*\r?\n/, '').replace(/^\/\*\*?/, ''));
  process.exit(0);
}

const unknown = args.filter((a) => !['--project', '--local', '--uninstall', '--dry-run', '--with-archify', '--no-archify', '--help', '-h'].includes(a));
if (unknown.length) {
  console.error(`Unknown option(s): ${unknown.join(' ')} — try --help`);
  process.exit(1);
}

const GLOBAL_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const targetRoot = flags.project || flags.local ? path.join(process.cwd(), '.claude') : GLOBAL_DIR;
const SOCH = path.join(process.cwd(), '.soch');

const plan = []; // { action: 'copy'|'remove'|'decide'|'write'|'note', from?, to, content?, text? }

function planAgents() {
  const srcDir = path.join(REPO_ROOT, 'agents');
  const dstDir = path.join(targetRoot, 'agents');
  for (const f of fs.readdirSync(srcDir).filter((f) => f.startsWith(NAMESPACE) && f.endsWith('.md'))) {
    plan.push({ action: 'copy', from: path.join(srcDir, f), to: path.join(dstDir, f) });
  }
}

function planSkills() {
  const srcDir = path.join(REPO_ROOT, 'skills');
  const dstDir = path.join(targetRoot, 'skills');
  for (const d of fs.readdirSync(srcDir).filter((d) => d.startsWith(NAMESPACE))) {
    plan.push({ action: 'copy', from: path.join(srcDir, d), to: path.join(dstDir, d), dir: true });
  }
}

// D-019 — one item: <target>/soch-decide/{scripts/decide.js, decisions/} (mirror layout).
function planDecide() {
  const src = path.join(REPO_ROOT, 'scripts', 'decide.js');
  if (!fs.existsSync(src)) return;
  plan.push({ action: 'decide', to: path.join(targetRoot, 'soch-decide') });
}

function planUninstall() {
  const agentsDir = path.join(targetRoot, 'agents');
  const skillsDir = path.join(targetRoot, 'skills');
  if (fs.existsSync(agentsDir)) {
    for (const f of fs.readdirSync(agentsDir).filter((f) => f.startsWith(NAMESPACE) && f.endsWith('.md'))) {
      plan.push({ action: 'remove', to: path.join(agentsDir, f) });
    }
  }
  if (fs.existsSync(skillsDir)) {
    for (const d of fs.readdirSync(skillsDir).filter((d) => d.startsWith(NAMESPACE))) {
      plan.push({ action: 'remove', to: path.join(skillsDir, d), dir: true });
    }
  }
  const decideDir = path.join(targetRoot, 'soch-decide');
  if (fs.existsSync(decideDir)) plan.push({ action: 'remove', to: decideDir, dir: true });
}

// D-025 — retired core items: skip a name the core still ships, a name in the project's
// .soch overlay, and a missing entry (lstat, so a link is found and the guard refuses it).
function planRetired() {
  const has = (p) => !!fs.lstatSync(p, { throwIfNoEntry: false });
  for (const entry of RETIRED) {
    if (has(path.join(REPO_ROOT, ...entry.split('/')))) continue;
    const name = path.basename(entry, '.md');
    if (flags.project && (has(path.join(SOCH, 'skills.local', name)) || has(path.join(SOCH, 'agents.local', `${name}.md`)))) continue;
    const to = path.join(targetRoot, ...entry.split('/'));
    if (!has(to)) continue;
    plan.push({ action: 'remove', to, dir: entry.startsWith('skills/'), retired: true });
  }
}

// --- Local layer (D-023): ./.soch is user-owned and only ever READ here. -------------
const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const ENUMS = {
  language: ['auto', 'en', 'es'],
  model: ['fable', 'opus', 'sonnet', 'haiku', 'inherit'],
  effort: ['low', 'medium', 'high', 'xhigh', 'max', 'inherit'],
};
// D-026 — one executor and one verifier take the band's model/effort per Agent call.
const BANDED = { 'soch-executor': 'executor', 'soch-code-verifier': 'verifier' };
const BANDS = ['lite', 'standard', 'deep'];
const CALL = { model: ['fable', 'opus', 'sonnet', 'haiku'], effort: ['low', 'medium', 'high', 'xhigh', 'max'] };
const RETIRED_AGENTS = RETIRED.filter((e) => e.startsWith('agents/')).map((e) => path.basename(e, '.md'));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const show = (v) => { const s = String(JSON.stringify(v)); return s.length > 40 ? `${s.slice(0, 37)}...` : s; };
const oneOf = (k) => `expected one of ${ENUMS[k].join('|')}`;

function readProfile(errs) {
  const file = path.join(SOCH, 'profile.json');
  if (!fs.existsSync(file)) return {};
  const e = (m) => errs.push(`profile.json: ${m}`);
  let p;
  try { p = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { e('not valid JSON'); return {}; }
  if (!isObj(p)) { e('must be a JSON object'); return {}; }
  for (const k of Object.keys(p)) if (!['language', 'agents', 'routing', 'autonomy'].includes(k)) e(`unknown key ${show(k)} (allowed: language, agents, routing, autonomy)`);
  if ('language' in p && !ENUMS.language.includes(p.language)) e(`language ${show(p.language)} — ${oneOf('language')}`);
  if ('autonomy' in p && typeof p.autonomy !== 'boolean') e(`autonomy ${show(p.autonomy)} — expected true or false`);
  if ('agents' in p && !isObj(p.agents)) e('agents must be an object');
  else if ('agents' in p) {
    const core = fs.readdirSync(path.join(REPO_ROOT, 'agents')).filter((f) => f.startsWith(NAMESPACE) && f.endsWith('.md')).map((f) => f.slice(0, -3));
    for (const [name, set] of Object.entries(p.agents)) {
      if (Object.hasOwn(BANDED, name)) e(`agents.${name} is routed per call by band (D-026) — set routing.bands.<lite|standard|deep>.${BANDED[name]} instead`);
      else if (RETIRED_AGENTS.includes(name)) {
        const m = name.match(/^soch-(executor|code-verifier)-(lite|deep)$/);
        e(m ? `agents.${name} was retired (D-026) — set routing.bands.${m[2]}.${m[1] === 'code-verifier' ? 'verifier' : 'executor'} instead` : `agents.${name} was retired (D-026)`);
      } else if (!core.includes(name)) e(`agents.${show(name)} is not a core agent (agents/${NAMESPACE}<name>.md)`);
      else if (!isObj(set) || !Object.keys(set).length) e(`agents.${name} must be an object setting model and/or effort`);
      else for (const [k, v] of Object.entries(set)) {
        if (k !== 'model' && k !== 'effort') e(`agents.${name}: unknown key ${show(k)} (allowed: model, effort)`);
        else if (!ENUMS[k].includes(v)) e(`agents.${name}.${k} ${show(v)} — ${oneOf(k)}`);
      }
    }
  }
  if ('routing' in p) {
    const r = p.routing;
    const c = isObj(r) ? r.cutoffs : undefined;
    if (!isObj(r)) e('routing must be an object');
    else {
      for (const k of Object.keys(r)) if (k !== 'cutoffs' && k !== 'bands') e(`routing: unknown key ${show(k)} (allowed: cutoffs, bands)`);
      const ok = Array.isArray(c) && c.length === 2 && c.every((x) => typeof x === 'number' && x >= 0 && x <= 8) && c[0] < c[1];
      if ('cutoffs' in r && !ok) e(`routing.cutoffs ${show(c)} — expected two ascending numbers within 0..8`);
      if ('bands' in r) readBands(r.bands, e);
    }
  }
  return p;
}

// routing.bands.<band>.<executor|verifier>.{model,effort} — validated only; read at run time (D-026).
function readBands(b, e) {
  if (!isObj(b)) { e('routing.bands must be an object'); return; }
  for (const [band, roles] of Object.entries(b)) {
    if (!BANDS.includes(band)) { e(`routing.bands: unknown band ${show(band)} (allowed: ${BANDS.join(', ')})`); continue; }
    if (!isObj(roles) || !Object.keys(roles).length) { e(`routing.bands.${band} must be an object setting executor and/or verifier`); continue; }
    for (const [role, set] of Object.entries(roles)) {
      if (role !== 'executor' && role !== 'verifier') { e(`routing.bands.${band}: unknown role ${show(role)} (allowed: executor, verifier)`); continue; }
      if (!isObj(set) || !Object.keys(set).length) { e(`routing.bands.${band}.${role} must be an object setting model and/or effort`); continue; }
      for (const [k, v] of Object.entries(set)) {
        if (k !== 'model' && k !== 'effort') e(`routing.bands.${band}.${role}: unknown key ${show(k)} (allowed: model, effort)`);
        else if (!CALL[k].includes(v)) e(`routing.bands.${band}.${role}.${k} ${show(v)} — expected one of ${CALL[k].join('|')}`);
      }
    }
  }
}

// Names only: <name>.md files in agents.local, <name>/ folders (with SKILL.md) in skills.local.
function readOverlay(errs) {
  const out = { agents: [], skills: [] };
  for (const kind of ['agents', 'skills']) {
    const sub = `${kind}.local`;
    const dir = path.join(SOCH, sub);
    if (!fs.existsSync(dir)) continue;
    if (!fs.statSync(dir).isDirectory()) { errs.push(`${sub} must be a folder`); continue; }
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const isAgent = kind === 'agents';
      const name = isAgent ? ent.name.replace(/\.md$/, '') : ent.name;
      const shapeOk = isAgent ? ent.isFile() && ent.name.endsWith('.md') : ent.isDirectory();
      if (!shapeOk || !NAME_RE.test(name)) {
        errs.push(`${sub}/${ent.name}: expected ${isAgent ? 'a <name>.md file' : 'a <name>/ folder'}, name matching ${NAME_RE.source} (no dots or separators)`);
      } else if (!isAgent && !fs.statSync(path.join(dir, name, 'SKILL.md'), { throwIfNoEntry: false })?.isFile()) {
        errs.push(`${sub}/${name}: missing SKILL.md`);
      } else if (!isAgent && !flags.uninstall && linksIn(path.join(dir, name)).length) {
        errs.push(`${sub}/${name}: contains a symbolic link or junction — copy the real files`);
      } else out[kind].push(name);
    }
  }
  return out;
}

// Rewrites `model:` / `effort:` in the leading frontmatter only, adds a marker line; EOLs kept.
function applyProfile(text, set) {
  const m = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
  if (!m) throw new Error('no frontmatter');
  let fm = m[0];
  for (const [k, v] of Object.entries(set)) {
    const re = new RegExp(`^${k}:[^\\r\\n]*`, 'm');
    if (!re.test(fm)) throw new Error(`no ${k}: line in frontmatter`);
    fm = fm.replace(re, `${k}: ${v}`);
  }
  const eol = fm.includes('\r\n') ? '\r\n' : '\n';
  const what = Object.entries(set).map((e) => e.join(' ')).join(', ');
  return `${fm}${fm.endsWith('\n') ? '' : eol}<!-- .soch/profile.json override: ${what} — the note below describes the core default -->${eol}${text.slice(m[0].length)}`;
}

// Links (symlinks/junctions) anywhere in a tree, never followed.
const linksIn = (d) => fs.readdirSync(d).flatMap((n) => {
  const st = fs.lstatSync(path.join(d, n));
  return st.isSymbolicLink() ? [n] : st.isDirectory() ? linksIn(path.join(d, n)) : [];
});

// Returns false when ./.soch is absent. Exits 1 (nothing written) on any problem.
function planLocal() {
  if (!fs.existsSync(SOCH)) return false;
  const errs = [];
  let profile = {};
  let ov = { agents: [], skills: [] };
  const fail = () => {
    for (const m of errs) console.error(`  x .soch/${m}`);
    console.error(`soch-agentic-workflow: ${errs.length} problem(s) in ./.soch — nothing was written.`);
    process.exit(1);
  };
  if (!fs.statSync(SOCH).isDirectory()) errs.push('.soch must be a folder');
  else {
    if (!flags.uninstall || flags.local) profile = readProfile(errs);
    ov = readOverlay(errs);
  }
  if (errs.length) fail(); // before reading any core file: one message per problem
  const agentsDst = path.join(targetRoot, 'agents');
  const skillsDst = path.join(targetRoot, 'skills');
  if (flags.uninstall) {
    const items = [...ov.agents.map((n) => path.join(agentsDst, `${n}.md`)), ...ov.skills.map((n) => path.join(skillsDst, n))];
    for (const to of items) {
      if (fs.existsSync(to) && !plan.some((s) => s.to === to)) plan.push({ action: 'remove', to, dir: !to.endsWith('.md') });
    }
    const kept = Object.keys(profile.agents || {}).filter((n) => !ov.agents.includes(n) && fs.existsSync(path.join(agentsDst, `${n}.md`)));
    if (kept.length) plan.push({ action: 'note', text: `  = kept ${kept.join(', ')}: profile values stay until the next --project install` });
  } else {
    for (const [name, set] of Object.entries(profile.agents || {})) {
      if (ov.agents.includes(name)) {
        plan.push({ action: 'note', text: `  = agents/${name}.md  (profile not applied: local override wins)` });
        continue;
      }
      try {
        const content = applyProfile(fs.readFileSync(path.join(REPO_ROOT, 'agents', `${name}.md`), 'utf8'), set);
        const what = Object.entries(set).map(([k, v]) => `${k} ${v}`).join(', ');
        plan.push({ action: 'write', to: path.join(agentsDst, `${name}.md`), content, text: `(profile: ${what})` });
      } catch (err) {
        errs.push(`profile.json: agents.${name}: core file unusable (${err.message})`);
      }
    }
    for (const n of ov.agents) plan.push({ action: 'copy', local: true, from: path.join(SOCH, 'agents.local', `${n}.md`), to: path.join(agentsDst, `${n}.md`) });
    for (const n of ov.agents.filter((a) => RETIRED_AGENTS.includes(a))) {
      plan.push({ action: 'note', text: `  ! agents/${n}.md: names an agent retired in 1.0.0 (D-026) — nothing routes to it; soch-executor and soch-code-verifier take the band's model and effort per call` });
    }
    for (const n of ov.skills) {
      plan.push({ action: 'copy', local: true, dir: true, from: path.join(SOCH, 'skills.local', n), to: path.join(skillsDst, n) });
      const globalCopy = path.join(GLOBAL_DIR, 'skills', n);
      if (path.resolve(GLOBAL_DIR) !== path.resolve(targetRoot) && fs.existsSync(globalCopy)) {
        plan.push({ action: 'note', text: `  ! skills/${n}: a global copy exists at ${globalCopy} — Claude Code gives personal skills priority, so the GLOBAL one will win. Rename the local skill or uninstall the global copy.` });
      }
    }
  }
  if (errs.length) fail();
  return true;
}

if (flags.uninstall) {
  if (!flags.local) planUninstall();
} else if (!flags.local) {
  planAgents();
  planSkills();
  planDecide();
}
if ((flags.project || flags.local) && !planLocal() && flags.local) {
  console.log('soch-agentic-workflow: no ./.soch folder here — nothing to materialize (see --help, "Local layer").');
  process.exit(0);
}
if (!flags.uninstall && !flags.local) planRetired(); // after planLocal(): the overlay is known

// Link guard over every planned write/delete, before the first one (TOCTOU aside). Project mode:
// lstat each component below the project root, real parent must be inside it. Global: the entry.
const ROOT = process.cwd();
const PROJ = flags.project || flags.local;
// the layer itself must be real folders: a link at .soch or its two folders would pull outside files in
for (const q of [SOCH, path.join(SOCH, 'agents.local'), path.join(SOCH, 'skills.local')]) {
  if (PROJ && fs.lstatSync(q, { throwIfNoEntry: false })?.isSymbolicLink()) { console.error(`  x ${q} is a symbolic link or junction — nothing was written.`); process.exit(1); }
}
const linkProblem = (p) => {
  for (let q = p; PROJ ? q !== ROOT && q !== path.dirname(q) : q === p; q = path.dirname(q)) {
    if (fs.lstatSync(q, { throwIfNoEntry: false })?.isSymbolicLink()) return `${q} is a symbolic link or junction`;
  }
  let d = path.dirname(p);
  while (!fs.existsSync(d)) d = path.dirname(d);
  const real = fs.realpathSync.native(d);
  const root = fs.realpathSync.native(ROOT);
  return !PROJ || real === root || real.startsWith(root + path.sep) ? null : `${p} resolves outside the project`;
};
const unsafe = [...new Set(plan.filter((s) => s.to).map((s) => linkProblem(s.to)).filter(Boolean))];
if (unsafe.length) {
  for (const m of unsafe) console.error(`  x ${m}`);
  console.error('soch-agentic-workflow: refusing to write or delete through a link — nothing was written.');
  process.exit(1);
}

const verb = flags.uninstall ? 'remove' : 'install';
console.log(`soch-agentic-workflow: ${verb} → ${targetRoot}${flags.dryRun ? '  (dry run)' : ''}`);

for (const step of plan) {
  const rel = step.to && path.relative(targetRoot, step.to).replace(/\\/g, '/');
  if (step.action === 'note') {
    console.log(step.text);
  } else if (step.action === 'write') {
    console.log(`  ~ ${rel}  ${step.text}`);
    if (!flags.dryRun) {
      fs.mkdirSync(path.dirname(step.to), { recursive: true });
      fs.rmSync(step.to, { force: true }); // replace; never write through a hard link
      fs.writeFileSync(step.to, step.content);
    }
  } else if (step.action === 'decide') {
    console.log(`  + ${rel}`);
    if (!flags.dryRun) {
      fs.rmSync(step.to, { recursive: true, force: true }); // clean re-install
      fs.mkdirSync(path.join(step.to, 'scripts'), { recursive: true });
      fs.copyFileSync(path.join(REPO_ROOT, 'scripts', 'decide.js'), path.join(step.to, 'scripts', 'decide.js'));
      fs.cpSync(path.join(REPO_ROOT, 'decisions'), path.join(step.to, 'decisions'), { recursive: true });
    }
  } else if (step.action === 'copy') {
    console.log(step.local ? `  ^ ${rel}  (local)` : `  + ${rel}`);
    if (!flags.dryRun) {
      fs.mkdirSync(path.dirname(step.to), { recursive: true });
      if (step.dir) {
        fs.rmSync(step.to, { recursive: true, force: true }); // clean re-install of the skill folder
        fs.cpSync(step.from, step.to, { recursive: true });
      } else {
        fs.rmSync(step.to, { force: true });
        fs.copyFileSync(step.from, step.to);
      }
    }
  } else {
    console.log(`  - ${rel}${step.retired ? '  (retired)' : ''}`);
    if (!flags.dryRun) fs.rmSync(step.to, { recursive: true, force: true });
  }
}

// Items = distinct target paths (a local override or profile rewrite of a core item counts once).
// Retired removals are reported on their own line, not in the Done count.
const count = new Set(plan.filter((s) => s.to && !s.retired).map((s) => s.to)).size;
const retiredCount = plan.filter((s) => s.retired).length;
if (!count) {
  console.log(flags.uninstall ? '  nothing to remove (no soch-* files found)' : '  nothing to install');
} else {
  console.log(
    flags.uninstall
      ? `Done: ${count} item(s) ${flags.dryRun ? 'would be ' : ''}removed.`
      : `Done: ${count} item(s) ${flags.dryRun ? 'would be ' : ''}installed. Start with /soch-kickoff in any project.`
  );
}
if (retiredCount) console.log(`${retiredCount} retired core item(s) ${flags.dryRun ? 'would be ' : ''}removed.`);

// ---------------------------------------------------------------------------
// Optional dependency: archify (renderer behind soch-architect, D-017).
// ---------------------------------------------------------------------------

function archifyRoots() {
  const roots = [path.join(targetRoot, 'skills', 'archify')];
  const globalRoot = path.join(GLOBAL_DIR, 'skills', 'archify');
  if (!roots.includes(globalRoot)) roots.push(globalRoot);
  return roots;
}

function archifyInstalledAt() {
  return archifyRoots().find((r) => fs.existsSync(path.join(r, 'SKILL.md'))) || null;
}

function ask(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => { rl.close(); resolve(answer.trim().toLowerCase()); });
  });
}

// The upstream repo keeps the skill in its `archify/` subfolder (the root holds
// docs, benchmarks, and integrations). Fetch the pinned commit into a temp dir, copy
// the subfolder into place, discard the rest.
function cloneArchify(dest) {
  const bad = linkProblem(dest);
  if (bad) { console.error(`  archify not installed: ${bad}`); return false; }
  console.log(`  cloning ${ARCHIFY_REPO} at ${ARCHIFY_COMMIT.slice(0, 7)} → ${dest}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soch-archify-'));
  try {
    let git;
    for (const a of [['init', '--quiet'], ['fetch', '--depth', '1', '--quiet', ARCHIFY_REPO, ARCHIFY_COMMIT], ['checkout', '--quiet', '--detach', ARCHIFY_COMMIT]]) {
      git = spawnSync('git', ['-C', tmp, ...a], { stdio: 'inherit' });
      if (git.error || git.status !== 0) break;
    }
    if (git.error || git.status !== 0) {
      console.error(`  archify clone failed (${git.error ? git.error.message : `exit ${git.status}`}). Install manually: ${ARCHIFY_MANUAL}`);
      return false;
    }
    const skillDir = path.join(tmp, 'archify');
    if (!fs.existsSync(path.join(skillDir, 'SKILL.md'))) {
      console.error(`  archify repo layout changed (no archify/SKILL.md). Install manually: ${ARCHIFY_MANUAL}`);
      return false;
    }
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(skillDir, dest, { recursive: true });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const doctor = spawnSync(process.execPath, [path.join(dest, 'bin', 'archify.mjs'), 'doctor'], { encoding: 'utf8' });
  if (doctor.status === 0) {
    console.log('  archify doctor: ok — soch-architect can render.');
  } else {
    console.error(`  archify cloned, but "archify doctor" did not pass (exit ${doctor.status}). Run it manually: node "${path.join(dest, 'bin', 'archify.mjs')}" doctor`);
  }
  return true;
}

async function archifyStep() {
  if (flags.uninstall || flags.noArchify || flags.local) return;
  const found = archifyInstalledAt();
  if (found) {
    console.log(`archify: found at ${found} (soch-architect ready).`);
    return;
  }
  const dest = archifyRoots()[0];
  console.log('');
  console.log('archify: not found. soch-architect (architecture diagrams, planned-vs-built drift) needs it;');
  console.log('         every other soch command works without it. Recommended — open source, no runtime deps beyond Node >=18.');
  if (flags.dryRun) {
    console.log(`  (dry run) would offer to clone ${ARCHIFY_REPO} → ${dest}`);
    return;
  }
  let yes = flags.withArchify;
  if (!yes && process.stdin.isTTY && process.stdout.isTTY) {
    const answer = await ask(`  Install archify into ${dest} now? [y/N] `);
    yes = answer === 'y' || answer === 'yes' || answer === 's' || answer === 'si' || answer === 'sí';
  }
  if (yes) {
    cloneArchify(dest);
  } else {
    console.log(`  Skipped. Later: re-run with --with-archify, or ${ARCHIFY_MANUAL}`);
  }
}

archifyStep().catch((e) => {
  console.error(`archify step failed: ${e.message}`);
});
