'use strict';

const path = require('node:path');
const registry = require('../data/registry.json');
const { createTimetable } = require('./timetable');

function listDatasets() {
  return Object.freeze(registry.datasets.map((entry) => Object.freeze({ ...entry })));
}

function getDataset(options = {}) {
  const city = String(options.city || 'gabes').trim().toLowerCase();
  const year = Number(options.year || 2026);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new RangeError('Dataset year must be an integer from 1900 to 2200.');
  }

  const entry = registry.datasets.find((item) =>
    item.city.toLowerCase() === city && item.year === year
  );
  if (!entry) return null;

  const data = require(path.join('../data', entry.file));
  if (data.city !== entry.city || data.country !== entry.country ||
      data.timezone !== entry.timezone || data.year !== entry.year) {
    throw new TypeError('Dataset metadata does not match its registry entry.');
  }

  const days = createTimetable(data.days);
  if (days.length === 0) throw new TypeError('A prayer timetable dataset must contain at least one day.');

  return Object.freeze({
    ...data,
    days,
    registryId: entry.id,
    registryStatus: entry.status
  });
}

module.exports = { listDatasets, getDataset };
