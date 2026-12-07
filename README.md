# Majestic RP — клиент и REST API

Учебный проект: лендинг GTA 5 RP по макету Figma, клиентская часть на HTML, CSS и JavaScript (Fetch API, `async/await`)
и backend на Node.js с базой данных SQLite. Сервер не требует внешних пакетов.

## Ссылки

| Что | Адрес |
|-----|-------|
| Клиент (GitHub Pages / Netlify / Vercel) | `https://qersie.github.io/majestic-rp/` |
| REST API (Render) | `https://majestic-rp-api-vgcz.onrender.com/api/servers` |
| Репозиторий | `https://github.com/qersie/majestic-rp` |

## Что реализовано по заданию лабораторной

| Требование | Где реализовано |
|------------|-----------------|
| Семантическая вёрстка по desktop-макету Figma | `client/*.html` (`header`, `nav`, `main`, `section`, `article`, `form`, `label`) |
| Асинхронные запросы (Fetch API, async/await) | `client/js/common.js`: функция `MRP.api()` — единая точка для всех запросов |
| Динамическая отрисовка по GET | карточки серверов строятся из `GET /api/servers` (`home.js`, `cabinet.js`, `donate.js`, `admin.js`), обновление раз в 5 секунд |
| POST из HTML-формы без перезагрузки | форма «Добавить сервер» на `admin.html` → `POST /api/servers`; форма подписки на главной → `POST /api/subscribe`. Данные сохраняются в БД, список обновляется сразу |
| Индикатор загрузки | спиннер при загрузке списка и на кнопках отправки форм |
| Уведомления при ошибках сети (try...catch) | всплывающие уведомления, экран ошибки с кнопкой «Повторить», предупреждение «нет связи» |
| Публикация на хостинге | клиент: GitHub Pages / Netlify / Vercel, API: Render |
| README.md | этот файл |

## Обработка состояний

| Ситуация | Что видит пользователь |
|----------|------------------------|
| Идёт первая загрузка | спиннер «Загружаем серверы…» (через 4 секунды добавляется подсказка, что бесплатный сервер запускается) |
| Нет сети или сервер не отвечает при первой загрузке | экран с понятным текстом и кнопкой «Повторить» + уведомление |
| Связь пропала, когда данные уже были | карточки остаются, над ними предупреждение, уведомление «Нет связи с сервером» |
| Связь вернулась | предупреждение исчезает, уведомление «Связь с сервером восстановлена» |
| Отправка формы | кнопка блокируется и показывает спиннер (повторная отправка невозможна) |
| Ошибка валидации сервера (400, 401, 409) | сообщение под нужным полем формы |
| Сбой сети при отправке формы | уведомление, введённые данные не теряются |
| Ошибка сервера (5xx), таймаут 30 секунд | понятное сообщение вместо технической ошибки |

## Структура проекта

```
├── client/                 клиентская часть (её публикуем на хостинг)
│   ├── index.html          главная: серверы, подписка
│   ├── admin.html          управление серверами (форма POST, удаление DELETE)
│   ├── cabinet.html, donate.html, login.html, register.html, ...
│   ├── css/                style.css, pages.css
│   ├── js/
│   │   ├── config.js       адрес backend (apiBase)
│   │   ├── common.js       MRP.api(), загрузка, ошибки, уведомления, карточки серверов
│   │   └── home.js, admin.js, cabinet.js, donate.js, ...
│   └── images/
├── server/                 backend (публикуем на Render)
│   ├── server.js           HTTP-сервер, REST API, CORS, чтение .env
│   ├── db.js               схема SQLite и стартовые данные
│   ├── data/servers.json   10 стартовых серверов
│   ├── tests/api.test.js   автотесты API
│   └── .env.example        образец настроек
├── docs/                   инструкция по деплою, коллекция Postman
├── render.yaml, netlify.toml, vercel.json, .github/workflows/pages.yml   конфигурации хостингов
└── package.json
```

## REST API

Базовый адрес: `<apiBase>/api`. Формат — JSON. Чтение открыто, **POST, PATCH, DELETE** для серверов требуют заголовок `X-API-Key`.

| Метод | URL | Описание | Успех | Ошибки |
|-------|-----|----------|-------|--------|
| GET | `/health` | проверка работы | 200 | |
| GET | `/servers` | список серверов | 200 | |
| GET | `/servers/:id` | один сервер | 200 | 400, 404 |
| POST | `/servers` | создать `{name, online?, max}` | 201 + `Location` | 400, 401, 409 |
| PATCH | `/servers/:id` | изменить `{name?, online?, max?}` | 200 | 400, 401, 404, 409 |
| DELETE | `/servers/:id` | удалить | 200 | 400, 401, 404 |
| GET | `/stats` | онлайн, число серверов, игроков | 200 | |
| POST | `/subscribe` | подписка `{email, serverId?}` → промокод | 201 | 400, 429 |

Пример `GET /api/servers/1`:
```json
{ "server": { "id": 1, "name": "Boston", "online": 1248, "max": 1500,
              "status": { "code": "online", "label": "Онлайн" } } }
```
Ошибки приходят в виде `{ "error": "Текст для пользователя" }`.

### База данных (SQLite)

```
servers      (id PK, name UNIQUE, online, max)            CHECK: online <= max
subscribers  (id PK, email UNIQUE, promo_code UNIQUE, server_id FK → servers.id ON DELETE SET NULL, created_at)
```

## Запуск на своём компьютере

Нужен Node.js 22.13 или новее (`node --version`).

```bash
npm start            # сайт и API: http://localhost:3000
npm test             # автотесты API
```
Админ-страница: http://localhost:3000/admin.html. Ключ из `server/.env` (`ADMIN_API_KEY`, по умолчанию `majestic-demo-key`).

Демо-аккаунт сайта: `demo@mail.com` / `Demo1234`, код 2FA `123456`.

### Настройки

Клиент (`client/js/config.js`):
```js
window.MRP_CONFIG = { apiBase: '' };   // '' — API на том же сайте; для хостинга: 'https://<имя>.onrender.com'
```
Сервер (`server/.env`, образец — `server/.env.example`):

| Переменная | Назначение |
|------------|------------|
| `PORT` | порт (на хостинге задаётся автоматически) |
| `DB_PATH` | файл SQLite |
| `CORS_ORIGINS` | адреса клиента, которым разрешено обращаться к API (без слеша на конце) |
| `ADMIN_API_KEY` | секретный ключ для изменения серверов |
| `SIMULATE_ONLINE` | имитация живого онлайна (`true` / `false`) |

## Публикация

Клиент (`client/`) публикуется на GitHub Pages, Netlify или Vercel, backend (`server/`) — на Render.
Пошаговая инструкция: [docs/DEPLOY.md](docs/DEPLOY.md).

## Ограничения

- На бесплатном тарифе Render сервис засыпает через 15 минут без запросов (первый запрос после этого занимает около минуты),
  а файловая система временная: при перезапуске база создаётся заново с 10 стартовыми серверами. Подробнее в `docs/DEPLOY.md`.
- Регистрация, вход и оплата на сайте демонстрационные: пользователи хранятся в браузере (`localStorage`).
