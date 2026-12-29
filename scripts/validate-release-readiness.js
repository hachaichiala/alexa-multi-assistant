'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { validateReleaseReadiness } = require('../src/release-readiness');

function main() {
  const root = path.resolve(__dirname, '..');
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'data/registry.json'), 'utf8'));
  const ramadanSettings = JSON.parse(fs.readFileSync(path.join(root, 'data/ramadan-calendar-settings.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'skill-package/skill.json.template'), 'utf8'));
  const interactionModel = JSON.parse(fs.readFileSync(path.join(root, 'skill-package/interactionModels/ar-SA.json'), 'utf8'));
  const report = validateReleaseReadiness({ registry, ramadanSettings, manifest, interactionModel });
  const outputIndex = process.argv.indexOf('--output');

  if (outputIndex >= 0) {
    const outputPath = path.resolve(root, process.argv[outputIndex + 1] || '');
    if (!outputPath.startsWith(path.join(root, 'reports') + path.sep)) {
      throw new Error('Release readiness report must be written inside the reports directory.');
    }
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + '\n');
  }

  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (process.argv.includes('--strict') && !report.ready) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
