# Prayer-time data providers

## Trust and activation policy

The runtime continues to read registered local datasets only. An API response is an import candidate, not an automatically trusted timetable.

Dataset trust order:

1. A locally published or otherwise documented timetable verified against its issuing authority.
2. An API-generated candidate reviewed against a trusted local reference and explicitly approved.
3. A calculated candidate marked `calculated-unverified`. Do not register this status as an approved city timetable for production use.

The Ramadan start and Eid dates remain a separate manually configurable calendar decision. The prayer-times API does not establish the local crescent-sighting announcement.

## AlAdhan provider

`src/prayer-time-providers/aladhan.js` requests the annual Gregorian calendar by coordinates. It selects Hijri month 9, normalizes all six prayer times, checks the Ramadan day sequence, and records the provider, coordinates, method, and fetch timestamp.

The default calculation method is AlAdhan method 18 (Tunisia). The caller must still supply the city's coordinates and IANA timezone. Do not infer coordinates from a city label.

AlAdhan documents the annual/monthly calendar and calculation-method parameters at:

- https://aladhan.com/prayer-times-api
- https://aladhan.com/calculation-methods

AlAdhan states its service is free and requires no account, but its terms provide the service without warranty and advise checking calculated times against the local mosque. A successful API response therefore does not equal local verification.

## Import a candidate

Run from the repository root, replacing the coordinates with a verified city-centre or agreed reference point:

```sh
node scripts/import-aladhan-dataset.js \
  --city Gabes \
  --country TN \
  --timezone Africa/Tunis \
  --year 2027 \
  --latitude 33.88 \
  --longitude 10.10 \
  --method 18 \
  --output data/gabes-2027-aladhan-candidate.json
```

The script:

- Downloads the annual calendar once.
- Extracts Hijri month 9 and normalizes the Gregorian dates and six prayer times.
- Validates the candidate with the repository dataset validator.
- Writes a new JSON file only if the output path does not already exist.
- Does not modify `data/registry.json`.

Review the coordinates, calculation method, local authority alignment, and all available reference comparisons before adding a registry entry. Keep the status `calculated-unverified` until a human has completed and documented that review. Do not use the 2026 Gabes PDF as proof of 2027 accuracy.

## Reliability and privacy

The import runs offline from Alexa request handling. Do not call the provider for every voice intent. Keep a reviewed local copy so normal Alexa responses do not depend on API availability.

The request sends the configured latitude, longitude, year, method, and timezone to AlAdhan. Avoid passing a user's precise device location unless the product explicitly requires it and the user has been informed.

## Comparing API output against a reference

Use `scripts/compare-prayer-datasets.js` to compare two normalized datasets by Gregorian date:

```sh
node scripts/compare-prayer-datasets.js \
  --reference data/gabes-2026-ramadan.json \
  --candidate data/gabes-2026-aladhan-candidate.json \
  --output reports/gabes-2026-aladhan-comparison.json
```

The report calculates candidate-minus-reference differences in minutes for Fajr, sunrise, Dhuhr, Asr, Maghrib, and Isha. It includes exact-match counts, signed and absolute mean differences, minimum and maximum differences, and unmatched dates. Dates documented in the reference's `source_conflicts` are kept visible in the detailed rows but excluded from aggregate statistics unless explicitly requested through the library API. The comparison tool does not infer corrections, apply minute offsets, or register the candidate.

Only compare like-for-like locations, time zones, years, and dates. A date mismatch between Hijri month 9 and the supplied printed Ramadan calendar must be reviewed as a calendar-boundary difference, not silently shifted. The supplied Gabes PDF is a local mosque calendar and is not evidence of national government timing.


## Run the reproducible GitHub comparison

The manual workflow `.github/workflows/compare-aladhan.yml` fetches a fresh AlAdhan annual calendar for Gabes, validates it, compares it with the matching local reference file, and uploads both JSON files as a 30-day artifact. It does not commit the candidate, change the dataset registry, or alter Alexa runtime data.

Run it from GitHub Actions using **Compare AlAdhan prayer data** and keep the default settings for the 2026 reference comparison. The workflow expects a matching file named `data/gabes-YYYY-ramadan.json`; years without a local reference are not comparable through this workflow. Use verified coordinates before treating the result as meaningful.

Review the artifact's candidate metadata and comparison report. The candidate remains `calculated-unverified`. A successful workflow proves only that the API data was fetched and structurally compared, not that the times are approved for local religious use.


