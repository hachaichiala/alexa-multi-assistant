'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const manifest = JSON.parse(fs.readFileSync(
  path.join(__dirname, '../skill-package/skill.json.template'),
  'utf8'
)).manifest;

test('deployment manifest enables APL and the Alexa reminders permission', () => {
  assert.ok(manifest.apis.custom.interfaces.some(
    (item) => item.type === 'ALEXA_PRESENTATION_APL'
  ));
  assert.ok(manifest.permissions.some(
    (item) => item.name === 'alexa::alerts:reminders:skill:readwrite'
  ));
});

test('deployment manifest clearly marks values that require deployment setup', () => {
  assert.match(manifest.apis.custom.endpoint.uri, /^REPLACE_WITH_/);
  assert.match(
    manifest.privacyAndCompliance.locales['ar-SA'].privacyPolicyUrl,
    /^REPLACE_WITH_/
  );
});
