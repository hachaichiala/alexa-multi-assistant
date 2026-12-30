'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/publish-legal-pages.yml'), 'utf8');
const privacy = fs.readFileSync(path.join(root, 'docs/privacy-policy.md'), 'utf8');
const terms = fs.readFileSync(path.join(root, 'docs/terms-of-use.md'), 'utf8');

test('published legal pages identify the publisher and contain no unresolved placeholders', () => {
  for (const page of [privacy, terms]) {
    assert.ok(page.includes('Publisher: Hachaichi ala Eddine'));
    assert.ok(page.includes('Hachaichiala@yahoo.fr'));
    assert.ok(!page.includes('[Publisher legal name]'));
    assert.ok(!page.includes('[Publisher contact email]'));
  }
  assert.ok(privacy.includes('permalink: /privacy-policy/'));
  assert.ok(terms.includes('permalink: /terms-of-use/'));
});

test('public legal page workflow supports manual and automatic publication', () => {
  assert.ok(workflow.includes('workflow_dispatch'));
  assert.ok(workflow.includes('branches: [main]'));
  assert.ok(workflow.includes('docs/privacy-policy.md'));
  assert.ok(workflow.includes('Require completed publisher details'));
  assert.ok(workflow.includes('actions/configure-pages@v5'));
  assert.ok(workflow.includes('actions/deploy-pages@v4'));
  assert.ok(workflow.includes('pages: write'));
  assert.ok(workflow.includes('id-token: write'));
});


const deployment = fs.readFileSync(path.join(root, 'docs/deployment.md'), 'utf8');

test('deployment guide distinguishes temporary mapped data from verified release data', () => {
  assert.match(deployment, /temporary mapped 2027 dataset/i);
  assert.match(deployment, /not a verified local 2027 timetable/i);
  assert.match(deployment, /does not satisfy the production release gate/i);
  assert.doesNotMatch(deployment, /user-approved 2027 timetable/i);
});

test('deployment guide uses real line breaks in the DynamoDB setup section', () => {
  assert.match(deployment, /## 3\. Configure persistent user settings\n\n1\./);
  assert.doesNotMatch(deployment, /\\\\n\\\\n1\. Create a DynamoDB/);
});


test('deployment guide documents best-effort APL tick timing and device verification', () => {
  assert.match(deployment, /APL tick events/i);
  assert.match(deployment, /one-second minimum delay/i);
  assert.match(deployment, /absolute timestamps/i);
  assert.match(deployment, /physical Echo Show/i);
});


test('privacy policy discloses the saved user-confirmed Ramadan start date', () => {
  assert.match(privacy, /Ramadan first-day date you confirm through the skill/i);
  assert.match(privacy, /confirmation time and confirmation method/i);
});



test("terms explain that Alexa date confirmation records the user's selection", () => {
  assert.match(terms, /confirm the first day of Ramadan through the Alexa skill/i);
  assert.match(terms, /does not certify the date as an official announcement/i);
});
