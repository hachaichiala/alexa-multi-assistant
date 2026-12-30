'use strict';

const path = require('node:path');
const registry = require('../data/registry.json');
const { createTimetable } = require('./timetable');
const { validateDatasetData } = require('./dataset-validator');

const RUNTIME_DATASET_STATUSES = new Set(['verified-local', 'transcribed-with-source-conflict']);

const DATA_DIRECTORY = path.resolve(__dirname, '..', 'data');

function validateRegistryEntries(entries) {
  if (!Array.isArray(entries)) {
    throw new TypeError('Dataset registry must contain a datasets array.');
  }

  const ids = new Set();
  const keys = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim() ||
        typeof entry.city !== 'string' || !entry.city.trim() ||
        typeof entry.country !== 'string' || !/^[A-Z]{2}$/.test(entry.country) ||
        typeof entry.timezone !== 'string' || typeof entry.file !== 'string' ||
        !Number.isInteger(entry.year) || entry.year < 1900 || entry.year > 2200 ||
        typeof entry.source !== 'string' || !entry.source.trim() ||
        typeof entry.status !== 'string' || !RUNTIME_DATASET_STATUSES.has(entry.status)) {
      throw new TypeError('Dataset registry contains an invalid entry.');
    }

    if (Object.hasOwn(entry, 'arabicName') &&
        (typeof entry.arabicName !== 'string' || !entry.arabicName.trim())) {
      throw new TypeError('Dataset registry contains an invalid Arabic city name.');
    }
    if (Object.hasOwn(entry, 'aliases') &&
        (!Array.isArray(entry.aliases) || entry.aliases.some((alias) =>
          typeof alias !== 'string' || !alias.trim()
        ))) {
      throw new TypeError('Dataset registry contains invalid city aliases.');
    }

    if (ids.has(entry.id)) throw new TypeError('Dataset registry contains a duplicate id.');
    ids.add(entry.id);

    const key = entry.city.trim().toLowerCase() + ':' + entry.year;
    if (keys.has(key)) throw new TypeError('Dataset registry contains a duplicate city and year.');
    keys.add(key);

    if (path.basename(entry.file) !== entry.file || !/^[a-z0-9][a-z0-9._-]*\.json$/i.test(entry.file)) {
      throw new TypeError('Dataset file must be a JSON filename inside the data directory.');
    }

    try {
      new Intl.DateTimeFormat('en', { timeZone: entry.timezone });
    } catch {
      throw new TypeError('Dataset registry contains an invalid IANA timezone.');
    }
  }
  return true;
}

function validateRegistry() {
  if (!registry || !Array.isArray(registry.datasets)) {
    throw new TypeError('Dataset registry must contain a datasets array.');
  }
  validateRegistryEntries(registry.datasets);
}

validateRegistry();

function listDatasets() {
  return Object.freeze(registry.datasets.map((entry) => Object.freeze({ ...entry })));
}

function getAvailableCities() {
  const cities = new Map();
  for (const entry of registry.datasets) {
    const key = entry.city.trim().toLowerCase();
    const current = cities.get(key);
    if (current && (current.country !== entry.country || current.timezone !== entry.timezone ||
        (current.arabicName && entry.arabicName && current.arabicName !== entry.arabicName))) {
      throw new TypeError('A city has conflicting registry metadata across years.');
    }
    const aliases = [...new Set([
      ...(current ? current.aliases : []),
      ...(Array.isArray(entry.aliases) ? entry.aliases : [])
    ])];
    const years = [...new Set([
      ...(current ? current.years : []),
      entry.year
    ])].sort((a, b) => a - b);
    cities.set(key, Object.freeze({
      city: current ? current.city : entry.city,
      country: entry.country,
      timezone: entry.timezone,
      ...(entry.arabicName || (current && current.arabicName)
        ? { arabicName: entry.arabicName || current.arabicName }
        : {}),
      aliases: Object.freeze(aliases),
      years: Object.freeze(years)
    }));
  }
  return Object.freeze([...cities.values()]);
}

function getAvailableYears(city) {
  const normalizedCity = String(city || '').trim().toLowerCase();
  if (!normalizedCity) return Object.freeze([]);
  return Object.freeze(registry.datasets
    .filter((entry) => entry.city.trim().toLowerCase() === normalizedCity)
    .map((entry) => entry.year)
    .sort((a, b) => a - b));
}

function expandCompactTimetable(data) {
  const packed = data && data.compact_timetable;
  if (!packed) return data;
  const fields = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  if (packed.encoding !== 'int8-delta-minutes-v1' ||
      !Array.isArray(packed.fields) || packed.fields.join(',') !== fields.join(',') ||
      !Array.isArray(packed.first_day) || packed.first_day.length !== fields.length ||
      !Number.isInteger(packed.day_count) || packed.day_count < 1 ||
      typeof packed.start_date !== 'string' || typeof packed.deltas !== 'string') {
    throw new TypeError('Compact timetable metadata is invalid.');
  }
  const deltas = Buffer.from(packed.deltas, 'base64');
  if (deltas.length !== (packed.day_count - 1) * fields.length) {
    throw new RangeError('Compact timetable delta count does not match its day count.');
  }
  const values = packed.first_day.slice();
  if (values.some((value) => !Number.isInteger(value) || value < 0 || value >= 1440)) {
    throw new RangeError('Compact timetable contains an invalid first-day time.');
  }
  const days = [];
  const start = new Date(packed.start_date + 'T00:00:00.000Z');
  for (let index = 0; index < packed.day_count; index += 1) {
    if (index > 0) {
      for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex += 1) {
        values[fieldIndex] += deltas.readInt8((index - 1) * fields.length + fieldIndex);
        if (values[fieldIndex] < 0 || values[fieldIndex] >= 1440) {
          throw new RangeError('Compact timetable contains a time outside the day.');
        }
      }
    }
    const date = new Date(start.getTime());
    date.setUTCDate(date.getUTCDate() + index);
    const day = { date: date.toISOString().slice(0, 10) };
    fields.forEach((field, fieldIndex) => {
      day[field] = String(Math.floor(values[fieldIndex] / 60)).padStart(2, '0') + ':' +
        String(values[fieldIndex] % 60).padStart(2, '0');
    });
    days.push(day);
  }
  const expanded = { ...data, days };
  delete expanded.compact_timetable;
  return expanded;
}

function getDataset(options = {}) {
  const city = String(options.city || 'Gabes').trim().toLowerCase();
  const year = Number(options.year || 2026);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new RangeError('Dataset year must be an integer from 1900 to 2200.');
  }

  const entry = registry.datasets.find((item) =>
    item.city.trim().toLowerCase() === city && item.year === year
  );
  if (!entry) return null;

  const filePath = path.resolve(DATA_DIRECTORY, entry.file);
  if (!filePath.startsWith(DATA_DIRECTORY + path.sep)) {
    throw new TypeError('Dataset file must remain inside the data directory.');
  }
  const data = expandCompactTimetable(require(filePath));
  if (data.city !== entry.city || data.country !== entry.country ||
      data.timezone !== entry.timezone || data.year !== entry.year ||
      data.verification !== entry.status) {
    throw new TypeError('Dataset metadata does not match its registry entry.');
  }

  validateDatasetData(data);
  const days = createTimetable(data.days);
  if (days.length === 0) throw new TypeError('A prayer timetable dataset must contain at least one day.');

  return Object.freeze({
    ...data,
    days,
    registryId: entry.id,
    registryStatus: entry.status
  });
}

module.exports = { listDatasets, getAvailableCities, getAvailableYears, getDataset, validateRegistryEntries };
