'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { stats, ignoreSet } = require('../src/words');

const ROOT = path.join(__dirname, '..');
const SAMPLE = fs.readFileSync(path.join(ROOT, 'sample.txt'), 'utf8');
const cli = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'src', 'cli.js'), ...args], { cwd: ROOT, encoding: 'utf8' });
const lines = (r) => r.stdout.trim().split(/\r?\n/);

test('stats counts words, distinct words and the first longest word', () => {
  assert.deepStrictEqual(stats(SAMPLE), { words: 11, unique: 8, longest: 'quick' });
  assert.deepStrictEqual(stats(SAMPLE, ignoreSet('the\nQuick\nover\n')), { words: 6, unique: 5, longest: 'brown' });
});

test('stats prints three lines', () => {
  const r = cli('stats', 'sample.txt');
  assert.strictEqual(r.status, 0);
  assert.deepStrictEqual(lines(r), ['words 11', 'unique 8', 'longest quick']);
});

test('--ignore drops the listed words for stats and top, case-insensitively', () => {
  const s = cli('stats', 'sample.txt', '--ignore', 'stopwords.txt');
  assert.strictEqual(s.status, 0);
  assert.deepStrictEqual(lines(s), ['words 6', 'unique 5', 'longest brown']);
  const t = cli('top', 'sample.txt', '2', '--ignore', 'stopwords.txt');
  assert.strictEqual(t.status, 0);
  assert.deepStrictEqual(lines(t), ['fox 2', 'brown 1']);
});

test('an unknown option exits 1 with the usage line', () => {
  const r = cli('stats', 'sample.txt', '--bogus');
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /usage:/);
});
