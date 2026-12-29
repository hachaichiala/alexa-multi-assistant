'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidDate, weekdayOf, getRamadanCalendar } = require('../src/ramadan-calendar');

test('accepts real Gregorian dates and rejects impossible dates', () => {
  assert.equal(isValidDate('2027-02-08'), true);
  assert.equal(isValidDate('2027-02-29'), false);
  assert.equal(isValidDate('08/02/2027'), false);
});

test('reports weekdays for the configured provisional dates', () => {
  assert.equal(weekdayOf('2027-02-08'), 'Monday');
  assert.equal(weekdayOf('2027-03-09'), 'Tuesday');
});

test('loads the provisional Gabes dates and labels them provisional', () => {
  const settings = getRamadanCalendar({});
  assert.equal(settings.startDate, '2027-02-08');
  assert.equal(settings.startWeekday, 'Monday');
  assert.equal(settings.eidDate, '2027-03-09');
  assert.equal(settings.eidWeekday, 'Tuesday');
  assert.equal(settings.status, 'provisional');
});

test('allows manual date changes through deployment environment settings', () => {
  const settings = getRamadanCalendar({
    RAMADAN_START_DATE: '2027-02-09',
    RAMADAN_EID_DATE: '2027-03-10'
  });
  assert.equal(settings.startDate, '2027-02-09');
  assert.equal(settings.startWeekday, 'Tuesday');
  assert.equal(settings.eidDate, '2027-03-10');
  assert.equal(settings.status, 'manually-overridden');
});

test('derives the calendar year and provenance from a cross-year manual override', () => {
  const settings = getRamadanCalendar({
    RAMADAN_START_DATE: '2028-02-26',
    RAMADAN_EID_DATE: '2028-03-26',
    RAMADAN_CALENDAR_SOURCE: 'Official announcement',
    RAMADAN_CALENDAR_UPDATED_AT: '2027-12-01'
  });
  assert.equal(settings.year, 2028);
  assert.equal(settings.status, 'manually-overridden');
  assert.equal(settings.source, 'Official announcement');
  assert.equal(settings.lastUpdated, '2027-12-01');
});

test('rejects invalid or reversed manual date settings', () => {
  assert.throws(() => getRamadanCalendar({ RAMADAN_START_DATE: '2027-02-30' }), /valid YYYY-MM-DD/);
  assert.throws(() => getRamadanCalendar({
    RAMADAN_START_DATE: '2027-03-10',
    RAMADAN_EID_DATE: '2027-03-09'
  }), /after the first day/);
});
