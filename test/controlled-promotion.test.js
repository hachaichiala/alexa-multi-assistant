'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dataset = require('../data/gabes-2026-ramadan.json');
const { sha256Dataset } = require('../src/human-approval-validator');
const { prepareControlledPromotion } = require('../src/controlled-promotion');

function data() { return { ...dataset, verification: 'calculated-unverified' }; }
function onboarding(d) {
  return { accepted_for_human_review: true, runtime_eligible: false, city: d.city,
    country: d.country, year: d.year, checks: [{ name: 'city', status: 'PASS' }, { name: 'dataset', status: 'PASS' }] };
}
function review(d) { return { city: d.city, country: d.country, year: d.year, timezone: d.timezone, status: 'PASS' }; }
function approval(d) {
  return { schema_version: 1, decision: 'approved', reviewer: 'Independent reviewer',
    authority: 'Issuing local mosque authority', reviewed_at: '2026-12-29T12:00:00Z',
    review_notes: 'Checked the full timetable against the original local authority publication.',
    evidence: ['Signed timetable source document'], dataset_sha256: sha256Dataset(d),
    city: d.city, country: d.country, year: d.year, timezone: d.timezone };
}
const registry = [{ id: 'other-2025', city: 'Other', country: 'TN', timezone: 'Africa/Tunis',
  year: 2025, file: 'other-2025.json', status: 'verified-local', source: 'Local authority' }];

test('validates the complete onboarding, review, approval, and registry proposal chain', () => {
  const d = data();
  const result = prepareControlledPromotion(d, onboarding(d), review(d), approval(d), registry,
    { file: 'candidate.json' });
  assert.equal(result.valid, true);
  assert.equal(result.activation_ready, false);
  assert.equal(result.registry_modified, false);
  assert.equal(result.proposed_entry.status, 'verified-local');
});

test('blocks promotion when onboarding is rejected', () => {
  const d = data();
  const report = { ...onboarding(d), accepted_for_human_review: false };
  const result = prepareControlledPromotion(d, report, review(d), approval(d), registry, { file: 'candidate.json' });
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /did not accept/);
});

test('blocks onboarding metadata mismatch or failed check', () => {
  const d = data();
  const report = { ...onboarding(d), city: 'Sfax' };
  assert.equal(prepareControlledPromotion(d, report, review(d), approval(d), registry, { file: 'candidate.json' }).valid, false);
  const failed = { ...onboarding(d), checks: [{ name: 'coordinates', status: 'FAIL' }] };
  assert.equal(prepareControlledPromotion(d, failed, review(d), approval(d), registry, { file: 'candidate.json' }).valid, false);
});

test('blocks missing onboarding evidence', () => {
  const d = data();
  const result = prepareControlledPromotion(d, null, review(d), approval(d), registry, { file: 'candidate.json' });
  assert.equal(result.valid, false);
});
