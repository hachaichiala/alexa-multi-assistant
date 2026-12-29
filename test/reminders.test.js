'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPreFajrReminder, TIME_ZONE, REMINDER_LOCALE } = require('../src/reminders');

test('builds a pre-Fajr reminder ten minutes before Fajr', () => {
  const body = buildPreFajrReminder({
    date: '2026-03-01',
    fajr: '05:25',
    requestTime: '2026-02-28T18:00:00.000Z'
  });
  assert.equal(body.trigger.scheduledTime, '2026-03-01T05:15:00');
  assert.equal(body.trigger.timeZoneId, TIME_ZONE);
  assert.equal(body.alertInfo.spokenInfo.content[0].locale, REMINDER_LOCALE);
  assert.equal(body.pushNotification.status, 'ENABLED');
});

test('handles a reminder time crossing midnight', () => {
  const body = buildPreFajrReminder({
    date: '2026-03-01',
    fajr: '00:05',
    requestTime: '2026-02-28T18:00:00.000Z'
  });
  assert.equal(body.trigger.scheduledTime, '2026-02-28T23:55:00');
});

test('rejects invalid reminder inputs', () => {
  assert.throws(() => buildPreFajrReminder({
    date: '2026-03-01', fajr: '25:00', requestTime: '2026-02-28T18:00:00Z'
  }), /HH:MM/);
  assert.throws(() => buildPreFajrReminder({
    date: '01-03-2026', fajr: '05:25', requestTime: '2026-02-28T18:00:00Z'
  }), /YYYY-MM-DD/);
});

test('uses the selected city IANA timezone for an absolute reminder', () => {
  const body = buildPreFajrReminder({
    date: '2026-03-01',
    fajr: '05:25',
    requestTime: '2026-02-28T18:00:00.000Z',
    timeZone: 'Africa/Tunis'
  });
  assert.equal(body.trigger.timeZoneId, 'Africa/Tunis');
});

test('rejects an invalid city timezone instead of scheduling in a fallback zone', () => {
  assert.throws(() => buildPreFajrReminder({
    date: '2026-03-01',
    fajr: '05:25',
    requestTime: '2026-02-28T18:00:00.000Z',
    timeZone: 'Invalid/City'
  }), /valid IANA time zone/);
});