If AlAdhan's annual calendar endpoint returns an unsuccessful API payload while HTTP remains available, the importer retries through the 12 documented monthly calendar endpoints and combines their results. The selected source route is recorded in candidate metadata. A failed monthly request stops the import with the failing month and API status; incomplete data is never written.


## Runtime registry acceptance gate

The runtime registry accepts only datasets whose status is explicitly allowed for local serving:

- `verified-local`: checked against a named local authority or published timetable.
- `transcribed-with-source-conflict`: retained for the documented Gabes reference while the identified source conflict remains visible for human review.

A `calculated-unverified` API candidate, a pending-review entry, or an unknown status is rejected during registry validation. The dataset file's city, country, timezone, year, and verification status must match the registry entry. The full dataset validator also runs when the runtime loads a registered file.

This gate does not convert the current Gabes reference into a conflict-free source. Its documented 1 March discrepancy remains visible and excluded from aggregate comparison statistics.


## New-city onboarding report

Before reviewing a new city's prayer data, run:

```sh
node scripts/validate-city-onboarding.js data/<city-year>-aladhan-candidate.json reports/<city-year>-onboarding.json
```

The report checks city and country identifiers, IANA timezone, provider coordinates, calculation-method range, source provenance, candidate trust status, and the complete Ramadan date/time sequence. Optional expected city, country, year, and timezone checks are available through the library API.

A passing report means the candidate is structurally ready for human review only. It never means the timetable is religiously verified, and it never makes the candidate runtime-eligible. The runtime registry continues to reject calculated-unverified data. Confirm coordinates and compare the candidate with a local mosque or competent authority before a separate, documented approval.


The AlAdhan import command now runs the city onboarding gate automatically and writes a separate JSON report under `reports/`. A candidate file is written only after all onboarding checks pass. The report is still a structural review aid, not religious or local-authority approval. The comparison workflow uploads the candidate, onboarding report, and timing comparison together as one evidence package. Neither the import nor the workflow updates the runtime registry.


## Auditable timing-difference review

After generating the comparison JSON, run:

```sh
node scripts/review-prayer-comparison.js \
  reports/gabes-2026-aladhan-comparison.json \
  reports/gabes-2026-review.json
```

The review report applies default screening thresholds in minutes: Fajr 2, sunrise 5, Dhuhr 5, Asr 5, Maghrib 2, and Isha 5. A difference exactly equal to a threshold passes that individual check. A larger absolute difference requires human review. These are conservative engineering review triggers, not religious rulings or automatic correction values.

The report also flags unmatched Gregorian dates and missing prayer values. A source-conflict date stays visible as an excluded informational finding and does not contribute timing-difference flags. If no dates overlap, the report status is FAIL. Otherwise, unresolved coverage or timing findings produce REVIEW_REQUIRED. PASS means only that the supplied comparison has no findings under this screening policy.

The report never changes prayer times, never changes candidate verification, and never promotes a dataset into the runtime registry. Human review against the issuing local authority remains mandatory before approval. The GitHub comparison workflow uploads this review JSON with the candidate and comparison evidence.


## Human approval record and dataset integrity

A structurally valid onboarding report or a timing review marked PASS does not itself approve a timetable. Record a separate human decision in an approval JSON file. The record must identify the reviewer, issuing local authority, review timestamp, rationale, and at least one evidence reference. It must also repeat the dataset city, country, year, and timezone.

Bind the approval to the exact dataset content using its SHA-256 digest. Generate the digest from the parsed dataset object with the exported `sha256Dataset` helper, then include the resulting 64-character hexadecimal value as `dataset_sha256`. Any change to the dataset invalidates the approval record.

Validate the record with:

```sh
node scripts/validate-human-approval.js \
  data/<city-year>-candidate.json \
  reports/<city-year>-review.json \
  approvals/<city-year>-approval.json \
  reports/<city-year>-approval-validation.json
```

An approval for a `REVIEW_REQUIRED` report also needs an explicit `exception_rationale` of at least 30 characters. A `FAIL` report cannot be approved. Rejections are recorded as human decisions too.

A successful validation means the record is complete and matches the exact dataset and review report. It does not change the dataset verification status, write to `data/registry.json`, or activate the dataset. Registry promotion remains a separate controlled change after human review.


## Controlled registry promotion proposal

After a candidate passes onboarding, comparison review, and a dataset-bound human approval, prepare a registry-entry proposal:

```sh
node scripts/prepare-registry-entry.js \
  data/<city-year>-candidate.json \
  reports/<city-year>-review.json \
  approvals/<city-year>-approval.json \
  data/registry.json \
  reports/<city-year>-registry-proposal.json
```

