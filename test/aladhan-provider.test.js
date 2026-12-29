'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchAlAdhanRamadanDataset, normalizeTime, normalizeGregorianDate } =
  require('../src/prayer-time-providers/aladhan');
const { validateDatasetData } = require('../src/dataset-validator');

function apiDay(date, hijriDay) {
  const time = (hour, minute) => String(hour).padStart(2, '0') + ':' +
    String(minute).padStart(2, '0') + ' (CET)';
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
  const startDate = new Date('2027-02-08T00:00:00.000Z');
  const data = Array.from({ length: 29 }, (_, index) => {
    const date = new Date(startDate.getTime() + index * 86400000);
    const dd = String(date.getUTCDate()).padStart(2, '0');
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    return apiDay(dd + '-' + mm + '-2027', index + 1);
  });
  data.push({
    date: { gregorian: { date: '01-01-2027' }, hijri: { day: '23', month: { number: 8 } } },
    timings: {}
  });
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
  assert.equal(validateDatasetData(result).dayCount, 29);
});

test('falls back to monthly calendars when the annual endpoint returns an API error', async () => {
  const startDate = new Date('2027-02-08T00:00:00.000Z');
  const days = Array.from({ length: 29 }, (_, index) => {
    const date = new Date(startDate.getTime() + index * 86400000);
    const dd = String(date.getUTCDate()).padStart(2, '0');
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    return apiDay(dd + '-' + mm + '-2027', index + 1);
  });
  const calls = [];
  const result = await fetchAlAdhanRamadanDataset({
    city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis',
    year: 2027, latitude: 33.88, longitude: 10.10,
    fetchImpl: async (value) => {
      const url = new URL(value);
      calls.push(url.pathname);
      if (url.pathname === '/v1/calendar/2027') {
        return { ok: true, status: 200, json: async () => ({ code: 500, status: 'SERVER_ERROR', data: 'temporary error' }) };
      }
      const month = Number(url.pathname.split('/').at(-1));
      const monthDays = days.filter((day) => Number(day.date.gregorian.date.slice(3, 5)) === month);
      return { ok: true, status: 200, json: async () => ({ code: 200, data: monthDays }) };
    }
  });

  assert.equal(calls.length, 13);
  assert.equal(result.days.length, 29);
  assert.match(result.provider.endpoint, /monthly fallback/);
});


test('falls back to monthly calendars when the annual response is invalid JSON', async () => {
  const startDate = new Date('2027-02-08T00:00:00.000Z');
  const days = Array.from({ length: 29 }, (_, index) => {
    const date = new Date(startDate.getTime() + index * 86400000);
    const dd = String(date.getUTCDate()).padStart(2, '0');
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    return apiDay(dd + '-' + mm + '-2027', index + 1);
  });
  const calls = [];
  const result = await fetchAlAdhanRamadanDataset({
    city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis',
    year: 2027, latitude: 33.88, longitude: 10.10,
    fetchImpl: async (value) => {
      const url = new URL(value);
      calls.push(url.pathname);
      if (url.pathname === '/v1/calendar/2027') {
        return { ok: true, status: 200, json: async () => { throw new SyntaxError('Invalid JSON'); } };
      }
      const month = Number(url.pathname.split('/').at(-1));
      const monthDays = days.filter((day) =>
        Number(day.date.gregorian.date.slice(3, 5)) === month
      );
      return { ok: true, status: 200, json: async () => ({ code: 200, data: monthDays }) };
    }
  });

  assert.equal(calls.length, 13);
  assert.equal(result.days.length, 29);
  assert.match(result.source, /monthly calendar endpoints/);
  assert.match(result.provider.endpoint, /monthly fallback/);
});

test('rejects non-success HTTP statuses', async () => {
  await assert.rejects(fetchAlAdhanRamadanDataset({
    city: 'Gabes', country: 'TN', timezone: 'Africa/Tunis',
    year: 2027, latitude: 33.88, longitude: 10.10,
    fetchImpl: async () => ({ ok: false, status: 503 })
  }), /HTTP status 503/);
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
