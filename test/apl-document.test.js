'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const document = require('../skill-package/apl-documents/ramadan-home.json');

test('Echo Show document declares a supported APL document version', () => {
  assert.equal(document.type, 'APL');
  assert.equal(document.version, '1.7');
});

test('Echo Show home screen binds city, date, imsak and iftar data', () => {
  const serialized = JSON.stringify(document);
  for (const binding of [
    '${payload.ramadan.city}',
    '${payload.ramadan.date}',
    '${payload.ramadan.imsak}',
    '${payload.ramadan.iftar}',
    '${payload.ramadan.prayerTimes}',
    '${payload.ramadan.status}'
  ]) {
    assert.ok(serialized.includes(binding), 'Missing APL binding: ' + binding);
  }
});

test('Echo Show home screen contains Arabic fasting labels', () => {
  const serialized = JSON.stringify(document);
  assert.ok(serialized.includes('الإمساك'));
  assert.ok(serialized.includes('الإفطار'));
});
