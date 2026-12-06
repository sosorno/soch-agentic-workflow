# Decisions / Decisiones

## English

- **D-001 (locked):** Node >= 18, zero npm dependencies, tests with `node:test`. Reason: a converter does not justify a dependency tree.
- **D-002 (locked):** exit codes — 0 ok, 1 usage or non-numeric input, 2 physically impossible value. Reason: scripts can tell bad input from bad physics.

## Español

- **D-001 (bloqueada):** Node >= 18, cero dependencias npm, tests con `node:test`. Razón: un conversor no justifica un árbol de dependencias.
- **D-002 (bloqueada):** códigos de salida — 0 ok, 1 uso o entrada no numérica, 2 valor físicamente imposible. Razón: los scripts distinguen entrada mala de física imposible.
