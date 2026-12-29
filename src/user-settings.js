'use strict';

const DEFAULT_REMINDER_MINUTES = 10;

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
      reminderMinutes: DEFAULT_REMINDER_MINUTES
    });
  }

  return Object.freeze({
    city: cityRecord.city,
    country: cityRecord.country,
    timezone: cityRecord.timezone,
    preFajrReminderEnabled: settings.preFajrReminderEnabled === true,
    reminderMinutes: DEFAULT_REMINDER_MINUTES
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

  return normalizeUserSettings(next, available);
}

module.exports = { DEFAULT_REMINDER_MINUTES, findCityRecord, normalizeUserSettings, updateUserSettings };
