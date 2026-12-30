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

Do not add prayer times as environment variables. The ZIP contains the Gabes 2026 Ramadan reference and the user-provided Gabes 2027 full-year timetable. The 2027 source has 365 valid Gregorian dates. The invalid February 29 row was excluded. The runtime expands and validates the compact annual dataset before serving daily times. The provisional 2027 dates are in `data/ramadan-calendar-settings.json`. After the local announcement, each user confirms the first day through the Alexa skill. The skill stores the confirmed date in that user's DynamoDB settings and applies the timetable rows by Ramadan-day order. Normal user confirmation does not require environment-variable changes or redeployment.

## 3. Configure persistent user settings

1. Create a DynamoDB table named `AlexaRamadanUserSettings` in the same AWS region as the Lambda function, unless you choose another name.
2. Set the partition key to `id` with type String. The Alexa SDK DynamoDB persistence adapter uses this key for the user record.
3. Keep `createTable: false` in the adapter configuration. Provision the table before testing the skill.
4. Set the Lambda environment variable `USER_SETTINGS_TABLE` to the table name.
5. Give the Lambda execution role permission to read and write items in this table (`dynamodb:GetItem`, `dynamodb:PutItem`, and `dynamodb:UpdateItem`) and keep CloudWatch Logs permissions.
6. Keep the table in the same region used by the Lambda execution role.

The skill stores each Alexa user's selected registered city, its registry-defined timezone, the pre-Fajr reminder preference, and any Ramadan start date confirmed through the skill. The confirmation date, time, and source are retained with the user's settings. The default reminder preference is off. Enabling the preference does not create reminders automatically. Each dated reminder still requires the Alexa global permission and the user's explicit confirmation.

## 4. Configure the Alexa skill

1. Create or open the skill in Alexa Developer Console.
2. Set the primary locale to Arabic (Saudi Arabia), `ar-SA`, because the supplied interaction model uses this locale. Confirm availability for the target Alexa marketplace and test devices before publication.
3. Import `skill-package/interactionModels/ar-SA.json` as the interaction model.
4. Enable the Alexa Presentation Language interface.
5. Enable the Reminders read/write permission.
6. Set the custom endpoint to the Lambda ARN copied above.
7. Add the Alexa Skills Kit trigger to the Lambda function and allow the skill to invoke it.
8. Replace the Lambda endpoint placeholder in `skill-package/skill.json.template` with the deployed function ARN. The privacy policy and terms URLs are already configured.

## 5. Test before publication

1. Test Launch, Imsak, Iftar, and Countdown intents in the Developer Console.
2. Test on an APL-capable Echo Show.
3. Grant reminder permission in the Alexa app.
4. Request a pre-Fajr reminder, confirm the exact date and time, and verify the reminder appears in Alexa.
5. Verify the skill gives a clear unavailable-data response for dates without a registered city/year timetable, including dates outside the supplied 2026 Ramadan window.

The Echo Show countdown uses APL tick events and the device's UTC clock. Updates are scheduled with a one-second minimum delay, but APL environments may invoke ticks less frequently. The countdown calculates from absolute timestamps rather than counting tick events. Verify the update cadence and midnight transition on a physical Echo Show.

## Important release limits

- The Gabes 2027 timetable is the user-provided local full-year reference, with all 365 valid dates. The user confirms the Ramadan first-day date through the Alexa skill after the local announcement. This confirmation is saved per Alexa user and shifts the 29-day Ramadan reference window by Ramadan-day order. The provisional Eid date remains separate and is not automatically certified by confirming the first day.
- The calendar source has a one-minute discrepancy for 1 March 2026. The March-page values are selected and the discrepancy is documented in the data file.
- The interaction model uses `ar-SA`. Do not claim a Tunisia-specific Alexa locale unless Amazon lists and supports one for the target marketplace.
- The privacy policy and terms URLs are configured in the manifest template. Confirm the published pages remain accessible before submission.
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

A successful CI build does not mean the skill is ready for publication. Review the `release-readiness` artifact from the latest build. The report must show `READY` before submitting the skill. A `BLOCKED` report identifies missing verified prayer data, missing Alexa date-confirmation intents, deployment ARN, or public policy URLs.

For the current 2027 target, the user-provided local Gabes annual timetable passes the verified-data requirement. The remaining publication blockers are the deployed Lambda ARN and the live Alexa account and device checks. The provisional first-day date is confirmed by each user through the Alexa skill. An unverified API candidate cannot replace the approved local timetable.


## Prepare future city data

