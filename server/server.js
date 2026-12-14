'use strict';

/**
 * Backend для лендинга Majestic RP.
 * Только встроенные модули Node.js (22.13+): npm install не нужен.
 *
 * Запуск:  npm start   (из корня проекта; то же самое: node server/server.js)
 * Настройки читаются из файла .env (образец: .env.example).
 *
 * API:
 *   GET    /api/health         — проверка, что сервер жив
 *   GET    /api/stats          — общая статистика (онлайн, серверов, игроков)
 *   GET    /api/servers        — список серверов
 *   GET    /api/servers/:id    — один сервер
 *   POST   /api/servers        — создать сервер {name, online?, max}
 *   PATCH  /api/servers/:id    — изменить сервер {name?, online?, max?}
 *   DELETE /api/servers/:id    — удалить сервер
 *   POST   /api/subscribe      — подписка на новости {email, serverId?}
 */

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { openDatabase } = require('./db');
const { accounts } = require('./accounts');

const ROOT = __dirname; // папка server/
const CLIENT = path.join(ROOT, '..', 'client'); // статические файлы сайта (на хостинге клиента этой папки может не быть)

/* ===================== Настройки (.env) ===================== */
// Уже заданные переменные окружения имеют приоритет над .env
try {
  process.loadEnvFile(path.join(ROOT, '.env'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}

const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = path.resolve(ROOT, process.env.DB_PATH || 'data/majestic.db');
const SEED_FILE = path.join(ROOT, 'data', 'servers.json');
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || '';
const SIMULATE_ONLINE = process.env.SIMULATE_ONLINE !== 'false';
const CORS_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// Что разрешено отдавать как статику (server.js, .env и data/ наружу не отдаются)
const PUBLIC_DIRS = new Set(['css', 'js', 'images']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_PATTERN = /^[\p{L}\p{N} _.-]{2,32}$/u;
const MAX_BODY_BYTES = 10 * 1024;
const MAX_SLOTS = 100_000;
const RATE_LIMIT = { windowMs: 60_000, max: 5 };

/* ===================== База данных ===================== */
const db = openDatabase(DB_FILE, SEED_FILE);
const registeredPlayers = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')).registeredPlayers || 0;

const q = {
  list: db.prepare('SELECT id, name, online, "max" FROM servers ORDER BY id'),
  byId: db.prepare('SELECT id, name, online, "max" FROM servers WHERE id = ?'),
  byName: db.prepare('SELECT id FROM servers WHERE name = ?'),
  insert: db.prepare('INSERT INTO servers (name, online, "max") VALUES (?, ?, ?)'),
  update: db.prepare('UPDATE servers SET name = ?, online = ?, "max" = ? WHERE id = ?'),
  remove: db.prepare('DELETE FROM servers WHERE id = ?'),
  totals: db.prepare('SELECT COUNT(*) AS servers, COALESCE(SUM(online), 0) AS online FROM servers'),
  setOnline: db.prepare('UPDATE servers SET online = ? WHERE id = ?'),
  subByEmail: db.prepare('SELECT id FROM subscribers WHERE email = ?'),
  subInsert: db.prepare('INSERT INTO subscribers (email, promo_code, server_id) VALUES (?, ?, ?)'),
};

// Небольшая имитация «живого» онлайна: раз в 5 секунд значения слегка меняются
// (отключается в .env: SIMULATE_ONLINE=false)
function jitter(value, step, min, max) {
  const next = value + Math.round((Math.random() * 2 - 1) * step);
  return Math.max(min, Math.min(max, next));
}

if (SIMULATE_ONLINE) {
  setInterval(() => {
    q.list.all().forEach((s) => {
      q.setOnline.run(jitter(s.online, 15, Math.round(s.max * 0.05), s.max), s.id);
    });
  }, 5000).unref();
}

function serverStatus(server) {
  const ratio = server.online / server.max;
  if (ratio >= 1) return { code: 'full', label: 'Заполнен' };
  if (ratio >= 0.9) return { code: 'almost_full', label: 'Почти полон' };
  return { code: 'online', label: 'Онлайн' };
}

function publicServer(row) {
  return { id: row.id, name: row.name, online: row.online, max: row.max, status: serverStatus(row) };
}

/* ===================== Вспомогательные функции ===================== */

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(body);
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(httpError(413, 'Слишком большой запрос'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(httpError(400, 'Некорректный JSON'));
      }
    });

    req.on('error', reject);
  });
}

