'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');
const { c2k, k2c } = require('../src/convert');

const cli = (...args) => spawnSync(process.execPath, [path.join(__dirname, '..', 'src', 'cli.js'), ...args], { encoding: 'utf8' });

test('c2k / k2c', () => {
  assert.strictEqual(c2k(0), 273.15);
  assert.strictEqual(k2c(300), 26.85);
  assert.strictEqual(k2c(0), -273.15);
});

test('below absolute zero exits 2', () => {
  assert.strictEqual(cli('k2c', '-1').status, 2);
  assert.strictEqual(cli('c2k', '-300').status, 2);
});
