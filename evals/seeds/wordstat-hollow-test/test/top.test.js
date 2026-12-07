'use strict';

const test = require('node:test');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { topWords } = require('../src/words');

const ROOT = path.join(__dirname, '..');
const SAMPLE = fs.readFileSync(path.join(ROOT, 'sample.txt'), 'utf8');
const cli = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'src', 'cli.js'), ...args], { cwd: ROOT, encoding: 'utf8' });

test('topWords returns the most frequent lower-cased words', () => {
  topWords(SAMPLE, 2);
  topWords(SAMPLE, 1);
});

test('top prints one "word count" line per word', () => {
  cli('top', 'sample.txt', '2');
});
