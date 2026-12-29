'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../lambda/index.js'), 'utf8');
const registration = source.match(/\.addRequestHandlers\(([\s\S]*?)\)\s*\.addErrorHandlers/);

test('registers every custom and confirmation intent handler', () => {
  assert.ok(registration, 'request handler registration must exist');
  for (const name of [
    'LaunchRequestHandler',
    'ImsakIntentHandler',
    'IftarIntentHandler',
    'CountdownIntentHandler',
    'PrayerTimesIntentHandler',
    'AvailableCitiesIntentHandler',
    'SetCityIntentHandler',
    'EnableReminderPreferenceIntentHandler',
    'DisableReminderPreferenceIntentHandler',
    'PreFajrReminderIntentHandler',
    'YesIntentHandler',
    'NoIntentHandler',
    'HelpIntentHandler',
    'CancelAndStopIntentHandler',
    'FallbackIntentHandler'
  ]) {
    assert.match(registration[1], new RegExp('\\b' + name + '\\b'), name + ' must be registered');
  }
});

test('renders the APL dashboard from launch and schedule responses', () => {
  assert.match(source, /addRamadanDisplay\(handlerInput, responseBuilder, day/);
  assert.match(source, /return addRamadanDisplay\(handlerInput, responseBuilder, day/);
  assert.match(source, /Alexa\.Presentation\.APL\.RenderDocument/);
});

test('configures persistent DynamoDB storage for user preferences', () => {
  assert.match(source, /DynamoDbPersistenceAdapter/);
  assert.match(source, /USER_SETTINGS_TABLE/);
  assert.match(source, /withPersistenceAdapter\(persistenceAdapter\)/);
  assert.match(source, /savePersistentAttributes\(\)/);
});

test('keeps reminder preference changes behind explicit Arabic intents', () => {
  assert.match(source, /EnableReminderPreferenceIntent/);
  assert.match(source, /DisableReminderPreferenceIntent/);
  assert.match(source, /preFajrReminderEnabled: true/);
  assert.match(source, /preFajrReminderEnabled: false/);
});

test('checks the saved reminder preference before requesting a dated reminder', () => {
  assert.ok(source.includes('if (!settings.preFajrReminderEnabled)'));
  assert.match(source, /تنبيه الفجر غير مفعل في تفضيلاتك/);
});
