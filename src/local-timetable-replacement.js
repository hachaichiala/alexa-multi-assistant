'use strict';

const path = require('node:path');
const { validateDatasetData } = require('./dataset-validator');

const ALLOWED_STATUSES = new Set(['verified-local', 'transcribed-with-source-conflict']);

function prepareLocalTimetableReplacement(datasetInput, registryInput, options = {}) {
  if (!datasetInput || typeof datasetInput !== 'object' || Array.isArray(datasetInput)) {
    throw new TypeError('The input timetable must be a JSON object.');
  }
  if (!registryInput || !Array.isArray(registryInput.datasets)) {
    throw new TypeError('The registry must contain a datasets array.');
  }
  const source = typeof options.source === 'string' ? options.source.trim() : '';
  const status = options.status;
  if (!source) throw new TypeError('A local timetable source reference is required.');
  if (!ALLOWED_STATUSES.has(status)) {
    throw new TypeError('status must be verified-local or transcribed-with-source-conflict.');
  }
  if (status === 'verified-local' && Array.isArray(datasetInput.source_conflicts) && datasetInput.source_conflicts.length) {
    throw new TypeError('A dataset with documented source conflicts cannot be marked verified-local.');
  }

  const matches = registryInput.datasets.filter((entry) =>
    entry.city === datasetInput.city && entry.year === datasetInput.year
  );
  if (matches.length !== 1) {
    throw new RangeError('Exactly one existing city-year registry entry is required for replacement.');
  }
  const entry = matches[0];
  if (datasetInput.country !== entry.country || datasetInput.timezone !== entry.timezone) {
    throw new TypeError('Input timetable city metadata must match the existing registry entry.');
  }
  if (path.basename(entry.file) !== entry.file || !/^[a-z0-9][a-z0-9._-]*\.json$/i.test(entry.file)) {
    throw new TypeError('The registered dataset filename is invalid.');
  }

  const dataset = {
    ...datasetInput,
    source,
    verification: status
  };
  delete dataset.reference_mapping;
  const report = validateDatasetData(dataset);
  const updatedEntry = { ...entry, status, source };
  const registry = {
    ...registryInput,
    datasets: registryInput.datasets.map((item) => item.id === entry.id ? updatedEntry : item)
  };

  return Object.freeze({
    fileName: entry.file,
    dataset: Object.freeze(dataset),
    registry: Object.freeze(registry),
    report
  });
}

module.exports = { prepareLocalTimetableReplacement };
