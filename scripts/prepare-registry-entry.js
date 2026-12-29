'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { prepareRegistryEntry } = require('../src/registry-promotion-validator');

function main() {
  const args = process.argv.slice(2);
  if (args.length < 5 || args.length > 6) {
    throw new TypeError('Usage: node scripts/prepare-registry-entry.js <dataset.json> <review.json> <approval.json> <registry.json> <output.json> [arabic-name]');
  }
  const read = (file) => JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const result = prepareRegistryEntry(read(args[0]), read(args[1]), read(args[2]),
    read(args[3]).datasets, { file: path.basename(args[0]), arabicName: args[5] });
  fs.writeFileSync(path.resolve(args[4]), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
  process.stdout.write((result.valid ? 'PROMOTION_PROPOSAL_READY' : 'PROMOTION_BLOCKED') + '\n');
  if (!result.valid) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
