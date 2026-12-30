'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sourceDataset = require('../data/gabes-2026-ramadan.json');
const { validateDatasetData, isRealIsoDate } = require('../src/dataset-validator');
const { getDataset } = require('../src/dataset-registry');

test('validates the supplied Gabes reference dataset and flags its documented conflict', () => {
  const report = validateDatasetData(sourceDataset);
  assert.equal(report.city, 'Gabes');
  assert.equal(report.year, 2026);
  assert.equal(report.dayCount, 30);
  assert.equal(report.warnings.length, 1);
});

test('accepts only real ISO Gregorian dates', () => {
  assert.equal(isRealIsoDate('2026-02-17'), true);
  assert.equal(isRealIsoDate('2026-02-30'), false);
  assert.equal(isRealIsoDate('17-02-2026'), false);
});

test('rejects missing prayer times', () => {
  const data = structuredClone(sourceDataset);
  delete data.days[0].isha;
  assert.throws(() => validateDatasetData(data), /all six prayer times/);
});

test('rejects a duplicate or non-consecutive date', () => {
  const duplicate = structuredClone(sourceDataset);
  duplicate.days[1].date = duplicate.days[0].date;
  assert.throws(() => validateDatasetData(duplicate), /unique/);

  const gap = structuredClone(sourceDataset);
  gap.days[1].date = '2026-02-19';
  assert.throws(() => validateDatasetData(gap), /consecutive/);
});

test('rejects a date outside the dataset year', () => {
  const data = structuredClone(sourceDataset);
  data.days[0].date = '2025-02-17';
  assert.throws(() => validateDatasetData(data), /dataset year/);
});

test('rejects invalid timezone and fasting rules', () => {
  const timezone = structuredClone(sourceDataset);
  timezone.timezone = 'Mars/Olympus';
  assert.throws(() => validateDatasetData(timezone), /IANA time zone/);

  const fasting = structuredClone(sourceDataset);
  fasting.fasting_rule.pre_fajr_reminder_minutes = 15;
  assert.throws(() => validateDatasetData(fasting), /fasting_rule/);
});

test('rejects a dataset with an invalid Ramadan day count', () => {
  const data = structuredClone(sourceDataset);
  data.days.pop();
  data.days.pop();
  assert.throws(() => validateDatasetData(data), /29 or 30 Ramadan days/);
});

test('validates all 365 dates in the local Gabes 2027 annual reference', () => {
  const dataset = getDataset({ city: 'Gabes', year: 2027 });
  const report = validateDatasetData(dataset);
  assert.equal(report.dayCount, 365);
  assert.equal(dataset.days[0].date, '2027-01-01');
  assert.equal(dataset.days[364].date, '2027-12-31');
});
