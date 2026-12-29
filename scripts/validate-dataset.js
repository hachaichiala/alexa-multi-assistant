#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { validateDatasetData } = require('../src/dataset-validator');

function main() {
  const input = process.argv[2];
  if (!input || process.argv.length > 3) {
    process.stderr.write('Usage: node scripts/validate-dataset.js <dataset.json>\\n');
    process.exitCode = 2;
    return;
  }

  const filePath = path.resolve(process.cwd(), input);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const report = validateDatasetData(data);
    process.stdout.write('VALID DATASET\\n');
    process.stdout.write(JSON.stringify(report, null, 2) + '\\n');
    if (report.warnings.length) {
      process.stderr.write('REVIEW REQUIRED: documented source conflicts exist.\\n');
    }
  } catch (error) {
    process.stderr.write('INVALID DATASET: ' + error.message + '\\n');
    process.exitCode = 1;
  }
}

main();
