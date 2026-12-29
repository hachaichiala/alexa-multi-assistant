'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  listDatasets,
  getAvailableCities,
  getAvailableYears,
  getDataset
} = require('../src/dataset-registry');

test('lists registered city and year datasets with provenance metadata', () => {
  const entries = listDatasets();
  assert.ok(entries.some((entry) =>
    entry.id === 'gabes-2026' &&
    entry.city === 'Gabes' &&
    entry.country === 'TN' &&
    entry.timezone === 'Africa/Tunis' &&
    entry.year === 2026 &&
    entry.file === 'gabes-2026-ramadan.json'
  ));
});

test('returns unique selectable cities with their registered years', () => {
  assert.deepEqual(getAvailableCities(), [{
    city: 'Gabes',
    country: 'TN',
    timezone: 'Africa/Tunis',
    years: [2026]
  }]);
});

test('returns only registered years for a selected city', () => {
  assert.deepEqual(getAvailableYears('gabes'), [2026]);
  assert.deepEqual(getAvailableYears('Sousse'), []);
  assert.deepEqual(getAvailableYears(''), []);
  assert.ok(Object.isFrozen(getAvailableYears('Gabes')));
});

test('loads and validates the registered Gabes 2026 timetable', () => {
  const dataset = getDataset({ city: 'Gabes', year: 2026 });
  assert.equal(dataset.registryId, 'gabes-2026');
  assert.equal(dataset.days.length, 30);
  assert.equal(dataset.days[0].date, '2026-02-17');
  assert.equal(dataset.days[0].fajr, '05:39');
});

test('returns null for a city or year without a registered timetable', () => {
  assert.equal(getDataset({ city: 'Sousse', year: 2026 }), null);
  assert.equal(getDataset({ city: 'Gabes', year: 2027 }), null);
});

test('rejects invalid year selection', () => {
  assert.throws(() => getDataset({ city: 'Gabes', year: 2201 }), /year must be an integer/);
});
