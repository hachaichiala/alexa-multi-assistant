'use strict';

const { validateDatasetData } = require('./dataset-validator');

function check(condition, name, message) {
  return Object.freeze({ name, status: condition ? 'PASS' : 'FAIL', message });
}

function validateCityOnboarding(dataset, expected = {}) {
  const checks = [];
  const provider = dataset && dataset.provider;
  const city = dataset && dataset.city;
  const country = dataset && dataset.country;
  const timezone = dataset && dataset.timezone;
  const latitude = provider && provider.latitude;
  const longitude = provider && provider.longitude;
  const method = provider && provider.calculation_method;

  checks.push(check(typeof city === 'string' && city.trim().length >= 2, 'city', 'City name must contain at least two characters.'));
  checks.push(check(typeof country === 'string' && /^[A-Z]{2}$/.test(country), 'country', 'Country must use a two-letter uppercase ISO code.'));
  let timezoneValid = false;
  try {
    if (typeof timezone === 'string' && timezone.trim()) {
      new Intl.DateTimeFormat('en', { timeZone: timezone });
      timezoneValid = true;
    }
  } catch {}
  checks.push(check(timezoneValid, 'timezone', 'Timezone must be a valid IANA timezone.'));
  checks.push(check(Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
    Number.isFinite(longitude) && longitude >= -180 && longitude <= 180,
  'coordinates', 'Provider metadata must contain decimal latitude and longitude within geographic bounds.'));
  checks.push(check(Number.isInteger(method) && method >= 0 && method <= 99,
    'calculation_method', 'Calculation method must be an integer from 0 to 99.'));
  checks.push(check(typeof (dataset && dataset.source) === 'string' && dataset.source.trim().length >= 8,
    'source', 'Dataset must identify a meaningful source.'));
  checks.push(check(dataset && dataset.verification === 'calculated-unverified',
    'candidate_status', 'New API imports must remain calculated-unverified until human approval.'));

  let datasetReport = null;
  let datasetError = null;
  try {
    datasetReport = validateDatasetData(dataset);
  } catch (error) {
    datasetError = error.message;
  }
  checks.push(check(Boolean(datasetReport), 'ramadan_dataset', datasetError || 'Dataset contains 29 or 30 consecutive Ramadan days with valid prayer times.'));

  if (expected.city) checks.push(check(city === expected.city, 'expected_city', 'Dataset city must match the requested city.'));
  if (expected.country) checks.push(check(country === expected.country, 'expected_country', 'Dataset country must match the requested country.'));
  if (expected.year !== undefined) checks.push(check(dataset && dataset.year === Number(expected.year), 'expected_year', 'Dataset year must match the requested year.'));
  if (expected.timezone) checks.push(check(timezone === expected.timezone, 'expected_timezone', 'Dataset timezone must match the requested timezone.'));

  const failures = checks.filter((item) => item.status === 'FAIL');
  return Object.freeze({
    accepted_for_human_review: failures.length === 0,
    runtime_eligible: false,
    city: typeof city === 'string' ? city : null,
    country: typeof country === 'string' ? country : null,
    year: Number.isInteger(dataset && dataset.year) ? dataset.year : null,
    checks: Object.freeze(checks),
    passed: checks.length - failures.length,
    failed: failures.length,
    decision: failures.length === 0
      ? 'PASS: candidate is structurally ready for human review only; do not add it to the runtime registry.'
      : 'FAIL: correct the failed checks before human review.'
  });
}

module.exports = { validateCityOnboarding };
