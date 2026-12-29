'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { comparePrayerDatasets } = require('../src/prayer-time-comparison');

function dataset(source, days, source_conflicts = []) {
  return { city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis', year: 2026,
    source, verification: 'calculated-unverified', source_conflicts, days };
}

function day(date, offset = 0) {
  const time = (minutes) => {
    const total = minutes + offset;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' +
      String(total % 60).padStart(2, '0');
  };
  return { date, fajr: time(300), sunrise: time(390), dhuhr: time(720),
    asr: time(900), maghrib: time(1080), isha: time(1170) };
}

test('computes signed prayer-time deltas and summary statistics', () => {
  const reference = dataset('local PDF', [day('2026-02-17'), day('2026-02-18')]);
  const candidate = dataset('AlAdhan', [day('2026-02-17', 1), day('2026-02-18', -2)]);
  const report = comparePrayerDatasets(reference, candidate);
  assert.equal(report.compared_date_count, 2);
  assert.equal(report.statistics.fajr.mean_signed_delta_minutes, -0.5);
  assert.equal(report.statistics.fajr.mean_absolute_delta_minutes, 1.5);
  assert.equal(report.statistics.fajr.exact_matches, 0);
  assert.equal(report.rows[0].deltas_minutes.maghrib, 1);
});

test('excludes documented source-conflict dates from aggregate statistics', () => {
  const reference = dataset('local PDF', [day('2026-02-17'), day('2026-02-18')], [
    { date: '2026-02-18', description: 'Conflicting source rows' }
  ]);
  const candidate = dataset('AlAdhan', [day('2026-02-17', 2), day('2026-02-18', 10)]);
  const report = comparePrayerDatasets(reference, candidate);
  assert.equal(report.statistics.fajr.compared_days, 1);
  assert.equal(report.statistics.fajr.mean_signed_delta_minutes, 2);
  assert.equal(report.rows[1].source_conflict, true);
  assert.equal(report.rows[1].deltas_minutes.fajr, 10);
});

test('reports date coverage differences and rejects mismatched datasets', () => {
  const reference = dataset('local PDF', [day('2026-02-17')]);
  const candidate = dataset('AlAdhan', [day('2026-02-18')]);
  const report = comparePrayerDatasets(reference, candidate);
  assert.deepEqual(report.reference_only_dates, ['2026-02-17']);
  assert.deepEqual(report.candidate_only_dates, ['2026-02-18']);
  assert.equal(report.compared_date_count, 0);
  assert.throws(() => comparePrayerDatasets(reference, { ...candidate, city: 'Sfax' }), /same city/);
});

test('rejects malformed prayer times', () => {
  const reference = dataset('local PDF', [day('2026-02-17')]);
  const candidateDay = day('2026-02-17');
  candidateDay.fajr = '5:00';
  assert.throws(() => comparePrayerDatasets(reference, dataset('AlAdhan', [candidateDay])), /HH:MM/);
});
