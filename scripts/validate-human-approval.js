'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { validateHumanApproval } = require('../src/human-approval-validator');

function main() {
  const args = process.argv.slice(2);
  if (args.length !== 4) {
    throw new TypeError('Usage: node scripts/validate-human-approval.js <dataset.json> <review-report.json> <approval.json> <result.json>');
  }
  const read = (file) => JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const result = validateHumanApproval(read(args[0]), read(args[1]), read(args[2]));
  fs.writeFileSync(path.resolve(args[3]), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
  process.stdout.write(result.decision + '\n');
  if (!result.valid) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
