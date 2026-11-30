'use strict';

const panel = selector => document.querySelector(selector);
const panelSessionKey = 'nenem-panel-session';
const panelLoginUrl = 'https://flanhenrique.github.io/flanhenrique-para-voce-nenem/painel.html';
const panelStatus = panel('#panel-status');
const eventNames = {
  visit_started: 'Entrou no jogo',
  garden_started: 'Começou o jardim',
  heart_collected: 'Abriu a foto de um coração',
  letter_opened: 'Chegou à carta final',
  map_opened: 'Abriu o mapa de Manaus',
  phase_started: 'Iniciou a fase',
  phase_completed: 'Concluiu a fase',
  memory_opened: 'Abriu uma lembrança',
  video_played: 'Reproduziu um vídeo',
  album_created: 'Montou o álbum',
};
const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Manaus',
});
const clockFormat = new Intl.DateTimeFormat('pt-BR', {
  timeStyle: 'medium', timeZone: 'America/Manaus',
});
let session;
let events = [];
let loading = false;

function saveSession(value) {
  session = value;
  try {
    if (value) sessionStorage.setItem(panelSessionKey, JSON.stringify(value));
    else sessionStorage.removeItem(panelSessionKey);
  } catch { /* Session storage can be unavailable. */ }
}

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(panelSessionKey)); } catch { return null; }
}

function status(message = '') {
  panelStatus.textContent = message;
}

function showLogin(message = '') {
  saveSession(null);
  events = [];
  render();
  panel('#panel-data').hidden = true;
  panel('#logout').hidden = true;
  panel('#panel-login').hidden = false;
  status(message);
}

async function auth(path, json) {
  const response = await gameDataRequest('/auth/v1/' + path, { method: 'POST', json });
  const body = await response.json();
  if (!response.ok) throw Error(body.msg || body.message || 'Falha na autenticação.');
  return body;
}

function acceptTokens(tokens) {
  if (!tokens.access_token || !tokens.refresh_token) throw Error('Link inválido ou vencido.');
  saveSession({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: Number(tokens.expires_at) || Date.now() / 1000 + (Number(tokens.expires_in) || 3600),
  });
}

async function getToken() {
  if (!session) throw Error('Sessão encerrada.');
  if (session.expires_at < Date.now() / 1000 + 45) {
    const previous = session;
    const tokens = await auth('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
    if (session !== previous) return null;
    acceptTokens(tokens);
  }
  return session.access_token;
}

panel('#email-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  status('Solicitando o link…');
  try {
    const redirect = new URLSearchParams({ redirect_to: panelLoginUrl });
    await auth('otp?' + redirect, { email: panel('#panel-email').value.trim(), create_user: true });
    panel('#link-form').hidden = false;
    panel('#panel-link').focus();
    status('Confira sua caixa de entrada. Use apenas o link mais recente.');
  } catch {
    status('Não foi possível enviar o link. Confirme o e-mail e tente novamente.');
  } finally { button.disabled = false; }
});

panel('#link-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  try {
    const input = panel('#panel-link');
    const link = new URL(input.value.trim());
    const type = link.searchParams.get('type');
    const hash = link.searchParams.get('token');
    input.value = '';
    if (link.origin !== gameData.url || link.pathname !== '/auth/v1/verify' ||
        !['signup', 'magiclink', 'email'].includes(type) || !hash) throw Error();
    acceptTokens(await auth('verify', { token_hash: hash, type }));
    await loadActivity();
  } catch {
    status('Link inválido, já utilizado ou vencido. Solicite outro link.');
  } finally { button.disabled = false; }
});

function duration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return [hours && hours + 'h', minutes && minutes + 'min', seconds % 60 + 's'].filter(Boolean).join(' ');
}

function mediaLink(path) {
  if (!/^(fotos|midia)\/[a-z0-9_-]+\.(jpg|mp4)$/.test(path)) return document.createTextNode(path);
  const node = document.createElement('a');
  const known = /^fotos\/(\d+)\.jpg$/.exec(path);
  node.textContent = known ? 'Foto ' + known[1] : path.split('/').at(-1);
  node.href = path;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  return node;
}

function renderEvent(event) {
  const line = document.createElement('li');
  const label = eventNames[event.event_type];
  line.append(clockFormat.format(new Date(event.recorded_at)) + ' · ' + label);
  if (event.item) {
    line.append(' · ');
    event.item.split(', ').forEach((item, index) => {
      if (index) line.append(', ');
      line.append(mediaLink(item));
    });
  }
  return line;
}

