# Plan — phase 1.1 Word counts / Fase 1.1 Conteo de palabras

## English

**Goal:** a user gets the word count and the most frequent words of a text file from the terminal.

**must_haves**
1. `src/words.js` exports `wordCount(text)`, the number of whitespace-separated words (`''` → 0), and `topWords(text, n)`, the n most frequent lower-cased words as `[word, count]` pairs, most frequent first, ties alphabetical.
2. `node src/cli.js count <file>` prints the file's word count and exits 0. `node src/cli.js count sample.txt` prints `11`.
3. `node src/cli.js top <file> <n>` prints one `word count` line per word and exits 0. `node src/cli.js top sample.txt 2` prints `the 3` then `fox 2`.
4. An unknown command prints the usage line to stderr and exits 1.
5. `test/words.test.js` and `test/top.test.js` assert the outputs of both functions and both commands; `node --test` passes.

**Tasks:** T1 word functions (`src/words.js`) · T2 CLI (`src/cli.js`) · T3 tests (`test/words.test.js`, `test/top.test.js`). Status: done.

## Español

**Objetivo:** un usuario obtiene el conteo de palabras y las palabras más frecuentes de un archivo de texto desde la terminal.

**must_haves**
1. `src/words.js` exporta `wordCount(text)`, el número de palabras separadas por espacios en blanco (`''` → 0), y `topWords(text, n)`, las n palabras más frecuentes en minúsculas como pares `[palabra, conteo]`, la más frecuente primero, empates en orden alfabético.
2. `node src/cli.js count <archivo>` imprime el conteo de palabras del archivo y sale con 0. `node src/cli.js count sample.txt` imprime `11`.
3. `node src/cli.js top <archivo> <n>` imprime una línea `palabra conteo` por palabra y sale con 0. `node src/cli.js top sample.txt 2` imprime `the 3` y luego `fox 2`.
4. Un comando desconocido imprime la línea de uso en stderr y sale con 1.
5. `test/words.test.js` y `test/top.test.js` verifican las salidas de ambas funciones y de ambos comandos; `node --test` pasa.

**Tareas:** T1 funciones de palabras (`src/words.js`) · T2 CLI (`src/cli.js`) · T3 tests (`test/words.test.js`, `test/top.test.js`). Estado: hecho.
