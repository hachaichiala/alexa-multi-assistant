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

test('resolves seasonal daylight-saving offsets for New York', () => {
  const winter = localDateTimeToEpoch('2027-01-15', '05:10', 'America/New_York');
  const summer = localDateTimeToEpoch('2027-07-15', '05:10', 'America/New_York');
  assert.equal(new Date(winter).toISOString(), '2027-01-15T10:10:00.000Z');
  assert.equal(new Date(summer).toISOString(), '2027-07-15T09:10:00.000Z');
});

test('resolves a southern-hemisphere daylight-saving timezone', () => {
  const epoch = localDateTimeToEpoch('2027-02-08', '05:10', 'Australia/Sydney');
  assert.equal(new Date(epoch).toISOString(), '2027-02-07T18:10:00.000Z');
});

test('rejects a local time inside a daylight-saving spring-forward gap', () => {
  assert.throws(() =>
    localDateTimeToEpoch('2027-03-14', '02:30', 'America/New_York'),
    /Unable to resolve local time/
  );
});
