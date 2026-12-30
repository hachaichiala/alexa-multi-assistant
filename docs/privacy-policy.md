---
permalink: /privacy-policy/
---

# Privacy Policy

Last updated: 2026-12-30

Publisher: Hachaichi ala Eddine

Contact: Hachaichiala@yahoo.fr

## Information the skill processes

When you use the Ramadan Assistant Alexa skill, Amazon Alexa processes your voice request under Amazon's Alexa privacy terms. The skill itself uses the following information when needed:

- Your Alexa user identifier, used by the Alexa persistence adapter to associate your preferences with your account.
- Your selected city, so the skill uses the registered timetable and local timezone.
- Your pre-Fajr reminder preference.
- The Ramadan first-day date you confirm through the skill, plus the confirmation time and confirmation method.
- The date and time of the last pre-Fajr reminder successfully created by the skill, to avoid creating the same reminder twice.

The skill does not request your phone number, address, contacts, payment details, or precise device location.

## How information is used

The skill uses saved information only to:

- Remember your selected registered city.
- Remember whether you enabled the pre-Fajr reminder feature.
- Apply your confirmed Ramadan start date to the timetable's Ramadan-day sequence and related fasting reminders.
- Avoid duplicate reminder creation.
- Respond to prayer-time, Imsak, Iftar, and countdown requests.

## Storage and service providers

Saved preferences and the reminder record are stored in an Amazon DynamoDB table managed by the publisher in the AWS region selected during deployment.

If you approve a reminder, the skill sends its scheduled date and time to the Alexa Reminders service. Reminder creation requires Alexa's global reminder permission and your explicit confirmation.

Amazon processes voice requests and reminder data under its own service terms and privacy notices.

## Sharing

The publisher does not sell personal information. The skill does not share saved preferences with advertising networks. Information is sent to Amazon services only as needed to operate Alexa requests, persistence, and approved reminders.

## Retention and deletion

Saved settings remain in the publisher's DynamoDB table until the publisher deletes them or removes the table. To request deletion of saved skill settings, contact Hachaichiala@yahoo.fr and include the Alexa skill name. Do not send passwords or account credentials.

You can disable the pre-Fajr reminder preference through the skill. Disabling the preference does not by itself delete previously created Alexa reminders. Manage existing reminders through the Alexa app.

## Children's privacy

The skill is not designed to collect personal information directly from children. Use of Alexa and the skill is subject to the account and household controls configured by the Alexa account holder.

## Changes

The publisher will update this policy when the skill's data practices change. The current version will be published at the privacy-policy URL configured in the Alexa skill manifest.
