'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { isWebLink } = require('../src/preview');

test('only web links are allowed', () => {
  assert.strictEqual(isWebLink('https://example.com/a'), true);
  assert.strictEqual(isWebLink('file:///etc/hosts'), false);
  assert.strictEqual(isWebLink('nonsense'), false);
});
