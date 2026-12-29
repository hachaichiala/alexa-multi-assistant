'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isDuplicateReminder, createReminderRecord } = require('../src/reminder-record');

test('recognizes an already scheduled reminder for the same Fajr date and time', () => {
  const existing = { date: '2027-02-08', reminderTime: '05:29' };
  assert.equal(isDuplicateReminder(existing, { date: '2027-02-08', reminderTime: '05:29' }), true);
});

test('allows a reminder when the date or reminder time changes', () => {
  const existing = { date: '2027-02-08', reminderTime: '05:29' };
  assert.equal(isDuplicateReminder(existing, { date: '2027-02-09', reminderTime: '05:28' }), false);
  assert.equal(isDuplicateReminder(existing, { date: '2027-02-08', reminderTime: '05:28' }), false);
});

test('does not treat missing records as duplicates', () => {
  assert.equal(isDuplicateReminder(null, { date: '2027-02-08', reminderTime: '05:29' }), false);
});

test('creates a minimal persistent record after successful scheduling', () => {
  const record = createReminderRecord(
    { date: '2027-02-08', reminderTime: '05:29' },
    { trigger: { scheduledTime: '2027-02-08T05:29:00' } },
    '2026-12-29T20:00:00.000Z'
  );
  assert.deepEqual(record, {
    date: '2027-02-08',
    reminderTime: '05:29',
    scheduledTime: '2027-02-08T05:29:00',
    createdAt: '2026-12-29T20:00:00.000Z'
  });
});

test('rejects incomplete reminder records', () => {
  assert.throws(() => createReminderRecord(null, {}), /pending reminder/);
  assert.throws(() => createReminderRecord(
    { date: '2027-02-08', reminderTime: '05:29' }, {}
  ), /scheduled reminder payload/);
});
