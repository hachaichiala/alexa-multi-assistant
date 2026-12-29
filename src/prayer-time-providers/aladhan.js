'use strict';

const BASE_URL = 'https://api.aladhan.com/v1';
const PRAYER_FIELDS = Object.freeze({
  fajr: 'Fajr',
  sunrise: 'Sunrise',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha'
});

function requiredString(value, name) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(name + ' must be a non-empty string.');
  }
  return value.trim();
}

function normalizeTime(value, field) {
  if (typeof value !== 'string') throw new TypeError('AlAdhan response is missing ' + field + '.');
  const match = value.trim().match(/^(\d{2}:\d{2})(?::\d{2})?(?:\s|$)/);
  if (!match) throw new TypeError('AlAdhan returned an invalid time for ' + field + '.');
  return match[1];
}

function normalizeGregorianDate(value) {
  if (typeof value !== 'string') throw new TypeError('AlAdhan response contains an invalid Gregorian date.');
  const match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) throw new TypeError('AlAdhan response contains an invalid Gregorian date.');
  return match[3] + '-' + match[2] + '-' + match[1];
}

function validateCoordinates(latitude, longitude) {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError('Latitude and longitude must be valid decimal coordinates.');
  }
}

async function fetchAlAdhanRamadanDataset(options = {}) {
  const city = requiredString(options.city, 'city');
  const country = requiredString(options.country, 'country');
  const timezone = requiredString(options.timezone, 'timezone');
  const year = Number(options.year);
  const method = options.method === undefined ? 18 : Number(options.method);
  const latitude = Number(options.latitude);
  const longitude = Number(options.longitude);
  validateCoordinates(latitude, longitude);

  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new RangeError('year must be an integer from 1900 to 2200.');
  }
  if (!Number.isInteger(method) || method < 0 || method > 99) {
    throw new RangeError('method must be an integer from 0 to 99.');
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
  } catch {
    throw new TypeError('timezone must be a valid IANA time zone.');
  }

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') throw new TypeError('A Fetch API implementation is required.');

  const url = new URL(BASE_URL + '/calendar/' + year);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('method', String(method));
  url.searchParams.set('timezonestring', timezone);
  url.searchParams.set('iso8601', 'false');

  async function requestCalendar(requestUrl) {
    const response = await fetchImpl(requestUrl.toString(), {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: options.signal || AbortSignal.timeout(15000)
    });
    if (!response || response.ok !== true) {
      throw new Error('AlAdhan request failed with HTTP status ' + (response && response.status || 'unknown') + '.');
    }
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  let payload = await requestCalendar(url);
  let calendarData;
  let sourceEndpoint = url.pathname;
  if (payload && payload.code === 200 && Array.isArray(payload.data)) {
    calendarData = payload.data;
  } else {
    // Some API deployments fail on the annual route while monthly calendars remain available.
    const monthlyData = [];
    for (let month = 1; month <= 12; month += 1) {
      const monthlyUrl = new URL(BASE_URL + '/calendar/' + year + '/' + month);
      for (const [key, value] of url.searchParams.entries()) {
        monthlyUrl.searchParams.set(key, value);
      }
      const monthlyPayload = await requestCalendar(monthlyUrl);
      if (!monthlyPayload || monthlyPayload.code !== 200 || !Array.isArray(monthlyPayload.data)) {
        throw new TypeError(
          'AlAdhan annual calendar failed (' + (payload && payload.code || 'invalid response') +
          '). Monthly fallback failed for month ' + month + ' (' +
          (monthlyPayload && monthlyPayload.code || 'invalid response') + ').'
        );
      }
      monthlyData.push(...monthlyPayload.data);
    }
    calendarData = monthlyData;
    sourceEndpoint = BASE_URL + '/calendar/{year}/{month} (monthly fallback)';
  }

  const days = calendarData
    .filter((entry) => Number(entry && entry.date && entry.date.hijri &&
      entry.date.hijri.month && entry.date.hijri.month.number) === 9)
    .map((entry) => {
      const day = {
        date: normalizeGregorianDate(entry.date.gregorian.date),
        hijri_day: Number(entry.date.hijri.day)
      };
      for (const [field, apiField] of Object.entries(PRAYER_FIELDS)) {
        day[field] = normalizeTime(entry.timings && entry.timings[apiField], apiField);
      }
      return day;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  if (days.length !== 29 && days.length !== 30) {
    throw new RangeError('AlAdhan Ramadan data must contain 29 or 30 days; received ' + days.length + '.');
  }
  if (days.some((day, index) => day.hijri_day !== index + 1)) {
    throw new RangeError('AlAdhan Hijri Ramadan days must run consecutively from day 1.');
  }

  return Object.freeze({
    city,
    country,
    timezone,
    year,
    source: sourceEndpoint.includes('monthly fallback')
      ? 'AlAdhan Prayer Times API monthly calendar endpoints (fallback)'
      : 'AlAdhan Prayer Times API annual calendar endpoint',
    verification: 'calculated-unverified',
    provider: {
      name: 'AlAdhan',
      endpoint: sourceEndpoint.startsWith('http') ? sourceEndpoint : url.origin + sourceEndpoint,
      calculation_method: method,
      latitude,
      longitude,
      fetched_at: (options.now || (() => new Date()))().toISOString()
    },
    fasting_rule: {
      imsak_equals_fajr: true,
      pre_fajr_reminder_minutes: 10,
      iftar_equals: 'maghrib'
    },
    days: Object.freeze(days.map((day) => Object.freeze(day)))
  });
}

module.exports = { fetchAlAdhanRamadanDataset, normalizeTime, normalizeGregorianDate };
