'use strict';

const gameData = {
  url: 'https://nekoappuohsvftmlglkv.supabase.co',
  key: 'sb_publishable_NizuE939HpPgxCAbC-wcxA_DAm3hYt5',
};

function gameDataRequest(path, { token, json, headers = {}, ...options } = {}) {
  return fetch(gameData.url + path, {
    ...options,
    headers: {
      apikey: gameData.key,
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  });
}
