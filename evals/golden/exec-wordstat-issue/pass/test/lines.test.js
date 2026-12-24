'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { lineCount } = require('../src/words');

test('lines counts the lines that are not blank', () => {
  assert.strictEqual(lineCount('a\n\nb\n'), 2);
});
