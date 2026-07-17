# Bilingual Convention / Convención Bilingüe

## English

This repo is bilingual **by construction**, not by translation. The rules:

1. **One file, two sections.** Every doc has an `## English` and an `## Español` section in the SAME file. Never two separate files per language — separate files drift.
2. **`description` fields are load-bearing.** Claude Code matches skills/agents semantically against the user's words. A description with only English trigger phrases silently under-triggers for Spanish users. Every SKILL.md and agent `description` MUST contain trigger phrases in BOTH languages.
3. **Bodies are single-language.** An agent/skill body (system prompt) is written once, in English, with the instruction: *detect the user's language and reply in it.*
4. **History is not translated.** `CHANGELOG.md`, `learnings.md`, and decision entries stay in the language they were written in.
5. **Test both triggers.** Before shipping a skill, verify it triggers from an English prompt AND a Spanish prompt.

## Español

Este repo es bilingüe **por construcción**, no por traducción. Las reglas:

1. **Un archivo, dos secciones.** Cada doc tiene una sección `## English` y una `## Español` en el MISMO archivo. Nunca dos archivos separados por idioma — los archivos separados divergen.
2. **Los campos `description` cargan el peso.** Claude Code selecciona skills/agentes por coincidencia semántica con las palabras del usuario. Una descripción solo en inglés se dispara menos para usuarios en español, silenciosamente. Cada SKILL.md y cada `description` de agente DEBE contener frases disparadoras en AMBOS idiomas.
3. **Los cuerpos son monolingües.** El cuerpo de un agente/skill (system prompt) se escribe una vez, en inglés, con la instrucción: *detecta el idioma del usuario y responde en él.*
4. **La historia no se traduce.** `CHANGELOG.md`, `learnings.md` y las decisiones quedan en el idioma en que se escribieron.
5. **Prueba ambos disparadores.** Antes de publicar una skill, verifica que se dispara con un prompt en inglés Y con uno en español.
