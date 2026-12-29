'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('../data/gabes-2026-ramadan.json');
const { validateCityOnboarding } = require('../src/city-onboarding-validator');

function candidate() {
  return {
    ...structuredClone(source),
    verification: 'calculated-unverified',
    provider: {
      name: 'AlAdhan',
      latitude: 33.88,
      longitude: 10.10,
      calculation_method: 18
    }
  };
}

test('accepts a structurally valid candidate for human review, never runtime activation', () => {
  const report = validateCityOnboarding(candidate(), {
    city: 'Gabes', country: 'TN', year: 2026, timezone: 'Africa/Tunis'
  });
  assert.equal(report.accepted_for_human_review, true);
  assert.equal(report.runtime_eligible, false);
  assert.equal(report.failed, 0);
});

test('rejects out-of-range or missing coordinates', () => {
  const data = candidate();
  data.provider.latitude = 91;
  const report = validateCityOnboarding(data);
  assert.equal(report.accepted_for_human_review, false);
  assert.ok(report.checks.some((item) => item.name === 'coordinates' && item.status === 'FAIL'));
});

test('rejects invalid timezone, calculation method, and missing source', () => {
  const data = candidate();
  data.timezone = 'Mars/Olympus';
  data.provider.calculation_method = 100;
  data.source = '';
  const report = validateCityOnboarding(data);
  assert.equal(report.failed, 3);
});

test('rejects a malformed Ramadan date sequence and wrong requested city metadata', () => {
  const data = candidate();
  data.days[1].date = data.days[0].date;
  const report = validateCityOnboarding(data, { city: 'Sousse' });
  assert.equal(report.accepted_for_human_review, false);
  assert.ok(report.checks.some((item) => item.name === 'ramadan_dataset' && item.status === 'FAIL'));
  assert.ok(report.checks.some((item) => item.name === 'expected_city' && item.status === 'FAIL'));
});

test('rejects candidate status if someone prematurely marks it trusted', () => {
  const data = candidate();
  data.verification = 'verified-local';
  const report = validateCityOnboarding(data);
  assert.ok(report.checks.some((item) => item.name === 'candidate_status' && item.status === 'FAIL'));
});
