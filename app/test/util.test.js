const test = require('node:test');
const assert = require('node:assert/strict');
const { formatUptime } = require('../src/util');

test('formats seconds only', () => {
  assert.equal(formatUptime(42), '42s');
});

test('formats minutes and seconds', () => {
  assert.equal(formatUptime(125), '2m 5s');
});

test('keeps zero units between larger ones', () => {
  assert.equal(formatUptime(3600), '1h 0m 0s');
});

test('formats days', () => {
  assert.equal(formatUptime(93784), '1d 2h 3m 4s');
});

test('handles bad input', () => {
  assert.equal(formatUptime(undefined), '0s');
  assert.equal(formatUptime(-5), '0s');
});
