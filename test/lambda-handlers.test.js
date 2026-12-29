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
    'SetRamadanStartDateIntentHandler',
    'RamadanStartDateStatusIntentHandler',
    'EnableReminderPreferenceIntentHandler',
    'DisableReminderPreferenceIntentHandler',
    'PreFajrReminderIntentHandler',
    'PreFajrReminderStatusIntentHandler',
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

test('help response mentions the pre-Fajr reminder status question', () => {
  assert.match(source, /بعد الإعلان عن بداية رمضان/);
  assert.match(source, /السؤال عن التاريخ المعتمد/);
});

test('reports the last successfully created pre-Fajr reminder without claiming current Alexa status', () => {
  assert.match(source, /PreFajrReminderStatusIntent/);
  assert.match(source, /const record = await loadReminderRecord\(handlerInput\)/);
  assert.match(source, /آخر تنبيه فجر أنشأته المهارة كان ليوم/);
  assert.match(source, /لم تسجل المهارة أي تنبيه فجر تم إنشاؤه بنجاح حتى الآن/);
});

test('prevents repeated confirmed pre-Fajr reminders for the same date and time', () => {
  assert.match(source, /isDuplicateReminder\(existingReminder, pending\)/);
  assert.match(source, /loadReminderRecord\(handlerInput\)/);
  assert.match(source, /saveReminderRecord\(handlerInput, createReminderRecord\(pending, reminder\)\)/);
  assert.match(source, /لن أضيف تنبيهاً مكرراً/);
  assert.match(source, /attributes\.preFajrReminderRecord = record/);
});

test('checks the saved reminder preference before requesting a dated reminder', () => {
  assert.ok(source.includes('if (!settings.preFajrReminderEnabled)'));
  assert.match(source, /تنبيه الفجر غير مفعل في تفضيلاتك/);
});

test('passes each saved city into timetable and reminder calculations', () => {
  assert.match(source, /getDay\(new Date\(\), city, calendarStartDate\)/);
  assert.match(source, /getEventCountdown\(event, new Date\(\), city, calendarStartDate\)/);
  assert.match(source, /getUpcomingPreFajr\(new Date\(\), settings\.city, calendarStartDate\)/);
  assert.match(source, /timeZone: pendingTimeZone/);
  assert.match(source, /getTimeZone\(settings\.city\)/);
});

test('uses localized city metadata rather than a fixed Gabes label', () => {
  assert.match(source, /function cityLabel\(city\)/);
  assert.match(source, /record\.arabicName \|\| record\.city/);
  assert.match(source, /getLocalDate\(now, city\)/);
});


test('resolves Alexa city slot values through canonical names and registry aliases', () => {
  assert.match(source, /findCityRecord\(requestedCity, cities\)/);
  assert.match(source, /record\.arabicName \|\| record\.city/);
});


test('provides separate Imsak and Iftar countdown values to the APL dashboard', () => {
  assert.match(source, /function countdownLabel/);
  assert.match(source, /imsakCountdown: countdownLabel/);
  assert.match(source, /iftarCountdown: countdownLabel/);
  const apl = require('../skill-package/apl-documents/ramadan-home.json');
  const serialized = JSON.stringify(apl);
  assert.match(serialized, /payload\.ramadan\.imsakTargetEpoch/);
  assert.match(serialized, /payload\.ramadan\.iftarTargetEpoch/);
});


