'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { daysBetween, buildUpdatedCalendarSettings } = require('../src/ramadan-calendar-update');
const { parseArgs } = require('../scripts/update-ramadan-calendar');

const current = {
  city: 'Gabes',
  country: 'TN',
  timezone: 'Africa/Tunis',
  ramadan_year: 2027,
  start_date: '2027-02-08',
  eid_date: '2027-03-09',
  status: 'provisional',
  source: 'Provisional dates',
  last_updated: '2026-12-29',
  notes: []
};

test('accepts a 29-day Ramadan and derives weekdays from the entered dates', () => {
  assert.equal(daysBetween('2027-02-08', '2027-03-09'), 29);
  const updated = buildUpdatedCalendarSettings(current, {
    startDate: '2027-02-08',
    eidDate: '2027-03-09',
    status: 'official',
    source: 'Official national announcement'
  }, '2027-01-15');
  assert.equal(updated.start_date, '2027-02-08');
  assert.equal(updated.eid_date, '2027-03-09');
  assert.equal(updated.status, 'official');
  assert.equal(updated.start_date && updated.notes[0].includes('Monday'), true);
  assert.equal(updated.notes[1].includes('Tuesday'), true);
  assert.equal(updated.last_updated, '2027-01-15');
  assert.equal(updated.timezone, current.timezone);
});

test('accepts a 30-day Ramadan', () => {
  const updated = buildUpdatedCalendarSettings(current, {
    startDate: '2027-02-08',
    eidDate: '2027-03-10',
    status: 'confirmed',
    source: 'Official announcement'
  }, '2027-01-15');
  assert.equal(updated.eid_date, '2027-03-10');
});

test('rejects invalid dates and Ramadan durations outside 29 or 30 days', () => {
  assert.throws(() => buildUpdatedCalendarSettings(current, {
    startDate: '2027-02-30', eidDate: '2027-03-30',
    status: 'official', source: 'announcement'
  }, '2027-01-15'), /valid YYYY-MM-DD/);
  assert.throws(() => buildUpdatedCalendarSettings(current, {
    startDate: '2027-02-08', eidDate: '2027-03-08',
    status: 'official', source: 'announcement'
  }, '2027-01-15'), /29 or 30 days/);
});

test('requires an explicit status and announcement source', () => {
  assert.throws(() => buildUpdatedCalendarSettings(current, {
    startDate: '2027-02-08', eidDate: '2027-03-09',
    status: 'announced', source: 'announcement'
  }, '2027-01-15'), /status must be/);
  assert.throws(() => buildUpdatedCalendarSettings(current, {
    startDate: '2027-02-08', eidDate: '2027-03-09',
    status: 'official', source: ' '
  }, '2027-01-15'), /source or announcement/);
});

test('parses explicit CLI date, status, source, and apply options', () => {
  assert.deepEqual(parseArgs([
    '--start-date=2027-02-08',
    '--eid-date=2027-03-09',
    '--status=official',
    '--source=Official announcement',
    '--apply'
  ]), {
    'start-date': '2027-02-08',
    'eid-date': '2027-03-09',
    status: 'official',
    source: 'Official announcement',
    apply: true
  });
});

test('rejects unknown CLI arguments', () => {
  assert.throws(() => parseArgs(['--force']), /Unknown argument/);
});