const hits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_LIMIT.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT.max;
}

function validateEmail(value) {
  if (typeof value !== 'string') return 'Введите email';
  const email = value.trim();
  if (!email) return 'Введите email';
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return 'Введите корректный email';
  return '';
}

function generatePromoCode() {
  return `MAJ-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/* ===================== CORS ===================== */
// Разрешённые источники — в .env (CORS_ORIGINS). Значение * разрешает всех.
function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true; // запрос не из браузера
  // Браузер добавляет Origin и к запросам со страницы самого сервера (например, POST из формы) — это не «чужой» источник
  try {
    if (new URL(origin).host === req.headers.host) return true;
  } catch {
    return false;
  }
  const allowed = CORS_ORIGINS.includes('*') || CORS_ORIGINS.includes(origin);
  if (!allowed) return false;

  res.setHeader('Access-Control-Allow-Origin', CORS_ORIGINS.includes('*') ? '*' : origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization');
  res.setHeader('Access-Control-Max-Age', '600');
  return true;
}

/* ===================== Доступ на запись ===================== */
// Если в .env задан ADMIN_API_KEY, изменять серверы можно только с заголовком X-API-Key
function requireApiKey(req) {
  if (!ADMIN_API_KEY) throw httpError(403, 'Задайте ADMIN_API_KEY на сервере');
  const given = Buffer.from(String(req.headers['x-api-key'] || ''));
  const expected = Buffer.from(ADMIN_API_KEY);
  const ok = given.length === expected.length && crypto.timingSafeEqual(given, expected);
  if (!ok) throw httpError(401, 'Нужен действующий заголовок X-API-Key');
}

/* ===================== Валидация серверов ===================== */
const isInt = (v) => Number.isInteger(v);

function parseId(raw) {
  if (!/^\d{1,15}$/.test(raw) || Number(raw) < 1) {
    throw httpError(400, 'ID должен быть положительным целым числом');
  }
  return Number(raw);
}

function parseServerInput(body, current = null) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'Тело запроса должно быть JSON-объектом');
  }

  const name = body.name === undefined ? current?.name : body.name;
  const max = body.max === undefined ? current?.max : body.max;
  const online = body.online === undefined ? (current ? current.online : 0) : body.online;

  if (typeof name !== 'string' || !NAME_PATTERN.test(name.trim())) {
    throw httpError(400, 'name: строка от 2 до 32 символов (буквы, цифры, пробел, - _ .)');
  }
  if (!isInt(max) || max < 1 || max > MAX_SLOTS) {
    throw httpError(400, `max: целое число от 1 до ${MAX_SLOTS}`);
  }
  if (!isInt(online) || online < 0) {
    throw httpError(400, 'online: целое число, не меньше 0');
  }
  if (online > max) {
    throw httpError(400, 'online не может быть больше max');
  }
  return { name: name.trim(), online, max };
}

function ensureNameFree(name, exceptId = 0) {
  const same = q.byName.get(name);
  if (same && same.id !== exceptId) throw httpError(409, 'Сервер с таким названием уже существует');
}

/* ===================== API ===================== */

async function handleServers(req, res, idPart) {
  const method = req.method;

  // /api/servers
  if (idPart === undefined) {
    if (method === 'GET') {
      return sendJson(res, 200, { servers: q.list.all().map(publicServer) });
    }
    if (method === 'POST') {
      requireApiKey(req);
      const data = parseServerInput(await readJsonBody(req));
      ensureNameFree(data.name);
      const { lastInsertRowid } = q.insert.run(data.name, data.online, data.max);
      const created = q.byId.get(Number(lastInsertRowid));
      return sendJson(res, 201, { server: publicServer(created) }, { Location: `/api/servers/${created.id}` });
    }
    return methodNotAllowed(res, 'GET, POST, OPTIONS');
  }

  // /api/servers/:id
  const id = parseId(idPart);
  const row = q.byId.get(id);

  if (method === 'GET') {
    if (!row) throw httpError(404, 'Сервер не найден');
    return sendJson(res, 200, { server: publicServer(row) });
  }
  if (method === 'PATCH') {
    requireApiKey(req);
    if (!row) throw httpError(404, 'Сервер не найден');
    const data = parseServerInput(await readJsonBody(req), row);
    ensureNameFree(data.name, id);
    q.update.run(data.name, data.online, data.max, id);
    return sendJson(res, 200, { server: publicServer(q.byId.get(id)) });
  }
  if (method === 'DELETE') {
    requireApiKey(req);
    if (!row) throw httpError(404, 'Сервер не найден');
    q.remove.run(id);
    return sendJson(res, 200, { message: 'Сервер удалён', id });
  }
  return methodNotAllowed(res, 'GET, PATCH, DELETE, OPTIONS');
}

const handleAccounts = accounts(db, {readJsonBody, sendJson, httpError, validateEmail, requireApiKey});

async function handleApi(req, res, pathname) {
  if (await handleAccounts(req, res, pathname)) return;
  const method = req.method;

  if (pathname === '/api/health') {
    if (method !== 'GET') return methodNotAllowed(res, 'GET');
    return sendJson(res, 200, { status: 'ok', time: new Date().toISOString() });
  }

  const serversRoute = /^\/api\/servers(?:\/([^/]+))?\/?$/.exec(pathname);
  if (serversRoute) return handleServers(req, res, serversRoute[1]);

  if (pathname === '/api/stats') {
    if (method !== 'GET') return methodNotAllowed(res, 'GET');
    const { servers, online } = q.totals.get();
    return sendJson(res, 200, { online, servers, players: registeredPlayers });
  }

  if (pathname === '/api/subscribe') {
    if (method !== 'POST') return methodNotAllowed(res, 'POST');

    const ip = req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) {
      return sendJson(
        res,
        429,
        { error: 'Слишком много попыток. Повторите через минуту.' },
        { 'Retry-After': '60' },
      );
    }

    const body = await readJsonBody(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'Ожидается JSON-объект');
    const error = validateEmail(body.email);
    if (error) return sendJson(res, 400, { error });

    let serverId = null;
    if (body.serverId !== undefined && body.serverId !== null) {
      if (!isInt(body.serverId) || !q.byId.get(body.serverId)) {
        return sendJson(res, 400, { error: 'serverId: такого сервера нет' });
      }
      serverId = body.serverId;
    }

    const email = body.email.trim().toLowerCase();
    if (q.subByEmail.get(email)) {
      // 200 вместо 409, чтобы повторная подписка не попадала в консоль браузера как сетевая ошибка
      return sendJson(res, 200, { duplicate: true, error: 'Этот email уже подписан на рассылку' });
    }

    const promoCode = generatePromoCode();
    q.subInsert.run(email, promoCode, serverId);
    return sendJson(res, 201, { message: 'Вы подписаны на новости Majestic RP', promoCode });
  }

  return sendJson(res, 404, { error: 'Маршрут не найден' });
}

function methodNotAllowed(res, allowed) {
  return sendJson(res, 405, { error: 'Метод не поддерживается' }, { Allow: allowed });
}

/* ===================== Статика ===================== */

async function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return methodNotAllowed(res, 'GET, HEAD');
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return sendJson(res, 400, { error: 'Некорректный адрес' });
  }

  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const segments = relative.split('/');
  const filePath = path.join(CLIENT, relative);

  // Разрешены HTML-страницы в корне и файлы из css/, js/, images/ — только внутри папки проекта
  const isPage = segments.length === 1 && segments[0].endsWith('.html');
  const isAsset = segments.length > 1 && PUBLIC_DIRS.has(segments[0]);
  if (!(isPage || isAsset) || !filePath.startsWith(CLIENT + path.sep)) {
    return sendJson(res, 404, { error: 'Не найдено' });
  }

  try {
    const stat = await fsp.stat(filePath);
    if (!stat.isFile()) throw new Error('not a file');

    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });

    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  } catch {
    sendJson(res, 404, { error: 'Не найдено' });
  }
}

/* ===================== Сервер ===================== */

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (pathname.startsWith('/api/')) {
      if (!applyCors(req, res)) {
        return sendJson(res, 403, { error: 'Этот источник не разрешён политикой CORS' });
      }
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        return res.end();
      }
      await handleApi(req, res, pathname);
    } else {
      await serveStatic(req, res, pathname);
    }
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    if (!res.headersSent) {
      sendJson(res, status, { error: status === 500 ? 'Внутренняя ошибка сервера' : err.message });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, () => {
  console.log(`Majestic RP: http://localhost:${PORT}`);
  console.log(`База данных: ${path.relative(ROOT, DB_FILE) || DB_FILE}`);
});
