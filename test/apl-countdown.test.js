'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { localDateTimeToEpoch } = require('../src/apl-countdown');

test('converts Gabes local time to the matching UTC instant', () => {
  const epoch = localDateTimeToEpoch('2027-02-08', '05:10', 'Africa/Tunis');
  assert.equal(new Date(epoch).toISOString(), '2027-02-08T04:10:00.000Z');
});

test('converts UTC local time without applying an offset', () => {
  const epoch = localDateTimeToEpoch('2027-02-08', '05:10', 'UTC');
  assert.equal(new Date(epoch).toISOString(), '2027-02-08T05:10:00.000Z');
});

test('rejects malformed dates and times', () => {
  assert.throws(() => localDateTimeToEpoch('2027/02/08', '05:10', 'Africa/Tunis'), RangeError);
  assert.throws(() => localDateTimeToEpoch('2027-02-08', '25:10', 'Africa/Tunis'), RangeError);
});

test('rejects unknown time zones', () => {
  assert.throws(() => localDateTimeToEpoch('2027-02-08', '05:10', 'Mars/Phobos'));
});
