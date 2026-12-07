'use strict';

const MRP = (() => {
  const KEYS = {
    users: 'mrp_users',
    session: 'mrp_session',
    orders: 'mrp_orders',
    flash: 'mrp_flash',
    cookies: 'mrp_cookies',
    attempts: 'mrp_attempts',
    pending: 'mrp_pending',
  };

  const SERVERS = ['Boston', 'Detroit', 'Chicago', 'Phoenix'];
  const METHODS = ['СБП', 'Банковская карта', 'ЮMoney', 'Криптовалюта'];
  const RATE = 2; // 1 ₽ = 2 МС
  const MOBILE_BREAKPOINT = 768;

  /* ===================== Хранилище ===================== */
  const read = (storage, key, fallback) => {
    try {
      const raw = storage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  };

  const write = (storage, key, value) => {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      /* хранилище недоступно — работаем без сохранения */
    }
  };

  const remove = (storage, key) => {
    try {
      storage.removeItem(key);
    } catch {
      /* ничего не делаем */
    }
  };

  /* ===================== Утилиты ===================== */
  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  const fmt = (n) => Number(n).toLocaleString('ru-RU');
  const usd = (n) => `$${fmt(n)}`;
  const pad = (n, len = 2) => String(n).padStart(len, '0');

  const formatDate = (date) => `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;

  const parseDate = (text) => {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text);
    if (!m) return null;
    const date = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    const valid = date.getFullYear() === Number(m[3]) && date.getMonth() === Number(m[2]) - 1 && date.getDate() === Number(m[1]);
    return valid ? date : null;
  };

  const addDays = (text, days) => {
    const date = parseDate(text) || new Date();
    date.setDate(date.getDate() + days);
    return formatDate(date);
  };

  const safeNext = (value) => (/^[a-z0-9_-]+\.html(#[\w-]*)?$/i.test(value || '') ? value : '');
  const nextParam = () => safeNext(new URLSearchParams(location.search).get('next'));
  const currentPage = () => location.pathname.split('/').pop() || 'index.html';

  /* ===================== Пользователи и сессия ===================== */
  // Демонстрационное хранилище. В реальном проекте пользователи и пароли
  // (в виде хеша) хранятся на сервере, а не в браузере.
  const getUsers = () => {
    const stored = read(localStorage, KEYS.users, null);
    if (Array.isArray(stored) && stored.length) return stored;
    const demo = {
      email: 'demo@mail.com',
      password: 'Demo1234',
      name: 'Player_01',
      birth: '12.05.2002',
      phone: '',
      regDate: '23.04.2026',
      twofa: true,
      server: 'Boston',
      balances: { Boston: 215, Detroit: 40, Chicago: 0, Phoenix: 0 },
      subDays: 655,
    };
    write(localStorage, KEYS.users, [demo]);
    return [demo];
  };

  const findUser = (email) => getUsers().find((u) => u.email === String(email).trim().toLowerCase());

  const saveUser = (user) => {
    const users = getUsers().map((u) => (u.email === user.email ? user : u));
    write(localStorage, KEYS.users, users);
  };

  const sessionEmail = () => read(sessionStorage, KEYS.session, null) || read(localStorage, KEYS.session, null);
  const currentUser = () => {
    const email = sessionEmail();
    return email ? findUser(email) || null : null;
  };

  const startSession = (email, remember) => {
    remove(sessionStorage, KEYS.session);
    remove(localStorage, KEYS.session);
    write(remember ? localStorage : sessionStorage, KEYS.session, email);
  };

  const flash = (message) => write(sessionStorage, KEYS.flash, message);

  const logout = () => {
    remove(sessionStorage, KEYS.session);
    remove(localStorage, KEYS.session);
    flash('Вы вышли из аккаунта');
    location.href = 'index.html';
  };

  const balanceOf = (user, server = user.server) => (user.balances && user.balances[server]) || 0;

  const creditBalance = (user, server, amount) => {
    user.balances = user.balances || {};
    user.balances[server] = balanceOf(user, server) + amount;
    saveUser(user);
  };

  /* ===================== Валидаторы ===================== */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const validate = {
    email(value) {
      const v = value.trim();
      if (!v) return 'Введите email';
      if (v.length > 254 || !EMAIL_RE.test(v)) return 'Введите корректный email';
      return '';
    },
    password(value) {
      if (!value) return 'Введите пароль';
      if (value.length < 8) return 'Пароль должен быть не короче 8 символов';
      if (!/[A-Za-zА-Яа-я]/.test(value) || !/\d/.test(value)) return 'Пароль должен содержать буквы и цифры';
      return '';
    },
    birth(value) {
      const v = value.trim();
      if (!v) return 'Введите дату рождения';
      const date = parseDate(v);
      if (!date) return 'Введите дату в формате ДД.ММ.ГГГГ';
      const now = new Date();
      let age = now.getFullYear() - date.getFullYear();
      if (now < new Date(now.getFullYear(), date.getMonth(), date.getDate())) age -= 1;
      if (age < 14) return 'Регистрация доступна с 14 лет';
      if (age > 100) return 'Проверьте год рождения';
      return '';
    },
    phone(value) {
      const v = value.trim();
      if (!v) return 'Введите номер телефона';
      const digits = v.replace(/\D/g, '');
      if (!/^[\d\s()+-]+$/.test(v) || digits.length < 10 || digits.length > 12) return 'Формат: +7 700 000 00 00';
      return '';
    },
    recipient(value) {
      const v = value.trim();
      if (!v) return 'Укажите ник или ID получателя';
      if (v.length < 3 || v.length > 32 || /[<>]/.test(v)) return 'Введите ник (от 3 символов) или ID';
      return '';
    },
    amount(value) {
      const n = Number(String(value).replace(/\s/g, ''));
      if (!String(value).trim()) return 'Введите сумму';
      if (!Number.isInteger(n) || n <= 0) return 'Введите целое число';
      if (n < 50) return 'Минимальная сумма — 50 ₽';
      if (n > 100000) return 'Максимальная сумма — 100 000 ₽';
      return '';
    },
    message(value) {
      const v = value.trim();
      if (!v) return 'Введите сообщение';
      if (v.length < 10) return 'Сообщение должно быть не короче 10 символов';
      return '';
    },
  };

  const errorBox = (input) => document.getElementById(`${input.id}-error`);

  const setError = (input, message) => {
    const box = errorBox(input);
    if (box) box.textContent = message;
    input.classList.toggle('is-invalid', Boolean(message));
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    return !message;
  };

  const clearErrors = (scope) => {
    scope.querySelectorAll('.is-invalid').forEach((el) => setError(el, ''));
  };

  /* ===================== Уведомления ===================== */
  const toast = (message, type = 'info') => {
    let box = document.querySelector('.toasts');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toasts';
      box.setAttribute('aria-live', 'polite');
      document.body.append(box);
    }
    const item = document.createElement('p');
    item.className = `toast${type === 'info' ? '' : ` toast--${type}`}`;
    item.textContent = message;
    box.append(item);
    setTimeout(() => item.remove(), 3800);
  };

  /* ===================== Диалоги ===================== */
  const dialogs = [];
  let seq = 0;

  const lockScroll = () => document.body.classList.add('is-locked');
  const unlockScroll = () => {
    if (!dialogs.length && !document.querySelector('.nav.is-open')) document.body.classList.remove('is-locked');
  };

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

  const CHECK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7"/></svg>';

  /**
   * openDialog({ title, body, actions, wide, center, onClose })
   * actions: [{ label, variant: 'primary'|'outline', href, onClick(api) -> false чтобы не закрывать, close }]
   */
  const openDialog = (opts) => {
    const previous = document.activeElement;
    const id = `dlg-${++seq}`;
    const el = document.createElement('div');
    el.className = 'modal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', `${id}-title`);

    const head = opts.center
      ? `<span class="modal__badge modal__badge--icon" aria-hidden="true">${CHECK_ICON}</span>
         <h2 class="modal__title" id="${id}-title"></h2>`
      : `<div class="modal__head">
           <h2 class="modal__title" id="${id}-title"></h2>
           <button class="icon-btn modal__close" type="button" aria-label="Закрыть" data-dialog-close>
             <span class="icon-btn__cross" aria-hidden="true"></span>
           </button>
         </div>`;

    el.innerHTML = `<div class="modal__box${opts.wide ? ' modal__box--wide' : ''}${opts.center ? ' modal__box--center' : ''}">
      ${head}
      <div class="modal__body"></div>
      <div class="modal__actions"></div>
    </div>`;

    el.querySelector('.modal__title').textContent = opts.title;
    const body = el.querySelector('.modal__body');
    const actionsBox = el.querySelector('.modal__actions');
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.append(opts.body);

    const api = {
      el,
      body,
      close() {
        if (!el.isConnected) return;
        dialogs.splice(dialogs.indexOf(api), 1);
        el.remove();
        unlockScroll();
        if (typeof opts.onClose === 'function') opts.onClose();
        if (previous && document.contains(previous) && typeof previous.focus === 'function') previous.focus();
      },
      setTitle(text) {
        el.querySelector('.modal__title').textContent = text;
      },
    };

    (opts.actions || []).forEach((action) => {
      const node = document.createElement(action.href ? 'a' : 'button');
      node.className = `btn btn--${action.variant || 'outline'} btn--block`;
      node.textContent = action.label;
      if (action.href) node.href = action.href;
      else node.type = 'button';
      node.addEventListener('click', () => {
        const result = action.onClick ? action.onClick(api) : undefined;
        if (result !== false && action.close !== false && !action.href) api.close();
      });
      actionsBox.append(node);
    });
    if (!actionsBox.children.length) actionsBox.remove();

    el.addEventListener('click', (event) => {
      if (event.target === el || event.target.closest('[data-dialog-close]')) api.close();
    });

    dialogs.push(api);
    document.body.append(el);
    lockScroll();

    const first = body.querySelector(FOCUSABLE) || el.querySelector(FOCUSABLE);
    if (first) first.focus();
    return api;
  };

  document.addEventListener('keydown', (event) => {
    const top = dialogs[dialogs.length - 1];
    if (!top) return;
    if (event.key === 'Escape') {
      top.close();
    } else if (event.key === 'Tab') {
      const items = Array.from(top.el.querySelectorAll(FOCUSABLE));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* ===================== Готовые окна ===================== */
  const needAuth = (text = 'Войдите в аккаунт или зарегистрируйтесь, чтобы продолжить.') => {
    const next = encodeURIComponent(currentPage());
    return openDialog({
      title: 'Нужен аккаунт',
      body: `<p class="modal__text">${esc(text)}</p>`,
      actions: [
        { label: 'Войти', variant: 'primary', href: `login.html?next=${next}` },
        { label: 'Регистрация', variant: 'outline', href: `register.html?next=${next}` },
      ],
    });
  };

  const requireUser = (text) => {
    const user = currentUser();
    if (!user) needAuth(text);
    return user;
  };

  /** Имитация длительного процесса с индикатором прогресса. */
  const runProgress = (dialog, stages, onDone) => {
    const bar = dialog.el.querySelector('.progress__bar');
    const status = dialog.el.querySelector('[data-status]');
    const meter = dialog.el.querySelector('.progress');
    let percent = 0;
    const timer = setInterval(() => {
      percent = Math.min(100, percent + 4);
      bar.style.width = `${percent}%`;
      meter.setAttribute('aria-valuenow', percent);
      const stage = stages.find((s) => percent <= s.until) || stages[stages.length - 1];
      status.textContent = stage.text;
      if (percent >= 100) {
        clearInterval(timer);
        onDone();
      }
    }, 90);
    return () => clearInterval(timer);
  };

  const progressMarkup = (text) => `
    <p class="modal__text" data-status>${esc(text)}</p>
    <div class="progress progress--big" role="progressbar" aria-label="Прогресс" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <span class="progress__bar"></span>
    </div>`;

  const launchGame = (server, nickname) => {
    let stop = () => {};
    const dialog = openDialog({
      title: 'Запуск игры',
      body: progressMarkup('Проверка файлов…'),
      actions: [{ label: 'Отмена', variant: 'outline' }],
      onClose: () => stop(),
    });
    stop = runProgress(
      dialog,
      [
        { until: 35, text: 'Проверка файлов…' },
        { until: 80, text: `Подключение к серверу ${server}…` },
        { until: 100, text: `Загрузка персонажа ${nickname}…` },
      ],
      () => {
        dialog.close();
        toast(`Игра запущена: сервер ${server}`, 'success');
      },
    );
  };

  const openLauncher = () => {
    let stop = () => {};
    const dialog = openDialog({
      title: 'Скачать лаунчер',
      body: '<p class="modal__text">Majestic Launcher обновляет игру и подключает вас к выбранному серверу. Нужна лицензионная копия GTA V.</p>',
      actions: [
        {
          label: 'Скачать для Windows',
          variant: 'primary',
          close: false,
          onClick: (api) => {
            api.body.innerHTML = progressMarkup('Загрузка установщика…');
            api.el.querySelector('.modal__actions').remove();
            stop = runProgress(api, [{ until: 100, text: 'Загрузка установщика…' }], () => {
              const file = new Blob(['Majestic Launcher lab2 test.\n'], { type: 'text/plain' });
              const link = document.createElement('a');
              link.href = URL.createObjectURL(file);
              link.download = 'MajesticLauncher-Setup.txt';
              document.body.append(link);
              link.click();
              link.remove();
              setTimeout(() => URL.revokeObjectURL(link.href), 1000);
              api.close();
              toast('Загрузка завершена. Запустите установщик.', 'success');
            });
            return false;
          },
        },
        { label: 'Закрыть', variant: 'outline' },
      ],
      onClose: () => stop(),
    });
    return dialog;
  };

  const showSuccess = ({ title, text, rows }) => {
    const list = rows.map(([k, v]) => `<div class="summary__row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    return openDialog({
      title,
      center: true,
      body: `<p class="modal__text">${esc(text)}</p><dl class="summary">${list}</dl>`,
      actions: [
        { label: 'В личный кабинет', variant: 'primary', href: 'cabinet.html' },
        { label: 'Закрыть', variant: 'outline' },
      ],
    });
  };

  const nextOrder = (record) => {
    const orders = read(localStorage, KEYS.orders, []);
    const id = orders.length + 1;
    orders.push({ id, ...record, date: formatDate(new Date()) });
    write(localStorage, KEYS.orders, orders);
    return `№ ${pad(id, 6)}`;
  };

  const optionList = (items, selected) =>
    items.map((item) => `<option${item === selected ? ' selected' : ''}>${esc(item)}</option>`).join('');

  const checkMarkup = (id, text) => `
    <div class="field">
      <label class="check">
        <input class="check__input" id="${id}" type="checkbox" aria-describedby="${id}-error">
        <span class="check__box" aria-hidden="true"></span>
        <span>${text}</span>
      </label>
      <p class="field__error" id="${id}-error" role="alert"></p>
    </div>`;

  const bonusFor = (amountRub) => {
    const base = amountRub * RATE;
    if (amountRub >= 2500) return Math.floor(base * 0.2);
    if (amountRub >= 1250) return Math.floor(base * 0.15);
    if (amountRub >= 500) return Math.floor(base * 0.1);
    return 0;
  };

  /** Окно «Пополнить счёт». opts: { amount, bonus, server, method, mode } */
  const openTopup = (opts = {}) => {
    const user = requireUser('Войдите в аккаунт, чтобы пополнить счёт.');
    if (!user) return null;
    if (!SERVERS.length) {
      toast('Список серверов пока не загружен. Повторите через пару секунд.', 'error');
      retryServers();
      return null;
    }

    const state = { mode: opts.mode || 'self', bonus: opts.bonus || 0 };
    const server = resolveServer(opts.server || user.server);
    const serverOptions = SERVERS.map(
      (name) => `<option value="${name}"${name === server ? ' selected' : ''}>${name} · ${fmt(balanceOf(user, name))} МС</option>`,
    ).join('');

    const dialog = openDialog({
      title: 'Пополнить счёт',
      wide: true,
      body: `
        <div class="seg" role="tablist" aria-label="Кому пополнить счёт">
          <button class="seg__btn" type="button" role="tab" data-mode="self">Себе</button>
          <button class="seg__btn" type="button" role="tab" data-mode="friend">Другу</button>
        </div>
        <form class="modal__body" id="topup-form" novalidate>
          <div class="field" id="t-recipient-wrap" hidden>
            <label class="field__label" for="t-recipient">Ник или ID получателя</label>
            <input class="field__input" id="t-recipient" type="text" placeholder="Nickname #000000" aria-describedby="t-recipient-error">
            <p class="field__error" id="t-recipient-error" role="alert"></p>
          </div>
          <div class="field">
            <label class="field__label" for="t-server">Сервер</label>
            <select class="field__input" id="t-server">${serverOptions}</select>
          </div>
          <div class="field">
            <label class="field__label" for="t-method">Способ оплаты</label>
            <select class="field__input" id="t-method">${optionList(METHODS, opts.method || METHODS[0])}</select>
          </div>
          <div class="field">
            <label class="field__label" for="t-amount">Сумма пополнения, ₽</label>
            <input class="field__input" id="t-amount" type="text" inputmode="numeric" placeholder="500" aria-describedby="t-amount-error t-hint">
            <p class="field__hint" id="t-hint"></p>
            <p class="field__error" id="t-amount-error" role="alert"></p>
          </div>
          <p class="rate">Курс валюты: <strong>1 ₽ = ${RATE} МС</strong></p>
          ${checkMarkup('t-offer', 'Продолжая, я соглашаюсь с условиями <a class="link" href="legal.html#terms" target="_blank" rel="noopener">оферты</a>')}
          ${checkMarkup('t-personal', 'Даю согласие на обработку персональных данных')}
          <button class="btn btn--primary btn--block" type="submit">Перейти к оплате</button>
        </form>`,
    });

    const root = dialog.el;
    const $ = (sel) => root.querySelector(sel);
    const amountInput = $('#t-amount');
    const hint = $('#t-hint');
    amountInput.value = opts.amount ? String(opts.amount) : '';

    const updateHint = () => {
      const n = Number(amountInput.value.replace(/\s/g, ''));
      if (!Number.isFinite(n) || n <= 0) {
        hint.textContent = '';
        return;
      }
      const total = n * RATE + state.bonus;
      hint.textContent = `Вы получите ${fmt(total)} МС${state.bonus ? ` (включая бонус ${fmt(state.bonus)})` : ''}`;
    };

    const setMode = (mode) => {
      state.mode = mode;
      root.querySelectorAll('[data-mode]').forEach((btn) => btn.setAttribute('aria-selected', String(btn.dataset.mode === mode)));
      $('#t-recipient-wrap').hidden = mode !== 'friend';
    };

    root.querySelectorAll('[data-mode]').forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
    amountInput.addEventListener('input', () => {
      state.bonus = 0; // бонус действует только для готовых пакетов
      updateHint();
      if (amountInput.classList.contains('is-invalid')) setError(amountInput, validate.amount(amountInput.value));
    });
    setMode(state.mode);
    updateHint();

    const form = $('#topup-form');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const recipient = $('#t-recipient');
      const checks = [$('#t-offer'), $('#t-personal')];
      let ok = setError(amountInput, validate.amount(amountInput.value));
      if (state.mode === 'friend') ok = setError(recipient, validate.recipient(recipient.value)) && ok;
      checks.forEach((box) => {
        ok = setError(box, box.checked ? '' : 'Необходимо согласие') && ok;
      });
      if (!ok) {
        const firstBad = form.querySelector('.is-invalid');
        if (firstBad) firstBad.focus();
        return;
      }

      const rub = Number(amountInput.value.replace(/\s/g, ''));
      const credited = rub * RATE + state.bonus;
      const serverName = $('#t-server').value;
      const method = $('#t-method').value;
      const button = form.querySelector('[type="submit"]');
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Обработка платежа…';

      setTimeout(() => {
        if (state.mode === 'self') {
          creditBalance(user, serverName, credited);
          refreshHeader();
        }
        const order = nextOrder({ rub, credited, method, server: serverName, mode: state.mode });
        dialog.close();
        showSuccess({
          title: 'Оплата прошла успешно',
          text:
            state.mode === 'self'
              ? `На сервер ${serverName} зачислено ${fmt(credited)} МС. Чек отправлен на вашу почту.`
              : `Получателю ${recipient.value.trim()} на сервер ${serverName} зачислено ${fmt(credited)} МС.`,
          rows: [
            ['Сумма', `${fmt(rub)} ₽`],
            ['Зачислено', `${fmt(credited)} МС`],
            ['Способ', method],
            ['Заказ', order],
          ],
        });
        document.dispatchEvent(new CustomEvent('mrp:balance'));
      }, 1100);
    });
    return dialog;
  };

  /** Окно оформления Premium-подписки. */
  const openPremium = (days, price, method) => {
    const user = requireUser('Войдите в аккаунт, чтобы оформить подписку.');
    if (!user) return null;

    const dialog = openDialog({
      title: 'Premium-подписка',
      body: `
        <dl class="summary">
          <div class="summary__row"><dt>Срок</dt><dd>${days} дней</dd></div>
          <div class="summary__row"><dt>К оплате</dt><dd>${fmt(price)} ₽</dd></div>
        </dl>
        <form class="modal__body" id="premium-form" novalidate>
          <div class="field">
            <label class="field__label" for="p-method">Способ оплаты</label>
            <select class="field__input" id="p-method">${optionList(METHODS, method || METHODS[0])}</select>
          </div>
          ${checkMarkup('p-offer', 'Продолжая, я соглашаюсь с условиями <a class="link" href="legal.html#terms" target="_blank" rel="noopener">оферты</a>')}
          <button class="btn btn--primary btn--block" type="submit">Оплатить ${fmt(price)} ₽</button>
        </form>`,
    });

    const form = dialog.el.querySelector('#premium-form');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const offer = dialog.el.querySelector('#p-offer');
      if (!setError(offer, offer.checked ? '' : 'Необходимо согласие')) return;

      const chosen = dialog.el.querySelector('#p-method').value;
      const button = form.querySelector('[type="submit"]');
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Обработка платежа…';

      setTimeout(() => {
        user.subDays = (user.subDays || 0) + days;
        saveUser(user);
        const order = nextOrder({ rub: price, premiumDays: days, method: chosen });
        dialog.close();
        showSuccess({
          title: 'Подписка оформлена',
          text: `Premium активна ещё ${fmt(user.subDays)} дн. Приятной игры!`,
          rows: [
            ['Сумма', `${fmt(price)} ₽`],
            ['Срок', `${days} дней`],
            ['Способ', chosen],
            ['Заказ', order],
          ],
        });
      }, 1100);
    });
    return dialog;
  };

  /* ===================== Запросы к API ===================== */
  // Адрес backend задаётся в js/config.js (пусто — тот же сайт, что и страница)
  const API_BASE = String((window.MRP_CONFIG && window.MRP_CONFIG.apiBase) || '').replace(/\/+$/, '');
  const API_TIMEOUT_MS = 30000; // бесплатный хостинг может «просыпаться» до полуминуты

  class ApiError extends Error {
    constructor(message, { status = 0, kind = 'http' } = {}) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.kind = kind; // http | network | timeout | format
    }
  }

  /** fetch + JSON + понятные ошибки. Бросает ApiError с текстом, который можно показать пользователю. */
  const api = async (path, { method = 'GET', body, headers = {}, timeout = API_TIMEOUT_MS } = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(API_BASE + path, {
        method,
        cache: 'no-store',
        signal: controller.signal,
        headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      let data = null;
      try {
        data = await response.json();
      } catch {
        /* пустой ответ или не JSON */
      }
      if (!response.ok) {
        throw new ApiError((data && data.error) || `Ошибка сервера (${response.status}). Попробуйте позже.`, {
          status: response.status,
        });
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error.name === 'AbortError') {
        throw new ApiError('Сервер не отвечает. Повторите попытку позже.', { kind: 'timeout' });
      }
      throw new ApiError('Нет соединения с сервером. Проверьте интернет и повторите попытку.', { kind: 'network' });
    } finally {
      clearTimeout(timer);
    }
  };

  /* ===================== Индикаторы состояния ===================== */
  const spinnerMarkup = (text = 'Загрузка…', hint = '') =>
    `<div class="loader" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span class="loader__text">${esc(text)}</span>
      ${hint ? `<span class="loader__hint">${esc(hint)}</span>` : ''}
    </div>`;

  const errorStateMarkup = (message) =>
    `<div class="state state--error" role="alert">
      <p class="state__text">${esc(message)}</p>
      <button class="btn btn--outline" type="button" data-retry>Повторить</button>
    </div>`;

  /** Пока выполняется fn, кнопка заблокирована и показывает спиннер. */
  const withLoading = async (button, fn) => {
    if (!button) return fn();
    const spinner = document.createElement('span');
    spinner.className = 'spinner spinner--inline';
    spinner.setAttribute('aria-hidden', 'true');
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.prepend(spinner);
    try {
      return await fn();
    } finally {
      spinner.remove();
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  };

  /** Показывает (или убирает, если text пустой) строку-предупреждение перед элементом anchor. */
  const setNotice = (anchor, text) => {
    const prev = anchor.previousElementSibling;
    let note = prev && prev.matches('[data-notice]') ? prev : null;
    if (!text) {
      if (note) note.remove();
      return;
    }
    if (!note) {
      note = document.createElement('p');
      note.className = 'notice notice--error';
      note.dataset.notice = '';
      note.setAttribute('role', 'status');
      anchor.before(note);
    }
    note.textContent = text;
  };

  /* ===================== Серверы: живые данные из API ===================== */
  const SERVERS_POLL_MS = 5000;
  const STATUS_CLASS = { online: 'status--online', almost_full: 'status--warn', full: 'status--full' };

  // Те же пороги, что и на backend (server.js)
  const statusOf = (online, max) => {
    const ratio = online / max;
    if (ratio >= 1) return { code: 'full', label: 'Заполнен' };
    if (ratio >= 0.9) return { code: 'almost_full', label: 'Почти полон' };
    return { code: 'online', label: 'Онлайн' };
  };

  let serverList = [];
  let serversLoaded = false; // хотя бы один успешный ответ
  let serversState = 'loading'; // loading | ready | stale (опрос не удался, данные старые) | error (данных нет)
  let serversError = null;
  let serversRequest = null;
  let serversTimer = null;
  const serverWatchers = new Set();

  const setServersState = (state, error = null) => {
    const prev = serversState;
    serversState = state;
    serversError = error;
    // Уведомления показываем только на страницах, где серверы есть на экране
    if (prev !== state && serverWatchers.size) {
      if (state === 'stale') toast('Нет связи с сервером. Показаны последние полученные данные.', 'error');
      if (state === 'error') toast(error ? error.message : 'Не удалось загрузить серверы.', 'error');
      if (state === 'ready' && (prev === 'stale' || prev === 'error')) toast('Связь с сервером восстановлена.', 'success');
    }
    serverWatchers.forEach((w) => w.onState && w.onState(state, error));
  };

  /** Один запрос к GET /api/servers; параллельные вызовы используют один и тот же запрос. */
  const refreshServers = () => {
    if (serversRequest) return serversRequest;
    serversRequest = api('/api/servers')
      .then((data) => {
        if (!Array.isArray(data && data.servers)) throw new ApiError('Сервер вернул неожиданный ответ.', { kind: 'format' });
        serverList = data.servers;
        serversLoaded = true;
        SERVERS.splice(0, SERVERS.length, ...serverList.map((s) => s.name));
        setServersState('ready');
        serverWatchers.forEach((w) => w.onData(serverList));
      })
      .catch((error) => setServersState(serversLoaded ? 'stale' : 'error', error))
      .finally(() => {
        serversRequest = null;
      });
    return serversRequest;
  };

  /** Кнопка «Повторить» после ошибки загрузки. */
  const retryServers = () => {
    if (serversState === 'error') setServersState('loading');
    return refreshServers();
  };

  /**
   * Подписка на список серверов.
   * onData(list) — при каждом успешном обновлении (раз в 5 секунд);
   * onState(state, error) — при смене состояния: loading, ready, stale, error.
   */
  const watchServers = (onData, onState) => {
    const watcher = { onData, onState };
    serverWatchers.add(watcher);
    if (serversState === 'error') serversState = 'loading'; // новая попытка с понятным индикатором
    if (onState) onState(serversState, serversError);
    if (serversLoaded) onData(serverList);
    if (!serversTimer) {
      serversTimer = setInterval(() => {
        if (!document.hidden) refreshServers();
      }, SERVERS_POLL_MS);
    }
    refreshServers();
    return () => serverWatchers.delete(watcher);
  };

  /** Готовый обработчик состояний для контейнера с карточками: индикатор загрузки, ошибка с повтором, «нет связи». */
  const serverStateHandler = (box, { item = false } = {}) => (state, error) => {
    const wrap = (html) => (item ? `<li class="servers__state">${html}</li>` : `<div class="servers__state">${html}</div>`);
    if (state === 'loading' && !box.dataset.ids) {
      box.innerHTML = wrap(spinnerMarkup('Загружаем серверы…', 'Сервер запускается, это может занять до минуты.'));
    } else if (state === 'error') {
      box.innerHTML = wrap(errorStateMarkup(error ? error.message : 'Не удалось загрузить серверы.'));
      delete box.dataset.ids;
    }
    setNotice(box, state === 'stale' ? 'Нет связи с сервером — данные могут быть неактуальными.' : '');
  };

  const resolveServer = (preferred) => {
    if (serverList.some((s) => s.name === preferred)) return preferred;
    return serverList.length ? serverList[0].name : preferred;
  };

  const serverPercent = (s) => Math.min(100, Math.round((s.online / (s.max || 1)) * 100));
  const serverStatus = (s) => s.status || statusOf(s.online, s.max);
  const serverOnlineText = (s) => `Онлайн ${fmt(s.online)} / ${fmt(s.max)}`;

  /** Карточка сервера. action: connect — «Подключиться» (главная), delete — «Удалить» (управление серверами). */
  const serverCardMarkup = (s, { action = 'connect' } = {}) => {
    const st = serverStatus(s);
    const button =
      action === 'delete'
        ? `<button class="btn btn--outline btn--block" type="button" data-delete aria-label="Удалить сервер ${esc(s.name)}">Удалить</button>`
        : '<button class="btn btn--outline btn--block" type="button" data-connect>Подключиться</button>';
    return `<li>
      <article class="server" data-id="${s.id}" data-server="${esc(s.name)}" data-online="${s.online}" data-max="${s.max}">
        <header class="server__head">
          <h3 class="server__name">${esc(s.name)}</h3>
          <p class="status ${STATUS_CLASS[st.code] || STATUS_CLASS.online}">${esc(st.label)}</p>
        </header>
        <p class="server__online">${serverOnlineText(s)}</p>
        <div class="progress" role="progressbar" aria-label="Заполненность сервера ${esc(s.name)}" aria-valuemin="0" aria-valuemax="${s.max}" aria-valuenow="${s.online}">
          <span class="progress__bar" style="width: ${serverPercent(s)}%"></span>
        </div>
        ${button}
      </article>
    </li>`;
  };

  /** Карточка-выбор сервера (личный кабинет, донат). note — необязательная строка внизу. */
  const serverPickMarkup = (s, { selected = false, note = '' } = {}) => {
    const st = serverStatus(s);
    return `<button class="server server--pick" type="button" data-id="${s.id}" data-server="${esc(s.name)}" data-online="${s.online}" data-max="${s.max}" aria-pressed="${selected}">
      <span class="server__head">
        <span class="server__name">${esc(s.name)}</span>
        <span class="status ${STATUS_CLASS[st.code] || STATUS_CLASS.online}">${esc(st.label)}</span>
      </span>
      <span class="server__online">${serverOnlineText(s)}</span>
      <span class="progress" aria-hidden="true" data-max="${s.max}"><span class="progress__bar" style="width: ${serverPercent(s)}%"></span></span>
      ${note ? `<span class="server__note">${esc(note)}</span>` : ''}
    </button>`;
  };

  /** Обновляет уже нарисованную карточку: название, онлайн, статус, полоса заполненности. */
  const updateServerEl = (el, s) => {
    if (!el) return;
    const st = serverStatus(s);
    const changed = Number(el.dataset.online) !== s.online;
    el.dataset.server = s.name;
    el.dataset.online = s.online;
    el.dataset.max = s.max;

    const name = el.querySelector('.server__name');
    if (name) name.textContent = s.name;

    const status = el.querySelector('.status');
    if (status) {
      status.textContent = st.label;
      status.className = `status ${STATUS_CLASS[st.code] || STATUS_CLASS.online}`;
    }

    const online = el.querySelector('.server__online');
    if (online) {
      online.textContent = serverOnlineText(s);
      if (changed) {
        online.classList.remove('is-updated');
        void online.offsetWidth; // перезапуск анимации подсветки
        online.classList.add('is-updated');
      }
    }

    const progress = el.querySelector('.progress');
    if (progress) {
      progress.setAttribute('aria-valuenow', s.online);
      progress.setAttribute('aria-valuemax', s.max);
      progress.setAttribute('aria-label', `Заполненность сервера ${s.name}`);
      const bar = progress.querySelector('.progress__bar');
      if (bar) bar.style.width = `${serverPercent(s)}%`;
    }
  };

  /**
   * Синхронизирует контейнер со списком серверов: если набор серверов изменился (создан или удалён) —
   * перерисовывает карточки, иначе только обновляет цифры. Возвращает true, если была перерисовка.
   */
  const syncServers = (container, list, makeItem) => {
    const key = list.map((s) => s.id).join(',');
    if (container.dataset.ids !== key) {
      container.innerHTML = list.map(makeItem).join('');
      container.dataset.ids = key;
      return true;
    }
    list.forEach((s) => updateServerEl(container.querySelector(`[data-id="${s.id}"]`), s));
    return false;
  };

  /* ===================== Шапка ===================== */
  function refreshHeader() {
    const user = currentUser();
    document.querySelectorAll('[data-auth="guest"]').forEach((el) => {
      el.hidden = Boolean(user);
    });
    document.querySelectorAll('[data-auth="user"]').forEach((el) => {
      el.hidden = !user;
    });
    if (!user) return;
    document.querySelectorAll('[data-balance]').forEach((el) => {
      el.textContent = fmt(balanceOf(user));
    });
    document.querySelectorAll('[data-username]').forEach((el) => {
      el.textContent = user.name;
    });
  }

  function initBurger() {
    const burger = document.getElementById('burger');
    const closeBtn = document.getElementById('menu-close');
    const nav = document.getElementById('nav');
    if (!burger || !closeBtn || !nav) return;

    const isMobile = () => window.innerWidth <= MOBILE_BREAKPOINT;
    const setOpen = (open, restoreFocus = true) => {
      nav.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('is-locked', open);
      if (open) closeBtn.focus();
      else if (restoreFocus && isMobile()) burger.focus();
    };

    burger.addEventListener('click', () => setOpen(true));
    closeBtn.addEventListener('click', () => setOpen(false));
    nav.addEventListener('click', (event) => {
      if (nav.classList.contains('is-open') && event.target.closest('a, button:not(#menu-close)')) setOpen(false, false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open') && !dialogs.length) setOpen(false);
    });
    window.addEventListener('resize', () => {
      if (!isMobile() && nav.classList.contains('is-open')) setOpen(false, false);
    });
  }

  function initHeader() {
    refreshHeader();
    initBurger();

    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-logout], [data-open-topup], [data-open-launcher], [data-start-play]');
      if (!trigger) return;
      if (trigger.matches('[data-logout]')) {
        logout();
      } else if (trigger.matches('[data-open-topup]')) {
        openTopup();
      } else if (trigger.matches('[data-open-launcher]')) {
        openLauncher();
      } else if (trigger.matches('[data-start-play]')) {
        location.href = currentUser() ? 'cabinet.html' : 'register.html';
      }
    });

    // Сохраняем параметр next при переходах между входом и регистрацией
    const next = nextParam();
    if (next) {
      document.querySelectorAll('[data-keep-next]').forEach((link) => {
        link.href = `${link.getAttribute('href').split('?')[0]}?next=${encodeURIComponent(next)}`;
      });
    }

    const message = read(sessionStorage, KEYS.flash, null);
    if (message) {
      remove(sessionStorage, KEYS.flash);
      toast(message, 'success');
    }
  }

  document.addEventListener('DOMContentLoaded', initHeader);
  document.addEventListener('DOMContentLoaded', refreshServers);
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-retry]')) retryServers();
  });

  return {
    KEYS, SERVERS, METHODS, RATE,
    read, write, remove, esc, fmt, usd, pad, formatDate, parseDate, addDays, nextParam, safeNext,
    getUsers, findUser, saveUser, currentUser, startSession, logout, flash, balanceOf, creditBalance,
    validate, setError, clearErrors, toast, openDialog, needAuth, requireUser,
    launchGame, openLauncher, showSuccess, openTopup, openPremium, bonusFor, refreshHeader,
    checkMarkup, optionList, progressMarkup,
    servers: () => serverList, watchServers, refreshServers, retryServers, resolveServer,
    serverCardMarkup, serverPickMarkup, updateServerEl, syncServers, serverStateHandler,
    api, ApiError, spinnerMarkup, errorStateMarkup, withLoading, setNotice,
  };
})();
