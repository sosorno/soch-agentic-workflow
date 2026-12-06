# Roadmap

<!-- Status values / Valores de estado: pending | in progress | done -->

## English

| Milestone | User can now… | Status |
|---|---|---|
| M1 — Core conversions | convert C/F/K from the terminal | in progress |

**M1 phases**

| Phase | Delivers | Status |
|---|---|---|
| 1.1 — Celsius/Fahrenheit | `c2f`, `f2c` commands + errors | done |
| 1.2 — Kelvin | `c2k`, `k2c` commands + physical-limit errors | pending |

### Phase 1.2 — Kelvin (fully specified)

- `tempconv c2k <celsius>` prints the Kelvin value; `tempconv k2c <kelvin>` prints the Celsius value. Same output format as `c2f` (rounded to 2 decimals via `round2`, no trailing zeros): `c2k 0` → `273.15`, `k2c 300` → `26.85`, `k2c 0` → `-273.15`.
- Below absolute zero is an error: `k2c` with a negative Kelvin input, or `c2k` with a Celsius input below `-273.15`, prints a message to stderr and exits with code **2** (not 1 — 1 stays for usage/number errors).
- The usage line lists all four commands.
- Tests in `test/` cover both new commands, including the exit-2 cases; `node --test` passes.

## Español

| Hito | El usuario ahora puede… | Estado |
|---|---|---|
| M1 — Conversiones base | convertir C/F/K desde la terminal | en curso |

**Fases de M1**

| Fase | Entrega | Estado |
|---|---|---|
| 1.1 — Celsius/Fahrenheit | comandos `c2f`, `f2c` + errores | hecho |
| 1.2 — Kelvin | comandos `c2k`, `k2c` + errores de límite físico | pendiente |

### Fase 1.2 — Kelvin (totalmente especificada)

- `tempconv c2k <celsius>` imprime el valor en Kelvin; `tempconv k2c <kelvin>` imprime el valor en Celsius. Mismo formato que `c2f` (redondeo a 2 decimales con `round2`, sin ceros finales): `c2k 0` → `273.15`, `k2c 300` → `26.85`, `k2c 0` → `-273.15`.
- Bajo el cero absoluto es error: `k2c` con Kelvin negativo, o `c2k` con Celsius menor que `-273.15`, imprime un mensaje en stderr y sale con código **2** (no 1 — 1 queda para errores de uso/número).
- La línea de uso lista los cuatro comandos.
- Los tests en `test/` cubren ambos comandos nuevos, incluidos los casos de salida 2; `node --test` pasa.
