'use strict';

const DEFAULT_REMINDER_MINUTES = 10;
const { isValidDate } = require('./ramadan-user-calendar');

function findCityRecord(requestedCity, cities = []) {
  const normalized = typeof requestedCity === 'string' ? requestedCity.trim().toLocaleLowerCase() : '';
  if (!normalized || !Array.isArray(cities)) return null;
  return cities.find((entry) => [entry.city, entry.arabicName, ...(entry.aliases || [])]
    .some((name) => typeof name === 'string' && name.trim().toLocaleLowerCase() === normalized)) || null;
}

function normalizeUserSettings(settings = {}, cities = []) {
  const available = Array.isArray(cities) ? cities : [];
  const cityRecord = findCityRecord(settings.city, available) ||
    available.find((entry) => entry.city.toLowerCase() === 'gabes') ||
    available[0];

  if (!cityRecord) {
    return Object.freeze({
      city: null,
      country: null,
      timezone: null,
      preFajrReminderEnabled: false,
      reminderMinutes: DEFAULT_REMINDER_MINUTES,
      ramadanStartDate: null,
      ramadanStartDateStatus: null,
      ramadanStartDateSource: null,
      ramadanStartDateConfirmedAt: null
    });
  }

  return Object.freeze({
    city: cityRecord.city,
    country: cityRecord.country,
    timezone: cityRecord.timezone,
    preFajrReminderEnabled: settings.preFajrReminderEnabled === true,
    reminderMinutes: DEFAULT_REMINDER_MINUTES,
    ramadanStartDate: isValidDate(settings.ramadanStartDate) ? settings.ramadanStartDate : null,
    ramadanStartDateStatus: settings.ramadanStartDateStatus === 'user-confirmed' ? 'user-confirmed' : null,
    ramadanStartDateSource: typeof settings.ramadanStartDateSource === 'string'
      ? settings.ramadanStartDateSource.slice(0, 200) : null,
    ramadanStartDateConfirmedAt: typeof settings.ramadanStartDateConfirmedAt === 'string'
      ? settings.ramadanStartDateConfirmedAt : null
  });
}

function updateUserSettings(current = {}, changes = {}, cities = []) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    throw new TypeError('User settings changes must be an object.');
  }

  const available = Array.isArray(cities) ? cities : [];
  const next = { ...current };

  if (Object.hasOwn(changes, 'city')) {
    if (typeof changes.city !== 'string' || !changes.city.trim()) {
      throw new TypeError('City must be a non-empty registered city name.');
    }
    const selected = findCityRecord(changes.city, available);
    if (!selected) {
      throw new RangeError('The selected city has no registered prayer timetable.');
    }
    next.city = selected.city;
  }

  if (Object.hasOwn(changes, 'preFajrReminderEnabled')) {
    if (typeof changes.preFajrReminderEnabled !== 'boolean') {
      throw new TypeError('Pre-Fajr reminder preference must be boolean.');
    }
    next.preFajrReminderEnabled = changes.preFajrReminderEnabled;
  }

  if (Object.hasOwn(changes, 'ramadanStartDate')) {
    if (changes.ramadanStartDate !== null && !isValidDate(changes.ramadanStartDate)) {
      throw new TypeError('Ramadan start date must be a valid YYYY-MM-DD date.');
    }
    next.ramadanStartDate = changes.ramadanStartDate;
  }

  if (Object.hasOwn(changes, 'ramadanStartDateStatus')) {
    if (changes.ramadanStartDateStatus !== null && changes.ramadanStartDateStatus !== 'user-confirmed') {
      throw new TypeError('Ramadan start date status must be user-confirmed or null.');
    }
    next.ramadanStartDateStatus = changes.ramadanStartDateStatus;
  }

  if (Object.hasOwn(changes, 'ramadanStartDateSource')) {
    if (changes.ramadanStartDateSource !== null &&
        (typeof changes.ramadanStartDateSource !== 'string' || !changes.ramadanStartDateSource.trim())) {
      throw new TypeError('Ramadan start date source must be a non-empty string or null.');
    }
    next.ramadanStartDateSource = changes.ramadanStartDateSource;
  }

  if (Object.hasOwn(changes, 'ramadanStartDateConfirmedAt')) {
    if (changes.ramadanStartDateConfirmedAt !== null &&
        (typeof changes.ramadanStartDateConfirmedAt !== 'string' ||
         Number.isNaN(Date.parse(changes.ramadanStartDateConfirmedAt)))) {
      throw new TypeError('Ramadan start date confirmation timestamp must be valid or null.');
    }
    next.ramadanStartDateConfirmedAt = changes.ramadanStartDateConfirmedAt;
  }

  return normalizeUserSettings(next, available);
}

module.exports = { DEFAULT_REMINDER_MINUTES, findCityRecord, normalizeUserSettings, updateUserSettings };
