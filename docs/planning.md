# Active Plan / Plan Activo

## English

**Goal:** Ship soch-agentic-workflow v0.1.0 — a minimal, bilingual, installable agentic workflow system for Claude Code.

**Scope (v0.1.0):**
- 7 core agents with declared model tiers and minimal tools
- 4 skills: soch-kickoff, soch-cycle, soch-forge, soch-retro
- Dual distribution: npx installer + Claude Code plugin
- Bilingual docs and trigger descriptions throughout

**Out of scope (v0.1.0):** UI suite, AI-eval suite, debug suite (skill-forge generates these on demand); community update/approval flows (milestone M2).

**Done criteria:**
1. `node bin/install.js --dry-run` and a real install into a scratch project succeed with correct file placement.
2. `/soch-kickoff` scaffolds a project's `docs/` from templates.
3. Every skill/agent description carries EN + ES trigger phrases (verified by script or inspection).
4. Repo pushed to GitHub as `sosorno/soch-agentic-workflow`, tagged v0.1.0.

## Español

**Objetivo:** Publicar soch-agentic-workflow v0.1.0 — un sistema agéntico mínimo, bilingüe e instalable para Claude Code.

**Alcance (v0.1.0):** 7 agentes centrales con nivel de modelo declarado, 4 skills (kickoff, cycle, forge, retro), distribución dual (npx + plugin), docs y descripciones bilingües.

**Fuera de alcance (v0.1.0):** suites de UI, evaluación de IA y debug (soch-forge las genera bajo demanda); flujos comunitarios de actualización/aprobación (hito M2).

**Criterios de terminado:** instalación verificada en proyecto de prueba; `/soch-kickoff` genera `docs/` desde plantillas; descripciones EN+ES verificadas; repo en GitHub etiquetado v0.1.0.
