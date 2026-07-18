# Learnings / Aprendizajes

Captured by soch-retro at session close. Format: **pattern → rule → affected skill/agent**. Entries stay in the language they were written in. / Capturados por soch-retro al cerrar sesión. Formato: **patrón → regla → skill/agente afectado**. Las entradas quedan en su idioma original.

---

- 2026-07-16 — **Pattern:** GSD's 33 fixed agents mostly re-encode what Fable 5 does natively; only verification protocols, deviation rules, and output contracts carried real value. **Rule:** when adding an agent, first ask "does the model or the harness already do this?" **Affected:** soch-forge (bakes this question into its generation checklist).
- 2026-07-18 — **Pattern:** scripts/verify.js reported PASS while silently unable to parse BOM-prefixed files; only a deliberately-planted bad file exposed it (and the fix). **Rule:** a verifier isn't verified until a negative test proves it can fail — plant a known-bad input before trusting a PASS. **Affected:** soch-code-verifier and any future check script forged by soch-forge.
- 2026-07-18 — **Pattern:** README shipped an install command (`npx soch-agentic-workflow`) that could never work — the package was never npm-published; nobody executed the instruction before shipping it. **Rule:** every user-facing instruction must be executed once before it ships, exactly as written. **Affected:** soch-kickoff/soch-forge (generated docs), soch-code-verifier (level 4 applies to docs too: the instruction must actually run).
