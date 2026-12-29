'use strict';

const Alexa = require('ask-sdk-core');
const { DynamoDbPersistenceAdapter } = require('ask-sdk-dynamodb-persistence-adapter');
const { getAvailableCities } = require('../src/dataset-registry');
const { findCityRecord, normalizeUserSettings, updateUserSettings } = require('../src/user-settings');
const { getDay, getEventCountdown, getLocalDate, getUpcomingPreFajr, getTimetableAvailability, getTimeZone, getDatasetForDate, getRamadanCalendar } = require('../src/ramadan-service');
const { validateRamadanStartDate } = require('../src/ramadan-user-calendar');
const { buildPreFajrReminder } = require('../src/reminders');
const { createReminder } = require('../src/reminders-api');
const { localDateTimeToEpoch } = require('../src/apl-countdown');
const { isDuplicateReminder, createReminderRecord } = require('../src/reminder-record');

const REMINDER_PERMISSION = 'alexa::alerts:reminders:skill:readwrite';
const aplDocument = require('../skill-package/apl-documents/ramadan-home.json');
const persistenceAdapter = new DynamoDbPersistenceAdapter({
  tableName: process.env.USER_SETTINGS_TABLE || 'AlexaRamadanUserSettings',
  createTable: false
});

async function loadUserSettings(handlerInput) {
  const attributes = await handlerInput.attributesManager.getPersistentAttributes();
  return normalizeUserSettings(attributes.userSettings || {}, getAvailableCities());
}

async function saveUserSettings(handlerInput, changes) {
  const attributes = await handlerInput.attributesManager.getPersistentAttributes();
  const current = normalizeUserSettings(attributes.userSettings || {}, getAvailableCities());
  attributes.userSettings = updateUserSettings(current, changes, getAvailableCities());
  handlerInput.attributesManager.setPersistentAttributes(attributes);
  await handlerInput.attributesManager.savePersistentAttributes();
  return attributes.userSettings;
}

async function loadReminderRecord(handlerInput) {
  const attributes = await handlerInput.attributesManager.getPersistentAttributes();
  return attributes.preFajrReminderRecord || null;
}

async function saveReminderRecord(handlerInput, record) {
  const attributes = await handlerInput.attributesManager.getPersistentAttributes();
  attributes.preFajrReminderRecord = record;
  handlerInput.attributesManager.setPersistentAttributes(attributes);
  await handlerInput.attributesManager.savePersistentAttributes();
}

function cityLabel(city) {
  const record = getAvailableCities().find((entry) => entry.city.toLowerCase() === String(city || '').toLowerCase());
  return record ? (record.arabicName || record.city) : String(city || '');
}

function effectiveCalendarStartDate(settings) {
  return settings.ramadanStartDate || getRamadanCalendar().startDate;
}

function countdownLabel(event, city, calendarStartDate = null) {
  const result = getEventCountdown(event, new Date(), city, calendarStartDate);
  if (!result) return 'غير متاح';
  const { hours, minutes } = result.remaining;
  if (hours === 0 && minutes === 0) return 'حان الموعد';
  if (hours === 0) return 'باقي ' + minutes + ' دقيقة';
  if (minutes === 0) return 'باقي ' + hours + ' ساعة';
  return 'باقي ' + hours + ' ساعة و' + minutes + ' دقيقة';
}

function countdownTargetEpoch(event, now, city, calendarStartDate = null) {
  const result = getEventCountdown(event, now, city, calendarStartDate);
  if (!result) return null;
  const remainingMinutes = result.remaining.hours * 60 + result.remaining.minutes;
  return now.getTime() + remainingMinutes * 60000 - now.getSeconds() * 1000 - now.getMilliseconds();
}

