'use strict';

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isValidTime(value) {
  return typeof value === 'string' && TIME_PATTERN.test(value);
}

function validateDay(day) {
  if (!day || typeof day !== 'object') {
    throw new TypeError('A timetable day must be an object.');
  }
  if (typeof day.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day.date)) {
    throw new TypeError('date must use YYYY-MM-DD format.');
  }
  for (const field of ['fajr', 'maghrib']) {
    if (!isValidTime(day[field])) {
      throw new TypeError(field + ' must use valid HH:MM time.');
    }
  }
  return Object.freeze({ date: day.date, fajr: day.fajr, maghrib: day.maghrib });
}

function createTimetable(days) {
  if (!Array.isArray(days)) throw new TypeError('days must be an array.');
  const validated = days.map(validateDay);
  const dates = new Set(validated.map((day) => day.date));
  if (dates.size !== validated.length) throw new TypeError('Timetable dates must be unique.');
  return Object.freeze(validated.sort((a, b) => a.date.localeCompare(b.date)));
}

function subtractMinutes(time, minutes) {
  if (!isValidTime(time)) throw new TypeError('time must use valid HH:MM format.');
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
    throw new RangeError('minutes must be an integer from 0 to 1440.');
  }
  const [hours, mins] = time.split(':').map(Number);
  const total = (hours * 60 + mins - minutes + 1440) % 1440;
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' +
    String(total % 60).padStart(2, '0');
}

function getFastingTimes(day) {
  const valid = validateDay(day);
  return Object.freeze({
    imsak: valid.fajr,
    fajr: valid.fajr,
    preFajrReminder: subtractMinutes(valid.fajr, 10),
    iftar: valid.maghrib
  });
}

module.exports = { isValidTime, validateDay, createTimetable, getFastingTimes, subtractMinutes };
