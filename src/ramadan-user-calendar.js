'use strict';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function daysBetween(startDate, date) {
  return Math.round((Date.parse(date + 'T00:00:00.000Z') -
    Date.parse(startDate + 'T00:00:00.000Z')) / 86400000);
}

function addDays(date, count) {
  const parsed = new Date(date + 'T00:00:00.000Z');
  parsed.setUTCDate(parsed.getUTCDate() + count);
  return parsed.toISOString().slice(0, 10);
}

function mapRamadanDay(dataset, date, startDate) {
  if (!dataset || !Array.isArray(dataset.days) || !isValidDate(date) || !isValidDate(startDate)) {
    return null;
  }
  const referenceStart = dataset.ramadan_reference_start_date || dataset.days[0]?.date;
  const sourceStartIndex = dataset.days.findIndex((day) => day.date === referenceStart);
  if (sourceStartIndex < 0) return null;
  const index = daysBetween(startDate, date);
  const referenceDayCount = dataset.ramadan_reference_day_count || 30;
  const sourceIndex = sourceStartIndex + index;
  if (index < 0 || index >= referenceDayCount || sourceIndex >= dataset.days.length) return null;
  const sourceDay = dataset.days[sourceIndex];
  if (!sourceDay) return null;
  return Object.freeze({ ...sourceDay, date, hijri_day: index + 1 });
}

function validateRamadanStartDate(startDate, city, getDatasetForDate, expectedYear = null) {
  if (!isValidDate(startDate)) {
    throw new TypeError('Ramadan start date must be a valid YYYY-MM-DD date.');
  }
  if (typeof getDatasetForDate !== 'function') {
    throw new TypeError('A timetable lookup function is required.');
  }
  if (expectedYear !== null && Number(startDate.slice(0, 4)) !== Number(expectedYear)) {
    throw new RangeError('Ramadan start date must match the configured Ramadan year.');
  }
  const dataset = getDatasetForDate(startDate, city);
  if (!dataset || !Array.isArray(dataset.days)) {
    throw new RangeError('No suitable registered Ramadan timetable exists for the selected date and city.');
  }
  const referenceStart = dataset.ramadan_reference_start_date || dataset.days[0]?.date;
  const sourceStartIndex = dataset.days.findIndex((day) => day.date === referenceStart);
  const remainingDays = sourceStartIndex < 0 ? 0 : dataset.days.length - sourceStartIndex;
  const availableDays = Math.min(dataset.ramadan_reference_day_count || 30, remainingDays);
  if (availableDays < 29) {
    throw new RangeError('No suitable registered Ramadan timetable exists for the selected date and city.');
  }
  return Object.freeze({
    startDate,
    city: dataset.city,
    year: dataset.year,
    availableDays
  });
}

module.exports = { isValidDate, daysBetween, addDays, mapRamadanDay, validateRamadanStartDate };
