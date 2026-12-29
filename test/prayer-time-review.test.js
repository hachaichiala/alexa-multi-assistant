'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { reviewPrayerComparison } = require('../src/prayer-time-review');

function report(rows) {
  return { city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis', year: 2026,
    reference_source: 'local timetable', candidate_source: 'AlAdhan',
    candidate_verification: 'calculated-unverified', rows };
}
function row(overrides = {}) {
  return { date: '2026-02-17', reference_present: true, candidate_present: true,
    source_conflict: false, deltas_minutes: { fajr: 2, sunrise: 5, dhuhr: 0,
      asr: -5, maghrib: -2, isha: 5 }, ...overrides };
}

test('passes values exactly on configured review thresholds', () => {
  const result = reviewPrayerComparison(report([row()]));
  assert.equal(result.status, 'PASS');
  assert.equal(result.counts.over_threshold_values, 0);
});

test('requires review when a prayer difference exceeds its threshold', () => {
  const result = reviewPrayerComparison(report([row({
    deltas_minutes: { ...row().deltas_minutes, fajr: -2.1 }
  })]));
  assert.equal(result.status, 'REVIEW_REQUIRED');
  assert.equal(result.findings[0].threshold_minutes, 2);
});

test('requires review for unmatched dates and missing prayer values', () => {
  const result = reviewPrayerComparison(report([
    row({ candidate_present: false }),
    row({ deltas_minutes: { fajr: 1, sunrise: 1, dhuhr: 1, asr: 1, maghrib: 1 } })
  ]));
  assert.equal(result.status, 'REVIEW_REQUIRED');
  assert.equal(result.counts.unmatched_dates, 1);
  assert.equal(result.counts.missing_prayer_values, 1);
});

test('keeps source-conflict dates visible without using their deltas', () => {
  const result = reviewPrayerComparison(report([row({
    source_conflict: true,
    deltas_minutes: { fajr: 90 }
  })]));
  assert.equal(result.status, 'PASS');
  assert.equal(result.counts.source_conflict_dates, 1);
  assert.equal(result.counts.over_threshold_values, 0);
  assert.equal(result.findings[0].type, 'SOURCE_CONFLICT_EXCLUDED');
});

test('fails when no dates overlap and never promotes runtime data', () => {
  const result = reviewPrayerComparison(report([row({ reference_present: false })]));
  assert.equal(result.status, 'FAIL');
  assert.equal(result.runtime_promotion_applied, false);
  assert.equal(result.automatic_correction_applied, false);
});

test('rejects invalid thresholds', () => {
  assert.throws(() => reviewPrayerComparison(report([row()]), {
    thresholds: { fajr: -1 }
  }), /non-negative/);
});
