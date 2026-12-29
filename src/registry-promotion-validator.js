'use strict';

const path = require('node:path');
const { validateDatasetData } = require('./dataset-validator');
const { validateHumanApproval } = require('./human-approval-validator');
const { validateRegistryEntries } = require('./dataset-registry');

function prepareRegistryEntry(dataset, reviewReport, approval, existingEntries, options = {}) {
  const errors = [];
  try { validateDatasetData(dataset); } catch (error) { errors.push('Dataset validation failed: ' + error.message); }
  if (!Array.isArray(existingEntries)) errors.push('Existing registry entries must be an array.');
  else {
    try { validateRegistryEntries(existingEntries); } catch (error) { errors.push('Existing registry is invalid: ' + error.message); }
  }

  const approvalResult = validateHumanApproval(dataset, reviewReport, approval);
  if (!approvalResult.valid) errors.push(...approvalResult.errors.map((error) => 'Approval: ' + error));
  if (!approvalResult.approved) errors.push('A valid approved human decision is required.');
  if (dataset && dataset.verification !== 'calculated-unverified') {
    errors.push('Promotion input must remain marked calculated-unverified until activation.');
  }

  const file = options.file || '';
  if (typeof file !== 'string' || path.basename(file) !== file ||
      !/^[a-z0-9][a-z0-9._-]*\.json$/i.test(file)) {
    errors.push('A safe JSON filename inside the data directory is required.');
  }

  const cityKey = dataset && typeof dataset.city === 'string' ? dataset.city.trim().toLowerCase() : '';
  const duplicate = Array.isArray(existingEntries) && existingEntries.some((entry) =>
    entry && String(entry.city).trim().toLowerCase() === cityKey && entry.year === (dataset && dataset.year)
  );
  if (duplicate) errors.push('A registry entry already exists for this city and year. Replacement is blocked.');

  const id = dataset && cityKey ? cityKey.replace(/[^a-z0-9]+/g, '-') + '-' + dataset.year : '';
  if (Array.isArray(existingEntries) && existingEntries.some((entry) => entry && entry.id === id)) {
    errors.push('The proposed registry id already exists.');
  }

  const entry = errors.length ? null : {
    id,
    city: dataset.city,
    country: dataset.country,
    timezone: dataset.timezone,
    year: dataset.year,
    file,
    status: 'verified-local',
    source: approval.authority.trim(),
    arabicName: options.arabicName || undefined
  };

  return {
    schema_version: 1,
    valid: errors.length === 0,
    activation_ready: false,
    registry_modified: false,
    dataset_sha256: approvalResult.dataset_sha256,
    review_status: reviewReport && reviewReport.status,
    approval_decision: approval && approval.decision,
    proposed_entry: entry,
    errors,
    next_step: errors.length === 0
      ? 'Review this manifest and the source evidence, then add the proposed entry and dataset file in a separate controlled change.'
      : 'Resolve every validation error. No registry change has been made.'
  };
}

module.exports = { prepareRegistryEntry };
