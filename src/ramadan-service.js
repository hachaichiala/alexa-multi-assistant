'use strict';

const { getDataset, getAvailableCities, getAvailableYears } = require('./dataset-registry');
const { getFastingTimes } = require('./timetable');
const { formatCountdown } = require('./countdown');
const { getRamadanCalendar } = require('./ramadan-calendar');
const { addDays, mapRamadanDay } = require('./ramadan-user-calendar');

const CITY = process.env.RAMADAN_CITY || 'Gabes';
const configuredYear = process.env.RAMADAN_TIMETABLE_YEAR
  ? Number(process.env.RAMADAN_TIMETABLE_YEAR)
  : null;
const datasetCache = new Map();

function getCityRecord(city = CITY) {
  const normalized = String(city || '').trim().toLowerCase();
  return getAvailableCities().find((entry) => entry.city.toLowerCase() === normalized) || null;
}

function getTimeZone(city = CITY) {
  const record = getCityRecord(city);
  if (!record) throw new RangeError('No registered timetable or time zone for city: ' + city);
  return record.timezone;
}

function getDatasetForDate(date, city = CITY) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const year = Number(date.slice(0, 4));
  if (configuredYear !== null && configuredYear !== year) return null;
  if (!Number.isInteger(year)) return null;
  const record = getCityRecord(city);
  if (!record) return null;
  const key = record.city.toLowerCase() + ':' + year;
  if (!datasetCache.has(key)) {
    datasetCache.set(key, getDataset({ city: record.city, year }));
  }
  return datasetCache.get(key);
}

function getZonedParts(date = new Date(), timeZone = getTimeZone()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal')
    .map((part) => [part.type, part.value]));
}

function getLocalDate(date = new Date(), city = CITY) {
  const timeZone = getCityRecord(city) ? getTimeZone(city) : city;
  const p = getZonedParts(date, timeZone);
  return p.year + '-' + p.month + '-' + p.day;
}

function getLocalMinutes(date = new Date(), city = CITY) {
  const timeZone = getCityRecord(city) ? getTimeZone(city) : city;
  const p = getZonedParts(date, timeZone);
  return Number(p.hour) * 60 + Number(p.minute);
}

function getDay(date = new Date(), city = CITY, calendarStartDate = null) {
  const localDate = typeof date === 'string' ? date : getLocalDate(date, city);
  const dataset = getDatasetForDate(calendarStartDate || localDate, city);
  if (!dataset) return null;
  const day = calendarStartDate
    ? mapRamadanDay(dataset, localDate, calendarStartDate)
    : dataset.days.find((entry) => entry.date === localDate);
  if (!day) return null;
  return Object.freeze({ ...day, ...getFastingTimes(day) });
}

function getUpcomingPreFajr(date = new Date(), city = CITY, calendarStartDate = null) {
  const localDate = typeof date === 'string' ? date : getLocalDate(date, city);
  if (calendarStartDate) {
    const current = getDay(localDate, city, calendarStartDate);
    if (!current) {
      if (localDate < calendarStartDate) {
        const first = getDay(calendarStartDate, city, calendarStartDate);
        return first ? Object.freeze({
          date: first.date, fajr: first.fajr, reminderTime: first.preFajrReminder
        }) : null;
      }
      return null;
    }
    const now = typeof date === 'string' ? 0 : getLocalMinutes(date, city);
    const [hours, minutes] = current.preFajrReminder.split(':').map(Number);
    if (typeof date === 'string' || now < hours * 60 + minutes) {
      return Object.freeze({
        date: current.date, fajr: current.fajr, reminderTime: current.preFajrReminder
      });
    }
    const next = getDay(addDays(localDate, 1), city, calendarStartDate);
    return next ? Object.freeze({
      date: next.date, fajr: next.fajr, reminderTime: next.preFajrReminder
    }) : null;
  }
  const dataset = getDatasetForDate(localDate, city);
  if (!dataset) return null;
  const index = dataset.days.findIndex((entry) => entry.date === localDate);
  if (index < 0) {
    const first = dataset.days[0];
    if (first && localDate < first.date) {
      const times = getFastingTimes(first);
      return Object.freeze({ date: first.date, fajr: first.fajr, reminderTime: times.preFajrReminder });
    }
    return null;
  }
  const current = dataset.days[index];
  const times = getFastingTimes(current);
  const now = typeof date === 'string' ? 0 : getLocalMinutes(date, city);
  const [hours, minutes] = times.preFajrReminder.split(':').map(Number);
  if (typeof date === 'string' || now < hours * 60 + minutes) {
    return Object.freeze({ date: current.date, fajr: current.fajr, reminderTime: times.preFajrReminder });
  }
  const next = dataset.days[index + 1];
  if (!next) return null;
  const nextTimes = getFastingTimes(next);
  return Object.freeze({ date: next.date, fajr: next.fajr, reminderTime: nextTimes.preFajrReminder });
}

