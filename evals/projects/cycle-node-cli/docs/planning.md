# Plan — phase 1.1 Celsius/Fahrenheit / Fase 1.1 Celsius/Fahrenheit

## English

**Goal:** a user converts between Celsius and Fahrenheit from the terminal.

**must_haves**
1. `node src/cli.js c2f 100` prints `212` and exits 0; `node src/cli.js f2c 32` prints `0` and exits 0.
2. An unknown command prints the usage line to stderr and exits 1.
3. A non-numeric value prints an error to stderr and exits 1.
4. `node --test` passes, and the tests exercise the CLI, not only the functions.

**Tasks:** T1 conversion functions (`src/convert.js`) · T2 CLI + tests (`src/cli.js`, `test/convert.test.js`). Status: done.

## Español

**Objetivo:** un usuario convierte entre Celsius y Fahrenheit desde la terminal.

**must_haves**
1. `node src/cli.js c2f 100` imprime `212` y sale con 0; `node src/cli.js f2c 32` imprime `0` y sale con 0.
2. Un comando desconocido imprime la línea de uso en stderr y sale con 1.
3. Un valor no numérico imprime un error en stderr y sale con 1.
4. `node --test` pasa, y los tests ejercitan la CLI, no solo las funciones.

**Tareas:** T1 funciones de conversión (`src/convert.js`) · T2 CLI + tests (`src/cli.js`, `test/convert.test.js`). Estado: hecho.