test('supplies absolute event timestamps for a live APL countdown', () => {
  assert.match(source, /function countdownTargetEpoch/);
  assert.match(source, /imsakTargetEpoch: countdownTargetEpoch/);
  assert.match(source, /iftarTargetEpoch: countdownTargetEpoch/);
  assert.match(source, /imsakNextTargetEpoch: nextCountdownTargetEpoch/);
  assert.match(source, /iftarNextTargetEpoch: nextCountdownTargetEpoch/);
  assert.match(source, /require\('\.\.\/src\/apl-countdown'\)/);
  const apl = require('../skill-package/apl-documents/ramadan-home.json');
  assert.equal(apl.handleTick[0].minimumDelay, 1000);
  assert.equal(apl.handleTick[0].commands.length, 8);
  assert.match(JSON.stringify(apl), /utcTime/);
  assert.match(JSON.stringify(apl), /imsakNextTargetEpoch/);
  assert.match(JSON.stringify(apl), /iftarNextTargetEpoch/);
  assert.match(JSON.stringify(apl), /حان الموعد/);
  assert.match(source, /hijriDayLabel: displayDay && Number\.isInteger\(displayDay\.hijri_day\)/);
  assert.match(source, /imsakTodayTargetEpoch/);
  assert.match(source, /iftarTodayTargetEpoch/);
  const tickTargets = apl.handleTick[0].commands.map((command) => command.componentId);
  assert.deepEqual(tickTargets, ['imsakCountdown', 'iftarCountdown', 'fastingStatus', 'gregorianDate', 'hijriDayLabel', 'imsakTime', 'iftarTime', 'prayerTimes']);
  const components = apl.mainTemplate.items[0].items;
  assert.ok(components.some((component) => component.id === 'hijriDayLabel'));
  assert.ok(components.some((component) => component.id === 'fastingStatus'));
  assert.match(JSON.stringify(apl), /وقت الصيام/);
  assert.match(JSON.stringify(apl), /لم يبدأ الصيام بعد/);
  assert.match(source, /const nextDay = getDay\(nextDate, city, calendarStartDate\)/);
  assert.match(source, /const nextDayStartEpoch = localDateTimeToEpoch/);
  assert.match(source, /nextDayImsakTargetEpoch/);
  assert.match(source, /nextDayIftarTargetEpoch/);
  const rolloverTargets = apl.handleTick[0].commands.map((command) => command.componentId);
  for (const id of ['gregorianDate', 'hijriDayLabel', 'imsakTime', 'iftarTime', 'prayerTimes']) {
    assert.ok(rolloverTargets.includes(id), id + ' must update at local midnight');
  }
  assert.match(JSON.stringify(apl), /nextDayStartEpoch/);
  assert.match(JSON.stringify(apl), /خارج جدول رمضان/);
});


test('supports voice confirmation and persistent storage of the Ramadan start date', () => {
  assert.match(source, /SetRamadanStartDateIntent/);
  assert.match(source, /validateRamadanStartDate\(startDate, settings\.city, getDatasetForDate, getRamadanCalendar\(\)\.year\)/);
  assert.match(source, /pendingRamadanStartDate/);
  assert.match(source, /ramadanStartDateStatus: 'user-confirmed'/);
  assert.match(source, /ramadanStartDateConfirmedAt: new Date\(\)\.toISOString\(\)/);
  assert.match(source, /RamadanStartDateStatusIntent/);
  assert.match(source, /effectiveCalendarStartDate\(settings\)/);
});

test('routes all fasting calculations through the user-confirmed Ramadan start date', () => {
  assert.match(source, /getDay\(new Date\(\), city, calendarStartDate\)/);
  assert.match(source, /getEventCountdown\(event, new Date\(\), city, calendarStartDate\)/);
  assert.match(source, /getUpcomingPreFajr\(new Date\(\), settings\.city, calendarStartDate\)/);
  const model = require('../skill-package/interactionModels/ar-SA.json');
  const intentNames = model.interactionModel.languageModel.intents.map((intent) => intent.name);
  assert.ok(intentNames.includes('SetRamadanStartDateIntent'));
  assert.ok(intentNames.includes('RamadanStartDateStatusIntent'));
  const dateIntent = model.interactionModel.languageModel.intents.find((intent) => intent.name === 'SetRamadanStartDateIntent');
  assert.equal(dateIntent.slots[0].type, 'AMAZON.DATE');
});


test('asks for a date when the Ramadan confirmation intent has no date slot', () => {
  assert.match(source, /if \(!startDate\)/);
  assert.match(source, /ما تاريخ أول يوم من رمضان حسب الإعلان المحلي/);
  assert.match(source, /قل: أول يوم رمضان هو، ثم اذكر التاريخ كاملاً/);
});
