'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  listDatasets,
  getAvailableCities,
  getAvailableYears,
  getDataset,
  validateRegistryEntries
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
    arabicName: 'قابس',
    aliases: ['مدينة قابس'],
    years: [2026, 2027]
  }]);
});

test('returns only registered years for a selected city', () => {
  assert.deepEqual(getAvailableYears('gabes'), [2026, 2027]);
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

test('loads all 365 dates from the registered compact Gabes 2027 annual timetable', () => {
  assert.equal(getDataset({ city: 'Sousse', year: 2026 }), null);
  const dataset = getDataset({ city: 'Gabes', year: 2027 });
  assert.equal(dataset.registryId, 'gabes-2027-local-reference');
  assert.equal(dataset.days.length, 365);
  assert.equal(dataset.days[0].date, '2027-01-01');
  assert.equal(dataset.days[0].fajr, '05:55');
  assert.equal(dataset.days[37].date, '2027-02-07');
  assert.equal(dataset.days[38].date, '2027-02-08');
  assert.equal(dataset.days[38].fajr, '05:47');
  assert.equal(dataset.days[67].date, '2027-03-09');
  assert.equal(dataset.days[364].date, '2027-12-31');
  assert.equal(dataset.days[364].maghrib, '17:23');
});

test('rejects invalid year selection', () => {
  assert.throws(() => getDataset({ city: 'Gabes', year: 2201 }), /year must be an integer/);
});

test('rejects calculated-unverified candidates from the runtime registry', () => {
  const entry = { ...listDatasets()[0], status: 'calculated-unverified' };
  assert.throws(() => validateRegistryEntries([entry]), /invalid entry/);
});

test('rejects unknown runtime trust statuses', () => {
  const entry = { ...listDatasets()[0], status: 'pending-review' };
  assert.throws(() => validateRegistryEntries([entry]), /invalid entry/);
});

test('rejects duplicate city-year records and missing provenance', () => {
  const entry = listDatasets()[0];
  assert.throws(() => validateRegistryEntries([entry, { ...entry, id: 'gabes-2026-copy' }]), /duplicate city and year/);
  assert.throws(() => validateRegistryEntries([{ ...entry, source: '' }]), /invalid entry/);
});


test('rejects malformed Arabic city labels and aliases', () => {
  const entry = listDatasets()[0];
  assert.throws(() => validateRegistryEntries([{ ...entry, arabicName: '' }]), /invalid Arabic city name/);
  assert.throws(() => validateRegistryEntries([{ ...entry, aliases: 'قابس' }]), /invalid city aliases/);
  assert.throws(() => validateRegistryEntries([{ ...entry, aliases: [''] }]), /invalid city aliases/);
});
