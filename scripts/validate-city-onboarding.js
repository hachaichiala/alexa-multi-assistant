#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { validateCityOnboarding } = require('../src/city-onboarding-validator');

function main() {
  const input = process.argv[2];
  const output = process.argv[3];
  if (!input || process.argv.length > 4) {
    process.stderr.write('Usage: node scripts/validate-city-onboarding.js <candidate.json> [report.json]\n');
    process.exitCode = 2;
    return;
  }
  try {
    const dataset = JSON.parse(fs.readFileSync(path.resolve(input), 'utf8'));
    const report = validateCityOnboarding(dataset);
    const serialized = JSON.stringify(report, null, 2) + '\n';
    if (output) fs.writeFileSync(path.resolve(output), serialized, { flag: 'wx' });
    process.stdout.write(serialized);
    if (!report.accepted_for_human_review) process.exitCode = 1;
  } catch (error) {
    process.stderr.write('ONBOARDING VALIDATION ERROR: ' + error.message + '\n');
    process.exitCode = 1;
  }
}

main();
