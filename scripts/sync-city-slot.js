'use strict';

const fs = require('node:fs');
const path = require('node:path');
const registryPath = path.resolve(__dirname, '../data/registry.json');
const modelPath = path.resolve(__dirname, '../skill-package/interactionModels/ar-SA.json');
const { syncSupportedCitySlot } = require('../src/city-slot-model');

function main() {
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const model = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
  const updated = syncSupportedCitySlot(model, registry.datasets);
  const output = JSON.stringify(updated, null, 2) + '\n';

  if (process.argv.includes('--check')) {
    const current = fs.readFileSync(modelPath, 'utf8');
    if (current !== output) {
      process.stderr.write('SupportedCity slot is out of sync with data/registry.json. Run npm run sync:city-slot.\n');
      process.exitCode = 1;
      return;
    }
    process.stdout.write('SupportedCity slot matches the runtime city registry.\n');
    return;
  }

  fs.writeFileSync(modelPath, output);
  process.stdout.write('Updated SupportedCity slot from data/registry.json.\n');
}

try {
  main();
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