function nextCountdownTargetEpoch(event, now, city, calendarStartDate = null) {
  const current = getEventCountdown(event, now, city, calendarStartDate);
  if (!current) return null;
  const nextDate = new Date(current.date + 'T00:00:00.000Z');
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const date = nextDate.toISOString().slice(0, 10);
  const nextDay = getDay(date, city, calendarStartDate);
  if (!nextDay || !nextDay[event]) return null;
  return localDateTimeToEpoch(date, nextDay[event], getTimeZone(city));
}

function prayerTimesLabel(day) {
  return day && day.sunrise && day.dhuhr && day.asr && day.isha
    ? 'الفجر ' + day.fajr + '  |  الشروق ' + day.sunrise + '  |  الظهر ' + day.dhuhr +
      '  |  العصر ' + day.asr + '  |  المغرب ' + day.maghrib + '  |  العشاء ' + day.isha
    : 'مواقيت الصلاة الكاملة غير متوفرة لهذا التاريخ';
}

function addRamadanDisplay(handlerInput, responseBuilder, day, status, city = 'Gabes', calendarStartDate = null) {
  const interfaces = Alexa.getSupportedInterfaces(handlerInput.requestEnvelope);
  if (!interfaces['Alexa.Presentation.APL']) return responseBuilder;
  const now = new Date();
  const timeZone = getTimeZone(city);
  const todayDate = getLocalDate(now, city);
  const displayDay = day && day.date === todayDate ? day : getDay(todayDate, city, calendarStartDate);
  const nextDateObject = new Date(todayDate + 'T00:00:00.000Z');
  nextDateObject.setUTCDate(nextDateObject.getUTCDate() + 1);
  const nextDate = nextDateObject.toISOString().slice(0, 10);
  const nextDay = getDay(nextDate, city, calendarStartDate);
  const hasDay = Boolean(displayDay && displayDay.date && displayDay.imsak && displayDay.maghrib);
  const imsakTodayTargetEpoch = hasDay
    ? localDateTimeToEpoch(displayDay.date, displayDay.imsak, timeZone)
    : null;
  const iftarTodayTargetEpoch = hasDay
    ? localDateTimeToEpoch(displayDay.date, displayDay.maghrib, timeZone)
    : null;
  const nextDayStartEpoch = localDateTimeToEpoch(nextDate, '00:00', timeZone);
  const nextDayImsakTargetEpoch = nextDay
    ? localDateTimeToEpoch(nextDate, nextDay.imsak, timeZone)
    : null;
  const nextDayIftarTargetEpoch = nextDay
    ? localDateTimeToEpoch(nextDate, nextDay.maghrib, timeZone)
    : null;
  responseBuilder.addDirective({
    type: 'Alexa.Presentation.APL.RenderDocument',
    token: 'ramadan-home',
    document: aplDocument,
    datasources: {
      payload: {
        ramadan: {
          city: cityLabel(city),
          date: todayDate,
          nextDate,
          nextDayStartEpoch,
          hijriDayLabel: displayDay && Number.isInteger(displayDay.hijri_day) ? 'اليوم ' + displayDay.hijri_day + ' من رمضان' : 'التاريخ الهجري غير متاح',
          nextHijriDayLabel: nextDay && Number.isInteger(nextDay.hijri_day) ? 'اليوم ' + nextDay.hijri_day + ' من رمضان' : 'خارج جدول رمضان',
          imsak: displayDay ? displayDay.imsak : '--:--',
          iftar: displayDay ? displayDay.iftar : '--:--',
          nextImsak: nextDay ? nextDay.imsak : '--:--',
          nextIftar: nextDay ? nextDay.iftar : '--:--',
          nextPrayerTimes: prayerTimesLabel(nextDay),
          imsakCountdown: countdownLabel('imsak', city, calendarStartDate),
          iftarCountdown: countdownLabel('iftar', city, calendarStartDate),
          imsakTargetEpoch: countdownTargetEpoch('imsak', now, city, calendarStartDate),
          iftarTargetEpoch: countdownTargetEpoch('iftar', now, city, calendarStartDate),
          imsakNextTargetEpoch: nextCountdownTargetEpoch('imsak', now, city, calendarStartDate),
          iftarNextTargetEpoch: nextCountdownTargetEpoch('iftar', now, city, calendarStartDate),
          imsakTodayTargetEpoch,
          iftarTodayTargetEpoch,
          nextDayImsakTargetEpoch,
          nextDayIftarTargetEpoch,
          prayerTimes: prayerTimesLabel(displayDay),
          status: status || 'رمضان كريم'
        }
      }
    }
  });
  return responseBuilder;
}

