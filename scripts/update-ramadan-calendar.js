'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { buildUpdatedCalendarSettings } = require('../src/ramadan-calendar-update');

function parseArgs(args) {
  const values = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--apply') {
      values.apply = true;
      continue;
    }
    if (arg === '--help') {
      values.help = true;
      continue;
    }
    const match = arg.match(/^--(start-date|eid-date|status|source)=(.*)$/);
    if (match) {
      values[match[1]] = match[2];
      continue;
    }
    throw new TypeError('Unknown argument: ' + arg);
  }
  return values;
}

function usage() {
  return [
    'Update the Ramadan calendar after an announcement:',
    'node scripts/update-ramadan-calendar.js --start-date=YYYY-MM-DD --eid-date=YYYY-MM-DD --status=official --source="announcement reference" [--apply]',
    'Without --apply, the script prints a validated preview and does not change the file.'
  ].join('\n');
}

function main(args = process.argv.slice(2), now = new Date(), root = path.resolve(__dirname, '..')) {
  const options = parseArgs(args);
  if (options.help) {
    process.stdout.write(usage() + '\n');
    return;
  }
  const settingsPath = path.join(root, 'data/ramadan-calendar-settings.json');
  const current = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  const updated = buildUpdatedCalendarSettings(current, {
    startDate: options['start-date'],
    eidDate: options['eid-date'],
    status: options.status,
    source: options.source
  }, now.toISOString().slice(0, 10));
  const output = JSON.stringify(updated, null, 2) + '\n';

  if (options.apply) {
    const temporaryPath = settingsPath + '.tmp';
    fs.writeFileSync(temporaryPath, output, 'utf8');
    fs.renameSync(temporaryPath, settingsPath);
    process.stdout.write('Calendar settings updated. Review and commit data/ramadan-calendar-settings.json.\n');
  } else {
    process.stdout.write('Validated preview only. Add --apply to write the settings file.\n');
  }
  process.stdout.write(output);
  return updated;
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

module.exports = { parseArgs, main };