The promotion validator revalidates the complete dataset, recomputes its SHA-256 digest, validates the human approval against the review report, and checks the current registry for duplicate city-year records. The proposed entry uses `verified-local` only after a valid human approval identifies the issuing authority. A review status of `REVIEW_REQUIRED` still needs the documented exception rationale.

The command writes a proposal manifest only. It never edits `data/registry.json`, copies or replaces the dataset, or activates runtime data. Existing city-year records are protected from replacement. A maintainer must inspect the evidence and make a separate reviewed change to the registry and dataset file. The current Gabes 2026 record therefore stays unchanged.


## End-to-end controlled promotion check

Use the consolidated command after producing the four evidence files:

```sh
node scripts/prepare-controlled-promotion.js \
  data/<city-year>-candidate.json \
  reports/<city-year>-onboarding.json \
  reports/<city-year>-review.json \
  approvals/<city-year>-approval.json \
  data/registry.json \
  reports/<city-year>-promotion-proposal.json
```

The command checks the candidate dataset, every onboarding check, the timing review and its human approval, the approval's dataset SHA-256 digest, and the existing runtime registry. It blocks rejected onboarding, mismatched metadata, missing evidence, invalid approvals, and duplicate city-year entries.

A successful result is a proposal only. The command does not edit the registry, copy the candidate, or activate runtime data. The proposed `verified-local` entry requires a separate maintainer-reviewed change after inspection of the original local authority evidence.


## Runtime integration coverage for new cities

The integration suite `test/city-runtime-integration.test.js` checks the full trust boundary between onboarding and Alexa-facing runtime services. It verifies that only registry-backed cities appear in availability and user settings, registered Gabes data flows through fasting-time and countdown calculations, and a structurally valid new-city candidate stays unavailable to runtime while its status remains `calculated-unverified`.

The suite also exercises failed onboarding for invalid timezones, missing prayer values, and malformed dates, followed by successful revalidation after correcting the timezone. The new-city data used in these tests is a synthetic fixture derived from the existing test dataset. It is not a real Sousse timetable and is never added to the runtime registry.


## Keep Alexa city recognition synchronized

The Arabic interaction model's `SupportedCity` slot is generated from `data/registry.json`. The registry is the only source of cities eligible for selection. Each registered city contributes its Arabic display name, canonical name, and optional `aliases` values. Multiple Ramadan years for the same city produce one slot entry.

After a separately reviewed city and dataset have been added to the runtime registry, run:

```sh
npm run sync:city-slot
npm run check:city-slot
npm test
```

The CI workflow runs the check automatically and fails if the interaction model omits a registered city or includes a city absent from the registry. This keeps voice recognition aligned with runtime eligibility. The backend still validates every requested city against the runtime registry, so Alexa recognition alone never grants timetable access.


## Production release readiness gate

Generate the current publication report with:

```sh
npm run release:readiness
```

The report distinguishes a successful code build from permission to publish. It checks for a verified-local timetable for the configured city and Ramadan year, confirmed Ramadan and Eid dates, a deployed Lambda ARN, public HTTPS privacy and terms URLs, the Reminders permission, the APL interface, and the Arabic publishing locale.

Use `npm run release:strict` to return a failing exit code while any publication blocker remains. The normal CI workflow records the report as an artifact but does not fail a build merely because external deployment details or verified future-year data are not yet available.


## Prepare an API candidate for a new city or year

The manual GitHub Actions workflow `Prepare AlAdhan city candidate` runs the existing importer for any configured city and year. It requires the city name, country code, IANA timezone, year, and explicit latitude and longitude. The calculation method is configurable and defaults to method 18.

The workflow runs the onboarding validator and uploads the candidate JSON plus its onboarding report as a 30-day artifact. It does not commit files, update `data/registry.json`, or activate runtime data. Coordinates and calculation method must be checked before interpreting the returned times. A successful onboarding report means structural readiness for human review only.


## User-approved 2027 reference mapping

The Gabes 2027 runtime dataset reuses the 2026 local reference by Ramadan-day sequence, as explicitly approved by the project owner. The first reference day (2026-02-17) maps to the first provisional 2027 Ramadan day (2027-02-08), and subsequent days map in order. The 29-day provisional 2027 Ramadan period uses the first 29 rows of the 2026 reference. The 2026 source dates, source document, and inherited 1 March source conflict remain documented in the 2027 dataset. This is an intentional operational reference policy, not an API-derived schedule.
