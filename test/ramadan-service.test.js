'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TIME_ZONE, getLocalDate, getLocalMinutes, getDay, getUpcomingPreFajr, getEventCountdown,
  getTimetableAvailability
} = require('../src/ramadan-service');

test('uses the Tunisia time zone for local date and time', () => {
  const instant = new Date('2026-02-17T00:30:00.000Z');
  assert.equal(TIME_ZONE, 'Africa/Tunis');
  assert.equal(getLocalDate(instant), '2026-02-17');
  assert.equal(getLocalMinutes(instant), 90);
});

test('loads the selected Gabes Ramadan day and aligns imsak with Fajr', () => {
  const day = getDay('2026-03-01');
  assert.equal(day.fajr, '05:25');
  assert.equal(day.imsak, '05:25');
  assert.equal(day.preFajrReminder, '05:15');
  assert.equal(day.iftar, '18:19');
});

test('returns no schedule when a date is outside the published timetable', () => {
  assert.equal(getDay('2026-03-19'), null);
});

test('calculates iftar countdown using Tunisia local time', () => {
  const instant = new Date('2026-02-17T16:00:00.000Z');
  const result = getEventCountdown('iftar', instant);
  assert.equal(result.time, '18:07');
  assert.equal(result.remaining.text, '1h 07m');
});

test("switches to the next published day after today's iftar", () => {
  const instant = new Date('2026-02-17T18:00:00.000Z');
  const result = getEventCountdown('iftar', instant);
  assert.equal(result.date, '2026-02-18');
  assert.equal(result.time, '18:08');
  assert.equal(result.remaining.text, '23h 08m');
});

test('selects the current pre-Fajr reminder before its scheduled time', () => {
  const instant = new Date('2026-02-16T20:00:00.000Z');
  const result = getUpcomingPreFajr(instant);
  assert.equal(result.date, '2026-02-17');
  assert.equal(result.reminderTime, '05:29');
});

test("selects tomorrow after today's pre-Fajr reminder has passed", () => {
  const instant = new Date('2026-02-17T04:30:00.000Z');
  const result = getUpcomingPreFajr(instant);
  assert.equal(result.date, '2026-02-18');
  assert.equal(result.reminderTime, '05:28');
});

test('does not reuse the 2026 timetable for dates in 2027', () => {
  assert.equal(getDay('2027-02-08'), null);
  assert.equal(getEventCountdown('iftar', '2027-02-08'), null);
  assert.equal(getUpcomingPreFajr('2027-02-07'), null);
});

test('exposes only city and years backed by registered timetable data', () => {
  assert.deepEqual(getTimetableAvailability(), {
    city: 'Gabes',
    years: [2026],
    timeZone: 'Africa/Tunis'
  });
});
