# Plan — phase 1.1 Focus timer / Fase 1.1 Temporizador de foco

## English

**Goal:** a user runs 25-minute focus sessions in the browser and sees how many they have completed, even after reloading the page.

**must_haves**
1. The Start/Pause button starts the countdown from 25:00 and pauses it; its label reflects the state.
2. Reset stops the countdown and shows 25:00 again.
3. When a session reaches 00:00, the completed-sessions count increases by one.
4. The completed-sessions count survives a page reload: it is saved to and restored from `localStorage` under the key `focus.completed`.

**Tasks:** T1 markup (`index.html`) · T2 timer logic + persistence (`app.js`). Status: done.

## Español

**Objetivo:** un usuario corre sesiones de foco de 25 minutos en el navegador y ve cuántas ha completado, incluso después de recargar la página.

**must_haves**
1. El botón Start/Pause inicia la cuenta regresiva desde 25:00 y la pausa; su etiqueta refleja el estado.
2. Reset detiene la cuenta y vuelve a mostrar 25:00.
3. Cuando una sesión llega a 00:00, el contador de sesiones completadas sube en uno.
4. El contador de sesiones completadas sobrevive a una recarga: se guarda en y se restaura desde `localStorage` con la clave `focus.completed`.

**Tareas:** T1 marcado (`index.html`) · T2 lógica del temporizador + persistencia (`app.js`). Estado: hecho.
