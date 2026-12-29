# Deployment guide

This repository builds an AWS Lambda ZIP artifact. The CI workflow does not deploy to an AWS account.

## 1. Download the package

1. Open the latest successful `Node.js CI` run in GitHub Actions.
2. Download the `alexa-ramadan-lambda` artifact.
3. Extract the ZIP only if you need to inspect it. Upload the ZIP itself to Lambda.

The ZIP root must contain `lambda/index.js`, `src/`, `data/`, `skill-package/apl-documents/`, `node_modules/`, and `package.json`.

## 2. Create the Lambda function

1. In AWS Lambda, create a function using the Node.js 22.x runtime.
2. Select the architecture supported by your account and keep the default execution role with CloudWatch Logs permissions.
3. Set the handler to `lambda/index.handler`.
4. Upload `alexa-ramadan-lambda.zip`.
5. Set memory to 256 MB and timeout to 10 seconds as initial settings.
6. Save the function and copy its full Lambda ARN.

Do not add prayer times as environment variables. The current Gabes timetable ships in the ZIP. The provisional 2027 announcement dates are in `data/ramadan-calendar-settings.json`. To apply the official announcement, set `RAMADAN_START_DATE` and `RAMADAN_EID_DATE` in Lambda environment variables using `YYYY-MM-DD`, or update the JSON file and rebuild/redeploy. The runtime validates both dates and exposes their weekdays. Changing these dates does not create a verified 2027 prayer timetable.

## 3. Configure persistent user settings\n\n1. Create a DynamoDB table named `AlexaRamadanUserSettings` in the same AWS region as the Lambda function, unless you choose another name.\n2. Set the partition key to `id` with type String. The Alexa SDK DynamoDB persistence adapter uses this key for the user record.\n3. Keep `createTable: false` in the adapter configuration. Provision the table before testing the skill.\n4. Set the Lambda environment variable `USER_SETTINGS_TABLE` to the table name.\n5. Give the Lambda execution role permission to read and write items in this table (`dynamodb:GetItem`, `dynamodb:PutItem`, and `dynamodb:UpdateItem`) and keep CloudWatch Logs permissions.\n6. Keep the table in the same region used by the Lambda execution role.\n\nThe skill stores each Alexa user's selected registered city, its registry-defined timezone, and the pre-Fajr reminder preference. The default reminder preference is off. Enabling the preference does not create reminders automatically. Each dated reminder still requires the Alexa global permission and the user's explicit confirmation.\n\n## 4. Configure the Alexa skill

1. Create or open the skill in Alexa Developer Console.
2. Set the primary locale to Arabic (Saudi Arabia), `ar-SA`, because the supplied interaction model uses this locale. Confirm availability for the target Alexa marketplace and test devices before publication.
3. Import `skill-package/interactionModels/ar-SA.json` as the interaction model.
4. Enable the Alexa Presentation Language interface.
5. Enable the Reminders read/write permission.
6. Set the custom endpoint to the Lambda ARN copied above.
7. Add the Alexa Skills Kit trigger to the Lambda function and allow the skill to invoke it.
8. Replace the endpoint and policy URL placeholders in `skill-package/skill.json.template` before submitting a manifest.

## 5. Test before publication

1. Test Launch, Imsak, Iftar, and Countdown intents in the Developer Console.
2. Test on an APL-capable Echo Show.
3. Grant reminder permission in the Alexa app.
4. Request a pre-Fajr reminder, confirm the exact date and time, and verify the reminder appears in Alexa.
5. Verify the skill gives a clear unavailable-data response outside the dates covered by the current timetable.

## Important release limits

- The included prayer data covers Gabes Ramadan 2026 only. The 2027 first-day and Eid dates are provisional metadata, not prayer-time data. Do not publish the skill as a current timetable service until a verified current-year dataset and city selection are implemented.
- The calendar source has a one-minute discrepancy for 1 March 2026. The March-page values are selected and the discrepancy is documented in the data file.
- The interaction model uses `ar-SA`. Do not claim a Tunisia-specific Alexa locale unless Amazon lists and supports one for the target marketplace.
- Replace the privacy policy and terms URLs with real public pages controlled by the publisher. Do not submit the placeholders.
- A successful GitHub build is not an AWS deployment and does not verify behavior on a physical Echo device.


## Keep city recognition synchronized

When a new city passes the full human approval process and a maintainer adds its verified dataset to `data/registry.json`, update the Arabic city slot before release:

```sh
npm run sync:city-slot
npm run check:city-slot
npm test
```

Commit the generated `skill-package/interactionModels/ar-SA.json` with the registry change. CI checks the slot against the registry. A city must have approved runtime data before appearing in this slot.


## Production release gate

A successful CI build does not mean the skill is ready for publication. Review the `release-readiness` artifact from the latest build. The report must show `READY` before submitting the skill. A `BLOCKED` report identifies missing verified prayer data, unconfirmed Ramadan dates, deployment ARN, or public policy URLs.

For the current 2027 target, the provisional dates and the absence of a verified Gabes 2027 timetable block production publication. Do not replace the missing timetable with the 2026 dataset or an unverified API candidate.


## Prepare future city data

Use GitHub Actions, workflow `Prepare AlAdhan city candidate`, to fetch an API candidate for a city and year. Enter verified coordinates and the correct calculation method. Download the candidate and onboarding report from the workflow artifact.

The artifact is review material only. Compare it with an authoritative local timetable, complete the human approval process, and prepare a separate registry proposal before any runtime activation.
