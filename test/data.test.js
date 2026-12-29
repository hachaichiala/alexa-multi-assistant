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
