'use strict';

const dataset = require('../data/gabes-2026-ramadan.json');
const { getFastingTimes } = require('./timetable');
const { minutesUntil, formatCountdown } = require('./countdown');

const TIME_ZONE = dataset.timezone || 'Africa/Tunis';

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
  const day = dataset.days.find((entry) => entry.date === localDate);
  if (!day) return null;
  return Object.freeze({ ...day, ...getFastingTimes(day) });
}

function getEventCountdown(event, date = new Date()) {
  const day = getDay(date);
  if (!day) return null;
  const target = event === 'imsak' ? day.imsak : event === 'iftar' ? day.iftar : null;
  if (!target) throw new RangeError('event must be imsak or iftar.');
  const [hours, minutes] = target.split(':').map(Number);
  return Object.freeze({
    event,
    time: target,
    remaining: formatCountdown(minutesUntil(hours * 60 + minutes, getLocalMinutes(date)))
  });
}

module.exports = { TIME_ZONE, getZonedParts, getLocalDate, getLocalMinutes, getDay, getEventCountdown };
