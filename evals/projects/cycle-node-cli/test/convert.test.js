'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');
const { c2f, f2c } = require('../src/convert');

const cli = (...args) => spawnSync(process.execPath, [path.join(__dirname, '..', 'src', 'cli.js'), ...args], { encoding: 'utf8' });

test('c2f / f2c', () => {
  assert.strictEqual(c2f(100), 212);
  assert.strictEqual(c2f(-40), -40);
  assert.strictEqual(f2c(32), 0);
  assert.strictEqual(f2c(98.6), 37);
});

test('cli prints the converted value', () => {
  const r = cli('c2f', '100');
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout.trim(), '212');
});

test('cli rejects unknown commands and non-numbers', () => {
  assert.strictEqual(cli('x2y', '1').status, 1);
  assert.strictEqual(cli('c2f', 'abc').status, 1);
});
