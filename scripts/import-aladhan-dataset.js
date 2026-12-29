'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { fetchAlAdhanRamadanDataset } = require('../src/prayer-time-providers/aladhan');
const { validateDatasetData } = require('../src/dataset-validator');

function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith('--') || index + 1 >= argv.length) {
      throw new TypeError('Arguments must use --name value pairs.');
    }
    values[key.slice(2)] = argv[++index];
  }
  const required = ['city', 'country', 'timezone', 'year', 'latitude', 'longitude', 'output'];
  for (const key of required) {
    if (!values[key]) throw new TypeError('Missing required argument --' + key + '.');
  }
  return values;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const output = path.resolve(args.output);
  const dataDirectory = path.resolve(__dirname, '..', 'data') + path.sep;
  if (!output.startsWith(dataDirectory) || !output.endsWith('.json')) {
    throw new TypeError('Output must be a .json file inside the repository data/ directory.');
  }

  const dataset = await fetchAlAdhanRamadanDataset({
    city: args.city,
    country: args.country,
    timezone: args.timezone,
    year: Number(args.year),
    latitude: Number(args.latitude),
    longitude: Number(args.longitude),
    method: args.method === undefined ? 18 : Number(args.method)
  });
  const report = validateDatasetData(dataset);
  fs.writeFileSync(output, JSON.stringify(dataset, null, 2) + '\n', { flag: 'wx' });

  process.stdout.write(JSON.stringify({
    output: path.relative(path.resolve(__dirname, '..'), output),
    ...report,
    registry_updated: false,
    next_step: 'Review source alignment, then add the dataset to data/registry.json manually.'
  }, null, 2) + '\n');
}

main().catch((error) => {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
});
