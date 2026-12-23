/**
 * soch-context shared classifier — used by gauge.js (checkpoint bar) and
 * statusline.js (persistent bar). Pure functions, no I/O side effects.
 * Thresholds preserved from GSD's context-utilization classifier:
 * <60% healthy, 60-70% warning, >=70% critical.
 */
'use strict';

const fs = require('fs');

function readTail(file, bytes) {
  const size = fs.statSync(file).size;
  const start = Math.max(0, size - bytes);
  const buf = Buffer.alloc(size - start);
  const fd = fs.openSync(file, 'r');
  try {
    fs.readSync(fd, buf, 0, buf.length, start);
  } finally {
    fs.closeSync(fd);
  }
  return buf.toString('utf8');
}

// Last main-loop assistant record with usage = the session's current context
// footprint (input + cache read + cache creation + output all occupy the
// window on the next turn). Sidechain (subagent) records report the
// subagent's context, not ours — skip them.
function lastUsage(text) {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (!line) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue; // first line of the tail window may be cut mid-record
    }
    if (obj.type !== 'assistant' || obj.isSidechain) continue;
    const usage = obj.message && obj.message.usage;
    if (!usage) continue;
    const tokens =
      (usage.input_tokens || 0) +
      (usage.cache_read_input_tokens || 0) +
      (usage.cache_creation_input_tokens || 0) +
      (usage.output_tokens || 0);
    return { tokens, model: (obj.message && obj.message.model) || '' };
  }
  return null;
}

// `hint` is an optional second source for the same inference — the harness's
// model display name (e.g. "Opus 5 (1M context)"), which statusline.js gets on
// stdin. The transcript's `message.model` drops the `[1m]` suffix (it logs
// `claude-opus-5`, not `claude-opus-5[1m]`), so a 1M session read from the
// transcript alone is indistinguishable from a 200k one. When a caller has the
// display name, pass it: it carries the distinction the model id lost.
function contextWindow(model, hint) {
  const env = parseInt(process.env.SOCH_CONTEXT_WINDOW, 10);
  if (Number.isInteger(env) && env > 0) return env;
  const signal = String(model || '') + ' ' + String(hint || '');
  if (/fable/i.test(signal) || signal.includes('[1m]') || /1M context/i.test(signal)) {
    return 1000000;
  }
  return 200000;
}

// True when contextWindow() fell through to the 200k default: nothing stated
// the window (no SOCH_CONTEXT_WINDOW, no 1M signal). Callers must say so on
// screen — a guessed window printed as fact once read a 1M session as 5x
// fuller than it was (2026-12-09).
function windowAssumed(model, hint) {
  const env = parseInt(process.env.SOCH_CONTEXT_WINDOW, 10);
  if (Number.isInteger(env) && env > 0) return false;
  const signal = String(model || '') + ' ' + String(hint || '');
  return !(/fable/i.test(signal) || signal.includes('[1m]') || /1M context/i.test(signal));
}

// State boundaries use the exact ratio; the displayed percent is rounded
// and may differ by ±1 at a boundary.
function classify(ratio) {
  if (ratio < 0.6) return 'healthy';
  if (ratio < 0.7) return 'warning';
  return 'critical';
}

function bar(ratio, cells) {
  const filled = Math.round(Math.min(ratio, 1) * cells);
  return '▓'.repeat(filled) + '░'.repeat(cells - filled);
}

module.exports = { readTail, lastUsage, contextWindow, windowAssumed, classify, bar };
