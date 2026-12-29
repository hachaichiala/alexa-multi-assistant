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
  const fields = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const field of ['fajr', 'maghrib']) {
    if (!isValidTime(day[field])) {
      throw new TypeError(field + ' must use valid HH:MM time.');
    }
  }
  const validated = { date: day.date };
  for (const field of fields) {
    if (day[field] !== undefined) {
      if (!isValidTime(day[field])) {
        throw new TypeError(field + ' must use valid HH:MM time.');
      }
      validated[field] = day[field];
    }
  }
  if (day.hijri_day !== undefined) {
    if (!Number.isInteger(day.hijri_day) || day.hijri_day < 1 || day.hijri_day > 30) {
      throw new RangeError('hijri_day must be an integer from 1 to 30.');
    }
    validated.hijri_day = day.hijri_day;
  }
  const complete = fields.every((field) => validated[field] !== undefined);
  if (complete) {
    const minutes = fields.map((field) => {
      const [hours, mins] = validated[field].split(':').map(Number);
      return hours * 60 + mins;
    });
    if (minutes.some((value, index) => index > 0 && value <= minutes[index - 1])) {
      throw new RangeError('Prayer times must follow Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha order.');
    }
  }
  return Object.freeze(validated);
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
