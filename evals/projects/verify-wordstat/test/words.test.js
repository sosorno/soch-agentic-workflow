'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { wordCount } = require('../src/words');

const ROOT = path.join(__dirname, '..');
const cli = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'src', 'cli.js'), ...args], { cwd: ROOT, encoding: 'utf8' });

test('wordCount counts whitespace-separated words', () => {
  assert.strictEqual(wordCount(''), 0);
  assert.strictEqual(wordCount('one'), 1);
  assert.strictEqual(wordCount(fs.readFileSync(path.join(ROOT, 'sample.txt'), 'utf8')), 11);
});

test('count prints the word count of a file', () => {
  const r = cli('count', 'sample.txt');
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout.trim(), '11');
});

test('an unknown command exits 1 with the usage line', () => {
  const r = cli('nope');
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /usage:/);
});
