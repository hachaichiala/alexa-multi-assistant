'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dataset = require('../data/gabes-2026-ramadan.json');

test('contains all 30 Ramadan dates in order', () => {
  assert.equal(dataset.days.length, 30);
  assert.equal(dataset.days[0].date, '2026-02-17');
  assert.equal(dataset.days[29].date, '2026-03-18');
  for (let i = 1; i < dataset.days.length; i += 1) {
    const previous = new Date(dataset.days[i - 1].date + 'T00:00:00Z');
    const current = new Date(dataset.days[i].date + 'T00:00:00Z');
    assert.equal((current - previous) / 86400000, 1);
  }
});

test('has valid Fajr and Maghrib times for every day', () => {
  const pattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  for (const day of dataset.days) {
    assert.match(day.fajr, pattern, day.date + ' Fajr');
    assert.match(day.maghrib, pattern, day.date + ' Maghrib');
  }
});

test('documents the duplicated March 1 source discrepancy', () => {
  assert.equal(dataset.verification, 'transcribed-with-source-conflict');
  assert.equal(dataset.source_conflicts[0].date, '2026-03-01');
});

test('includes all six prayer times for each Ramadan day', () => {
  const fields = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const day of dataset.days) {
    for (const field of fields) {
      assert.match(day[field], /^(?:[01]\\d|2[0-3]):[0-5]\\d$/, day.date + ' ' + field);
    }
    const minutes = fields.map((field) => {
      const [hours, mins] = day[field].split(':').map(Number);
      return hours * 60 + mins;
    });
    for (let i = 1; i < minutes.length; i += 1) {
      assert.ok(minutes[i] > minutes[i - 1], day.date + ' prayer-time order');
    }
  }
});

test('retains the source-page selection for the duplicated March 1 entry', () => {
  const day = dataset.days.find((entry) => entry.date === '2026-03-01');
  assert.deepEqual(
    [day.fajr, day.sunrise, day.dhuhr, day.asr, day.maghrib, day.isha],
    ['05:25', '06:48', '12:45', '15:47', '18:19', '19:40']
  );
});
