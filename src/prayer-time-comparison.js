'use strict';

const PRAYERS = Object.freeze(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']);

function toMinutes(value, field) {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) {
    throw new TypeError(field + ' must use HH:MM format.');
  }
  const [hours, minutes] = value.split(':').map(Number);
  if (hours > 23 || minutes > 59) throw new RangeError(field + ' is outside the clock range.');
  return hours * 60 + minutes;
}

function comparePrayerDatasets(reference, candidate, options = {}) {
  if (!reference || !candidate || !Array.isArray(reference.days) || !Array.isArray(candidate.days)) {
    throw new TypeError('Both datasets must contain a days array.');
  }
  if (reference.city !== candidate.city || reference.country !== candidate.country ||
      reference.timezone !== candidate.timezone || reference.year !== candidate.year) {
    throw new TypeError('Datasets must describe the same city, country, timezone, and year.');
  }

  const conflictedDates = new Set(
    (Array.isArray(reference.source_conflicts) ? reference.source_conflicts : [])
      .map((conflict) => conflict && conflict.date).filter(Boolean)
  );
  const referenceDays = new Map(reference.days.map((day) => [day.date, day]));
  const candidateDays = new Map(candidate.days.map((day) => [day.date, day]));
  const dates = [...new Set([...referenceDays.keys(), ...candidateDays.keys()])].sort();
  const rows = [];
  const stats = Object.fromEntries(PRAYERS.map((prayer) => [prayer, {
    compared_days: 0,
    exact_matches: 0,
    mean_signed_delta_minutes: null,
    mean_absolute_delta_minutes: null,
    min_delta_minutes: null,
    max_delta_minutes: null
  }]));
  const deltas = Object.fromEntries(PRAYERS.map((prayer) => [prayer, []]));

  for (const date of dates) {
    const referenceDay = referenceDays.get(date);
    const candidateDay = candidateDays.get(date);
    const row = { date, reference_present: Boolean(referenceDay), candidate_present: Boolean(candidateDay),
      source_conflict: conflictedDates.has(date), deltas_minutes: {} };
    if (referenceDay && candidateDay) {
      for (const prayer of PRAYERS) {
        const delta = toMinutes(candidateDay[prayer], prayer) - toMinutes(referenceDay[prayer], prayer);
        row.deltas_minutes[prayer] = delta;
        if (!row.source_conflict || options.includeConflictedDates === true) deltas[prayer].push(delta);
      }
    }
    rows.push(row);
  }

  for (const prayer of PRAYERS) {
    const values = deltas[prayer];
    if (!values.length) continue;
    stats[prayer] = {
      compared_days: values.length,
      exact_matches: values.filter((value) => value === 0).length,
      mean_signed_delta_minutes: Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)),
      mean_absolute_delta_minutes: Number((values.reduce((sum, value) => sum + Math.abs(value), 0) / values.length).toFixed(2)),
      min_delta_minutes: Math.min(...values),
      max_delta_minutes: Math.max(...values)
    };
  }

  return Object.freeze({
    city: reference.city,
    country: reference.country,
    timezone: reference.timezone,
    year: reference.year,
    reference_source: reference.source,
    candidate_source: candidate.source,
    candidate_verification: candidate.verification,
    conflict_dates_excluded_from_statistics: [...conflictedDates].sort(),
    compared_date_count: rows.filter((row) => row.reference_present && row.candidate_present).length,
    reference_only_dates: rows.filter((row) => row.reference_present && !row.candidate_present).map((row) => row.date),
    candidate_only_dates: rows.filter((row) => !row.reference_present && row.candidate_present).map((row) => row.date),
    statistics: Object.freeze(stats),
    rows: Object.freeze(rows.map((row) => Object.freeze(row)))
  });
}

module.exports = { comparePrayerDatasets, PRAYERS };
