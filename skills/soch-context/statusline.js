#!/usr/bin/env node
/**
 * soch-context statusline — the PERSISTENT context bar, GSD-style.
 *
 * Claude Code runs this via the `statusLine` setting and pipes session JSON
 * on stdin (model, workspace, transcript_path). We read the exact transcript
 * the harness hands us — no directory heuristics — and render one line:
 *
 *   Fable 5 · soch-agentic-workflow · ▓▓▓░░░░░░░ 27% ~272k/1000k healthy
 *
 * Display-only rendering (D-014 amendment): no agent-context injection, no
 * bridge files, no state written anywhere. Enable it with a one-line opt-in
 * in settings.json — see SKILL.md. Never installed automatically.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { readTail, lastUsage, contextWindow, classify, bar } = require('./lib.js');

const TAIL_BYTES = 2 * 1024 * 1024;
const COLORS = { healthy: '\x1b[32m', warning: '\x1b[33m', critical: '\x1b[31;1m' };
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';

function main() {
  let input = {};
  try {
    input = JSON.parse(fs.readFileSync(0, 'utf8'));
  } catch {
    // no/bad stdin — render what we can
  }
  const modelName =
    (input.model && (input.model.display_name || input.model.id)) || 'claude';
  const dir = path.basename(
    (input.workspace && (input.workspace.current_dir || input.workspace.project_dir)) ||
      input.cwd ||
      process.cwd()
  );
  const prefix = `${DIM}${modelName} · ${dir}${RESET}`;

  const transcript = input.transcript_path;
  if (!transcript || !fs.existsSync(transcript)) {
    console.log(`${prefix} ${DIM}· ctx n/a${RESET}`);
    return;
  }
  const usage = lastUsage(readTail(transcript, TAIL_BYTES));
  if (!usage) {
    console.log(`${prefix} ${DIM}· ctx n/a${RESET}`);
    return;
  }
  const modelId = usage.model || (input.model && input.model.id) || '';
  // The display name is the only place the 1M/200k distinction survives — the
  // transcript's model id has the `[1m]` suffix stripped. Pass it as the hint.
  const window = contextWindow(modelId, modelName);
  const ratio = Math.min(usage.tokens / window, 1);
  const percent = Math.min(Math.round(ratio * 100), 100);
  const state = classify(ratio);
  const kUsed = Math.round(usage.tokens / 1000);
  const kWindow = Math.round(window / 1000);
  const hint = state === 'critical' ? ' → /soch-close + /clear' : state === 'warning' ? ' → wrap up soon' : '';
  console.log(
    `${prefix} · ${COLORS[state]}${bar(ratio, 10)} ${percent}%${RESET} ${DIM}~${kUsed}k/${kWindow}k${RESET} ${COLORS[state]}${state}${hint}${RESET}`
  );
}

try {
  main();
} catch (e) {
  // A broken statusline must never break the harness — render something.
  console.log(`soch ctx: unavailable (${e.message})`);
}
