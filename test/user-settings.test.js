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
    reminderMinutes: 10,
    ramadanStartDate: null,
    ramadanStartDateStatus: null,
    ramadanStartDateSource: null,
    ramadanStartDateConfirmedAt: null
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
    reminderMinutes: 10,
    ramadanStartDate: null,
    ramadanStartDateStatus: null,
    ramadanStartDateSource: null,
    ramadanStartDateConfirmedAt: null
  });
});


test('resolves canonical, Arabic, and registered alias city names', () => {
  assert.equal(normalizeUserSettings({ city: 'مدينة قابس' }, cities).city, 'Gabes');
  assert.equal(updateUserSettings({}, { city: 'قابس' }, cities).city, 'Gabes');
  assert.equal(updateUserSettings({}, { city: 'Gabes' }, cities).city, 'Gabes');
});


test('persists a valid user-confirmed Ramadan start date and its audit details', () => {
  const saved = updateUserSettings({}, {
    ramadanStartDate: '2027-02-09',
    ramadanStartDateStatus: 'user-confirmed',
    ramadanStartDateSource: 'Alexa voice confirmation',
    ramadanStartDateConfirmedAt: '2027-01-01T10:00:00.000Z'
  }, cities);
  assert.equal(saved.ramadanStartDate, '2027-02-09');
  assert.equal(saved.ramadanStartDateStatus, 'user-confirmed');
  assert.equal(saved.ramadanStartDateSource, 'Alexa voice confirmation');
  assert.equal(saved.ramadanStartDateConfirmedAt, '2027-01-01T10:00:00.000Z');
});

test('rejects invalid user-confirmed Ramadan dates and status values', () => {
  assert.throws(() => updateUserSettings({}, { ramadanStartDate: '2027-02-30' }, cities),
    /valid YYYY-MM-DD/);
  assert.throws(() => updateUserSettings({}, { ramadanStartDateStatus: 'official' }, cities),
    /user-confirmed or null/);
});
