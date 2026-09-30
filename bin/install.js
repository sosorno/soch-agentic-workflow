#!/usr/bin/env node
/**
 * soch-agentic-workflow installer.
 * Copies agents/ and skills/ into the Claude Code config directory using the
 * `soch-` namespace. Only soch-* files are ever created or removed — nothing
 * else in the target is touched.
 *
 * Usage:
 *   npx soch-agentic-workflow            install globally (~/.claude)
 *   npx soch-agentic-workflow --project  install into ./.claude of the cwd
 *   npx soch-agentic-workflow --uninstall [--project]
 *   npx soch-agentic-workflow --dry-run  show what would happen
 *   npx soch-agentic-workflow --with-archify   also clone the archify skill (soch-architect's renderer) without asking
 *   npx soch-agentic-workflow --no-archify     skip the archify check/prompt entirely
 *
 * Optional dependency (D-017): soch-architect draws through the external
 * `archify` skill (github.com/tt-a1i/archify, MIT). After an install or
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
const ARCHIFY_MANUAL = 'npx skills add tt-a1i/archify -g   (the skill is the repo\'s archify/ subfolder → ~/.claude/skills/archify)';

const args = process.argv.slice(2);
const flags = {
  project: args.includes('--project'),
  uninstall: args.includes('--uninstall'),
  dryRun: args.includes('--dry-run'),
  withArchify: args.includes('--with-archify'),
  noArchify: args.includes('--no-archify'),
  help: args.includes('--help') || args.includes('-h'),
};

if (flags.help) {
  console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^\/\*\*?/, ''));
  process.exit(0);
}

const unknown = args.filter((a) => !['--project', '--uninstall', '--dry-run', '--with-archify', '--no-archify', '--help', '-h'].includes(a));
if (unknown.length) {
  console.error(`Unknown option(s): ${unknown.join(' ')} — try --help`);
  process.exit(1);
}

const targetRoot = flags.project
  ? path.join(process.cwd(), '.claude')
  : process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

const plan = []; // { action: 'copy'|'remove', from?, to }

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

if (flags.uninstall) {
  planUninstall();
} else {
  planAgents();
  planSkills();
  planDecide();
}

const verb = flags.uninstall ? 'remove' : 'install';
console.log(`soch-agentic-workflow: ${verb} → ${targetRoot}${flags.dryRun ? '  (dry run)' : ''}`);

let copied = 0;
let removed = 0;
for (const step of plan) {
  const rel = path.relative(targetRoot, step.to);
  if (step.action === 'decide') {
    console.log(`  + ${rel}`);
    if (!flags.dryRun) {
      fs.rmSync(step.to, { recursive: true, force: true }); // clean re-install
      fs.mkdirSync(path.join(step.to, 'scripts'), { recursive: true });
      fs.copyFileSync(path.join(REPO_ROOT, 'scripts', 'decide.js'), path.join(step.to, 'scripts', 'decide.js'));
      fs.cpSync(path.join(REPO_ROOT, 'decisions'), path.join(step.to, 'decisions'), { recursive: true });
    }
    copied++;
  } else if (step.action === 'copy') {
    console.log(`  + ${rel}`);
    if (!flags.dryRun) {
      fs.mkdirSync(path.dirname(step.to), { recursive: true });
      if (step.dir) {
        fs.rmSync(step.to, { recursive: true, force: true }); // clean re-install of the skill folder
        fs.cpSync(step.from, step.to, { recursive: true });
      } else {
        fs.copyFileSync(step.from, step.to);
      }
    }
    copied++;
  } else {
    console.log(`  - ${rel}`);
    if (!flags.dryRun) fs.rmSync(step.to, { recursive: true, force: true });
    removed++;
  }
}

if (!plan.length) {
  console.log(flags.uninstall ? '  nothing to remove (no soch-* files found)' : '  nothing to install');
} else {
  console.log(
    flags.uninstall
      ? `Done: ${removed} item(s) ${flags.dryRun ? 'would be ' : ''}removed.`
      : `Done: ${copied} item(s) ${flags.dryRun ? 'would be ' : ''}installed. Start with /soch-kickoff in any project.`
  );
}

// ---------------------------------------------------------------------------
// Optional dependency: archify (renderer behind soch-architect, D-017).
// ---------------------------------------------------------------------------

function archifyRoots() {
  const roots = [path.join(targetRoot, 'skills', 'archify')];
  const globalRoot = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'skills', 'archify');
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
// docs, benchmarks, and integrations). Clone shallowly to a temp dir, copy the
// subfolder into place, discard the rest — equivalent to `npx skills add tt-a1i/archify -g`.
function cloneArchify(dest) {
  console.log(`  cloning ${ARCHIFY_REPO} → ${dest}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soch-archify-'));
  try {
    const git = spawnSync('git', ['clone', '--depth', '1', '--quiet', ARCHIFY_REPO, tmp], { stdio: 'inherit' });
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
  if (flags.uninstall || flags.noArchify) return;
  const found = archifyInstalledAt();
  if (found) {
    console.log(`archify: found at ${found} (soch-architect ready).`);
    return;
  }
  const dest = archifyRoots()[0];
  console.log('');
  console.log('archify: not found. soch-architect (architecture diagrams, planned-vs-built drift) needs it;');
  console.log('         every other soch command works without it. Recommended — MIT, no runtime deps beyond Node >=18.');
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
