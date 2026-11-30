'use strict';

const gameActivity = (() => {
  const identityKey = 'nenem-player';
  const queueKey = 'nenem-pending-activity';
  let visitor;
  let visitId;
  let eventOrder = 0;
  let visibleMilliseconds = 0;
  let visibleSince = null;
  let pending = read(queueKey) || [];
  let sending = false;
  let entryChoice;

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private browsing can disable storage. */ }
  }

  function duration() {
    const interval = visibleSince === null ? 0 : performance.now() - visibleSince;
    return Math.min(86400, Math.floor((visibleMilliseconds + interval) / 1000));
  }

  function post(batch) {
    return gameDataRequest('/rest/v1/game_activity', {
      method: 'POST',
      json: batch,
      headers: { Prefer: 'return=minimal' },
      keepalive: true,
    });
  }

  async function send() {
    if (sending || !pending.length) return;
    sending = true;
    try {
      while (pending.length) {
        let batch = pending.slice(0, 20);
        let response = await post(batch);
        if (response.status === 409 && batch.length > 1) {
          batch = batch.slice(0, 1);
          response = await post(batch);
        }
        if (!response.ok && response.status !== 409) break;
        const saved = new Set(batch.map(event => event.id));
        pending = pending.filter(event => !saved.has(event.id));
        save(queueKey, pending);
      }
    } catch { /* Keep unsent events for the next online attempt. */ }
    finally { sending = false; }
  }

  function track(type, item = '') {
    if (!visitor) return;
    pending.push({
      id: crypto.randomUUID(),
      visitor_id: visitor.id,
      visit_id: visitId,
      nickname: visitor.nickname,
      event_type: type,
      event_order: ++eventOrder,
      item: String(item).slice(0, 120),
      visible_seconds: duration(),
    });
    if (pending.length > 300) pending.splice(0, pending.length - 300);
    save(queueKey, pending);
    void send();
  }

  function checkpoint() {
    if (!visitor || visibleSince === null) return;
    visibleMilliseconds += performance.now() - visibleSince;
    visibleSince = null;
    track('time_checkpoint');
  }

  function enter(callback) {
    if (entryChoice) {
      callback();
      return;
    }
    const dialog = document.querySelector('#activity-consent');
    const form = document.querySelector('#activity-form');
    const input = document.querySelector('#player-nickname');
    if (typeof dialog.showModal !== 'function' || !window.crypto?.randomUUID) {
      entryChoice = 'skipped';
      callback();
      return;
    }
    const previous = read(identityKey);
    input.value = previous?.nickname || '';
    input.addEventListener('input', () => input.setCustomValidity(''));

    function start(trackVisit) {
      entryChoice = trackVisit ? 'accepted' : 'skipped';
      if (trackVisit) {
        const nickname = input.value.trim();
        visitor = { id: previous?.id || crypto.randomUUID(), nickname };
        save(identityKey, visitor);
        visitId = crypto.randomUUID();
        visibleSince = document.hidden ? null : performance.now();
        track('visit_started');
      }
      form.onsubmit = null;
      dialog.oncancel = null;
      document.querySelector('#skip-activity').onclick = null;
      dialog.close();
      callback();
    }

    form.onsubmit = event => {
      event.preventDefault();
      if (!input.value.trim()) {
        input.setCustomValidity('Digite um apelido para compartilhar.');
        input.reportValidity();
        return;
      }
      start(true);
    };
    dialog.oncancel = event => {
      event.preventDefault();
      start(false);
    };
    document.querySelector('#skip-activity').onclick = () => start(false);
    dialog.showModal();
  }

  document.addEventListener('visibilitychange', () => {
    if (!visitor) return;
    if (document.hidden) checkpoint();
    else if (visibleSince === null) visibleSince = performance.now();
  });
  window.addEventListener('pagehide', checkpoint);
  window.addEventListener('pageshow', () => {
    if (visitor && !document.hidden && visibleSince === null) visibleSince = performance.now();
  });
  window.addEventListener('online', send);
  setInterval(() => {
    if (visitor && visibleSince !== null) track('time_checkpoint');
    else if (visitor) void send();
  }, 15000);

  return { enter, track };
})();
