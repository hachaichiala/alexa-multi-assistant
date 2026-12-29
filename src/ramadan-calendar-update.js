'use strict';

const { isValidDate, weekdayOf } = require('./ramadan-calendar');

function daysBetween(startDate, endDate) {
  return Math.round((Date.parse(endDate + 'T00:00:00Z') - Date.parse(startDate + 'T00:00:00Z')) / 86400000);
}

function buildUpdatedCalendarSettings(current, input, updatedAt) {
  if (!current || typeof current !== 'object' || !input || typeof input !== 'object') {
    throw new TypeError('Current settings and update input are required.');
  }
  const startDate = input.startDate;
  const eidDate = input.eidDate;
  const status = input.status;
  const source = typeof input.source === 'string' ? input.source.trim() : '';

  if (!isValidDate(startDate)) throw new TypeError('startDate must be a valid YYYY-MM-DD date.');
  if (!isValidDate(eidDate)) throw new TypeError('eidDate must be a valid YYYY-MM-DD date.');
  const duration = daysBetween(startDate, eidDate);
  if (duration !== 29 && duration !== 30) {
    throw new RangeError('Eid date must be 29 or 30 days after the first day of Ramadan.');
  }
  if (!['provisional', 'confirmed', 'official'].includes(status)) {
    throw new TypeError('status must be provisional, confirmed, or official.');
  }
  if (!source) throw new TypeError('A source or announcement reference is required.');
  if (typeof updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(updatedAt) || !isValidDate(updatedAt)) {
    throw new TypeError('updatedAt must be a valid YYYY-MM-DD date.');
  }

  return Object.freeze({
    ...current,
    ramadan_year: Number(startDate.slice(0, 4)),
    start_date: startDate,
    eid_date: eidDate,
    status,
    source,
    last_updated: updatedAt,
    notes: [
      'First day of Ramadan: ' + startDate + ' (' + weekdayOf(startDate) + ').',
      'Eid al-Fitr: ' + eidDate + ' (' + weekdayOf(eidDate) + ').',
      'The Eid date is 29 or 30 days after the first day, allowing a 29- or 30-day Ramadan.',
      'This file stores Ramadan and Eid dates only. Prayer timetable data is managed separately.'
    ]
  });
}

module.exports = { daysBetween, buildUpdatedCalendarSettings };
