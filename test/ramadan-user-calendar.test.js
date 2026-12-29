'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidDate, daysBetween, addDays, mapRamadanDay, validateRamadanStartDate
} = require('../src/ramadan-user-calendar');

const dataset = {
  city: 'Gabes',
  year: 2027,
  days: [
    { date: '2027-02-08', hijri_day: 1, fajr: '05:39' },
    { date: '2027-02-09', hijri_day: 2, fajr: '05:38' },
    { date: '2027-02-10', hijri_day: 3, fajr: '05:37' }
  ]
};

test('validates Gregorian dates and computes date offsets without local-time drift', () => {
  assert.equal(isValidDate('2027-02-08'), true);
  assert.equal(isValidDate('2027-02-29'), false);
  assert.equal(daysBetween('2027-02-08', '2027-02-09'), 1);
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
});

test('maps timetable rows to the user-confirmed Ramadan start date by day order', () => {
  const first = mapRamadanDay(dataset, '2027-02-09', '2027-02-09');
  const second = mapRamadanDay(dataset, '2027-02-10', '2027-02-09');
  assert.equal(first.hijri_day, 1);
  assert.equal(first.date, '2027-02-09');
  assert.equal(second.hijri_day, 2);
  assert.equal(second.date, '2027-02-10');
  assert.equal(mapRamadanDay(dataset, '2027-02-08', '2027-02-09'), null);
  assert.equal(mapRamadanDay(dataset, '2027-02-12', '2027-02-09'), null);
});

test('requires a registered timetable with at least 29 days for date confirmation', () => {
  const lookup = (date, city) => date.startsWith('2027-') && city === 'Gabes'
    ? { ...dataset, days: Array.from({ length: 29 }, (_, index) => ({ date: addDays('2027-02-08', index) })) }
    : null;
  assert.deepEqual(validateRamadanStartDate('2027-02-09', 'Gabes', lookup), {
    startDate: '2027-02-09',
    city: 'Gabes',
    year: 2027,
    availableDays: 29
  });
  assert.throws(() => validateRamadanStartDate('2027-02-30', 'Gabes', lookup), /valid YYYY-MM-DD/);
  assert.throws(() => validateRamadanStartDate('2027-02-09', 'Gabes', lookup, 2026), /configured Ramadan year/);
  assert.throws(() => validateRamadanStartDate('2027-02-09', 'Sousse', lookup), /No suitable registered/);
});
