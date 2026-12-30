# Alexa Ramadan Assistant

An Arabic-first Alexa skill for Ramadan prayer and fasting times, starting in Gabes, Tunisia, with a design ready for expansion to other cities and countries.

## Product decisions

- Fajr is the imsak time and marks the start of the fast.
- A distinct reminder is scheduled 10 minutes before Fajr.
- Maghrib marks iftar.
- The first release targets Gabes, Tunisia.
- Arabic is the first language. French and English support are planned.
- Echo Show support uses Alexa Presentation Language (APL), alongside voice interaction.

## Ramadan date announcement and manual correction

- Stores Monday 8 February 2027 as the provisional first day of Ramadan and Tuesday 9 March 2027 as the provisional Eid al-Fitr date, pending the official announcement.
- Keeps announcement dates separate from daily prayer times. The temporary 2027 timetable is mapped from the 2026 reference for interim use and is not verified local 2027 data.
- Lets each Alexa user confirm or change the first day of Ramadan by voice after the local announcement.
- Stores the confirmed start date, confirmation time, and source in that user's DynamoDB settings. No code change or Lambda redeployment is required.
- Applies the confirmed date to the timetable by Ramadan-day order, including Imsak, Iftar, countdowns, and pre-Fajr reminders.
- Provides a voice intent to review the saved start date. The user's confirmation records their selection and does not claim official verification.
- Keeps the provisional Eid date separate. Confirming the first day does not automatically confirm Eid.

## City and year timetable registry

- `data/registry.json` lists available city/year datasets with country, IANA time zone, source, status, and data-file reference.
- `src/dataset-registry.js` loads only registered datasets and validates every timetable day before use.
- The registry contains the 30-day Gabes 2026 Ramadan reference and a complete Gabes 2027 annual timetable. The 2027 source contains all 365 Gregorian dates, with the invalid February 29 row excluded. A compact delta-encoded JSON representation is expanded and validated at runtime. Selecting a city/year without a registered timetable returns no dataset and the Lambda service fails clearly rather than borrowing another year's prayer times.
- Set `RAMADAN_CITY` to select a registered city. The service resolves the timetable by the requested date's local year. `RAMADAN_TIMETABLE_YEAR`, when set, acts as a strict year restriction and never permits another year's data to appear for the current date.

## Current implementation

- Reads the supplied Gabes 2026 Ramadan timetable and all 365 daily records from the user-provided Gabes 2027 CSV, including Fajr, sunrise, Dhuhr, Asr, Maghrib, and Isha.
- Answers an Arabic intent for all six daily prayer times during the dates covered by the timetable.
- Answers an Arabic availability intent with the registered cities and years only.
- Resolves prayer data against the requested date's year. If no matching city/year dataset exists, schedule, countdown, and reminder requests return no timetable instead of using stale data.
- Loads each user's saved city before timetable, countdown, display, and reminder calculations. The city registry supplies the authoritative IANA time zone and localized city label.
- Uses the selected city's time zone for local dates, countdowns, and absolute pre-Fajr reminders. The default Gabes profile uses Africa/Tunis.
- Answers Alexa intents for imsak, iftar, and countdown requests.
- Provides an Arabic interaction model in `skill-package/interactionModels/ar-SA.json`.
- Renders an Echo Show screen from `skill-package/apl-documents/ramadan-home.json`.
- Builds the exact pre-Fajr reminder payload, ten minutes before Fajr, in `src/reminders.js`.
- Provides a regional Alexa Reminders API client in `src/reminders-api.js`, guarded by global permission and per-reminder customer confirmation.
- Adds Arabic voice intents to request a pre-Fajr reminder, state its exact date and time, and schedule only after the customer says yes.
- Includes `skill-package/skill.json.template` with the APL interface and reminder permission configured as a deployment template.
- Includes unit tests for timetable behavior, user-confirmed Ramadan date mapping, countdowns, Arabic interaction model, APL bindings, and reminder payload timing.

## Persistent user settings

