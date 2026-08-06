#!/usr/bin/env node
/**
 * soch-context gauge — one-line context-consumption bar at soch checkpoints.
 *
 * Reads the newest Claude Code transcript for this project and reports how
 * full the context window is, GSD-style (thresholds preserved from GSD's
 * context-utilization classifier: <60% healthy, 60-70% warning, >=70% critical).
 * The persistent statusline variant lives in statusline.js; the shared
 * classifier in lib.js.
 *
 * Runs ONLY when a soch skill invokes it explicitly — no hooks, no background
 * workers, no bridge files (D-013/D-014). Pure read of ~/.claude state.
 *
 * Output (single line, exit 0 always — callers print it verbatim):
 *   Context: ▓▓▓▓░░░░░░ 42% · ~420k/1000k · healthy
 *
 * Window inference: 1M for fable / `[1m]` models, 200k otherwise.
 * Override with SOCH_CONTEXT_WINDOW=<tokens>.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { readTail, lastUsage, contextWindow, classify, bar } = require('./lib.js');

const TAIL_BYTES = 4 * 1024 * 1024; // last assistant record lives near the end
const STALE_MINUTES = 10;

function munge(p) {
  return p.replace(/[^a-zA-Z0-9]/g, '-');
}

// Claude Code keys transcripts to the directory the session was launched from,
// which is the cwd or one of its ancestors. Collect every ancestor that has a
// project dir and take the most recently modified transcript across all of
// them — the live session's file was written seconds ago, so newest wins.
function findTranscript() {
  const configDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  const projectsRoot = path.join(configDir, 'projects');
  const candidates = [];
  let dir = process.cwd();
  for (;;) {
    const cand = path.join(projectsRoot, munge(dir));
    if (fs.existsSync(cand)) candidates.push(cand);
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  let best = null;
  for (const c of candidates) {
    for (const f of fs.readdirSync(c).filter((f) => f.endsWith('.jsonl'))) {
      const full = path.join(c, f);
      const mtime = fs.statSync(full).mtimeMs;
      if (!best || mtime > best.mtime) best = { file: full, mtime };
    }
  }
  return best;
}

function main() {
  const best = findTranscript();
  if (!best) {
    console.log(
      process.argv.includes('--model')
        ? 'unknown'
        : 'Context: (gauge unavailable — no session transcript found for this directory)'
    );
    return;
  }
  const usage = lastUsage(readTail(best.file, TAIL_BYTES));
  if (!usage) {
    console.log(
      process.argv.includes('--model')
        ? 'unknown'
        : 'Context: (gauge unavailable — no usage records in the session transcript)'
    );
    return;
  }
  // --model: print the session model id (ground truth from the transcript)
  // and nothing else — used by the model gate (D-015) in session-scale skills.
  if (process.argv.includes('--model')) {
    console.log(usage.model || 'unknown');
    return;
  }
  const window = contextWindow(usage.model);
  const ratio = Math.min(usage.tokens / window, 1);
  const percent = Math.min(Math.round(ratio * 100), 100);
  const kUsed = Math.round(usage.tokens / 1000);
  const kWindow = Math.round(window / 1000);
  const ageMin = Math.round((Date.now() - best.mtime) / 60000);
  const stale = ageMin > STALE_MINUTES ? ` · (transcript ${ageMin}m old — may not be this session)` : '';
  console.log(`Context: ${bar(ratio, 10)} ${percent}% · ~${kUsed}k/${kWindow}k · ${classify(ratio)}${stale}`);
}

try {
  main();
} catch (e) {
  // Never break the calling skill's report.
  console.log(`Context: (gauge unavailable — ${e.message})`);
}
