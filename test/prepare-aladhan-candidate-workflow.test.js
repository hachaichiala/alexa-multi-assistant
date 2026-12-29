'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflow = fs.readFileSync(
  path.join(__dirname, '../.github/workflows/prepare-aladhan-candidate.yml'),
  'utf8'
);

test('candidate workflow requires explicit coordinates and supports configurable city metadata', () => {
  for (const input of ['city', 'city_slug', 'country', 'timezone', 'year', 'latitude', 'longitude', 'method']) {
    assert.match(workflow, new RegExp('^      ' + input + ':', 'm'));
  }
  assert.match(workflow, /latitude:[\s\S]*?required: true/);
  assert.match(workflow, /longitude:[\s\S]*?required: true/);
});

test('candidate workflow runs onboarding validation and uploads both evidence files', () => {
  assert.match(workflow, /node scripts\/import-aladhan-dataset\.js/);
  assert.match(workflow, /--report "\$REPORT"/);
  assert.match(workflow, /name: aladhan-\$\{\{ inputs\.city_slug \}\}-\$\{\{ inputs\.year \}\}-candidate/);
  assert.match(workflow, /retention-days: 30/);
});

test('candidate workflow does not modify the registry or commit generated data', () => {
  assert.doesNotMatch(workflow, /git commit|git push|registry\.json/);
  assert.match(workflow, /permissions:[\s\S]*?contents: read/);
});
