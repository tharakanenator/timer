const ENDPOINT = '/api/sync';

const authHeaders = (token, extra = {}) => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`,
  ...extra,
});

export const authRequest = (action, username, password) =>
  fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-action': action },
    body: JSON.stringify({ username, password }),
  });

export const loadData = (token) => fetch(ENDPOINT, { headers: authHeaders(token) });

export const saveData = (token, payload, options = {}) =>
  fetch(ENDPOINT, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
    ...options,
  });

export const logoutRequest = (token) =>
  fetch(ENDPOINT, { method: 'POST', headers: authHeaders(token, { 'x-action': 'logout' }) });