async function speakSchedule(handlerInput, event) {
  const settings = await loadUserSettings(handlerInput);
  const city = settings.city;
  const cityName = cityLabel(city);
  const calendarStartDate = effectiveCalendarStartDate(settings);
  const day = getDay(new Date(), city, calendarStartDate);
  if (!day) {
    return handlerInput.responseBuilder
      .speak('لا يتوفر لدي جدول مواقيت رمضان لهذا التاريخ في ' + cityName + '. يرجى تحديث جدول المواقيت.')
      .getResponse();
  }
  if (event === 'imsak') {
    const responseBuilder = handlerInput.responseBuilder
      .speak('وقت الإمساك اليوم في ' + cityName + ' هو الساعة ' + day.imsak + '، وهو وقت الفجر.');
    return addRamadanDisplay(handlerInput, responseBuilder, day, 'موعد الإمساك', city, calendarStartDate).getResponse();
  }
  const responseBuilder = handlerInput.responseBuilder
    .speak('موعد الإفطار اليوم في ' + cityName + ' هو الساعة ' + day.iftar + '، عند أذان المغرب.');
  return addRamadanDisplay(handlerInput, responseBuilder, day, 'موعد الإفطار', city, calendarStartDate).getResponse();
}

const LaunchRequestHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
  },
  async handle(handlerInput) {
    const settings = await loadUserSettings(handlerInput);
    const city = settings.city;
    const cityName = cityLabel(city);
    const calendarStartDate = effectiveCalendarStartDate(settings);
    const day = getDay(new Date(), city, calendarStartDate);
    const speech = day
      ? 'مرحباً بك في مساعد رمضان في ' + cityName + '. الإمساك اليوم الساعة ' + day.imsak +
        '، والإفطار الساعة ' + day.iftar + '. يمكنك السؤال عن الوقت المتبقي للإفطار.'
      : 'مرحباً بك في مساعد رمضان. لا يتوفر جدول اليوم ضمن البيانات الحالية.';
    const responseBuilder = handlerInput.responseBuilder
      .speak(speech)
      .reprompt('قل: متى الإفطار؟ أو متى الإمساك؟');
    return addRamadanDisplay(handlerInput, responseBuilder, day, day ? 'رمضان كريم' : 'لا تتوفر بيانات اليوم', city, calendarStartDate).getResponse();
  }
};

const ImsakIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'ImsakIntent';
  },
  async handle(handlerInput) {
    return speakSchedule(handlerInput, 'imsak');
  }
};

const IftarIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'IftarIntent';
  },
  async handle(handlerInput) {
    return speakSchedule(handlerInput, 'iftar');
  }
};

const CountdownIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'CountdownIntent';
  },
  async handle(handlerInput) {
    const settings = await loadUserSettings(handlerInput);
    const city = settings.city;
    const cityName = cityLabel(city);
    const calendarStartDate = effectiveCalendarStartDate(settings);
    const eventSlot = Alexa.getSlotValue(handlerInput.requestEnvelope, 'Event');
    const event = eventSlot === 'الإمساك' || eventSlot === 'imsak' ? 'imsak' : 'iftar';
    const result = getEventCountdown(event, new Date(), city, calendarStartDate);
    if (!result) {
      return handlerInput.responseBuilder
        .speak('لا يتوفر جدول مواقيت لهذا اليوم في ' + cityName + '.')
        .getResponse();
    }
    const label = event === 'imsak' ? 'الإمساك' : 'الإفطار';
    const day = getDay(result.date, city, calendarStartDate);
    const responseBuilder = handlerInput.responseBuilder
      .speak('الوقت المتبقي على ' + label + ' هو ' +
        result.remaining.hours + ' ساعة و' + result.remaining.minutes + ' دقيقة.');
    return addRamadanDisplay(handlerInput, responseBuilder, day, 'الوقت المتبقي على ' + label, city, calendarStartDate).getResponse();
  }
};


const PrayerTimesIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'PrayerTimesIntent';
  },
  async handle(handlerInput) {
    const settings = await loadUserSettings(handlerInput);
    const city = settings.city;
    const cityName = cityLabel(city);
    const calendarStartDate = effectiveCalendarStartDate(settings);
    const day = getDay(new Date(), city, calendarStartDate);
    if (!day || !day.sunrise || !day.dhuhr || !day.asr || !day.isha) {
      return handlerInput.responseBuilder
        .speak('لا تتوفر لدي جميع مواقيت الصلاة لهذا التاريخ في ' + cityName + '.')
        .getResponse();
    }
    const speech = 'مواقيت الصلاة اليوم في ' + cityName + ': الفجر ' + day.fajr +
      '، الشروق ' + day.sunrise + '، الظهر ' + day.dhuhr +
      '، العصر ' + day.asr + '، المغرب ' + day.maghrib +
      '، والعشاء ' + day.isha + '.';
    const responseBuilder = handlerInput.responseBuilder.speak(speech);
    return addRamadanDisplay(handlerInput, responseBuilder, day, 'مواقيت الصلاة اليوم', city, calendarStartDate).getResponse();
  }
};


const AvailableCitiesIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'AvailableCitiesIntent';
  },
  async handle(handlerInput) {
    const settings = await loadUserSettings(handlerInput);
    const availability = getTimetableAvailability(settings.city);
    const years = availability.years.length
      ? availability.years.join(' و')
      : 'لا توجد سنوات مسجلة';
    const cityName = cityLabel(availability.city);
    const speech = 'المدينة المسجلة حالياً هي ' + cityName + '. السنوات التي تتوفر لها بيانات مرجعية هي ' +
      years + '. لا تتوفر بيانات موثقة للعام الجاري ما لم يكن العام ضمن السنوات المذكورة، ولن أستخدم مواقيت سنة أخرى بدلاً منها.';
    return handlerInput.responseBuilder.speak(speech).getResponse();
  }
};



const SetCityIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'SetCityIntent';
  },
  async handle(handlerInput) {
    const requestedCity = Alexa.getSlotValue(handlerInput.requestEnvelope, 'City');
    const cities = getAvailableCities();
    const selected = findCityRecord(requestedCity, cities);

    if (!selected) {
      const available = cities.map((entry) => entry.city === 'Gabes' ? 'قابس' : entry.city).join('، ');
      return handlerInput.responseBuilder
        .speak('لا تتوفر بيانات مواقيت موثقة للمدينة المطلوبة. المدن المتاحة حالياً: ' + (available || 'لا توجد مدن مسجلة') + '.')
        .getResponse();
    }

    await saveUserSettings(handlerInput, { city: selected.city });
    return handlerInput.responseBuilder
      .speak('تم حفظ مدينتك المفضلة: ' + (selected.city === 'Gabes' ? 'قابس' : selected.city) +
        '. المنطقة الزمنية المعتمدة هي ' + selected.timezone + '.')
      .getResponse();
  }
};

const SetRamadanStartDateIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'SetRamadanStartDateIntent';
  },
  async handle(handlerInput) {
    const settings = await loadUserSettings(handlerInput);
    const startDate = Alexa.getSlotValue(handlerInput.requestEnvelope, 'StartDate');
    if (!startDate) {
      return handlerInput.responseBuilder
        .speak('ما تاريخ أول يوم من رمضان حسب الإعلان المحلي؟')
        .reprompt('قل: أول يوم رمضان هو، ثم اذكر التاريخ كاملاً.')
        .getResponse();
    }
    try {
      const validated = validateRamadanStartDate(startDate, settings.city, getDatasetForDate, getRamadanCalendar().year);
      const attributes = handlerInput.attributesManager.getSessionAttributes();
      attributes.pendingRamadanStartDate = {
        startDate: validated.startDate,
        city: validated.city
      };
      handlerInput.attributesManager.setSessionAttributes(attributes);
      const spokenDate = new Intl.DateTimeFormat('ar-TN', {
        dateStyle: 'full', timeZone: 'UTC'
      }).format(new Date(validated.startDate + 'T00:00:00.000Z'));
      return handlerInput.responseBuilder
        .speak('تأكيد بداية رمضان في ' + cityLabel(settings.city) + '. هل تؤكد أن أول يوم من رمضان هو ' +
          spokenDate + '؟ عند موافقتك سأعتمد هذا التاريخ في حساب الإمساك والإفطار والتنبيهات.')
        .reprompt('قل نعم لاعتماد التاريخ أو لا للإلغاء.')
        .getResponse();
    } catch (error) {
      return handlerInput.responseBuilder
        .speak('لم أتمكن من اعتماد التاريخ. أدخل تاريخاً كاملاً ضمن سنة تتوفر لها بيانات مواقيت مسجلة في مدينتك.')
        .getResponse();
    }
  }
};

const RamadanStartDateStatusIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'RamadanStartDateStatusIntent';
  },
  async handle(handlerInput) {
    const settings = await loadUserSettings(handlerInput);
    const date = effectiveCalendarStartDate(settings);
    const spokenDate = new Intl.DateTimeFormat('ar-TN', {
      dateStyle: 'full', timeZone: 'UTC'
    }).format(new Date(date + 'T00:00:00.000Z'));
    const status = settings.ramadanStartDateStatus === 'user-confirmed'
      ? 'التاريخ المعتمد بناءً على تأكيدك داخل المهارة هو '
      : 'التاريخ المبدئي المسجل حالياً هو ';
    return handlerInput.responseBuilder
      .speak(status + spokenDate + '. لتغييره قل: أكد أن أول يوم رمضان هو، ثم اذكر التاريخ.')
      .getResponse();
  }
};

const EnableReminderPreferenceIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'EnableReminderPreferenceIntent';
  },
  async handle(handlerInput) {
    const settings = await saveUserSettings(handlerInput, { preFajrReminderEnabled: true });
    return handlerInput.responseBuilder
      .speak('تم حفظ تفضيلك لتنبيه الفجر قبل الموعد بعشر دقائق. سأطلب موافقتك على وقت كل تنبيه قبل إنشائه.')
      .getResponse();
  }
};

const DisableReminderPreferenceIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'DisableReminderPreferenceIntent';
  },
  async handle(handlerInput) {
    await saveUserSettings(handlerInput, { preFajrReminderEnabled: false });
    return handlerInput.responseBuilder
      .speak('تم إيقاف تفضيل تنبيه الفجر. لن أطلب إعداد تنبيه جديد حتى تفعّله من جديد.')
      .getResponse();
  }
};

const PreFajrReminderIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'PreFajrReminderIntent';
  },
  async handle(handlerInput) {
    const settings = await loadUserSettings(handlerInput);
    if (!settings.preFajrReminderEnabled) {
      return handlerInput.responseBuilder
        .speak('تنبيه الفجر غير مفعل في تفضيلاتك. قل: فعّل تنبيه الفجر، ثم اطلب إعداد التنبيه.')
        .getResponse();
    }
    const pendingTimeZone = getTimeZone(settings.city);
    const calendarStartDate = effectiveCalendarStartDate(settings);
    const pending = getUpcomingPreFajr(new Date(), settings.city, calendarStartDate);
    if (!pending) {
      return handlerInput.responseBuilder
        .speak('لا تتوفر بيانات موعد الفجر القادم في جدول ' + cityLabel(settings.city) + '.')
        .getResponse();
    }

    const permissions = handlerInput.requestEnvelope.context.System.user.permissions;
    if (!permissions || !permissions.consentToken) {
      return handlerInput.responseBuilder
        .speak('لإعداد تنبيه الفجر، امنح المهارة صلاحية التذكيرات من تطبيق أليكسا، ثم اطلب إعداد التنبيه مرة أخرى.')
        .withAskForPermissionsConsentCard([REMINDER_PERMISSION])
        .getResponse();
    }

    const attributes = handlerInput.attributesManager.getSessionAttributes();
    attributes.pendingPreFajrReminder = { ...pending, city: settings.city, timeZone: pendingTimeZone };
    handlerInput.attributesManager.setSessionAttributes(attributes);
    return handlerInput.responseBuilder
      .speak('موعد التنبيه قبل الفجر بعشر دقائق هو ' + pending.reminderTime +
        ' يوم ' + pending.date + '. هل توافق على ضبط هذا التنبيه؟')
      .reprompt('قل نعم لتأكيد التنبيه أو لا للإلغاء.')
      .getResponse();
  }
};

const PreFajrReminderStatusIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'PreFajrReminderStatusIntent';
  },
  async handle(handlerInput) {
    const record = await loadReminderRecord(handlerInput);
    if (!record) {
      return handlerInput.responseBuilder
        .speak('لم تسجل المهارة أي تنبيه فجر تم إنشاؤه بنجاح حتى الآن.')
        .getResponse();
    }
    return handlerInput.responseBuilder
      .speak('آخر تنبيه فجر أنشأته المهارة كان ليوم ' + record.date +
        ' عند الساعة ' + record.reminderTime + '.')
      .getResponse();
  }
};

const YesIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.YesIntent';
  },
  async handle(handlerInput) {
    const attributes = handlerInput.attributesManager.getSessionAttributes();
    const pendingCalendar = attributes.pendingRamadanStartDate;
    if (pendingCalendar) {
      await saveUserSettings(handlerInput, {
        ramadanStartDate: pendingCalendar.startDate,
        ramadanStartDateStatus: 'user-confirmed',
        ramadanStartDateSource: 'تأكيد المستخدم عبر مهارة أليكسا',
        ramadanStartDateConfirmedAt: new Date().toISOString()
      });
      delete attributes.pendingRamadanStartDate;
      handlerInput.attributesManager.setSessionAttributes(attributes);
      return handlerInput.responseBuilder
        .speak('تم اعتماد ' + pendingCalendar.startDate +
          ' أول يوم لرمضان في ' + cityLabel(pendingCalendar.city) +
          ' بناءً على تأكيدك. ستستخدم المهارة هذا التاريخ لحساب مواقيت أيام رمضان والتنبيهات.')
        .getResponse();
    }

    const pending = attributes.pendingPreFajrReminder;
    if (!pending) {
      return handlerInput.responseBuilder
        .speak('لا يوجد تنبيه بانتظار التأكيد. قل: أعد تنبيه الفجر.')
        .getResponse();
    }

    const system = handlerInput.requestEnvelope.context.System;
    const permissions = system.user.permissions;
    if (!permissions || !permissions.consentToken) {
      return handlerInput.responseBuilder
        .speak('لم تمنح صلاحية التذكيرات بعد. امنح الصلاحية من تطبيق أليكسا ثم أعد الطلب.')
        .withAskForPermissionsConsentCard([REMINDER_PERMISSION])
        .getResponse();
    }

    try {
      const reminder = buildPreFajrReminder({
        date: pending.date,
        fajr: pending.fajr,
        timeZone: pending.timeZone || 'Africa/Tunis',
        requestTime: new Date().toISOString()
      });
      const existingReminder = await loadReminderRecord(handlerInput);
      if (isDuplicateReminder(existingReminder, pending)) {
        delete attributes.pendingPreFajrReminder;
        handlerInput.attributesManager.setSessionAttributes(attributes);
        return handlerInput.responseBuilder
          .speak('تنبيه الفجر لهذا اليوم مضبوط مسبقاً عند الساعة ' + pending.reminderTime + '. لن أضيف تنبيهاً مكرراً.')
          .getResponse();
      }
      await createReminder({
        apiEndpoint: system.apiEndpoint,
        apiAccessToken: system.apiAccessToken,
        reminder,
        globalPermissionGranted: true,
        userConfirmed: true
      });
      await saveReminderRecord(handlerInput, createReminderRecord(pending, reminder));
      delete attributes.pendingPreFajrReminder;
      handlerInput.attributesManager.setSessionAttributes(attributes);
      await saveUserSettings(handlerInput, { preFajrReminderEnabled: true });
      return handlerInput.responseBuilder
        .speak('تم إعداد تنبيه الفجر ليوم ' + pending.date + ' عند الساعة ' + pending.reminderTime + '.')
        .getResponse();
    } catch (error) {
      console.error('Unable to create pre-Fajr reminder:', error);
      return handlerInput.responseBuilder
        .speak('تعذر إعداد التنبيه من خدمة أليكسا. تحقق من الصلاحيات وحاول مرة أخرى.')
        .getResponse();
    }
  }
};

const NoIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.NoIntent';
  },
  handle(handlerInput) {
    const attributes = handlerInput.attributesManager.getSessionAttributes();
    delete attributes.pendingPreFajrReminder;
    delete attributes.pendingRamadanStartDate;
    handlerInput.attributesManager.setSessionAttributes(attributes);
    return handlerInput.responseBuilder.speak('حسناً، ألغيت العملية المعلقة.').getResponse();
  }
};

const HelpIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.HelpIntent';
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak('اسألني عن مواقيت الصلاة أو وقت الإمساك أو موعد الإفطار أو الوقت المتبقي لهما. بعد الإعلان عن بداية رمضان، قل: أكد أن أول يوم رمضان هو، ثم اذكر التاريخ. ويمكنك السؤال عن التاريخ المعتمد.')
      .reprompt('كيف أساعدك؟')
      .getResponse();
  }
};

const CancelAndStopIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      ['AMAZON.CancelIntent', 'AMAZON.StopIntent'].includes(
        Alexa.getIntentName(handlerInput.requestEnvelope)
      );
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder.speak('إلى اللقاء.').getResponse();
  }
};

const FallbackIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.FallbackIntent';
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak('لم أفهم طلبك. اسألني عن الإمساك أو الإفطار أو الوقت المتبقي.')
      .reprompt('متى الإمساك أو الإفطار؟')
      .getResponse();
  }
};

const ErrorHandler = {
  canHandle() {
    return true;
  },
  handle(handlerInput, error) {
    console.error('Alexa skill error:', error);
    return handlerInput.responseBuilder
      .speak('حدث خطأ. حاول مرة أخرى.')
      .reprompt('كيف أساعدك؟')
      .getResponse();
  }
};

exports.handler = Alexa.SkillBuilders.custom()
  .withPersistenceAdapter(persistenceAdapter)
  .addRequestHandlers(
    LaunchRequestHandler,
    ImsakIntentHandler,
    IftarIntentHandler,
    CountdownIntentHandler,
    PrayerTimesIntentHandler,
    AvailableCitiesIntentHandler,
    SetCityIntentHandler,
    SetRamadanStartDateIntentHandler,
    RamadanStartDateStatusIntentHandler,
    EnableReminderPreferenceIntentHandler,
    DisableReminderPreferenceIntentHandler,
    PreFajrReminderIntentHandler,
    PreFajrReminderStatusIntentHandler,
    YesIntentHandler,
    NoIntentHandler,
    HelpIntentHandler,
    CancelAndStopIntentHandler,
    FallbackIntentHandler
  )
  .addErrorHandlers(ErrorHandler)
  .lambda();
