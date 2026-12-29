'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { prepareControlledPromotion } = require('../src/controlled-promotion');

function main() {
  const args = process.argv.slice(2);
  if (args.length < 6 || args.length > 7) {
    throw new TypeError('Usage: node scripts/prepare-controlled-promotion.js <dataset.json> <onboarding.json> <review.json> <approval.json> <registry.json> <output.json> [arabic-name]');
  }
  const read = (file) => JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const registry = read(args[4]);
  if (!registry || !Array.isArray(registry.datasets)) throw new TypeError('Registry JSON must contain a datasets array.');
  const result = prepareControlledPromotion(read(args[0]), read(args[1]), read(args[2]), read(args[3]),
    registry.datasets, { file: path.basename(args[0]), arabicName: args[6] });
  fs.writeFileSync(path.resolve(args[5]), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
  process.stdout.write(result.valid ? 'CONTROLLED_PROMOTION_PROPOSAL_READY\n' : 'CONTROLLED_PROMOTION_BLOCKED\n');
  if (!result.valid) process.exitCode = 1;
}
try { main(); } catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
