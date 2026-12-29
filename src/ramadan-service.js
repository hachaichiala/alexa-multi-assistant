'use strict';

const { getDataset, getAvailableCities, getAvailableYears } = require('./dataset-registry');
const { getFastingTimes } = require('./timetable');
const { formatCountdown } = require('./countdown');
const { getRamadanCalendar } = require('./ramadan-calendar');

const CITY = process.env.RAMADAN_CITY || 'Gabes';
const cityRecord = getAvailableCities().find((entry) =>
  entry.city.toLowerCase() === CITY.trim().toLowerCase()
);
const TIME_ZONE = cityRecord ? cityRecord.timezone : 'Africa/Tunis';
const configuredYear = process.env.RAMADAN_TIMETABLE_YEAR
  ? Number(process.env.RAMADAN_TIMETABLE_YEAR)
  : null;
const datasetCache = new Map();

function getDatasetForDate(date) {
  const year = Number(date.slice(0, 4));
  if (configuredYear !== null && configuredYear !== year) return null;
  if (!Number.isInteger(year)) return null;
  if (!datasetCache.has(year)) {
    datasetCache.set(year, getDataset({ city: CITY, year }));
  }
  return datasetCache.get(year);
}

function getZonedParts(date = new Date(), timeZone = TIME_ZONE) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal')
    .map((part) => [part.type, part.value]));
}

function getLocalDate(date = new Date(), timeZone = TIME_ZONE) {
  const p = getZonedParts(date, timeZone);
  return p.year + '-' + p.month + '-' + p.day;
}

function getLocalMinutes(date = new Date(), timeZone = TIME_ZONE) {
  const p = getZonedParts(date, timeZone);
  return Number(p.hour) * 60 + Number(p.minute);
}

function getDay(date = new Date()) {
  const localDate = typeof date === 'string' ? date : getLocalDate(date);
  const dataset = getDatasetForDate(localDate);
  if (!dataset) return null;
  const day = dataset.days.find((entry) => entry.date === localDate);
  if (!day) return null;
  return Object.freeze({ ...day, ...getFastingTimes(day) });
}

function getUpcomingPreFajr(date = new Date()) {
  const localDate = typeof date === 'string' ? date : getLocalDate(date);
  const dataset = getDatasetForDate(localDate);
  if (!dataset) return null;
  const index = dataset.days.findIndex((entry) => entry.date === localDate);
  if (index < 0) {
    const first = dataset.days[0];
    if (first && localDate < first.date) {
      const firstTimes = getFastingTimes(first);
      return Object.freeze({ date: first.date, fajr: first.fajr, reminderTime: firstTimes.preFajrReminder });
    }
    return null;
  }

  const current = dataset.days[index];
  const currentTimes = getFastingTimes(current);
  const now = typeof date === 'string' ? 0 : getLocalMinutes(date);
  const [hours, minutes] = currentTimes.preFajrReminder.split(':').map(Number);
  if (typeof date === 'string' || now < hours * 60 + minutes) {
    return Object.freeze({ date: current.date, fajr: current.fajr, reminderTime: currentTimes.preFajrReminder });
  }

  const next = dataset.days[index + 1];
  if (!next) return null;
  const nextTimes = getFastingTimes(next);
  return Object.freeze({ date: next.date, fajr: next.fajr, reminderTime: nextTimes.preFajrReminder });
}

function getEventCountdown(event, date = new Date()) {
  if (event !== 'imsak' && event !== 'iftar') {
    throw new RangeError('event must be imsak or iftar.');
  }
  const localDate = typeof date === 'string' ? date : getLocalDate(date);
  const dataset = getDatasetForDate(localDate);
  if (!dataset) return null;
  const index = dataset.days.findIndex((entry) => entry.date === localDate);
  if (index < 0) return null;

  const now = typeof date === 'string' ? 0 : getLocalMinutes(date);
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

  return Object.freeze({
    event,
    date: targetDay.date,
    time: target,
    remaining: formatCountdown(remainingMinutes)
  });
}

function getTimetableAvailability() {
  return Object.freeze({
    city: CITY,
    years: getAvailableYears(CITY),
    timeZone: TIME_ZONE
  });
}

module.exports = {
  TIME_ZONE,
  getZonedParts,
  getLocalDate,
  getLocalMinutes,
  getDay,
  getUpcomingPreFajr,
  getEventCountdown,
  getRamadanCalendar,
  getTimetableAvailability
};
