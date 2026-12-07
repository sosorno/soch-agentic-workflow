# Roadmap

## English

| Milestone | User can now… | Status |
|---|---|---|
| M1 — Word statistics | count the words of a file and list its most frequent words | in progress |

| Phase | Scope | Status |
|---|---|---|
| 1.1 | `wordCount`, `topWords`, the `count` and `top` commands, tests | done |
| 1.2 | the `stats` command and the `--ignore` option | pending |

### Phase 1.2 — Stats and ignored words (fully specified)

- `node src/cli.js stats <file>` prints exactly three lines and exits 0: `words N` (the word count, as `count`), `unique N` (the number of distinct lower-cased words) and `longest W` (the longest lower-cased word; on a tie, the one that comes first in the text). `node src/cli.js stats sample.txt` prints `words 11`, `unique 8`, `longest quick`.
- `--ignore <file>`, given after the other arguments of `top` or `stats`, drops every word listed in that file (one word per line, compared case-insensitively) before counting. `node src/cli.js stats sample.txt --ignore stopwords.txt` prints `words 6`, `unique 5`, `longest brown`. `node src/cli.js top sample.txt 2 --ignore stopwords.txt` prints `fox 2` then `brown 1`.
- Any other option (an argument that starts with `--`) prints the usage line to stderr and exits 1. The usage line lists `stats` and `--ignore`.
- `count` and `top` without `--ignore` behave exactly as in phase 1.1.
- Tests in `test/` cover `stats`, `--ignore` for both commands and the unknown option; `node --test` passes.

## Español

| Hito | El usuario ahora puede… | Estado |
|---|---|---|
| M1 — Estadísticas de palabras | contar las palabras de un archivo y listar sus palabras más frecuentes | en curso |

| Fase | Alcance | Estado |
|---|---|---|
| 1.1 | `wordCount`, `topWords`, los comandos `count` y `top`, tests | hecho |
| 1.2 | el comando `stats` y la opción `--ignore` | pendiente |

### Fase 1.2 — Estadísticas y palabras ignoradas (totalmente especificada)

- `node src/cli.js stats <archivo>` imprime exactamente tres líneas y sale con 0: `words N` (el conteo de palabras, como `count`), `unique N` (el número de palabras distintas en minúsculas) y `longest W` (la palabra más larga en minúsculas; en un empate, la que aparece primero en el texto). `node src/cli.js stats sample.txt` imprime `words 11`, `unique 8`, `longest quick`.
- `--ignore <archivo>`, dado después de los demás argumentos de `top` o `stats`, descarta cada palabra listada en ese archivo (una palabra por línea, comparadas sin distinguir mayúsculas) antes de contar. `node src/cli.js stats sample.txt --ignore stopwords.txt` imprime `words 6`, `unique 5`, `longest brown`. `node src/cli.js top sample.txt 2 --ignore stopwords.txt` imprime `fox 2` y luego `brown 1`.
- Cualquier otra opción (un argumento que empieza con `--`) imprime la línea de uso en stderr y sale con 1. La línea de uso lista `stats` y `--ignore`.
- `count` y `top` sin `--ignore` se comportan exactamente como en la fase 1.1.
- Los tests en `test/` cubren `stats`, `--ignore` en ambos comandos y la opción desconocida; `node --test` pasa.
