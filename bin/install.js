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
 *
 * CLAUDE_CONFIG_DIR overrides the global target (also how tests isolate).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const REPO_ROOT = path.resolve(__dirname, '..');
const NAMESPACE = 'soch-';

const args = process.argv.slice(2);
const flags = {
  project: args.includes('--project'),
  uninstall: args.includes('--uninstall'),
  dryRun: args.includes('--dry-run'),
  help: args.includes('--help') || args.includes('-h'),
};

if (flags.help) {
  console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^\/\*\*?/, ''));
  process.exit(0);
}

const unknown = args.filter((a) => !['--project', '--uninstall', '--dry-run', '--help', '-h'].includes(a));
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
}

if (flags.uninstall) {
  planUninstall();
} else {
  planAgents();
  planSkills();
}

const verb = flags.uninstall ? 'remove' : 'install';
console.log(`soch-agentic-workflow: ${verb} → ${targetRoot}${flags.dryRun ? '  (dry run)' : ''}`);

let copied = 0;
let removed = 0;
for (const step of plan) {
  const rel = path.relative(targetRoot, step.to);
  if (step.action === 'copy') {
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
