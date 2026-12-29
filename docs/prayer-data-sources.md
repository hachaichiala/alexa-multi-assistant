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
