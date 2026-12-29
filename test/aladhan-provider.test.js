'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchAlAdhanRamadanDataset, normalizeTime, normalizeGregorianDate } =
  require('../src/prayer-time-providers/aladhan');

function apiDay(date, hijriDay, offset = 0) {
  const time = (hour, minute) => String(hour).padStart(2, '0') + ':' +
    String(minute + offset).padStart(2, '0') + ' (CET)';
  return {
    date: {
      gregorian: { date },
      hijri: { day: String(hijriDay), month: { number: 9 } }
    },
    timings: {
      Fajr: time(5, 0), Sunrise: time(6, 30), Dhuhr: time(12, 0),
      Asr: time(15, 0), Maghrib: time(18, 0), Isha: time(19, 30)
    }
  };
}

test('normalizes AlAdhan time strings and Gregorian dates', () => {
  assert.equal(normalizeTime('05:21 (CET)', 'Fajr'), '05:21');
  assert.equal(normalizeGregorianDate('08-02-2027'), '2027-02-08');
  assert.throws(() => normalizeTime('not-a-time', 'Fajr'), /invalid time/);
});

test('fetches, filters, normalizes and labels Ramadan data as unverified', async () => {
  const data = [
    apiDay('08-02-2027', 1),
    apiDay('09-02-2027', 2),
    ...Array.from({ length: 27 }, (_, index) => apiDay(
      String(index + 10).padStart(2, '0') + '-02-2027', index + 3
    )),
    {
      date: { gregorian: { date: '01-01-2027' }, hijri: { day: '23', month: { number: 8 } } },
      timings: {}
    }
  ];
  let requestedUrl;
  const result = await fetchAlAdhanRamadanDataset({
    city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis',
    year: 2027, latitude: 33.88, longitude: 10.10,
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return { ok: true, status: 200, json: async () => ({ code: 200, data }) };
    },
    now: () => new Date('2026-12-29T12:00:00.000Z')
  });

  assert.equal(requestedUrl.searchParams.get('method'), '18');
  assert.equal(requestedUrl.searchParams.get('timezonestring'), 'Africa/Tunis');
  assert.equal(result.days.length, 29);
  assert.equal(result.days[0].date, '2027-02-08');
  assert.equal(result.days[0].fajr, '05:00');
  assert.equal(result.verification, 'calculated-unverified');
  assert.equal(result.provider.calculation_method, 18);
});

test('rejects malformed API responses and non-success HTTP statuses', async () => {
  const options = {
    city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis',
    year: 2027, latitude: 33.88, longitude: 10.10
  };
  await assert.rejects(fetchAlAdhanRamadanDataset({
    ...options,
    fetchImpl: async () => ({ ok: false, status: 503 })
  }), /HTTP status 503/);
  await assert.rejects(fetchAlAdhanRamadanDataset({
    ...options,
    fetchImpl: async () => ({ ok: true, json: async () => ({ code: 500, data: [] }) })
  }), /malformed calendar response/);
});

test('rejects invalid coordinates and unexpected Ramadan day counts', async () => {
  await assert.rejects(fetchAlAdhanRamadanDataset({
    city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis',
    year: 2027, latitude: 100, longitude: 10,
    fetchImpl: async () => ({ ok: true, json: async () => ({ code: 200, data: [] }) })
  }), /valid decimal coordinates/);

  await assert.rejects(fetchAlAdhanRamadanDataset({
    city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis',
    year: 2027, latitude: 33.88, longitude: 10.10,
    fetchImpl: async () => ({ ok: true, json: async () => ({ code: 200, data: [apiDay('08-02-2027', 1)] }) })
  }), /29 or 30 days/);
});
