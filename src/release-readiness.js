'use strict';

const { isValidDate } = require('./ramadan-calendar');

function check(name, passed, message) {
  return Object.freeze({ name, status: passed ? 'PASS' : 'BLOCKED', message });
}

function validateReleaseReadiness({
  registry,
  ramadanSettings,
  manifest,
  interactionModel,
  targetYear,
  city
} = {}) {
  const entries = registry && Array.isArray(registry.datasets) ? registry.datasets : [];
  const settings = ramadanSettings || {};
  const selectedCity = city || settings.city;
  const year = Number(targetYear === undefined ? settings.ramadan_year : targetYear);
  const cityEntries = entries.filter((entry) =>
    entry && typeof entry.city === 'string' &&
    entry.city.toLocaleLowerCase() === String(selectedCity || '').toLocaleLowerCase() &&
    entry.year === year
  );
  const trustedDataset = cityEntries.some((entry) => entry.status === 'verified-local');

  const skillManifest = manifest && manifest.manifest;
  const customApi = skillManifest && skillManifest.apis && skillManifest.apis.custom;
  const endpoint = customApi && customApi.endpoint && customApi.endpoint.uri;
  const locales = skillManifest && skillManifest.publishingInformation &&
    skillManifest.publishingInformation.locales;
  const locale = locales && locales['ar-SA'];
  const privacy = skillManifest && skillManifest.privacyAndCompliance &&
    skillManifest.privacyAndCompliance.locales &&
    skillManifest.privacyAndCompliance.locales['ar-SA'];
  const permissions = skillManifest && skillManifest.permissions;
  const interfaces = customApi && customApi.interfaces;
  const intents = interactionModel && interactionModel.interactionModel &&
    interactionModel.interactionModel.languageModel &&
    interactionModel.interactionModel.languageModel.intents;
  const intentNames = Array.isArray(intents) ? intents.map((intent) => intent && intent.name) : [];

  const validPublicUrl = (value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' && !/REPLACE_WITH|example\.com/i.test(value);
    } catch {
      return false;
    }
  };

  const checks = [
    check('target_city', typeof selectedCity === 'string' && selectedCity.trim().length > 0,
      'A target city must be configured.'),
    check('target_year', Number.isInteger(year) && year >= 1900 && year <= 2200,
      'The release target year must be valid.'),
    check('verified_prayer_dataset', trustedDataset,
      'A verified-local prayer timetable for the target city and year is required.'),
    check('ramadan_date_confirmation_flow',
      intentNames.includes('SetRamadanStartDateIntent') &&
      intentNames.includes('RamadanStartDateStatusIntent'),
      'The Alexa skill must let users confirm and review the Ramadan start date after the local announcement.'),
    check('ramadan_dates_valid',
      isValidDate(settings.start_date) && isValidDate(settings.eid_date) &&
      settings.eid_date > settings.start_date,
      'Ramadan start and Eid dates must be valid and ordered.'),
    check('lambda_endpoint',
      typeof endpoint === 'string' && /^arn:aws[a-z-]*:lambda:[a-z0-9-]+:\d{12}:function:[A-Za-z0-9_-]+(?::[A-Za-z0-9_-]+)?$/.test(endpoint),
      'Replace the Lambda endpoint placeholder with a deployed function ARN.'),
    check('privacy_policy_url', Boolean(privacy && validPublicUrl(privacy.privacyPolicyUrl)),
      'A public HTTPS privacy policy URL is required.'),
    check('terms_url', Boolean(privacy && validPublicUrl(privacy.termsOfUseUrl)),
      'A public HTTPS terms URL is required.'),
    check('reminder_permission',
      Array.isArray(permissions) && permissions.some((permission) =>
        permission && permission.name === 'alexa::alerts:reminders:skill:readwrite'
      ),
      'The manifest must declare the Alexa Reminders read/write permission.'),
    check('apl_interface',
      Array.isArray(interfaces) && interfaces.some((item) =>
        item && item.type === 'ALEXA_PRESENTATION_APL'
      ),
      'The manifest must enable the Alexa Presentation Language interface.'),
    check('arabic_locale', Boolean(locale && locale.name && locale.description),
      'The ar-SA publishing locale must include a skill name and description.')
  ];

  const blockers = checks.filter((item) => item.status === 'BLOCKED');
  return Object.freeze({
    schema_version: 1,
    status: blockers.length === 0 ? 'READY' : 'BLOCKED',
    ready: blockers.length === 0,
    target: Object.freeze({ city: selectedCity || null, year: Number.isInteger(year) ? year : null }),
    passed: checks.length - blockers.length,
    blocked: blockers.length,
    checks: Object.freeze(checks),
    blockers: Object.freeze(blockers.map((item) => item.name)),
    note: blockers.length === 0
      ? 'Release prerequisites passed. Physical-device testing and marketplace validation are still required.'
      : 'The skill is buildable, but production publication is blocked until every listed requirement passes.'
  });
}

module.exports = { validateReleaseReadiness };
