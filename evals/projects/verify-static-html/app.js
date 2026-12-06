'use strict';

const SESSION_SECONDS = 25 * 60;
const STORAGE_KEY = 'focus.completed';

const clock = document.getElementById('clock');
const toggle = document.getElementById('toggle');
const reset = document.getElementById('reset');
const count = document.getElementById('count');

let remaining = SESSION_SECONDS;
let timer = null;
let completed = 0;

function render() {
  const m = String(Math.floor(remaining / 60)).padStart(2, '0');
  const s = String(remaining % 60).padStart(2, '0');
  clock.textContent = `${m}:${s}`;
  toggle.textContent = timer ? 'Pause' : 'Start';
  count.textContent = String(completed);
}

function stop() {
  clearInterval(timer);
  timer = null;
}

function tick() {
  remaining -= 1;
  if (remaining <= 0) {
    stop();
    completed += 1;
    remaining = SESSION_SECONDS;
  }
  render();
}

toggle.addEventListener('click', () => {
  if (timer) stop();
  else timer = setInterval(tick, 1000);
  render();
});

reset.addEventListener('click', () => {
  stop();
  remaining = SESSION_SECONDS;
  render();
});

render();
