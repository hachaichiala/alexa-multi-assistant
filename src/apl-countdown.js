'use strict';

function localDateTimeToEpoch(date, time, timeZone) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date) || !/^\\d{2}:\\d{2}$/.test(time)) {
    throw new RangeError('date and time must use YYYY-MM-DD and HH:mm formats.');
  }
  if (typeof timeZone !== 'string' || !timeZone) {
    throw new RangeError('timeZone must be a non-empty string.');
  }
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (month < 1 || month > 12 || day < 1 || day > 31 ||
      calendarCheck.getUTCFullYear() !== year ||
      calendarCheck.getUTCMonth() !== month - 1 ||
      calendarCheck.getUTCDate() !== day || hour > 23 || minute > 59) {
    throw new RangeError('date or time is outside the valid range.');
  }
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  let epoch = targetUtc;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(epoch))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]));
    const representedUtc = Date.UTC(
      Number(parts.year), Number(parts.month) - 1, Number(parts.day),
      Number(parts.hour), Number(parts.minute), Number(parts.second)
    );
    const correction = targetUtc - representedUtc;
    epoch += correction;
    if (correction === 0) return epoch;
  }
  throw new RangeError('Unable to resolve local time in time zone: ' + timeZone);
}

module.exports = { localDateTimeToEpoch };
