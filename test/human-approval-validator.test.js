'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dataset = require('../data/gabes-2026-ramadan.json');
const { validateHumanApproval, sha256Dataset } = require('../src/human-approval-validator');

function review(status = 'PASS') {
  return { city: dataset.city, country: dataset.country, year: dataset.year,
    timezone: dataset.timezone, status };
}
function approval(overrides = {}) {
  return {
    schema_version: 1,
    decision: 'approved',
    reviewer: 'Local timetable reviewer',
    authority: 'Issuing local mosque',
    reviewed_at: '2026-12-29T12:00:00Z',
    review_notes: 'Compared the complete timetable with the original published local authority document.',
    evidence: ['Original mosque timetable PDF, pages 2-3'],
    dataset_sha256: sha256Dataset(dataset),
    city: dataset.city,
    country: dataset.country,
    year: dataset.year,
    timezone: dataset.timezone,
    ...overrides
  };
}

test('accepts a complete human approval record without activating runtime data', () => {
  const result = validateHumanApproval(dataset, review(), approval());
  assert.equal(result.valid, true);
  assert.equal(result.approved, true);
  assert.equal(result.runtime_eligible, false);
  assert.equal(result.registry_update_applied, false);
});

test('rejects an approval bound to a different dataset hash', () => {
  const result = validateHumanApproval(dataset, review(), approval({ dataset_sha256: '0'.repeat(64) }));
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /dataset_sha256/);
});

test('rejects an approval with mismatched city or year', () => {
  const result = validateHumanApproval(dataset, review(), approval({ city: 'Sfax', year: 2027 }));
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /must match the dataset/);
});

test('requires written rationale to approve a review-required report', () => {
  const result = validateHumanApproval(dataset, review('REVIEW_REQUIRED'), approval());
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /exception_rationale/);
  const accepted = validateHumanApproval(dataset, review('REVIEW_REQUIRED'),
    approval({ exception_rationale: 'Compared flagged differences with the issuing authority and documented each accepted exception.' }));
  assert.equal(accepted.valid, true);
});

test('never permits approval when the automated review status is FAIL', () => {
  const result = validateHumanApproval(dataset, review('FAIL'), approval());
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /FAIL review report/);
});

test('validates reviewer, authority, timestamp, rationale, and evidence', () => {
  const result = validateHumanApproval(dataset, review(), approval({
    reviewer: '',
    authority: '',
    reviewed_at: 'yesterday',
    review_notes: 'short',
    evidence: []
  }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 5);
});

test('records human rejection without activating the dataset', () => {
  const result = validateHumanApproval(dataset, review(), approval({ decision: 'rejected' }));
  assert.equal(result.valid, true);
  assert.equal(result.approved, false);
  assert.equal(result.runtime_eligible, false);
});
