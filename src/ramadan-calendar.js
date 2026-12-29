'use strict';

const defaults = require('../data/ramadan-calendar-settings.json');

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function weekdayOf(value) {
  if (!isValidDate(value)) throw new TypeError('Date must use a valid YYYY-MM-DD value.');
  return new Intl.DateTimeFormat('en', {
    weekday: 'long',
    timeZone: 'UTC'
  }).format(new Date(value + 'T00:00:00.000Z'));
}

function getRamadanCalendar(env = process.env) {
  const startDate = env.RAMADAN_START_DATE || defaults.start_date;
  const eidDate = env.RAMADAN_EID_DATE || defaults.eid_date;

  if (!isValidDate(startDate)) {
    throw new TypeError('RAMADAN_START_DATE must be a valid YYYY-MM-DD date.');
  }
  if (!isValidDate(eidDate)) {
    throw new TypeError('RAMADAN_EID_DATE must be a valid YYYY-MM-DD date.');
  }
  if (eidDate <= startDate) {
    throw new RangeError('Eid date must be after the first day of Ramadan.');
  }

  const manuallyOverridden = Boolean(env.RAMADAN_START_DATE || env.RAMADAN_EID_DATE);
  return Object.freeze({
    city: defaults.city,
    country: defaults.country,
    timezone: defaults.timezone,
    year: Number(startDate.slice(0, 4)),
    startDate,
    startWeekday: weekdayOf(startDate),
    eidDate,
    eidWeekday: weekdayOf(eidDate),
    status: manuallyOverridden ? 'manually-overridden' : defaults.status,
    source: env.RAMADAN_CALENDAR_SOURCE || (manuallyOverridden
      ? 'Manual deployment environment override'
      : defaults.source),
    lastUpdated: env.RAMADAN_CALENDAR_UPDATED_AT || defaults.last_updated
  });
}

module.exports = { isValidDate, weekdayOf, getRamadanCalendar };
