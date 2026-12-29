'use strict';

function minutesUntil(target, now) {
  if (!Number.isInteger(target) || target < 0 || target >= 1440) {
    throw new RangeError('target must be minutes since midnight.');
  }
  if (!Number.isInteger(now) || now < 0 || now >= 1440) {
    throw new RangeError('now must be minutes since midnight.');
  }
  return (target - now + 1440) % 1440;
}

function formatCountdown(totalMinutes) {
  if (!Number.isInteger(totalMinutes) || totalMinutes < 0) {
    throw new RangeError('totalMinutes must be a non-negative integer.');
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return { hours, minutes, text: hours + 'h ' + String(minutes).padStart(2, '0') + 'm' };
}

module.exports = { minutesUntil, formatCountdown };
