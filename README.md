# Alexa Ramadan Assistant

An Arabic-first Alexa skill for Ramadan prayer and fasting times, starting in Gabes, Tunisia, with a design ready for expansion to other cities and countries.

## Product decisions

- Fajr is the imsak time and marks the start of the fast.
- A distinct reminder is scheduled 10 minutes before Fajr.
- Maghrib marks iftar.
- The first release targets Gabes, Tunisia.
- Arabic is the first language. French and English support are planned.
- Echo Show support uses Alexa Presentation Language (APL), alongside voice interaction.

## Data integrity

The supplied 2026 Gabes prayer calendar is the reference source. Daily Fajr and Maghrib values must be transcribed and checked against the PDF before use in production. Unverified values must never be presented as confirmed timetable data.

## Planned stack

- Node.js 20+
- Alexa Skills Kit SDK
- Alexa Presentation Language (APL)
- AWS Lambda
- Node.js built-in test runner

## Development status

Initial application structure and unit tests are being added. Verified timetable transcription, Alexa skill handlers, APL screens, and deployment configuration are still pending.
