'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const registry = require('../data/registry.json');
const ramadanSettings = require('../data/ramadan-calendar-settings.json');
const fs = require('node:fs');
const path = require('node:path');
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../skill-package/skill.json.template'), 'utf8'));
const interactionModel = JSON.parse(fs.readFileSync(path.join(__dirname, '../skill-package/interactionModels/ar-SA.json'), 'utf8'));
const { validateReleaseReadiness } = require('../src/release-readiness');

test('reports current publication blockers without failing normal builds', () => {
  const report = validateReleaseReadiness({ registry, ramadanSettings, manifest, interactionModel });
  assert.equal(report.status, 'BLOCKED');
  assert.equal(report.ready, false);
  assert.ok(report.blockers.includes('verified_prayer_dataset'));
  assert.ok(report.checks.some((item) => item.name === 'ramadan_date_confirmation_flow' && item.status === 'PASS'));
  assert.ok(report.blockers.includes('lambda_endpoint'));
  assert.equal(report.checks.find((item) => item.name === 'privacy_policy_url').status, 'PASS');
  assert.equal(report.checks.find((item) => item.name === 'terms_url').status, 'PASS');
  assert.ok(!report.blockers.includes('privacy_policy_url'));
  assert.ok(!report.blockers.includes('terms_url'));
  assert.equal(report.target.city, 'Gabes');
  assert.equal(report.target.year, 2027);
});

test('passes when verified timetable data, skill date confirmation, and deployment metadata are ready', () => {
  const readyManifest = structuredClone(manifest);
  readyManifest.manifest.apis.custom.endpoint.uri =
    'arn:aws:lambda:eu-west-1:123456789012:function:ramadan-skill';
  readyManifest.manifest.privacyAndCompliance.locales['ar-SA'].privacyPolicyUrl =
    'https://publisher.example.org/privacy';
  readyManifest.manifest.privacyAndCompliance.locales['ar-SA'].termsOfUseUrl =
    'https://publisher.example.org/terms';
  const readySettings = {
    ...ramadanSettings,
    status: 'provisional',
    start_date: '2027-02-08',
    eid_date: '2027-03-09'
  };
  const readyRegistry = {
    datasets: [{
      city: 'Gabes',
      year: 2027,
      status: 'verified-local'
    }]
  };

  const report = validateReleaseReadiness({
    registry: readyRegistry,
    ramadanSettings: readySettings,
    manifest: readyManifest,
    interactionModel
  });
  assert.equal(report.status, 'READY');
  assert.equal(report.blocked, 0);
});

test('does not accept a conflicted or unverified dataset as production-ready', () => {
  const candidateRegistry = {
    datasets: [
      { city: 'Gabes', year: 2027, status: 'calculated-unverified' },
      { city: 'Gabes', year: 2027, status: 'transcribed-with-source-conflict' }
    ]
  };
  const report = validateReleaseReadiness({
    registry: candidateRegistry,
    ramadanSettings: { ...ramadanSettings, status: 'official' },
    manifest,
    interactionModel,
    targetYear: 2027
  });
  assert.ok(report.blockers.includes('verified_prayer_dataset'));
});

test('blocks invalid or reversed Ramadan and Eid dates', () => {
  const report = validateReleaseReadiness({
    registry,
    ramadanSettings: {
      ...ramadanSettings,
      status: 'official',
      start_date: '2027-02-30',
      eid_date: '2027-02-01'
    },
    manifest,
    interactionModel
  });
  assert.ok(report.blockers.includes('ramadan_dates_valid'));
});


test('blocks release when the skill lacks user-facing Ramadan date confirmation', () => {
  const incompleteModel = structuredClone(interactionModel);
  incompleteModel.interactionModel.languageModel.intents =
    incompleteModel.interactionModel.languageModel.intents.filter((intent) =>
      intent.name !== 'SetRamadanStartDateIntent'
    );
  const report = validateReleaseReadiness({
    registry,
    ramadanSettings,
    manifest,
    interactionModel: incompleteModel
  });
  assert.ok(report.blockers.includes('ramadan_date_confirmation_flow'));
});
