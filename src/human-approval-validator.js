'use strict';

const crypto = require('node:crypto');

function sha256Dataset(dataset) {
  return crypto.createHash('sha256')
    .update(JSON.stringify(dataset))
    .digest('hex');
}

function validateHumanApproval(dataset, reviewReport, approval) {
  const errors = [];
  if (!dataset || typeof dataset !== 'object') errors.push('Dataset must be a JSON object.');
  if (!reviewReport || typeof reviewReport !== 'object') errors.push('Review report must be a JSON object.');
  if (!approval || typeof approval !== 'object') errors.push('Approval record must be a JSON object.');
  if (errors.length) return { valid: false, approved: false, errors, runtime_eligible: false };

  if (approval.schema_version !== 1) errors.push('schema_version must equal 1.');
  if (approval.decision !== 'approved' && approval.decision !== 'rejected') {
    errors.push('decision must be approved or rejected.');
  }
  if (typeof approval.reviewer !== 'string' || approval.reviewer.trim().length < 2) {
    errors.push('reviewer must identify the human reviewer.');
  }
  if (typeof approval.authority !== 'string' || approval.authority.trim().length < 3) {
    errors.push('authority must identify the local mosque or competent issuing authority.');
  }
  if (typeof approval.reviewed_at !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(approval.reviewed_at) ||
      !Number.isFinite(Date.parse(approval.reviewed_at))) {
    errors.push('reviewed_at must be a valid ISO 8601 timestamp.');
  }
  if (typeof approval.review_notes !== 'string' || approval.review_notes.trim().length < 30) {
    errors.push('review_notes must contain at least 30 characters of review rationale.');
  }
  if (!Array.isArray(approval.evidence) || approval.evidence.length === 0 ||
      approval.evidence.some((item) => typeof item !== 'string' || item.trim().length < 5)) {
    errors.push('evidence must contain at least one named document or URL.');
  }

  const actualHash = sha256Dataset(dataset);
  if (approval.dataset_sha256 !== actualHash) errors.push('dataset_sha256 does not match the supplied dataset.');
  if (approval.city !== dataset.city || approval.country !== dataset.country ||
      approval.year !== dataset.year || approval.timezone !== dataset.timezone) {
    errors.push('Approval city, country, year, and timezone must match the dataset.');
  }
  if (reviewReport.city !== dataset.city || reviewReport.country !== dataset.country ||
      reviewReport.year !== dataset.year || reviewReport.timezone !== dataset.timezone) {
    errors.push('Review report metadata must match the dataset.');
  }
  if (!['PASS', 'REVIEW_REQUIRED', 'FAIL'].includes(reviewReport.status)) {
    errors.push('Review report has an unknown status.');
  }
  if (approval.decision === 'approved' && reviewReport.status === 'FAIL') {
    errors.push('A FAIL review report cannot be approved.');
  }
  if (approval.decision === 'approved' && reviewReport.status === 'REVIEW_REQUIRED' &&
      (typeof approval.exception_rationale !== 'string' || approval.exception_rationale.trim().length < 30)) {
    errors.push('Approving REVIEW_REQUIRED data requires exception_rationale of at least 30 characters.');
  }

  return {
    valid: errors.length === 0,
    approved: errors.length === 0 && approval.decision === 'approved',
    errors,
    dataset_sha256: actualHash,
    review_status: reviewReport.status,
    runtime_eligible: false,
    registry_update_applied: false,
    decision: errors.length ? 'INVALID_APPROVAL_RECORD' :
      approval.decision === 'approved' ? 'HUMAN_APPROVAL_RECORDED_NOT_ACTIVATED' : 'HUMAN_REJECTION_RECORDED'
  };
}

module.exports = { validateHumanApproval, sha256Dataset };
