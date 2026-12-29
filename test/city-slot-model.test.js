'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const registry = require('../data/registry.json');
const model = require('../skill-package/interactionModels/ar-SA.json');
const { buildSupportedCityValues, syncSupportedCitySlot } = require('../src/city-slot-model');

test('keeps the Arabic voice city slot synchronized with the current runtime registry', () => {
  const synced = syncSupportedCitySlot(model, registry.datasets);
  const values = synced.interactionModel.languageModel.types
    .find((type) => type.name === 'SupportedCity').values;
  assert.deepEqual(values, model.interactionModel.languageModel.types
    .find((type) => type.name === 'SupportedCity').values);
  assert.deepEqual(values, [{ name: { value: 'قابس', synonyms: ['Gabes', 'مدينة قابس'] } }]);
});

test('adds new approved registry cities and aliases without duplicating years', () => {
  const entries = [
    ...registry.datasets,
    {
      id: 'sousse-2027',
      city: 'Sousse',
      arabicName: 'سوسة',
      aliases: ['سوسه', 'Susa'],
      year: 2027
    },
    {
      id: 'sousse-2028',
      city: 'Sousse',
      arabicName: 'سوسة',
      aliases: ['Susa'],
      year: 2028
    }
  ];
  const values = buildSupportedCityValues(entries);
  assert.deepEqual(values, [
    { name: { value: 'سوسة', synonyms: ['Sousse', 'سوسه', 'Susa'] } },
    { name: { value: 'قابس', synonyms: ['Gabes', 'مدينة قابس'] } }
  ]);
});

test('does not mutate the source interaction model', () => {
  const before = structuredClone(model);
  const updated = syncSupportedCitySlot(model, [
    ...registry.datasets,
    { id: 'test', city: 'Sfax', arabicName: 'صفاقس', year: 2027 }
  ]);
  assert.deepEqual(model, before);
  assert.notDeepEqual(updated, model);
});

test('rejects malformed city entries and missing slot definitions', () => {
  assert.throws(() => buildSupportedCityValues([{ city: '' }]), /city name/);
  const missing = structuredClone(model);
  missing.interactionModel.languageModel.types = [];
  assert.throws(() => syncSupportedCitySlot(missing, registry.datasets), /SupportedCity/);
});

test('rejects conflicting Arabic labels for the same city across years', () => {
  assert.throws(() => buildSupportedCityValues([
    { city: 'Sousse', arabicName: 'سوسة', year: 2027 },
    { city: 'Sousse', arabicName: 'سوسا', year: 2028 }
  ]), /conflicting Arabic display names/);
});
