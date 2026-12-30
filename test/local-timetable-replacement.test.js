'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { getDataset } = require('../src/dataset-registry');
const sourceDataset = getDataset({ city: 'Gabes', year: 2027 });
const sourceRegistry = require('../data/registry.json');
const { prepareLocalTimetableReplacement } = require('../src/local-timetable-replacement');
const { parseArgs, main } = require('../scripts/replace-local-timetable');

function cleanDataset() {
  const dataset = structuredClone(sourceDataset);
  delete dataset.source_conflicts;
  dataset.source = 'Incoming local timetable';
  dataset.verification = 'verified-local';
  return dataset;
}

test('prepares a direct replacement using only timetable integrity checks', () => {
  const prepared = prepareLocalTimetableReplacement(cleanDataset(), sourceRegistry, {
    source: 'Gabes local authority timetable 2027',
    status: 'verified-local'
  });
  assert.equal(prepared.fileName, 'gabes-2027-full-year.json');
  assert.equal(prepared.report.dayCount, 365);
  assert.equal(prepared.dataset.verification, 'verified-local');
  assert.equal(prepared.dataset.source, 'Gabes local authority timetable 2027');
  assert.equal(Object.hasOwn(prepared.dataset, 'reference_mapping'), false);
  const entry = prepared.registry.datasets.find((item) => item.year === 2027 && item.city === 'Gabes');
  assert.equal(entry.status, 'verified-local');
  assert.equal(entry.source, 'Gabes local authority timetable 2027');
});

test('does not require or perform comparison with another year', () => {
  const prepared = prepareLocalTimetableReplacement(cleanDataset(), sourceRegistry, {
    source: 'Local timetable PDF 2027',
    status: 'verified-local'
  });
  assert.equal(prepared.report.year, 2027);
  assert.equal(prepared.report.warnings.length, 0);
});

test('rejects source conflicts when verified-local status is requested', () => {
  const dataset = cleanDataset();
  dataset.source_conflicts = [{ date: '2027-02-20', description: 'Unresolved conflict' }];
  assert.throws(() => prepareLocalTimetableReplacement(dataset, sourceRegistry, {
    source: 'Local authority timetable',
    status: 'verified-local'
  }), /source conflicts/);
});

test('retains a conflict-aware status when the input records source conflicts', () => {
  const dataset = cleanDataset();
  dataset.source_conflicts = [{ date: '2027-02-20', description: 'Needs source review' }];
  const prepared = prepareLocalTimetableReplacement(dataset, sourceRegistry, {
    source: 'Transcribed local timetable with documented conflict',
    status: 'transcribed-with-source-conflict'
  });
  assert.equal(prepared.dataset.verification, 'transcribed-with-source-conflict');
  assert.equal(prepared.report.warnings.length, 1);
});

test('rejects mismatched city metadata, unknown city-years, and missing source', () => {
  const dataset = cleanDataset();
  const mismatch = { ...dataset, timezone: 'UTC' };
  assert.throws(() => prepareLocalTimetableReplacement(mismatch, sourceRegistry, {
    source: 'Local source', status: 'verified-local'
  }), /metadata must match/);
  assert.throws(() => prepareLocalTimetableReplacement(dataset, { datasets: [] }, {
    source: 'Local source', status: 'verified-local'
  }), /Exactly one existing/);
  assert.throws(() => prepareLocalTimetableReplacement(dataset, sourceRegistry, {
    source: ' ', status: 'verified-local'
  }), /source reference/);
});

test('parses the local timetable replacement CLI arguments', () => {
  assert.deepEqual(parseArgs([
    '--input=/tmp/gabes-2027.json',
    '--source=Local authority timetable',
    '--status=verified-local',
    '--apply'
  ]), {
    input: '/tmp/gabes-2027.json',
    source: 'Local authority timetable',
    status: 'verified-local',
    apply: true
  });
  assert.throws(() => parseArgs(['--force']), /Unknown argument/);
});

test('previews without changes and applies the dataset and registry together', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'local-timetable-replace-'));
  const dataDirectory = path.join(root, 'data');
  fs.mkdirSync(dataDirectory, { recursive: true });
  const registryPath = path.join(dataDirectory, 'registry.json');
  const datasetPath = path.join(dataDirectory, 'gabes-2027-full-year.json');
  const inputPath = path.join(root, 'incoming.json');
  fs.writeFileSync(registryPath, JSON.stringify(sourceRegistry, null, 2) + '\n');
  fs.writeFileSync(datasetPath, JSON.stringify(sourceDataset, null, 2) + '\n');
  fs.writeFileSync(inputPath, JSON.stringify(cleanDataset(), null, 2) + '\n');
  const oldDataset = fs.readFileSync(datasetPath, 'utf8');
  const oldRegistry = fs.readFileSync(registryPath, 'utf8');
  const args = [
    '--input=' + inputPath,
    '--source=Official Gabes timetable 2027',
    '--status=verified-local'
  ];
  try {
    const preview = main(args, root, root);
    assert.equal(preview.report.dayCount, 365);
    assert.equal(fs.readFileSync(datasetPath, 'utf8'), oldDataset);
    assert.equal(fs.readFileSync(registryPath, 'utf8'), oldRegistry);

    main([...args, '--apply'], root, root);
    const savedDataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
    const savedRegistry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    assert.equal(savedDataset.verification, 'verified-local');
    assert.equal(savedDataset.source, 'Official Gabes timetable 2027');
    assert.equal(savedRegistry.datasets.find((entry) => entry.year === 2027).status, 'verified-local');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