- Stores per-user settings through the Alexa DynamoDB persistence adapter.
- Derives the saved city timezone and Arabic display label from the verified city registry. Users cannot save an unregistered city or override its timezone.
- Passes the saved city into every prayer-time and countdown lookup. Reminder requests store the selected city and time zone in the pending confirmation state.
- Stores the preference for the ten-minute pre-Fajr reminder. The default is off.
- Supports Arabic voice commands to enable or disable the reminder preference. A successful reminder creation also records the preference as enabled.
- The preference does not bypass Alexa permission or per-reminder confirmation. Alexa still asks the user to approve each dated reminder before creating it.
- Configure `USER_SETTINGS_TABLE` and provision the DynamoDB table before deployment. See `docs/deployment.md`.

## Reminder permission requirements

Alexa requires the skill to request the global Reminders read/write permission and obtain explicit customer consent for each reminder. The reminder payload builder, permission-gated API client, and in-session yes/no confirmation flow are implemented. The global reminder permission still needs enabling in the Alexa Developer Console. The Fajr timetable changes daily, so a fixed-time daily recurring reminder would not match the published timetable. The skill must schedule the specific day's reminder only after the customer approves its exact time.

## Data integrity

The 2026 Gabes prayer calendar retains its documented duplicate-date source conflict. The 2027 local reference comes from the user-provided full-year CSV. Its invalid February 29 row was excluded because 2027 has no such Gregorian date. All 365 valid dates from January 1 through December 31 are available to the runtime. Ramadan-day remapping uses the 29-day reference window beginning February 8.

## Planned stack

- Node.js 22.x (AWS Lambda runtime)
- Alexa Skills Kit SDK
- Alexa Presentation Language (APL)
- Alexa Reminders API
- AWS Lambda
- Node.js built-in test runner

## External prayer-time import

- Provides an isolated AlAdhan annual-calendar importer using explicit coordinates, timezone, and calculation method 18 for Tunisia by default.
- Imports Hijri month 9 into a candidate dataset and validates all six prayer times and the 29/30-day sequence.
- Marks API output as `calculated-unverified`. The importer never adds a city/year to the active registry.
- The Alexa runtime remains independent of live API availability and uses registered local datasets only.
- See `docs/prayer-data-sources.md` for the import command, trust rules, and review requirements.

## Comparing a candidate timetable with a reference

After importing an AlAdhan candidate, compare it with the locally transcribed reference:

```sh
node scripts/compare-prayer-datasets.js \
  --reference data/gabes-2026-ramadan.json \
  --candidate data/gabes-2026-aladhan-candidate.json \
  --output reports/gabes-2026-aladhan-comparison.json
```

The report compares dates by Gregorian date and reports signed differences as candidate minus reference, in minutes. It summarizes each prayer separately, identifies dates present in only one dataset, and excludes documented reference-conflict dates from aggregate statistics while retaining their individual rows. It never applies offsets or changes the active registry. Create the `reports/` directory before using `--output`, and choose a new output filename.

## Deployment status

- GitHub Actions validates the code and builds the `alexa-ramadan-lambda` ZIP artifact.
- The ZIP contains the Lambda handler, runtime dependencies, timetable data, and APL document. User preferences are stored in DynamoDB and are not held in the ZIP.
- Follow `docs/deployment.md` to configure AWS Lambda and Alexa Developer Console.
- AWS deployment, skill account configuration, live reminder permission flow, and physical Echo Show testing remain outstanding.
- The current registry contains Gabes 2026 Ramadan data and a complete local Gabes 2027 annual timetable. AWS deployment, Alexa account configuration, live reminder permission flow, and physical Echo Show testing remain outstanding.

### Available city and year selection

The registry exposes `getAvailableCities()` and `getAvailableYears(city)` for application and Alexa setup flows. Alexa's supported-cities intent reports only registered timetable years. Only registered city/year pairs are selectable. Unknown pairs return no dataset and are never substituted with another city's or year's prayer times. Registry entries are checked for unique identifiers, unique city/year pairs, valid IANA time zones, and safe JSON filenames confined to `data/`.

## Validating a new Ramadan timetable

Run `npm run validate:reference-data` to validate the included reference file. To inspect another candidate file, run `node scripts/validate-dataset.js path/to/candidate.json`. The validator checks source metadata, country code, IANA time zone, fasting rules, either 29 or 30 consecutive Ramadan dates or every date in a Gregorian year, all six prayer times, chronological order, and optional sequential Hijri day numbers. Documented source conflicts produce a review warning and do not count as independently verified data. Validation does not add a dataset to the registry. A human must verify its source and register the file separately.
