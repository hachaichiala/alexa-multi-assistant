'use strict';

const { createTimetable } = require('./timetable');

const REQUIRED_PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

function isRealIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateDatasetData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('Dataset root must be a JSON object.');
  }

  for (const field of ['city', 'source', 'verification']) {
    if (typeof data[field] !== 'string' || !data[field].trim()) {
      throw new TypeError(field + ' must be a non-empty string.');
    }
  }
  if (typeof data.country !== 'string' || !/^[A-Z]{2}$/.test(data.country)) {
    throw new TypeError('country must be a two-letter uppercase country code.');
  }
  if (!Number.isInteger(data.year) || data.year < 1900 || data.year > 2200) {
    throw new RangeError('year must be an integer from 1900 to 2200.');
  }
  if (typeof data.timezone !== 'string' || !data.timezone.trim()) {
    throw new TypeError('timezone must be a valid IANA time zone.');
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: data.timezone });
  } catch {
    throw new TypeError('timezone must be a valid IANA time zone.');
  }

  if (!data.fasting_rule || data.fasting_rule.imsak_equals_fajr !== true ||
      data.fasting_rule.pre_fajr_reminder_minutes !== 10 ||
      data.fasting_rule.iftar_equals !== 'maghrib') {
    throw new TypeError('fasting_rule must define imsak as Fajr, a 10-minute reminder, and iftar as Maghrib.');
  }

  const yearStart = Date.UTC(data.year, 0, 1);
  const nextYearStart = Date.UTC(data.year + 1, 0, 1);
  const fullYearDayCount = (nextYearStart - yearStart) / 86400000;
  const isRamadanWindow = Array.isArray(data.days) &&
    (data.days.length === 29 || data.days.length === 30);
  const isFullYear = Array.isArray(data.days) && data.days.length === fullYearDayCount;
  if (!isRamadanWindow && !isFullYear) {
    throw new RangeError('A timetable dataset must contain 29 or 30 Ramadan days or all days of its Gregorian year.');
  }

  const seenDates = new Set();
  for (let index = 0; index < data.days.length; index += 1) {
    const day = data.days[index];
    if (!isRealIsoDate(day && day.date)) {
      throw new TypeError('Every day must contain a real Gregorian date in YYYY-MM-DD format.');
    }
    if (Number(day.date.slice(0, 4)) !== data.year) {
      throw new RangeError('Every timetable date must belong to the dataset year.');
    }
    if (seenDates.has(day.date)) throw new TypeError('Timetable dates must be unique.');
    seenDates.add(day.date);

    for (const field of REQUIRED_PRAYERS) {
      if (typeof day[field] !== 'string') {
        throw new TypeError('Every day must include all six prayer times.');
      }
    }
    if (day.hijri_day !== undefined && day.hijri_day !== index + 1) {
      throw new RangeError('hijri_day values must run from 1 in consecutive order when supplied.');
    }
    if (index > 0) {
      const previous = new Date(data.days[index - 1].date + 'T00:00:00.000Z');
      const current = new Date(day.date + 'T00:00:00.000Z');
      if (current.getTime() - previous.getTime() !== 86400000) {
        throw new RangeError('Timetable dates must be consecutive and in ascending order.');
      }
    }
  }

  createTimetable(data.days);

  const warnings = Array.isArray(data.source_conflicts) && data.source_conflicts.length > 0
    ? ['Dataset contains documented source conflicts requiring human review.']
    : [];

  return Object.freeze({
    city: data.city,
    country: data.country,
    year: data.year,
    timezone: data.timezone,
    dayCount: data.days.length,
    source: data.source,
    verification: data.verification,
    warnings: Object.freeze(warnings)
  });
}

module.exports = { validateDatasetData, isRealIsoDate };
