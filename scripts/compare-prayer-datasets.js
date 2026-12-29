'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { comparePrayerDatasets } = require('../src/prayer-time-comparison');

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith('--') || index + 1 >= argv.length) {
      throw new TypeError('Arguments must use --name value pairs.');
    }
    args[key.slice(2)] = argv[++index];
  }
  if (!args.reference || !args.candidate) {
    throw new TypeError('Both --reference and --candidate file paths are required.');
  }
  return args;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const report = comparePrayerDatasets(readJson(args.reference), readJson(args.candidate));
  const output = JSON.stringify(report, null, 2) + '\n';
  if (args.output) {
    const outputPath = path.resolve(args.output);
    fs.writeFileSync(outputPath, output, { flag: 'wx' });
    process.stdout.write('Comparison report written to ' + outputPath + '\n');
  } else {
    process.stdout.write(output);
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
