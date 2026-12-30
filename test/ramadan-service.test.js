'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TIME_ZONE, getLocalDate, getLocalMinutes, getDay, getUpcomingPreFajr, getEventCountdown,
  getTimetableAvailability, getTimeZone, getDatasetForDate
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

test('serves the user-provided local 2027 Ramadan timetable', () => {
  const day = getDay('2027-02-08');
  assert.equal(day.fajr, '05:47');
  assert.equal(day.imsak, '05:47');
  assert.equal(day.preFajrReminder, '05:37');
  assert.equal(day.iftar, '17:59');
  assert.equal(getDatasetForDate('2027-02-08', 'Gabes').days.length, 365);
  assert.equal(getDay('2027-03-08').fajr, '05:16');
  assert.equal(getDay('2027-03-09').fajr, '05:15');
  assert.equal(getEventCountdown('iftar', '2027-02-08').time, '17:59');
  assert.equal(getUpcomingPreFajr('2027-02-07').reminderTime, '05:37');
});

test('stops countdowns cleanly at the final annual timetable day', () => {
  const beforeFajr = getEventCountdown('imsak', new Date('2027-12-31T04:50:00.000Z'));
  assert.equal(beforeFajr.date, '2027-12-31');
  assert.equal(beforeFajr.time, '05:55');
  assert.equal(beforeFajr.remaining.text, '0h 05m');

  const atIftar = getEventCountdown('iftar', new Date('2027-12-31T16:20:00.000Z'));
  assert.equal(atIftar.date, '2027-12-31');
  assert.equal(atIftar.time, '17:23');
  assert.equal(atIftar.remaining.text, '0h 03m');

  assert.equal(getEventCountdown('imsak', new Date('2027-12-31T04:56:00.000Z')), null);
  assert.equal(getEventCountdown('iftar', new Date('2027-12-31T16:24:00.000Z')), null);
  assert.equal(getDay('2028-01-01'), null);
});

test('exposes only city and years backed by registered timetable data', () => {
  assert.deepEqual(getTimetableAvailability(), {
    city: 'Gabes',
    years: [2026, 2027],
    timeZone: 'Africa/Tunis'
  });
});

test('resolves the selected city timezone from its registered dataset', () => {
  assert.equal(getTimeZone('Gabes'), 'Africa/Tunis');
  assert.throws(() => getTimeZone('Sousse'), /No registered timetable or time zone/);
});

test('does not return timetable data for an unregistered city or year', () => {
  assert.equal(getDatasetForDate('2026-02-17', 'Sousse'), null);
  assert.equal(getDatasetForDate('2027-02-08', 'Gabes').year, 2027);
  assert.equal(getDay('2026-02-17', 'Sousse'), null);
});

test('keeps the requested city in timetable availability', () => {
  assert.deepEqual(getTimetableAvailability('Sousse'), {
    city: null, years: [], timeZone: null
  });
});


test('maps timetable rows by Ramadan day when the user confirms a shifted start date', () => {
  const first = getDay('2027-02-09', 'Gabes', '2027-02-09');
  const second = getDay('2027-02-10', 'Gabes', '2027-02-09');
  assert.equal(first.hijri_day, 1);
  assert.equal(first.fajr, '05:47');
  assert.equal(first.date, '2027-02-09');
  assert.equal(second.hijri_day, 2);
  assert.equal(second.fajr, '05:46');
  assert.equal(getDay('2027-02-08', 'Gabes', '2027-02-09'), null);
  assert.equal(getDay('2027-03-10', 'Gabes', '2027-02-09'), null);
});

test('applies the confirmed start date to countdowns and pre-Fajr reminders', () => {
  const countdown = getEventCountdown('iftar', '2027-02-09', 'Gabes', '2027-02-09');
  assert.equal(countdown.date, '2027-02-09');
  assert.equal(countdown.time, '17:59');
  const reminder = getUpcomingPreFajr('2027-02-08', 'Gabes', '2027-02-09');
  assert.equal(reminder.date, '2027-02-09');
  assert.equal(reminder.reminderTime, '05:37');
});


test('advances to the next mapped Ramadan day after iftar on a shifted calendar', () => {
  const instant = new Date('2027-02-09T17:30:00.000Z');
  const result = getEventCountdown('iftar', instant, 'Gabes', '2027-02-09');
  assert.equal(result.date, '2027-02-10');
  assert.equal(result.time, '18:00');
  assert.equal(result.remaining.text, '23h 30m');
});

test('moves the pre-Fajr reminder to the next mapped day after the reminder time', () => {
  const instant = new Date('2027-02-09T05:30:00.000Z');
  const result = getUpcomingPreFajr(instant, 'Gabes', '2027-02-09');
  assert.equal(result.date, '2027-02-10');
  assert.equal(result.reminderTime, '05:36');
});
