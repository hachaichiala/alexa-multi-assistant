'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createReminder } = require('../src/reminders-api');

const reminder = {
  trigger: { type: 'SCHEDULED_ABSOLUTE', scheduledTime: '2026-03-01T05:15:00', timeZoneId: 'Africa/Tunis' },
  alertInfo: { spokenInfo: { content: [{ locale: 'ar-SA', text: 'تنبيه قبل الفجر' }] } },
  pushNotification: { status: 'ENABLED' }
};

test('blocks reminder creation without global permission or specific consent', async () => {
  let called = false;
  const fetchImpl = async () => { called = true; };
  await assert.rejects(createReminder({
    apiEndpoint: 'https://api.amazonalexa.com',
    apiAccessToken: 'token',
    reminder,
    globalPermissionGranted: false,
    userConfirmed: true,
    fetchImpl
  }), /permission has not been granted/);
  await assert.rejects(createReminder({
    apiEndpoint: 'https://api.amazonalexa.com',
    apiAccessToken: 'token',
    reminder,
    globalPermissionGranted: true,
    userConfirmed: false,
    fetchImpl
  }), /has not confirmed/);
  assert.equal(called, false);
});

test('posts the reminder to the Alexa regional API endpoint', async () => {
  let request;
  const result = await createReminder({
    apiEndpoint: 'https://api.eu.amazonalexa.com',
    apiAccessToken: 'sample-token',
    reminder,
    globalPermissionGranted: true,
    userConfirmed: true,
    fetchImpl: async (url, options) => {
      request = { url: String(url), options };
      return { ok: true, json: async () => ({ alertToken: 'created-token' }) };
    }
  });
  assert.equal(request.url, 'https://api.eu.amazonalexa.com/v1/alerts/reminders');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.Authorization, 'Bearer sample-token');
  assert.deepEqual(JSON.parse(request.options.body), reminder);
  assert.equal(result.alertToken, 'created-token');
});

test('rejects unknown API hosts and reports API errors', async () => {
  await assert.rejects(createReminder({
    apiEndpoint: 'https://example.com',
    apiAccessToken: 'token',
    reminder,
    globalPermissionGranted: true,
    userConfirmed: true
  }), /Unsupported Alexa API endpoint/);

  await assert.rejects(createReminder({
    apiEndpoint: 'https://api.amazonalexa.com',
    apiAccessToken: 'token',
    reminder,
    globalPermissionGranted: true,
    userConfirmed: true,
    fetchImpl: async () => ({ ok: false, status: 403, text: async () => 'FORBIDDEN' })
  }), /HTTP 403/);
});
