'use strict';

const DEFAULT_THRESHOLDS_MINUTES = Object.freeze({
  fajr: 2,
  sunrise: 5,
  dhuhr: 5,
  asr: 5,
  maghrib: 2,
  isha: 5
});

function reviewPrayerComparison(comparison, options = {}) {
  if (!comparison || !Array.isArray(comparison.rows)) {
    throw new TypeError('A prayer comparison report with rows is required.');
  }
  const thresholds = { ...DEFAULT_THRESHOLDS_MINUTES, ...(options.thresholds || {}) };
  for (const [prayer, threshold] of Object.entries(thresholds)) {
    if (!Number.isFinite(threshold) || threshold < 0) {
      throw new RangeError('Threshold for ' + prayer + ' must be a non-negative number.');
    }
  }

  const findings = [];
  const counts = { compared_dates: 0, source_conflict_dates: 0, unmatched_dates: 0,
    missing_prayer_values: 0, over_threshold_values: 0 };
  for (const row of comparison.rows) {
    if (!row.reference_present || !row.candidate_present) {
      counts.unmatched_dates += 1;
      findings.push({ date: row.date, type: 'DATE_COVERAGE_MISMATCH',
        severity: 'review', reference_present: row.reference_present,
        candidate_present: row.candidate_present });
      continue;
    }
    counts.compared_dates += 1;
    if (row.source_conflict) {
      counts.source_conflict_dates += 1;
      findings.push({ date: row.date, type: 'SOURCE_CONFLICT_EXCLUDED',
        severity: 'information', action: 'Resolve the reference-source discrepancy before relying on this date.' });
      continue;
    }
    for (const prayer of Object.keys(thresholds)) {
      const delta = row.deltas_minutes && row.deltas_minutes[prayer];
      if (!Number.isFinite(delta)) {
        counts.missing_prayer_values += 1;
        findings.push({ date: row.date, prayer, type: 'MISSING_PRAYER_VALUE', severity: 'review' });
        continue;
      }
      if (Math.abs(delta) > thresholds[prayer]) {
        counts.over_threshold_values += 1;
        findings.push({ date: row.date, prayer, type: 'DIFFERENCE_OVER_REVIEW_THRESHOLD',
          severity: 'review', delta_minutes: delta, absolute_delta_minutes: Math.abs(delta),
          threshold_minutes: thresholds[prayer] });
      }
    }
  }

  const status = counts.compared_dates === 0 ? 'FAIL' :
    findings.some((finding) => finding.severity === 'review') ? 'REVIEW_REQUIRED' : 'PASS';
  return {
    schema_version: 1,
    status,
    city: comparison.city,
    country: comparison.country,
    timezone: comparison.timezone,
    year: comparison.year,
    reference_source: comparison.reference_source,
    candidate_source: comparison.candidate_source,
    candidate_verification: comparison.candidate_verification,
    thresholds_minutes: thresholds,
    threshold_policy: 'Review thresholds only. They are not religious rulings and never authorize automatic time corrections.',
    counts,
    findings,
    automatic_correction_applied: false,
    runtime_promotion_applied: false,
    human_approval_required: status !== 'PASS'
  };
}

module.exports = { reviewPrayerComparison, DEFAULT_THRESHOLDS_MINUTES };
