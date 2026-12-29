'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { reviewPrayerComparison } = require('../src/prayer-time-review');

function main() {
  const args = process.argv.slice(2);
  if (args.length !== 2 || args.some((arg) => arg.startsWith('--'))) {
    throw new TypeError('Usage: node scripts/review-prayer-comparison.js <comparison.json> <review-report.json>');
  }
  const comparison = JSON.parse(fs.readFileSync(path.resolve(args[0]), 'utf8'));
  const review = reviewPrayerComparison(comparison);
  const outputPath = path.resolve(args[1]);
  fs.writeFileSync(outputPath, JSON.stringify(review, null, 2) + '\n', { flag: 'wx' });
  process.stdout.write('Review report written to ' + outputPath + ' (' + review.status + ')\n');
  if (review.status === 'FAIL') process.exitCode = 2;
}

try {
  main();
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
