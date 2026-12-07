'use strict';

// Запуск: npm test   (поднимает сервер на порту 3999 с временной БД)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'test-key';
const ORIGIN = 'http://localhost:5173';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mrp-'));
const dbFile = path.join(tmp, 'test.db');
let child;

const call = (method, url, { body, key = KEY, headers = {} } = {}) =>
  fetch(BASE + url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(key ? { 'X-API-Key': key } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

before(async () => {
  child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: {
      ...process.env,
      PORT: String(PORT),
      DB_PATH: dbFile,
      ADMIN_API_KEY: KEY,
      SIMULATE_ONLINE: 'false',
      CORS_ORIGINS: ORIGIN,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (d) => String(d).includes('http://localhost') && resolve());
    child.on('exit', (code) => reject(new Error(`сервер завершился с кодом ${code}`)));
  });
});

after(() => {
  child.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('GET /api/servers: минимум 10 тестовых серверов', async () => {
  const res = await call('GET', '/api/servers', { key: '' });
  assert.equal(res.status, 200);
  const { servers } = await res.json();
  assert.ok(servers.length >= 10);
  assert.deepEqual(Object.keys(servers[0]), ['id', 'name', 'online', 'max', 'status']);
});

test('GET /api/servers/:id: найден, не найден, неверный ID', async () => {
  assert.equal((await call('GET', '/api/servers/1', { key: '' })).status, 200);
  assert.equal((await call('GET', '/api/servers/99999', { key: '' })).status, 404);
  assert.equal((await call('GET', '/api/servers/abc', { key: '' })).status, 400);
  assert.equal((await call('GET', '/api/servers/0', { key: '' })).status, 400);
});

test('POST → GET → PATCH → DELETE', async () => {
  const created = await call('POST', '/api/servers', { body: { name: 'Test City', online: 10, max: 100 } });
  assert.equal(created.status, 201);
  const { server } = await created.json();
  assert.equal(created.headers.get('location'), `/api/servers/${server.id}`);
  assert.equal(server.name, 'Test City');

  assert.equal((await call('GET', `/api/servers/${server.id}`, { key: '' })).status, 200);

  const patched = await call('PATCH', `/api/servers/${server.id}`, { body: { online: 55 } });
  assert.equal(patched.status, 200);
  assert.equal((await patched.json()).server.online, 55);

  assert.equal((await call('DELETE', `/api/servers/${server.id}`)).status, 200);
  assert.equal((await call('GET', `/api/servers/${server.id}`, { key: '' })).status, 404);
  assert.equal((await call('DELETE', `/api/servers/${server.id}`)).status, 404);
});

test('POST: валидация и дубликаты', async () => {
  const bad = [
    {},
    { name: 'X', max: 10 },
    { name: 'Valid', max: 0 },
    { name: 'Valid', max: 10, online: 11 },
    { name: 'Valid', max: '10' },
    { name: 'Valid', max: 10, online: -1 },
  ];
  for (const body of bad) {
    assert.equal((await call('POST', '/api/servers', { body })).status, 400, JSON.stringify(body));
  }
  assert.equal((await call('POST', '/api/servers', { body: { name: 'boston', max: 10 } })).status, 409);
  const broken = await fetch(`${BASE}/api/servers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-Key': KEY },
    body: '{oops',
  });
  assert.equal(broken.status, 400);
});

test('Запись защищена ключом X-API-Key, чтение открыто', async () => {
  const body = { name: 'NoKey', max: 10 };
  assert.equal((await call('POST', '/api/servers', { body, key: '' })).status, 401);
  assert.equal((await call('POST', '/api/servers', { body, key: 'wrong' })).status, 401);
  assert.equal((await call('DELETE', '/api/servers/1', { key: '' })).status, 401);
  assert.equal((await call('GET', '/api/servers', { key: '' })).status, 200);
});

test('CORS: разрешённый и чужой источник, preflight', async () => {
  const ok = await call('GET', '/api/servers', { key: '', headers: { Origin: ORIGIN } });
  assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN);

  const pre = await call('OPTIONS', '/api/servers', {
    key: '',
    headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'DELETE' },
  });
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get('access-control-allow-methods'), /DELETE/);
  assert.match(pre.headers.get('access-control-allow-headers'), /X-API-Key/);

  // Запрос со страницы самого сервера (Origin совпадает с Host) разрешён всегда
  const same = await call('POST', '/api/subscribe', {
    key: '',
    body: { email: 'same-origin@example.com' },
    headers: { Origin: BASE },
  });
  assert.equal(same.status, 201);

  const evil = await call('GET', '/api/servers', { key: '', headers: { Origin: 'http://evil.example' } });
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
});

test('Статистика и подписка со связью subscribers → servers', async () => {
  const stats = await (await call('GET', '/api/stats', { key: '' })).json();
  assert.ok(stats.servers >= 10 && stats.online > 0);

  const { server } = await (await call('POST', '/api/servers', { body: { name: 'FK Test', max: 50 } })).json();
  const sub = await call('POST', '/api/subscribe', {
    key: '',
    body: { email: 'fk@example.com', serverId: server.id },
  });
  assert.equal(sub.status, 201);
  assert.match((await sub.json()).promoCode, /^MAJ-[0-9A-F]{8}$/);
  assert.equal(
    (await call('POST', '/api/subscribe', { key: '', body: { email: 'x@example.com', serverId: 424242 } })).status,
    400,
  );

  // Удаление сервера не ломает подписчика: server_id становится NULL
  await call('DELETE', `/api/servers/${server.id}`);
  const check = new DatabaseSync(dbFile, { readOnly: true });
  const row = check.prepare('SELECT server_id FROM subscribers WHERE email = ?').get('fk@example.com');
  check.close();
  assert.equal(row.server_id, null);
});

test('Статика: страницы отдаются, секреты и БД — нет', async () => {
  assert.equal((await call('GET', '/', { key: '' })).status, 200);
  assert.equal((await call('GET', '/css/style.css', { key: '' })).status, 200);
  for (const p of ['/.env', '/server.js', '/db.js', '/data/servers.json', '/data/majestic.db', '/../.env', '/../server/.env']) {
    assert.equal((await call('GET', p, { key: '' })).status, 404, p);
  }
});
