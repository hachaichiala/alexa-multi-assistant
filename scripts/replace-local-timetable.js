'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { prepareLocalTimetableReplacement } = require('../src/local-timetable-replacement');

function parseArgs(args) {
  const options = {};
  for (const arg of args) {
    if (arg === '--apply') {
      options.apply = true;
      continue;
    }
    if (arg === '--help') {
      options.help = true;
      continue;
    }
    const match = arg.match(/^--(input|source|status)=(.*)$/);
    if (match) {
      options[match[1]] = match[2];
      continue;
    }
    throw new TypeError('Unknown argument: ' + arg);
  }
  return options;
}

function usage() {
  return [
    'Replace a registered local prayer timetable after basic integrity validation:',
    'node scripts/replace-local-timetable.js --input=/path/to/gabes-2027.json --source="Local authority timetable 2027" --status=verified-local [--apply]',
    'No comparison with another year or API dataset is performed.',
    'Without --apply, the command prints a preview and changes no files.'
  ].join('\n');
}

function writePairAtomically(firstPath, firstContent, secondPath, secondContent) {
  const firstTemp = firstPath + '.tmp';
  const secondTemp = secondPath + '.tmp';
  const firstBackup = firstPath + '.bak';
  const secondBackup = secondPath + '.bak';
  fs.writeFileSync(firstTemp, firstContent, 'utf8');
  fs.writeFileSync(secondTemp, secondContent, 'utf8');
  fs.copyFileSync(firstPath, firstBackup);
  fs.copyFileSync(secondPath, secondBackup);
  try {
    fs.renameSync(firstTemp, firstPath);
    fs.renameSync(secondTemp, secondPath);
    fs.rmSync(firstBackup, { force: true });
    fs.rmSync(secondBackup, { force: true });
  } catch (error) {
    if (fs.existsSync(firstBackup)) fs.renameSync(firstBackup, firstPath);
    if (fs.existsSync(secondBackup)) fs.renameSync(secondBackup, secondPath);
    fs.rmSync(firstTemp, { force: true });
    fs.rmSync(secondTemp, { force: true });
    throw error;
  }
}

function main(args = process.argv.slice(2), root = path.resolve(__dirname, '..'), cwd = process.cwd()) {
  const options = parseArgs(args);
  if (options.help) {
    process.stdout.write(usage() + '\n');
    return null;
  }
  if (!options.input) throw new TypeError('--input is required.');
  const inputPath = path.resolve(cwd, options.input);
  const dataDirectory = path.join(root, 'data');
  const registryPath = path.join(dataDirectory, 'registry.json');
  const input = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const prepared = prepareLocalTimetableReplacement(input, registry, {
    source: options.source,
    status: options.status
  });
  const datasetPath = path.join(dataDirectory, prepared.fileName);
  const datasetContent = JSON.stringify(prepared.dataset, null, 2) + '\n';
  const registryContent = JSON.stringify(prepared.registry, null, 2) + '\n';

  if (options.apply) {
    writePairAtomically(datasetPath, datasetContent, registryPath, registryContent);
    process.stdout.write('Local timetable replaced after integrity validation. No annual comparison was run.\n');
  } else {
    process.stdout.write('Validated preview only. Add --apply to replace the registered timetable.\n');
  }
  process.stdout.write(JSON.stringify({
    file: prepared.fileName,
    report: prepared.report,
    registryStatus: options.status,
    comparisonPerformed: false
  }, null, 2) + '\n');
  return prepared;
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write(error.message + '\n');
    process.stderr.write(usage() + '\n');
    process.exitCode = 1;
  }
}

module.exports = { parseArgs, main, writePairAtomically };
