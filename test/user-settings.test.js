'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeUserSettings, updateUserSettings, DEFAULT_REMINDER_MINUTES } = require('../src/user-settings');

const cities = [
  { city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis', arabicName: 'قابس', aliases: ['مدينة قابس'], years: [2026] }
];

test('creates safe defaults from a registered city and its time zone', () => {
  assert.deepEqual(normalizeUserSettings({}, cities), {
    city: 'Gabes',
    country: 'TN',
    timezone: 'Africa/Tunis',
    preFajrReminderEnabled: false,
    reminderMinutes: 10
  });
});

test('normalizes saved city names and derives timezone from the registry', () => {
  const settings = normalizeUserSettings({
    city: 'gAbEs',
    timezone: 'UTC',
    preFajrReminderEnabled: true,
    reminderMinutes: 1
  }, cities);
  assert.equal(settings.city, 'Gabes');
  assert.equal(settings.timezone, 'Africa/Tunis');
  assert.equal(settings.preFajrReminderEnabled, true);
  assert.equal(settings.reminderMinutes, DEFAULT_REMINDER_MINUTES);
});

test('rejects city selections without a registered timetable', () => {
  assert.throws(() => updateUserSettings({}, { city: 'Sousse' }, cities),
    /no registered prayer timetable/);
});

test('updates reminder preference without allowing unsafe values', () => {
  const enabled = updateUserSettings({}, { preFajrReminderEnabled: true }, cities);
  assert.equal(enabled.preFajrReminderEnabled, true);
  assert.throws(() => updateUserSettings({}, { preFajrReminderEnabled: 'yes' }, cities),
    /must be boolean/);
});

test('does not invent a default city when the registry is empty', () => {
  assert.deepEqual(normalizeUserSettings({}, []), {
    city: null,
    country: null,
    timezone: null,
    preFajrReminderEnabled: false,
    reminderMinutes: 10
  });
});


test('resolves canonical, Arabic, and registered alias city names', () => {
  assert.equal(normalizeUserSettings({ city: 'مدينة قابس' }, cities).city, 'Gabes');
  assert.equal(updateUserSettings({}, { city: 'قابس' }, cities).city, 'Gabes');
  assert.equal(updateUserSettings({}, { city: 'Gabes' }, cities).city, 'Gabes');
});
