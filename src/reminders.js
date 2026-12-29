'use strict';

const DEFAULT_TIME_ZONE = 'Africa/Tunis';
const REMINDER_LOCALE = 'ar-SA';

function validateTime(value) {
  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new TypeError('fajr must use HH:MM in 24-hour time.');
  }
}

function shiftDate(date, offsetDays) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + offsetDays);
  return value.toISOString().slice(0, 10);
}

function buildPreFajrReminder({ date, fajr, requestTime, timeZone = DEFAULT_TIME_ZONE }) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new TypeError('date must use YYYY-MM-DD.');
  validateTime(fajr);
  if (typeof requestTime !== 'string' || Number.isNaN(Date.parse(requestTime))) throw new TypeError('requestTime must be a valid ISO timestamp.');
  if (typeof timeZone !== 'string' || !timeZone.trim()) throw new TypeError('timeZone must be a valid IANA time zone.');
  try { new Intl.DateTimeFormat('en', { timeZone }).format(new Date(requestTime)); }
  catch { throw new TypeError('timeZone must be a valid IANA time zone.'); }

  const [hour, minute] = fajr.split(':').map(Number);
  const fajrMinutes = hour * 60 + minute;
  const total = fajrMinutes - 10;
  const reminderDate = total < 0 ? shiftDate(date, -1) : date;
  const normalized = (total + 1440) % 1440;
  const reminderTime = String(Math.floor(normalized / 60)).padStart(2, '0') + ':' + String(normalized % 60).padStart(2, '0');

  return Object.freeze({
    requestTime: new Date(requestTime).toISOString().replace(/\.\d{3}Z$/, 'Z'),
    trigger: {
      type: 'SCHEDULED_ABSOLUTE',
      scheduledTime: reminderDate + 'T' + reminderTime + ':00',
      timeZoneId: timeZone
    },
    alertInfo: { spokenInfo: { content: [{ locale: REMINDER_LOCALE, text: 'تنبيه: بقيت عشر دقائق على أذان الفجر. حان وقت الإمساك.' }] } },
    pushNotification: { status: 'ENABLED' }
  });
}

module.exports = { TIME_ZONE: DEFAULT_TIME_ZONE, REMINDER_LOCALE, buildPreFajrReminder };
