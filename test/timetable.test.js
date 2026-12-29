'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidTime, validateDay, createTimetable, getFastingTimes, subtractMinutes
} = require('../src/timetable');

test('accepts valid 24-hour times and rejects invalid values', () => {
  assert.equal(isValidTime('00:00'), true);
  assert.equal(isValidTime('23:59'), true);
  assert.equal(isValidTime('24:00'), false);
  assert.equal(isValidTime('7:05'), false);
});

test('validates a timetable day', () => {
  assert.deepEqual(validateDay({ date: '2026-02-17', fajr: '05:10', maghrib: '18:02' }), {
    date: '2026-02-17', fajr: '05:10', maghrib: '18:02'
  });
});

test('rejects invalid and duplicate timetable dates', () => {
  assert.throws(() => validateDay({ date: '17-02-2026', fajr: '05:10', maghrib: '18:02' }));
  assert.throws(() => createTimetable([
    { date: '2026-02-17', fajr: '05:10', maghrib: '18:02' },
    { date: '2026-02-17', fajr: '05:11', maghrib: '18:03' }
  ]), /unique/);
});

test('sets imsak equal to Fajr and schedules a reminder ten minutes earlier', () => {
  assert.deepEqual(getFastingTimes({
    date: '2026-02-17', fajr: '05:10', maghrib: '18:02'
  }), {
    imsak: '05:10', fajr: '05:10', preFajrReminder: '05:00', iftar: '18:02'
  });
});

test('subtracts reminder minutes across midnight', () => {
  assert.equal(subtractMinutes('05:10', 10), '05:00');
  assert.equal(subtractMinutes('00:05', 10), '23:55');
});


test('preserves validated Hijri day numbers for the Ramadan dashboard', () => {
  assert.deepEqual(validateDay({
    date: '2027-02-08',
    hijri_day: 1,
    fajr: '05:39',
    maghrib: '18:07'
  }), {
    date: '2027-02-08',
    hijri_day: 1,
    fajr: '05:39',
    maghrib: '18:07'
  });
  assert.throws(() => validateDay({
    date: '2027-02-08',
    hijri_day: 31,
    fajr: '05:39',
    maghrib: '18:07'
  }), /hijri_day/);
});
