'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dataset = require('../data/gabes-2026-ramadan.json');
const { sha256Dataset } = require('../src/human-approval-validator');
const { prepareRegistryEntry } = require('../src/registry-promotion-validator');

function candidate() {
  return { ...dataset, verification: 'calculated-unverified' };
}
function review(status = 'PASS') {
  return { city: dataset.city, country: dataset.country, year: dataset.year,
    timezone: dataset.timezone, status };
}
function approval(data, overrides = {}) {
  return {
    schema_version: 1, decision: 'approved',
    reviewer: 'Independent local reviewer',
    authority: 'Issuing local mosque authority',
    reviewed_at: '2026-12-29T12:00:00Z',
    review_notes: 'Checked all dates and prayer values against the original issuing authority publication.',
    evidence: ['Signed local timetable publication'],
    dataset_sha256: sha256Dataset(data),
    city: data.city, country: data.country, year: data.year, timezone: data.timezone,
    ...overrides
  };
}
const existing = [{
  id: 'other-city-2025', city: 'Other City', country: 'TN', timezone: 'Africa/Tunis',
  year: 2025, file: 'other-city-2025.json', status: 'verified-local', source: 'Local authority'
}];

test('creates a non-activating registry proposal after valid approval', () => {
  const data = candidate();
  const result = prepareRegistryEntry(data, review(), approval(data), existing,
    { file: 'gabes-2026-candidate.json', arabicName: 'قابس' });
  assert.equal(result.valid, true);
  assert.equal(result.activation_ready, false);
  assert.equal(result.registry_modified, false);
  assert.equal(result.proposed_entry.status, 'verified-local');
  assert.equal(result.proposed_entry.city, 'Gabes');
});

test('rejects a candidate without valid human approval', () => {
  const data = candidate();
  const result = prepareRegistryEntry(data, review(), approval(data, { decision: 'rejected' }),
    existing, { file: 'candidate.json' });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /approved human decision/);
});

test('rejects a dataset changed after approval', () => {
  const data = candidate();
  const record = approval(data);
  data.days = data.days.slice(1);
  const result = prepareRegistryEntry(data, review(), record, existing, { file: 'candidate.json' });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /Dataset validation failed|dataset_sha256/);
});

test('rejects invalid dataset structure and metadata mismatch', () => {
  const data = candidate();
  data.city = 'Sfax';
  const result = prepareRegistryEntry(data, review(), approval(data), existing, { file: 'candidate.json' });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /Review report metadata must match/);
});

test('blocks duplicate city-year and replacement of existing records', () => {
  const data = candidate();
  const registry = [...existing, {
    id: 'gabes-2026', city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis',
    year: 2026, file: 'gabes-2026.json', status: 'verified-local', source: 'Local authority'
  }];
  const result = prepareRegistryEntry(data, review(), approval(data), registry, { file: 'candidate.json' });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /already exists/);
});

test('rejects unsafe filenames and invalid existing registries', () => {
  const data = candidate();
  const unsafe = prepareRegistryEntry(data, review(), approval(data), existing, { file: '../candidate.json' });
  assert.equal(unsafe.valid, false);
  const invalidRegistry = prepareRegistryEntry(data, review(), approval(data), [{ id: 'bad' }],
    { file: 'candidate.json' });
  assert.equal(invalidRegistry.valid, false);
});

test('requires an exception rationale when review status needs review', () => {
  const data = candidate();
  const result = prepareRegistryEntry(data, review('REVIEW_REQUIRED'), approval(data), existing,
    { file: 'candidate.json' });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /exception_rationale/);
});
