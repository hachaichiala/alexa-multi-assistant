'use strict';

const Alexa = require('ask-sdk-core');
const { getDay, getEventCountdown, getLocalDate } = require('../src/ramadan-service');
const aplDocument = require('../skill-package/apl-documents/ramadan-home.json');

function addRamadanDisplay(handlerInput, responseBuilder, day, status) {
  const interfaces = Alexa.getSupportedInterfaces(handlerInput.requestEnvelope);
  if (!interfaces['Alexa.Presentation.APL']) return responseBuilder;
  responseBuilder.addDirective({
    type: 'Alexa.Presentation.APL.RenderDocument',
    token: 'ramadan-home',
    document: aplDocument,
    datasources: {
      payload: {
        ramadan: {
          city: 'قابس',
          date: getLocalDate(),
          imsak: day ? day.imsak : '--:--',
          iftar: day ? day.iftar : '--:--',
          status: status || 'رمضان كريم'
        }
      }
    }
  });
  return responseBuilder;
}

function speakSchedule(handlerInput, event) {
  const day = getDay();
  if (!day) {
    return handlerInput.responseBuilder
      .speak('لا يتوفر لدي جدول مواقيت رمضان لهذا التاريخ في قابس. يرجى تحديث جدول المواقيت.')
      .getResponse();
  }
  if (event === 'imsak') {
    return handlerInput.responseBuilder
      .speak('وقت الإمساك اليوم في قابس هو الساعة ' + day.imsak + '، وهو وقت الفجر.')
      .getResponse();
  }
  return handlerInput.responseBuilder
    .speak('موعد الإفطار اليوم في قابس هو الساعة ' + day.iftar + '، عند أذان المغرب.')
    .getResponse();
}

const LaunchRequestHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'LaunchRequest';
  },
  handle(handlerInput) {
    const day = getDay();
    const speech = day
      ? 'مرحباً بك في مساعد رمضان في قابس. الإمساك اليوم الساعة ' + day.imsak +
        '، والإفطار الساعة ' + day.iftar + '. يمكنك السؤال عن الوقت المتبقي للإفطار.'
      : 'مرحباً بك في مساعد رمضان. لا يتوفر جدول اليوم ضمن البيانات الحالية.';
    return handlerInput.responseBuilder
      .speak(speech)
      .reprompt('قل: متى الإفطار؟ أو متى الإمساك؟')
      .getResponse();
  }
};

const ImsakIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'ImsakIntent';
  },
  handle(handlerInput) {
    return speakSchedule(handlerInput, 'imsak');
  }
};

const IftarIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'IftarIntent';
  },
  handle(handlerInput) {
    return speakSchedule(handlerInput, 'iftar');
  }
};

const CountdownIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'CountdownIntent';
  },
  handle(handlerInput) {
    const eventSlot = Alexa.getSlotValue(handlerInput.requestEnvelope, 'Event');
    const event = eventSlot === 'الإمساك' || eventSlot === 'imsak' ? 'imsak' : 'iftar';
    const result = getEventCountdown(event);
    if (!result) {
      return handlerInput.responseBuilder
        .speak('لا يتوفر جدول مواقيت لهذا اليوم في قابس.')
        .getResponse();
    }
    const label = event === 'imsak' ? 'الإمساك' : 'الإفطار';
    return handlerInput.responseBuilder
      .speak('الوقت المتبقي على ' + label + ' هو ' +
        result.remaining.hours + ' ساعة و' + result.remaining.minutes + ' دقيقة.')
      .getResponse();
  }
};

const HelpIntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === 'IntentRequest' &&
      Alexa.getIntentName(handlerInput.requestEnvelope) === 'AMAZON.HelpIntent';
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak('اسألني عن وقت الإمساك أو موعد الإفطار أو الوقت المتبقي لهما في قابس.')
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
  .addRequestHandlers(
    LaunchRequestHandler,
    ImsakIntentHandler,
    IftarIntentHandler,
    CountdownIntentHandler,
    HelpIntentHandler,
    CancelAndStopIntentHandler,
    FallbackIntentHandler
  )
  .addErrorHandlers(ErrorHandler)
  .lambda();