function getEventCountdown(event, date = new Date(), city = CITY, calendarStartDate = null) {
  if (event !== 'imsak' && event !== 'iftar') throw new RangeError('event must be imsak or iftar.');
  const localDate = typeof date === 'string' ? date : getLocalDate(date, city);
  if (calendarStartDate) {
    const current = getDay(localDate, city, calendarStartDate);
    if (!current) return null;
    const now = typeof date === 'string' ? 0 : getLocalMinutes(date, city);
    let targetDay = current;
    let target = current[event];
    let [hours, minutes] = target.split(':').map(Number);
    let targetMinutes = hours * 60 + minutes;
    let remainingMinutes;
    if (typeof date === 'string' || now <= targetMinutes) {
      remainingMinutes = targetMinutes - now;
    } else {
      targetDay = getDay(addDays(localDate, 1), city, calendarStartDate);
      if (!targetDay) return null;
      target = targetDay[event];
      [hours, minutes] = target.split(':').map(Number);
      targetMinutes = hours * 60 + minutes;
      remainingMinutes = 1440 - now + targetMinutes;
    }
    return Object.freeze({
      event, date: targetDay.date, time: target,
      remaining: formatCountdown(remainingMinutes)
    });
  }
  const dataset = getDatasetForDate(localDate, city);
  if (!dataset) return null;
  const index = dataset.days.findIndex((entry) => entry.date === localDate);
  if (index < 0) return null;
  const now = typeof date === 'string' ? 0 : getLocalMinutes(date, city);
  let targetDay = dataset.days[index];
  let target = getFastingTimes(targetDay)[event];
  let [hours, minutes] = target.split(':').map(Number);
  let targetMinutes = hours * 60 + minutes;
  let remainingMinutes;
  if (typeof date === 'string' || now <= targetMinutes) {
    remainingMinutes = targetMinutes - now;
  } else {
    targetDay = dataset.days[index + 1];
    if (!targetDay) return null;
    target = getFastingTimes(targetDay)[event];
    [hours, minutes] = target.split(':').map(Number);
    targetMinutes = hours * 60 + minutes;
    remainingMinutes = 1440 - now + targetMinutes;
  }
  return Object.freeze({ event, date: targetDay.date, time: target, remaining: formatCountdown(remainingMinutes) });
}

function getTimetableAvailability(city = CITY) {
  const record = getCityRecord(city);
  return Object.freeze({
    city: record ? record.city : null,
    years: record ? getAvailableYears(record.city) : Object.freeze([]),
    timeZone: record ? record.timezone : null
  });
}

module.exports = {
  CITY, TIME_ZONE: getCityRecord(CITY)?.timezone || 'Africa/Tunis',
  getCityRecord, getTimeZone, getZonedParts, getLocalDate, getLocalMinutes,
  getDatasetForDate, getDay, getUpcomingPreFajr, getEventCountdown,
  getRamadanCalendar, getTimetableAvailability
};
