'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { fetchAlAdhanRamadanDataset } = require('../src/prayer-time-providers/aladhan');
const { validateCityOnboarding } = require('../src/city-onboarding-validator');

function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith('--') || index + 1 >= argv.length) {
      throw new TypeError('Arguments must use --name value pairs.');
    }
    const name = key.slice(2);
    if (values[name] !== undefined) throw new TypeError('Duplicate argument --' + name + '.');
    values[name] = argv[++index];
  }
  const required = ['city', 'country', 'timezone', 'year', 'latitude', 'longitude', 'output'];
  for (const key of required) {
    if (!values[key]) throw new TypeError('Missing required argument --' + key + '.');
  }
  return values;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = path.resolve(__dirname, '..');
  const output = path.resolve(args.output);
  const dataDirectory = path.join(root, 'data') + path.sep;
  if (!output.startsWith(dataDirectory) || !output.endsWith('.json')) {
    throw new TypeError('Output must be a .json file inside the repository data/ directory.');
  }

  const reportPath = path.resolve(args.report || path.join(root, 'reports',
    path.basename(output, '.json') + '-onboarding.json'));
  const reportsDirectory = path.join(root, 'reports') + path.sep;
  if (!reportPath.startsWith(reportsDirectory) || !reportPath.endsWith('.json')) {
    throw new TypeError('Onboarding report must be a .json file inside the repository reports/ directory.');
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
  const onboarding = validateCityOnboarding(dataset, {
    city: args.city,
    country: args.country,
    year: Number(args.year),
    timezone: args.timezone
  });
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(onboarding, null, 2) + '\n', { flag: 'wx' });
  if (!onboarding.accepted_for_human_review) {
    process.stderr.write('City onboarding failed. See ' + path.relative(root, reportPath) + '.\n');
    process.exitCode = 1;
    return;
  }

  fs.writeFileSync(output, JSON.stringify(dataset, null, 2) + '\n', { flag: 'wx' });
  process.stdout.write(JSON.stringify({
    output: path.relative(root, output),
    onboarding_report: path.relative(root, reportPath),
    onboarding,
    registry_updated: false,
    runtime_eligible: false,
    next_step: 'Review the onboarding report and compare the candidate with an authoritative local timetable before any manual registry approval.'
  }, null, 2) + '\n');
}

main().catch((error) => {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
});
