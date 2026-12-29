'use strict';

function isDuplicateReminder(existing, pending) {
  if (!existing || !pending) return false;
  return existing.date === pending.date &&
    existing.reminderTime === pending.reminderTime;
}

function createReminderRecord(pending, reminder, createdAt = new Date().toISOString()) {
  if (!pending || typeof pending.date !== 'string' || typeof pending.reminderTime !== 'string') {
    throw new TypeError('A dated pending reminder is required.');
  }
  if (!reminder || !reminder.trigger || typeof reminder.trigger.scheduledTime !== 'string') {
    throw new TypeError('A scheduled reminder payload is required.');
  }
  if (Number.isNaN(Date.parse(createdAt))) {
    throw new TypeError('createdAt must be a valid timestamp.');
  }
  return Object.freeze({
    date: pending.date,
    reminderTime: pending.reminderTime,
    scheduledTime: reminder.trigger.scheduledTime,
    createdAt: new Date(createdAt).toISOString()
  });
}

module.exports = { isDuplicateReminder, createReminderRecord };
