'use strict';

const ALLOWED_API_HOSTS = new Set([
  'api.amazonalexa.com',
  'api.eu.amazonalexa.com',
  'api.fe.amazonalexa.com'
]);

async function createReminder({
  apiEndpoint,
  apiAccessToken,
  reminder,
  globalPermissionGranted,
  userConfirmed,
  fetchImpl = fetch
}) {
  if (globalPermissionGranted !== true) {
    throw new Error('Alexa reminders permission has not been granted.');
  }
  if (userConfirmed !== true) {
    throw new Error('The customer has not confirmed this reminder.');
  }
  if (typeof apiAccessToken !== 'string' || !apiAccessToken.trim()) {
    throw new TypeError('A valid Alexa API access token is required.');
  }

  let endpoint;
  try {
    endpoint = new URL(apiEndpoint);
  } catch {
    throw new TypeError('A valid Alexa API endpoint is required.');
  }
  if (endpoint.protocol !== 'https:' || !ALLOWED_API_HOSTS.has(endpoint.hostname)) {
    throw new TypeError('Unsupported Alexa API endpoint.');
  }
  if (!reminder || reminder.trigger?.type !== 'SCHEDULED_ABSOLUTE') {
    throw new TypeError('A valid absolute reminder payload is required.');
  }

  const response = await fetchImpl(new URL('/v1/alerts/reminders', endpoint), {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiAccessToken,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(reminder)
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error('Alexa Reminders API returned HTTP ' + response.status + ': ' + details);
  }
  return response.json();
}

module.exports = { createReminder };