Use GitHub Actions, workflow `Prepare AlAdhan city candidate`, to fetch an API candidate for a city and year. Enter verified coordinates and the correct calculation method. Download the candidate and onboarding report from the workflow artifact.

The artifact is review material only. Compare it with an authoritative local timetable, complete the human approval process, and prepare a separate registry proposal before any runtime activation.


## Confirm the Ramadan first day through Alexa

After the local announcement, the user confirms the first day directly through the skill. The skill asks for a date, validates that a registered timetable exists for the selected city and year, then asks the user to confirm. On confirmation, it saves the date, timestamp, and confirmation source in the user's DynamoDB settings. The timetable rows are then mapped by Ramadan-day order from the confirmed first day. The user can ask: “ما تاريخ بداية رمضان المعتمد؟” to review the saved date.

This is the normal user workflow. It does not require a code change, environment-variable update, or Lambda redeployment.

For maintainer-only correction of the shared provisional calendar file, the calendar update command remains available. Do not use this command as a substitute for the user's in-skill confirmation.

Preview without changing the file:

```sh
npm run calendar:update -- --start-date=YYYY-MM-DD --eid-date=YYYY-MM-DD --status=official --source="Official announcement"
```

Apply the validated dates:

```sh
npm run calendar:update -- --start-date=YYYY-MM-DD --eid-date=YYYY-MM-DD --status=official --source="Official announcement" --apply
npm test
npm run release:readiness
```

Review and commit `data/ramadan-calendar-settings.json`, then rebuild and redeploy the Lambda package. The date update does not change prayer timetable rows or promote an unverified timetable.


## Update the local 2027 timetable

To replace the current local 2027 reference after receiving a revised source, prepare its full-year prayer rows in the dataset JSON structure. Include one object for every Gregorian date from January 1 through December 31, all six prayer times, and the fasting rules. The replacement command validates the file and updates the registered Gabes 2027 dataset and registry entry together.

Preview the replacement:

```sh
npm run timetable:replace -- --input=/path/to/gabes-2027.json --source="Local 2027 timetable, issuing authority" --status=verified-local
```

Apply only after reviewing the preview:

```sh
npm run timetable:replace -- --input=/path/to/gabes-2027.json --source="Local 2027 timetable, issuing authority" --status=verified-local --apply
npm test
npm run validate:reference-data
```

Use `transcribed-with-source-conflict` when the uploaded source contains an unresolved discrepancy. A dataset with documented conflicts cannot be marked `verified-local`. The annual validator accepts either 365 or 366 consecutive dates, depending on the Gregorian year.

This workflow checks file integrity, metadata, dates, prayer-time order, and fasting rules. It does not compare the 2026 and 2027 timetables, calculate annual time differences, or apply offsets. The 2027 annual file replaces the registered local annual file directly.


## Provision Lambda and DynamoDB with AWS SAM

The repository includes `template.json` for repeatable AWS provisioning. It creates the Node.js 22 Lambda function, the DynamoDB user settings table, the minimum table permissions required by the skill, and an invocation permission restricted to the supplied Alexa skill ID.

Install and configure the AWS SAM CLI and AWS credentials, then run:

```sh
sam build --template-file template.json
sam deploy --guided --template-file .aws-sam/build/template.yaml --capabilities CAPABILITY_IAM --parameter-overrides AlexaSkillId=amzn1.ask.skill.YOUR-SKILL-ID
```

During the guided deployment, select the AWS region for the Alexa skill endpoint and save the deployment configuration when prompted. After deployment, copy the stack output `LambdaFunctionArn` into the Alexa Developer Console custom endpoint. The `UserSettingsTableName` output confirms the provisioned DynamoDB table.

The template grants the Lambda function only `dynamodb:GetItem`, `dynamodb:PutItem`, and `dynamodb:UpdateItem` on the created table. The Alexa invocation permission is scoped to the supplied skill ID. Review the stack changes before approval.

The SAM template provisions infrastructure only. It does not publish the Alexa skill, provide the privacy policy or terms pages, or verify the 2027 prayer timetable. The user confirms the Ramadan first day through the skill after the announcement. The release-readiness report must still show `READY` before publication.


## Published legal pages

The privacy policy and terms pages have been published through the GitHub Pages workflow. Their URLs are already configured in `skill-package/skill.json.template`:

- Privacy policy: https://hachaichiala.github.io/alexa-multi-assistant/privacy-policy/
- Terms of use: https://hachaichiala.github.io/alexa-multi-assistant/terms-of-use/

The workflow republishes these pages automatically when the legal documents or publishing workflow change. Review the publisher details and page availability before submitting the skill.
