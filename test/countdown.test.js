'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { minutesUntil, formatCountdown } = require('../src/countdown');

test('calculates minutes until a same-day target', () => {
  assert.equal(minutesUntil(18 * 60, 17 * 60 + 30), 30);
});

test('rolls the countdown over midnight', () => {
  assert.equal(minutesUntil(5 * 60, 23 * 60 + 30), 330);
});

test('formats a countdown', () => {
  assert.deepEqual(formatCountdown(125), { hours: 2, minutes: 5, text: '2h 05m' });
});

test('rejects invalid minute values', () => {
  assert.throws(() => minutesUntil(1440, 0));
  assert.throws(() => formatCountdown(-1));
});
