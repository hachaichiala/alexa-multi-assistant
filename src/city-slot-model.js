'use strict';

function uniqueStrings(values) {
  const seen = new Set();
  return values.filter((value) => {
    if (typeof value !== 'string' || !value.trim()) return false;
    const normalized = value.trim().toLocaleLowerCase();
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  }).map((value) => value.trim());
}

function buildSupportedCityValues(entries) {
  if (!Array.isArray(entries)) throw new TypeError('City registry entries must be an array.');

  const cities = new Map();
  for (const entry of entries) {
    if (!entry || typeof entry.city !== 'string' || !entry.city.trim()) {
      throw new TypeError('Every city registry entry must contain a city name.');
    }
    if (Object.hasOwn(entry, 'arabicName') &&
        (typeof entry.arabicName !== 'string' || !entry.arabicName.trim())) {
      throw new TypeError('Arabic city display names must be non-empty strings.');
    }
    if (Object.hasOwn(entry, 'aliases') &&
        (!Array.isArray(entry.aliases) || entry.aliases.some((alias) =>
          typeof alias !== 'string' || !alias.trim()
        ))) {
      throw new TypeError('City aliases must be an array of non-empty strings.');
    }

    const city = entry.city.trim();
    const key = city.toLocaleLowerCase();
    const value = typeof entry.arabicName === 'string' && entry.arabicName.trim()
      ? entry.arabicName.trim()
      : city;
    const aliases = uniqueStrings([city, ...(Array.isArray(entry.aliases) ? entry.aliases : [])])
      .filter((alias) => alias.toLocaleLowerCase() !== value.toLocaleLowerCase());

    if (cities.has(key)) {
      const existing = cities.get(key);
      if (existing.name.value !== value) {
        throw new TypeError('A city has conflicting Arabic display names across registry years.');
      }
      existing.name.synonyms = uniqueStrings([...existing.name.synonyms, ...aliases]);
      continue;
    }

    cities.set(key, {
      name: {
        value,
        ...(aliases.length ? { synonyms: aliases } : {})
      }
    });
  }

  return [...cities.values()].sort((a, b) =>
    a.name.value.localeCompare(b.name.value, 'ar')
  );
}

function syncSupportedCitySlot(model, entries) {
  if (!model || !model.interactionModel ||
      !model.interactionModel.languageModel ||
      !Array.isArray(model.interactionModel.languageModel.types)) {
    throw new TypeError('Interaction model must contain languageModel.types.');
  }

  const cityType = model.interactionModel.languageModel.types.find((type) =>
    type && type.name === 'SupportedCity'
  );
  if (!cityType) throw new TypeError('Interaction model is missing the SupportedCity slot type.');

  const next = structuredClone(model);
  const target = next.interactionModel.languageModel.types.find((type) =>
    type && type.name === 'SupportedCity'
  );
  target.values = buildSupportedCityValues(entries);
  return next;
}

module.exports = { buildSupportedCityValues, syncSupportedCitySlot };
