'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/publish-legal-pages.yml'), 'utf8');
const privacy = fs.readFileSync(path.join(root, 'docs/privacy-policy.md'), 'utf8');
const terms = fs.readFileSync(path.join(root, 'docs/terms-of-use.md'), 'utf8');

test('legal pages identify publisher fields that must be completed before publishing', () => {
  assert.match(privacy, /\[Publisher legal name\]/);
  assert.match(privacy, /\[Publisher contact email\]/);
  assert.match(terms, /\[Publisher legal name\]/);
  assert.match(terms, /\[Publisher contact email\]/);
});

test('public legal page workflow is manual and blocks unresolved publisher placeholders', () => {
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /Require completed publisher details/);
  assert.match(workflow, /actions\/configure-pages@v5/);
  assert.match(workflow, /actions\/deploy-pages@v4/);
  assert.match(workflow, /pages: write/);
  assert.match(workflow, /id-token: write/);
});
