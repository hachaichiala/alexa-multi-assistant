'use strict';

const { prepareRegistryEntry } = require('./registry-promotion-validator');

function prepareControlledPromotion(dataset, onboardingReport, reviewReport, approval, existingEntries, options = {}) {
  const errors = [];
  if (!onboardingReport || typeof onboardingReport !== 'object') {
    errors.push('Onboarding report is required.');
  } else {
    if (onboardingReport.accepted_for_human_review !== true) errors.push('Onboarding report did not accept the candidate for human review.');
    if (onboardingReport.runtime_eligible !== false) errors.push('Onboarding report must not claim runtime eligibility.');
    if (onboardingReport.city !== dataset.city || onboardingReport.country !== dataset.country ||
        onboardingReport.year !== dataset.year) errors.push('Onboarding report metadata does not match the dataset.');
    if (!Array.isArray(onboardingReport.checks) || onboardingReport.checks.length === 0 ||
        onboardingReport.checks.some((item) => !item || item.status !== 'PASS')) {
      errors.push('Every onboarding check must pass.');
    }
  }

  const proposal = prepareRegistryEntry(dataset, reviewReport, approval, existingEntries, options);
  errors.push(...proposal.errors);
  return {
    schema_version: 1,
    valid: errors.length === 0,
    activation_ready: false,
    registry_modified: false,
    onboarding_accepted: Boolean(onboardingReport && onboardingReport.accepted_for_human_review === true),
    dataset_sha256: proposal.dataset_sha256,
    proposed_entry: errors.length === 0 ? proposal.proposed_entry : null,
    errors,
    next_step: errors.length === 0
      ? 'Inspect the candidate, onboarding report, comparison review, approval evidence, and proposal. Activation still requires a separate reviewed registry change.'
      : 'Promotion blocked. Resolve all errors. No runtime data or registry file was changed.'
  };
}

module.exports = { prepareControlledPromotion };
