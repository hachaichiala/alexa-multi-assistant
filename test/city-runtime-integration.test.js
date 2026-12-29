'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sourceDataset = require('../data/gabes-2026-ramadan.json');
const {
  listDatasets,
  getAvailableCities,
  getDataset,
  validateRegistryEntries
} = require('../src/dataset-registry');
const {
  getDay,
  getEventCountdown,
  getTimetableAvailability,
  getTimeZone
} = require('../src/ramadan-service');
const { normalizeUserSettings, updateUserSettings } = require('../src/user-settings');
const { validateCityOnboarding } = require('../src/city-onboarding-validator');

function onboardingCandidate() {
  return {
    ...structuredClone(sourceDataset),
    city: 'Sousse',
    verification: 'calculated-unverified',
    source: 'Synthetic integration-test fixture, not a real Sousse timetable',
    provider: {
      name: 'Test provider',
      latitude: 35.8256,
      longitude: 10.63699,
      calculation_method: 18
    }
  };
}

test('runtime city discovery, settings, and Alexa-facing availability share the trusted registry', () => {
  const cities = getAvailableCities();
  assert.deepEqual(cities.map((entry) => entry.city), ['Gabes']);
  assert.deepEqual(getTimetableAvailability('Gabes'), {
    city: 'Gabes',
    years: [2026, 2027],
    timeZone: 'Africa/Tunis'
  });
  assert.deepEqual(getTimetableAvailability('Sousse'), {
    city: null,
    years: [],
    timeZone: null
  });
  assert.equal(normalizeUserSettings({ city: 'Sousse' }, cities).city, 'Gabes');
  assert.throws(
    () => updateUserSettings({ city: 'Gabes' }, { city: 'Sousse' }, cities),
    /no registered prayer timetable/
  );
});

test('a registered city flows through timetable, fasting rules, and countdown services', () => {
  const dataset = getDataset({ city: 'Gabes', year: 2026 });
  const day = getDay('2026-02-17', 'Gabes');
  const countdown = getEventCountdown('iftar', '2026-02-17', 'Gabes');

  assert.equal(dataset.registryStatus, 'transcribed-with-source-conflict');
  assert.equal(day.imsak, day.fajr);
  assert.equal(day.preFajrReminder, '05:29');
  assert.equal(day.iftar, day.maghrib);
  assert.equal(countdown.time, day.maghrib);
  assert.equal(getTimeZone('Gabes'), 'Africa/Tunis');
});

test('a structurally valid new-city candidate stays outside runtime until approval and registry activation', () => {
  const candidate = onboardingCandidate();
  const onboarding = validateCityOnboarding(candidate, {
    city: 'Sousse',
    country: 'TN',
    year: 2026,
    timezone: 'Africa/Tunis'
  });

  assert.equal(onboarding.accepted_for_human_review, true);
  assert.equal(onboarding.runtime_eligible, false);
  assert.equal(getDataset({ city: 'Sousse', year: 2026 }), null);
  assert.throws(() => validateRegistryEntries([
    ...listDatasets(),
    {
      id: 'sousse-2026',
      city: 'Sousse',
      country: 'TN',
      timezone: 'Africa/Tunis',
      year: 2026,
      file: 'sousse-2026-candidate.json',
      source: candidate.source,
      status: candidate.verification
    }
  ]), /invalid entry/);
});

test('onboarding failure blocks a candidate, then a corrected candidate passes revalidation', () => {
  const candidate = onboardingCandidate();
  candidate.timezone = 'Mars/Olympus';

  const failed = validateCityOnboarding(candidate, {
    city: 'Sousse',
    country: 'TN',
    year: 2026,
    timezone: 'Africa/Tunis'
  });
  assert.equal(failed.accepted_for_human_review, false);
  assert.ok(failed.checks.some((item) => item.name === 'timezone' && item.status === 'FAIL'));

  candidate.timezone = 'Africa/Tunis';
  const recovered = validateCityOnboarding(candidate, {
    city: 'Sousse',
    country: 'TN',
    year: 2026,
    timezone: 'Africa/Tunis'
  });
  assert.equal(recovered.accepted_for_human_review, true);
  assert.equal(recovered.failed, 0);
  assert.equal(recovered.runtime_eligible, false);
});

test('missing prayer data and malformed Ramadan dates block onboarding', () => {
  const candidate = onboardingCandidate();
  candidate.days[4].fajr = null;
  const missingPrayer = validateCityOnboarding(candidate);
  assert.equal(missingPrayer.accepted_for_human_review, false);
  assert.ok(missingPrayer.checks.some((item) => item.name === 'ramadan_dataset' && item.status === 'FAIL'));

  const malformed = onboardingCandidate();
  malformed.days[2].date = '2026-02-30';
  const invalidDate = validateCityOnboarding(malformed);
  assert.equal(invalidDate.accepted_for_human_review, false);
});

test('the runtime refuses an unregistered city even when the candidate has valid timezone metadata', () => {
  const candidate = onboardingCandidate();
  assert.equal(getDataset({ city: candidate.city, year: candidate.year }), null);
  assert.throws(() => getTimeZone(candidate.city), /No registered timetable or time zone/);
});