function render() {
  const query = panel('#visitor-filter').value.trim().toLocaleLowerCase('pt-BR');
  const visitors = new Map();
  for (const event of events) {
    const nickname = event.nickname.toLocaleLowerCase('pt-BR');
    if (!nickname.includes(query)) continue;
    const key = event.visitor_id + ':' + nickname;
    if (!visitors.has(key)) visitors.set(key, { nickname: event.nickname, visits: new Map() });
    const { visits } = visitors.get(key);
    if (!visits.has(event.visit_id)) visits.set(event.visit_id, { time: 0, at: event.recorded_at, list: [] });
    const visit = visits.get(event.visit_id);
    visit.time = Math.max(visit.time, event.visible_seconds);
    if (event.recorded_at < visit.at) visit.at = event.recorded_at;
    if (event.event_type in eventNames) visit.list.push(event);
  }
  let totalTime = 0;
  let totalVisits = 0;
  let returning = 0;
  const results = panel('#visitor-results');
  results.replaceChildren();
  for (const { nickname, visits } of visitors.values()) {
    totalVisits += visits.size;
    if (visits.size > 1) returning++;
    const player = document.createElement('details');
    player.className = 'visitor';
    const summary = document.createElement('summary');
    const name = document.createElement('strong');
    name.textContent = nickname;
    const items = [...visits.values()].sort((a, b) => b.at.localeCompare(a.at));
    const playerTime = items.reduce((sum, visit) => sum + visit.time, 0);
    totalTime += playerTime;
    summary.append(name, ' · ' + items.length + (items.length === 1 ? ' visita' : ' visitas') +
      ' · ' + duration(playerTime) + ' · Última entrada ' + dateFormat.format(new Date(items[0].at)));
    player.append(summary);
    for (const visit of items) {
      const section = document.createElement('details');
      const title = document.createElement('summary');
      title.textContent = dateFormat.format(new Date(visit.at)) + ' · ' + duration(visit.time);
      const list = document.createElement('ol');
      visit.list.sort((a, b) => a.event_order - b.event_order || a.recorded_at.localeCompare(b.recorded_at))
        .forEach(event => list.append(renderEvent(event)));
      section.append(title, list);
      player.append(section);
    }
    results.append(player);
  }
  if (!visitors.size) results.textContent = 'Nenhuma atividade para esse filtro.';
  panel('#visitor-count').textContent = visitors.size;
  panel('#visit-count').textContent = totalVisits;
  panel('#return-count').textContent = returning;
  panel('#time-total').textContent = duration(totalTime);
}

async function loadActivity() {
  if (loading) return;
  loading = true;
  const refresh = panel('#reload-panel');
  refresh.disabled = true;
  status('Carregando atividade…');
  try {
    const token = await getToken();
    if (!session || !token) return;
    const loadedSession = session;
    const allowed = await gameDataRequest('/rest/v1/rpc/can_read_game_activity', {
      method: 'POST', token, json: {},
    });
    const canRead = allowed.ok && await allowed.json() === true;
    if (session !== loadedSession) return;
    if (!canRead) {
      showLogin('Essa conta não tem acesso ao painel.');
      return;
    }
    const result = [];
    const days = Number(panel('#period').value);
    const baseQuery = new URLSearchParams({
      select: 'id,visitor_id,visit_id,nickname,event_type,event_order,item,visible_seconds,recorded_at',
      order: 'recorded_at.desc,id.desc', limit: '500',
    });
    baseQuery.set('recorded_at', 'lte.' + new Date().toISOString());
    if (days) baseQuery.append('recorded_at', 'gte.' + new Date(Date.now() - days * 86400000).toISOString());
    for (let offset = 0; ; offset += 500) {
      baseQuery.set('offset', String(offset));
      const response = await gameDataRequest('/rest/v1/game_activity?' + baseQuery, { token, cache: 'no-store' });
      if (session !== loadedSession) return;
      if (!response.ok) throw Error();
      const batch = await response.json();
      result.push(...batch);
      if (batch.length < 500) break;
    }
    events = result;
    panel('#panel-login').hidden = true;
    panel('#panel-data').hidden = false;
    panel('#logout').hidden = false;
    render();
    status();
  } catch {
    status('Não foi possível carregar a atividade. Confira a conexão ou entre novamente.');
  } finally {
    refresh.disabled = false;
    loading = false;
  }
}

panel('#period').addEventListener('change', loadActivity);
panel('#reload-panel').addEventListener('click', loadActivity);
panel('#visitor-filter').addEventListener('input', render);
panel('#logout').addEventListener('click', async () => {
  const token = session?.access_token;
  showLogin();
  if (token) {
    try { await gameDataRequest('/auth/v1/logout?scope=local', { method: 'POST', token }); }
    catch { /* The local session has already been cleared. */ }
  }
});

session = readSession();
const callback = new URLSearchParams(location.hash.slice(1));
if (callback.has('access_token')) {
  try { acceptTokens(Object.fromEntries(callback)); } catch { showLogin('O link expirou.'); }
  history.replaceState(null, '', location.pathname + location.search);
} else if (callback.has('error')) {
  status('O link venceu ou já foi usado. Solicite outro link de acesso.');
  history.replaceState(null, '', location.pathname + location.search);
}
if (session) void loadActivity();
