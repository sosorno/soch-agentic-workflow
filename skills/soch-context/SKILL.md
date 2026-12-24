---
name: soch-context
description: Show a context-consumption gauge for the current session - progress bar, percent used, and whether it's time to /clear or close. Use for "how much context is left", "check context usage", "context health", "should I clear yet". ES - cuánto contexto queda, revisar el consumo de contexto, estado del contexto, ya toca limpiar la sesión.
---

# soch-context

One-line answer to "is it time to clear context or close this session?". Detect the user's language (English or Spanish) and reply in it.

## Run

```
node "$HOME/.claude/skills/soch-context/gauge.js" --hint "<your exact model id>"
```

**The window must be stated, not guessed.** The transcript strips the `[1m]` suffix and the environment often states the bare id (`claude-opus-5-5`), so neither the transcript nor `--hint` reliably tells a 1M session from a 200k one. The reliable source is `SOCH_CONTEXT_WINDOW` in the `env` block of `~/.claude/settings.json` (e.g. `"SOCH_CONTEXT_WINDOW": "1000000"`); it wins over every inference. Still pass `--hint` with your exact model id. When the line ends in `(window assumed …)`, the percent is a guess: say so in one line, and if the statusline shows a different window, the statusline is right.

In a project-level install the script is `.claude/skills/soch-context/gauge.js`; inside the soch repo, `skills/soch-context/gauge.js`. Print the script's output line **verbatim** — it looks like:

```
Context: ▓▓▓▓░░░░░░ 42% · ~420k/1000k · healthy
```

## Recommendation per state (translate to the user's language)

| State | Meaning | Say |
|---|---|---|
| `healthy` (<60%) | Plenty of room | Nothing — the bar alone is the report. |
| `warning` (60–70%) | Approaching the fracture zone | Finish the current phase, then run `/soch-close` and `/clear` — don't start a new complex phase in this session. |
| `critical` (≥70%) | Reasoning quality may degrade | Stop at the next natural point: run `/soch-close` now, then `/clear` or a fresh session. State lives in `docs/state.md`, so nothing is lost. |

## Persistent statusline (opt-in) — the GSD-style always-on bar

`statusline.js` (same folder) renders the bar permanently at the bottom of the terminal, colored by state (green/yellow/red), fed by the exact `transcript_path` Claude Code pipes to statusline commands — no directory heuristics. Enable it with one line in `settings.json` (user-level `~/.claude/settings.json`, or a project's `.claude/settings.json`):

```json
"statusLine": { "type": "command", "command": "node C:/Users/<you>/.claude/skills/soch-context/statusline.js" }
```

(Use an absolute path with forward slashes so cmd/PowerShell/bash all accept it; on macOS/Linux: `node ~/.claude/skills/soch-context/statusline.js`.) The installer NEVER touches settings — enabling the statusline is always a deliberate user action (D-014 amendment). It only draws the bar.

## How it works, and its limits

- Reads the **last usage record of the newest transcript** for this project in `~/.claude/projects/` — a point-in-time estimate, ±a few percent of what `/context` shows. No hooks, no background monitoring (D-013/D-014): the gauge runs only when a soch command runs it.
- Context window is inferred from the model id **plus the `--hint`** (1M for fable, `[1m]`, and `1M context` signals; 200k otherwise).
- A `(transcript Nm old)` suffix means the newest transcript wasn't written recently — the gauge may be reading a different session; treat the number as indicative only.
