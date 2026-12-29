'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const model = require('../skill-package/interactionModels/ar-SA.json');

test('Arabic interaction model declares the Ramadan invocation name', () => {
  assert.equal(model.interactionModel.languageModel.invocationName, 'مساعد رمضان');
});

test('Arabic interaction model exposes fasting time and countdown intents', () => {
  const intents = model.interactionModel.languageModel.intents.map((intent) => intent.name);
  assert.ok(intents.includes('ImsakIntent'));
  assert.ok(intents.includes('IftarIntent'));
  assert.ok(intents.includes('CountdownIntent'));
  assert.ok(intents.includes('PrayerTimesIntent'));
  assert.ok(intents.includes('PreFajrReminderIntent'));
  assert.ok(intents.includes('PreFajrReminderStatusIntent'));
  assert.ok(intents.includes('AMAZON.YesIntent'));
  assert.ok(intents.includes('AMAZON.NoIntent'));
  assert.ok(intents.includes('AMAZON.HelpIntent'));
  assert.ok(intents.includes('AMAZON.StopIntent'));
});

test('countdown intent uses the supported fasting event slot', () => {
  const intent = model.interactionModel.languageModel.intents.find(
    (item) => item.name === 'CountdownIntent'
  );
  assert.equal(intent.slots[0].name, 'Event');
  assert.equal(intent.slots[0].type, 'EventType');
});
