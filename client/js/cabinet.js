'use strict';

/* Личный кабинет: разделы, персонажи, настройки */

/* ===================== Данные (демо) ===================== */
const CHARS = [
  { id: '000001', name: 'Player Name', level: 61, cash: 10105256, bank: 8614937, age: 24, nat: 'JPN', city: 'Los Angeles' },
  { id: '000002', name: 'Alt Character', level: 11, cash: 25400, bank: 120000, age: 21, nat: 'USA', city: 'Boston' },
  { id: '000003', name: 'Second Alt', level: 11, cash: 5200, bank: 18000, age: 30, nat: 'CAN', city: 'Detroit' },
];

const ITEMS = {
  ammo: { name: 'Патроны 9 мм', cat: 'Боеприпасы' },
  'ammo-heavy': { name: 'Патроны 12 калибра', cat: 'Боеприпасы' },
  pistol: { name: 'Пистолет', cat: 'Оружие' },
  knife: { name: 'Нож', cat: 'Оружие' },
  medkit: { name: 'Аптечка', cat: 'Расходники' },
  jacket: { name: 'Куртка', cat: 'Одежда' },
  cash: { name: 'Пачка наличных', cat: 'Расходники' },
  gold: { name: 'Золотой слиток', cat: 'Расходники' },
};

const INVENTORY = { 0: ['ammo', 8], 2: ['ammo-heavy', 14], 5: ['pistol', 1], 6: ['knife', 1], 10: ['medkit', 7], 13: ['gold', 2] };
const BACKPACK = { 2: ['ammo', 6], 30: ['jacket', 1], 31: ['cash', 1200], 39: ['gold', 100] };
const INV_FILTERS = ['Всё', 'Оружие', 'Боеприпасы', 'Расходники', 'Одежда'];

const PLAYTIME = { День: '5 ч 17 мин', Месяц: '42 ч 08 мин', Всё: '612 ч 30 мин' };
const ACTIVITY = [35, 58, 25, 80, 45, 92, 70];
const ACTIVITY_TEXT = ['2 ч', '3 ч 20 мин', '1 ч 30 мин', '4 ч 40 мин', '2 ч 40 мин', '5 ч 20 мин', '4 ч'];
const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const VEHICLES = [
  { name: 'Sport Bike RL-9', plate: '9', km: '10 367 км', fuel: 'Premium', fuelCls: 'pink', img: 'vehicle-bike', engine: '4 ур.', brakes: '3 ур.', gearbox: '3 ур.', susp: '1 ур.', speed: '319 км/ч', trunk: [['medkit', 1], ['ammo', 30]] },
  { name: 'Kart Classic', plate: '7H', km: '78 км', fuel: 'Premium', fuelCls: 'pink', img: 'vehicle-kart', engine: '4 ур.', brakes: '3 ур.', gearbox: '3 ур.', susp: '1 ур.', speed: 'не указано', trunk: [] },
  { name: 'Helicopter D-429', plate: '1V', km: '750 км', fuel: 'Diesel', fuelCls: 'green', img: 'vehicle-helicopter', engine: '0 ур.', brakes: 'Нет', gearbox: 'Нет', susp: 'Нет', speed: 'не указано', trunk: [['medkit', 3], ['cash', 400]] },
  { name: 'Sedan S-500', plate: '5K', km: '2 140 км', fuel: 'Regular', fuelCls: 'orange', img: 'vehicle-sedan', engine: '2 ур.', brakes: '1 ур.', gearbox: '2 ур.', susp: '0 ур.', speed: '240 км/ч', trunk: [['jacket', 1], ['ammo-heavy', 12], ['medkit', 2]] },
];

const PROPERTIES = [
  { name: 'Дом #1555', price: 24000000, img: 'property-house', cap: 'Вместимость: 30 мест', until: '26.10.2026' },
  { name: 'Склад #38', price: 13600000, img: 'property-warehouse', cap: 'Вместимость: 16 000 кг', until: '30.10.2026' },
  { name: 'Офис #157', price: 2100000, img: 'property-office', cap: 'Вместимость: 12 мест', until: '02.11.2026', wide: true },
];

const SKILLS = [
  ['Выносливость', 'Увеличение длительности бега без отдышки.', 100],
  ['Дыхание', 'Увеличение длительности нахождения под водой без получения урона.', 5],
  ['Сила', 'Повышая силу на 10%, вы сможете носить на 0.5 кг больше.', 100],
  ['Скрытность', 'Время нахождения персонажа в розыске уменьшается.', 100],
  ['Полёт', 'Улучшение управляемости воздушным транспортом.', 100],
  ['Вождение', 'Улучшение управляемости наземным транспортом.', 100],
  ['Стрельба', 'Уменьшение разброса пуль при стрельбе из оружия.', 100],
];

const LICENSES = [
  ['Drive D', 'Легковое авто', true, ''],
  ['Drive M', 'Мотоциклы', false, 'Запишитесь в автошколе на экзамен категории M: теория и практическое вождение. Стоимость — $5 000.'],
  ['Fishing', 'Рыбалка', true, ''],
  ['CDL B', 'Грузовики / пикапы', true, ''],
  ['CDL A', 'Тягачи', true, ''],
  ['CDWL', 'Оружие', true, ''],
  ['Lawyer', 'Лицензия адвоката', false, 'Нужен 40 уровень и стаж работы в юридической фирме. Сдайте экзамен в здании суда.'],
  ['Hunting', 'Охота', true, ''],
];

const AWARDS = [
  { id: 'steps', title: 'Первые шаги', text: 'Достигните 10 уровня', percent: 100, state: 'claimed' },
  { id: 'veteran', title: 'Ветеран', text: 'Проведите в игре 100 часов', percent: 100, state: 'ready' },
  { id: 'magnate', title: 'Магнат', text: 'Накопите $10 000 000', percent: 100, state: 'ready' },
  { id: 'auto', title: 'Автолюбитель', text: 'Купите 5 единиц транспорта', percent: 60, state: 'locked' },
  { id: 'family', title: 'Семьянин', text: 'Вступите в семью', percent: 100, state: 'claimed' },
  { id: 'legend', title: 'Легенда', text: 'Достигните 100 уровня', percent: 61, state: 'locked' },
];

const MEMBERS = [
  ['Boss Name', 'Лидер'], ['Right Hand', 'Заместитель'], ['Trusted One', 'Старший'], ['Player Name', 'Участник'], ['New Member', 'Новичок'],
];
const RANKS = [
  ['Лидер', 'Полный доступ, управление казной и составом'],
  ['Заместитель', 'Приглашение игроков, управление рангами'],
  ['Старший', 'Доступ к хранилищу семьи'],
  ['Участник', 'Базовый доступ'],
  ['Новичок', 'Ограниченный доступ'],
];
const FAMILY_TABS = ['Обзор', 'Участники', 'Ранги', 'Действия', 'Финансы'];

/* ===================== Состояние ===================== */
let user;
const state = {
  charIndex: 0,
  tab: 'main',
  invFilter: 'Всё',
  familyTab: 'Обзор',
  family: { balance: 8629253, income: 412300, spent: 187500 },
  claimed: AWARDS.filter((a) => a.state === 'claimed').map((a) => a.id),
  inventory: { inv: { ...INVENTORY }, bag: { ...BACKPACK } },
  until: PROPERTIES.map((p) => p.until),
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const char = () => CHARS[state.charIndex];

function applyGame() {
  const g=user.game;
  CHARS.forEach((c,i)=>{c.cash=g.cash[i];});
  state.family.balance=g.familyBalance;
  state.claimed=[...g.claimed]; state.until=[...g.until]; state.inventory=structuredClone(g.inventory);
}
async function game(data) { await MRP.gameAction(data); applyGame(); }
document.addEventListener('mrp:balance',()=>{if(user)bindChar();});

/* ===================== Старт ===================== */
document.addEventListener('DOMContentLoaded', async () => {
  await MRP.ready; user = MRP.currentUser();
  if (!user && MRP.authError()) { MRP.openDialog({title:'Нет связи с аккаунтом',body:'<p>Не удалось загрузить личный кабинет из базы данных.</p>',actions:[{label:'Повторить',onClick:()=>location.reload()}]}); return; }
  if (!user) {
    location.replace('login.html?next=cabinet.html');
    return;
  }

  applyGame();
  initServerSelect();
  renderChars();
  bindChar();
  initTabs();
  renderInventory();
  initInventoryFilters();
  renderStats();
  renderVehicles();
  renderProperties();
  renderSkills();
  renderLicenses();
  renderAwards();
  renderFamily();
  initSettings();

  $('#play-btn').addEventListener('click', () => {
    if (!MRP.servers().length) {
      MRP.toast('Список серверов не загружен. Проверьте соединение и повторите.', 'error');
      return;
    }
    if (!MRP.servers().some((s) => s.name === user.server)) {
      MRP.toast('Сервер недоступен. Выберите другой.', 'error');
      return;
    }
    MRP.launchGame(user.server, char().name);
  });
  $('#aside-toggle').addEventListener('click', toggleAside);
});

/* ===================== Правая панель ===================== */
function initServerSelect() {
  const box = $('#server-picker');

  const markSelected = () => {
    $$('.server--pick', box).forEach((card) => card.setAttribute('aria-pressed', String(card.dataset.server === user.server)));
  };

  // Карточки строятся по списку из API и обновляются раз в 5 секунд
  const render = (list) => {
    if (!list.length) {
      box.innerHTML = '<p class="aside__label">Серверов пока нет.</p>';
      delete box.dataset.ids;
      return;
    }
    // При удалении выбранного сервера пользователь выбирает новый вручную.
    // Не записываем данные в БД автоматически при каждом опросе списка.
    const rebuilt = MRP.syncServers(box, list, (s) => MRP.serverPickMarkup(s, { selected: s.name === user.server }));
    markSelected();
    if (rebuilt) {
      const selected = $('.server--pick[aria-pressed="true"]', box);
      if (selected) box.scrollTop = Math.max(0, selected.offsetTop - (box.clientHeight - selected.offsetHeight) / 2);
    }
  };

  box.addEventListener('click', async (event) => {
    const card = event.target.closest('.server--pick');
    if (!card || card.dataset.server === user.server) return;
    try { await MRP.updateUser({server:card.dataset.server}); markSelected(); MRP.toast(`Выбран сервер ${user.server}`); } catch(error){MRP.toast(error.message,'error');}
  });

  MRP.watchServers(render, MRP.serverStateHandler(box));
}

function toggleAside() {
  const aside = $('#aside');
  const expanded = aside.classList.toggle('is-expanded');
  const toggle = $('#aside-toggle');
  toggle.setAttribute('aria-expanded', String(expanded));
  toggle.textContent = expanded ? 'Свернуть' : 'Сменить персонажа';
}

function renderChars() {
  const box = $('#chars');
  box.innerHTML = CHARS.map((c, i) => {
    const money = i === state.charIndex
      ? `<span class="char__money"><span>Наличные <b>${MRP.usd(c.cash)}</b></span></span>
         <span class="char__money"><span>Банк <b>${MRP.usd(c.bank)}</b></span></span>`
      : '';
    return `<button class="char" type="button" aria-pressed="${i === state.charIndex}" data-char="${i}">
      <span class="char__level">${c.level} уровень</span>
      <span class="char__name">${MRP.esc(c.name)}<span class="char__id">#${c.id}</span></span>${money}
    </button>`;
  }).join('');
  box.onclick = (event) => {
    const btn = event.target.closest('[data-char]');
    if (!btn) return;
    state.charIndex = Number(btn.dataset.char);
    renderChars();
    bindChar();
    if ($('#aside').classList.contains('is-expanded')) toggleAside();
  };
}

const short = (n) => `$${(n / 1e6).toFixed(1)}M`;

function bindChar() {
  const c = char();
  const subDays = state.charIndex === 0 ? user.subDays || 0 : 0;
  const bind = {
    name: c.name,
    id: `#${c.id}`,
    level: c.level,
    money: MRP.usd(c.cash + c.bank),
    'money-note': `Наличные ${short(c.cash)} · Банк ${short(c.bank)}`,
    age: `${c.age} ${c.age % 10 === 1 && c.age !== 11 ? 'год' : [2, 3, 4].includes(c.age % 10) && ![12, 13, 14].includes(c.age) ? 'года' : 'лет'}`,
    'age-note': `Национальность: ${c.nat}`,
    sub: subDays ? `${MRP.fmt(subDays)} дней` : 'Нет',
    'sub-note': subDays ? `Срок окончания: ${MRP.addDays(MRP.formatDate(new Date()), subDays)}` : 'Подписка не оформлена',
  };
  Object.entries(bind).forEach(([key, value]) => {
    $$(`[data-bind="${key}"]`).forEach((el) => {
      el.textContent = value;
    });
  });
}

/* ===================== Разделы ===================== */
function initTabs() {
  const tabs = $$('[data-tab]');
  const show = (key, focus = false) => {
    state.tab = key;
    tabs.forEach((tab) => {
      const active = tab.dataset.tab === key;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      const panel = document.getElementById(`panel-${tab.dataset.tab}`);
      if (panel) panel.hidden = !active;
      if (active && focus) tab.focus();
    });
    if (key === 'stats') animateChart();
    history.replaceState(null, '', `#${key}`);
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => show(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!dir) return;
      event.preventDefault();
      show(tabs[(i + dir + tabs.length) % tabs.length].dataset.tab, true);
    });
  });

  const initial = location.hash.slice(1);
  show(tabs.some((t) => t.dataset.tab === initial) ? initial : 'main');
}

/* ----- Инвентарь ----- */
function slotMarkup(data, index, bagKey) {
  const entry = data[index];
  if (!entry) return '<div class="slot" aria-hidden="true"></div>';
  const [key, qty] = entry;
  const item = ITEMS[key];
  const dim = state.invFilter !== 'Всё' && item.cat !== state.invFilter ? ' is-dim' : '';
  return `<button class="slot${dim}" type="button" data-bag="${bagKey}" data-index="${index}" aria-label="${item.name}, ${qty} шт.">
    <img class="slot__img" src="images/items/${key}.svg" alt="" width="40" height="40">
    <span class="slot__qty">x${MRP.fmt(qty)}</span>
  </button>`;
}

function renderInventory() {
  const draw = (id, data, key) => {
    $(id).innerHTML = Array.from({ length: 40 }, (_, i) => slotMarkup(data, i, key)).join('');
  };
  draw('#slots-inv', state.inventory.inv, 'inv');
  draw('#slots-bag', state.inventory.bag, 'bag');
}

function initInventoryFilters() {
  const filters = $('#inv-filters');
  filters.innerHTML = INV_FILTERS.map((f) => `<button class="chip" type="button" aria-pressed="${f === state.invFilter}" data-filter="${f}">${f}</button>`).join('');
  filters.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-filter]');
    if (!btn) return;
    state.invFilter = btn.dataset.filter;
    $$('.chip', filters).forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
    renderInventory();
  });

  $('#panel-inventory').addEventListener('click', (event) => {
    const slot = event.target.closest('[data-bag]');
    if (!slot) return;
    const store = state.inventory[slot.dataset.bag];
    const index = slot.dataset.index;
    const [key, qty] = store[index];
    const item = ITEMS[key];
    MRP.openDialog({
      title: item.name,
      body: `<dl class="summary">
        <div class="summary__row"><dt>Категория</dt><dd>${item.cat}</dd></div>
        <div class="summary__row"><dt>Количество</dt><dd>${MRP.fmt(qty)} шт.</dd></div>
      </dl>`,
      actions: [
        {
          label: 'Использовать',
          variant: 'primary',
          onClick: async () => {
            await game({action:'use',bag:slot.dataset.bag,index:Number(index)});
            renderInventory();
            MRP.toast(`Использовано: ${item.name}`, 'success');
          },
        },
        { label: 'Закрыть', variant: 'outline' },
      ],
    });
  });
}

/* ----- Статистика ----- */
function renderStats() {
  const chips = $('#playtime-chips');
  chips.innerHTML = Object.keys(PLAYTIME).map((k, i) => `<button class="chip" type="button" aria-pressed="${i === 0}" data-period="${k}">${k}</button>`).join('');
  chips.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-period]');
    if (!btn) return;
    $$('.chip', chips).forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
    $('#playtime').textContent = PLAYTIME[btn.dataset.period];
  });

  $('#chart-bars').innerHTML = ACTIVITY.map((_, i) => `<span class="chart__bar" title="${DAYS[i]}: ${ACTIVITY_TEXT[i]}"></span>`).join('');
}

function animateChart() {
  const bars = $$('.chart__bar');
  bars.forEach((bar) => bar.style.setProperty('--h', '4%'));
  requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach((bar, i) => bar.style.setProperty('--h', `${ACTIVITY[i]}%`))));
}

/* ----- Транспорт ----- */
function renderVehicles() {
  const box = $('#vehicles');
  box.innerHTML = VEHICLES.map((v, i) => `<article class="media-card">
    <div class="media-card__top"><span class="pill">Пробег ${v.km}</span><span class="pill pill--${v.fuelCls}">${v.fuel}</span></div>
    <img class="media-card__img media-card__img--cutout" src="images/${v.img}.png" alt="${v.name}" width="780" height="440" loading="lazy">
    <div><h3 class="media-card__title">${v.name}</h3><p class="media-card__meta">Рег. номер: ${v.plate}</p></div>
    <div class="specs">
      <p class="spec">Двигатель <strong>${v.engine}</strong></p><p class="spec">Тормоза <strong>${v.brakes}</strong></p>
      <p class="spec">КПП <strong>${v.gearbox}</strong></p><p class="spec">Подвеска <strong>${v.susp}</strong></p>
      <p class="spec spec--full">Макс. скорость <strong>${v.speed}</strong></p>
    </div>
    <button class="btn btn--outline" type="button" data-trunk="${i}">Открыть багажник</button>
  </article>`).join('');

  box.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-trunk]');
    if (!btn) return;
    const v = VEHICLES[Number(btn.dataset.trunk)];
    const rows = v.trunk.length
      ? v.trunk.map(([key, qty]) => `<li class="list__row"><span>${ITEMS[key].name}</span><strong>x${MRP.fmt(qty)}</strong></li>`).join('')
      : '<li class="list__row"><span>Багажник пуст</span></li>';
    MRP.openDialog({
      title: `Багажник — ${v.name}`,
      body: `<ul class="list">${rows}</ul>`,
      actions: [{ label: 'Закрыть', variant: 'primary' }],
    });
  });
}

/* ----- Имущество ----- */
function renderProperties() {
  const box = $('#properties');
  box.innerHTML = PROPERTIES.map((p, i) => `<article class="media-card${p.wide ? ' media-card--wide' : ''}" data-prop="${i}">
    <div class="media-card__top"><span class="pill">Организация</span><span class="price-tag">${MRP.usd(p.price)}</span></div>
    <img class="media-card__img media-card__img--photo" src="images/${p.img}.jpg" alt="${p.name}" width="1024" height="576" loading="lazy">
    <div><h3 class="media-card__title">${p.name}</h3>
    <p class="media-card__meta">${p.cap}<br>Аренда до <span data-until>${state.until[i]}</span></p></div>
    <div class="media-card__actions">
      <button class="btn btn--outline" type="button" data-manage="${i}">Управлять</button>
      <button class="btn btn--primary" type="button" data-extend="${i}">Продлить</button>
    </div>
  </article>`).join('');

  box.addEventListener('click', (event) => {
    const manage = event.target.closest('[data-manage]');
    const extend = event.target.closest('[data-extend]');
    if (manage) manageProperty(Number(manage.dataset.manage));
    if (extend) extendProperty(Number(extend.dataset.extend));
  });
}

function manageProperty(i) {
  const p = PROPERTIES[i];
  const dialog = MRP.openDialog({
    title: p.name,
    body: `<ul class="list">
      ${['Сменить замок', 'Пригласить жильца', 'Улучшить хранилище'].map((a) => `<li class="list__row"><span>${a}</span><button class="btn btn--outline btn--small" type="button" data-act="${a}">Выбрать</button></li>`).join('')}
    </ul>`,
    actions: [{ label: 'Закрыть', variant: 'primary' }],
  });
  dialog.el.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-act]');
    if (btn) try { await MRP.withLoading(btn,()=>game({action:'property',property:i,request:btn.dataset.act})); MRP.toast(`${btn.dataset.act}: заявка сохранена (демо)`, 'success'); } catch(error){MRP.toast(error.message,'error');}
  });
}

function extendProperty(i) {
  const p = PROPERTIES[i];
  const perDay = Math.round(p.price / 1000);
  const dialog = MRP.openDialog({
    title: `Продлить аренду — ${p.name}`,
    body: `<form class="modal__body" id="extend-form" novalidate>
      <div class="field">
        <label class="field__label" for="x-days">Срок продления</label>
        <select class="field__input" id="x-days">
          ${[7, 14, 30].map((d) => `<option value="${d}">${d} дней — ${MRP.usd(perDay * d)}</option>`).join('')}
        </select>
        <p class="field__error" id="x-days-error" role="alert"></p>
      </div>
      <p class="rate">Наличные: <strong>${MRP.usd(char().cash)}</strong></p>
      <button class="btn btn--primary btn--block" type="submit">Продлить</button>
    </form>`,
  });
  $('#extend-form', dialog.el).addEventListener('submit', async (event) => {
    event.preventDefault();
    const select = $('#x-days', dialog.el);
    const days = Number(select.value);
    const cost = perDay * days;
    if (!MRP.setError(select, char().cash >= cost ? '' : 'Недостаточно наличных средств')) return;
    try { await MRP.withLoading(event.target.querySelector('[type=submit]'),()=>game({action:'extend',property:i,days,charIndex:state.charIndex})); } catch(error){MRP.toast(error.message,'error');return;}
    $(`[data-prop="${i}"] [data-until]`).textContent = state.until[i];
    renderChars();
    bindChar();
    dialog.close();
    MRP.toast(`Аренда продлена до ${state.until[i]}`, 'success');
  });
}

/* ----- Навыки ----- */
function renderSkills() {
  const box = $('#skills');
  box.innerHTML = SKILLS.map(([title, text, value]) => `<article class="skill">
    <h3 class="skill__title">${title}</h3>
    <p class="skill__text">${text}</p>
    <div class="progress" role="progressbar" aria-label="${title}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"><span class="progress__bar"></span></div>
    <p class="skill__value"><strong>${value}</strong> / 100</p>
  </article>`).join('');
  $$('.progress', box).forEach((p) => {
    p.firstElementChild.style.width = `${p.getAttribute('aria-valuenow')}%`;
  });
}

/* ----- Лицензии ----- */
function renderLicenses() {
  const box = $('#licenses');
  box.innerHTML = LICENSES.map(([code, title, active], i) => `<article class="license${active ? ' is-active' : ''}">
    <p class="license__code">${code}</p>
    <h3 class="license__title">${title}</h3>
    <div class="license__foot">
      <span class="pill ${active ? 'pill--green' : 'pill--grey'}">${active ? 'Активна' : 'Отсутствует'}</span>
      ${active ? '' : `<button class="link" type="button" data-howto="${i}">Как получить</button>`}
    </div>
  </article>`).join('');
  $('#licenses-meta').innerHTML = `<strong>${LICENSES.filter((l) => l[2]).length}</strong> / ${LICENSES.length}`;

  box.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-howto]');
    if (!btn) return;
    const [, title, , how] = LICENSES[Number(btn.dataset.howto)];
    MRP.openDialog({
      title: `Как получить: ${title}`,
      body: `<p class="modal__text">${MRP.esc(how)}</p>`,
      actions: [{ label: 'Понятно', variant: 'primary' }],
    });
  });
}

/* ----- Награды ----- */
function awardState(a) {
  if (state.claimed.includes(a.id)) return 'claimed';
  return a.state === 'ready' ? 'ready' : 'locked';
}

function renderAwards() {
  const box = $('#awards');
  box.innerHTML = AWARDS.map((a) => {
    const st = awardState(a);
    const pill = { claimed: ['pill--green', 'Получено'], ready: ['', 'Доступно'], locked: ['pill--grey', 'В процессе'] }[st];
    const button = st === 'claimed' ? '' : `<button class="btn btn--primary" type="button" data-claim="${a.id}"${st === 'locked' ? ' disabled' : ''}>Забрать</button>`;
    return `<article class="award${st === 'ready' ? ' is-ready' : ''}${st === 'locked' ? ' is-locked' : ''}">
      <div class="award__top"><img class="award__icon" src="images/award-${a.id}.svg" alt="" width="40" height="40"><span class="pill ${pill[0]}">${pill[1]}</span></div>
      <h3 class="award__title">${a.title}</h3>
      <p class="award__text">${a.text}</p>
      <div class="progress" role="progressbar" aria-label="Прогресс награды ${a.title}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${a.percent}"><span class="progress__bar"></span></div>
      ${button}
    </article>`;
  }).join('');
  $$('.progress', box).forEach((p) => {
    p.firstElementChild.style.width = `${p.getAttribute('aria-valuenow')}%`;
  });
  $('#awards-meta').textContent = `Получено ${state.claimed.length} из ${AWARDS.length}`;

  box.onclick = async (event) => {
    const btn = event.target.closest('[data-claim]');
    if (!btn) return;
    const award = AWARDS.find((a) => a.id === btn.dataset.claim);
    try { await MRP.withLoading(btn,()=>game({action:'claim',award:award.id})); } catch(error){MRP.toast(error.message,'error');return;}
    renderAwards();
    MRP.toast(`Награда «${award.title}» получена`, 'success');
  };
}

/* ----- Семья ----- */
const familyCard = (label, value, note = '') =>
  `<article class="stat-card"><h3 class="stat-card__label">${label}</h3><p class="stat-card__value">${value}</p>${note ? `<p class="stat-card__note">${note}</p>` : ''}</article>`;

function renderFamily() {
  const tabs = $('#family-tabs');
  tabs.innerHTML = FAMILY_TABS.map((t) => `<button class="chip" type="button" role="tab" aria-selected="${t === state.familyTab}" data-ftab="${t}">${t}</button>`).join('');
  tabs.onclick = (event) => {
    const btn = event.target.closest('[data-ftab]');
    if (!btn) return;
    state.familyTab = btn.dataset.ftab;
    renderFamily();
  };

  const f = state.family;
  const views = {
    Обзор: () => `
      <section class="panel"><h3 class="panel__title">Общее</h3><div class="cards">
        ${familyCard('Баланс семьи', MRP.usd(f.balance))}${familyCard('Репутация', '75 848', 'Тип: отрицательная')}${familyCard('Опыт', '224 455')}
        ${familyCard('Дата создания', 'больше 3 лет назад', 'Дата создания: 28.04.2023')}
      </div></section>
      <section class="panel"><h3 class="panel__title">Моя роль</h3><div class="cards">
        ${familyCard('Мой ранг', 'Участник')}${familyCard('В семье', '62 дня')}${familyCard('Предупреждения', '0')}
      </div></section>`,
    Участники: () => `<ul class="list">${MEMBERS.map(([n, r]) => `<li class="list__row"><span>${n}</span><span class="pill">${r}</span></li>`).join('')}</ul>
      <p class="panel__meta">Показано 5 из 177 участников</p>`,
    Ранги: () => `<ul class="list">${RANKS.map(([n, d]) => `<li class="list__row"><span>${n}<small>${d}</small></span></li>`).join('')}</ul>`,
    Действия: () => `<div class="cards cards--2">
      <button class="btn btn--outline" type="button" data-faction="invite">Пригласить игрока</button>
      <button class="btn btn--outline" type="button" data-faction="deposit">Пополнить казну</button>
      <button class="btn btn--outline" type="button" data-faction="leave">Покинуть семью</button></div>`,
    Финансы: () => `<div class="cards">
      ${familyCard('Казна', MRP.usd(f.balance))}${familyCard('Доход за неделю', MRP.usd(f.income))}${familyCard('Расход за неделю', MRP.usd(f.spent))}</div>
      <p class="panel"><button class="btn btn--primary" type="button" data-faction="deposit">Пополнить казну</button></p>`,
  };

  const body = $('#family-body');
  body.innerHTML = views[state.familyTab]();
  body.onclick = (event) => {
    const btn = event.target.closest('[data-faction]');
    if (btn) familyAction(btn.dataset.faction);
  };
}

function promptDialog({ title, label, placeholder, validator, submit, onSubmit, note = '' }) {
  const dialog = MRP.openDialog({
    title,
    body: `<form class="modal__body" id="prompt-form" novalidate>
      <div class="field">
        <label class="field__label" for="prompt-input">${label}</label>
        <input class="field__input" id="prompt-input" type="text" placeholder="${placeholder}" aria-describedby="prompt-input-error">
        <p class="field__error" id="prompt-input-error" role="alert"></p>
      </div>
      ${note ? `<p class="rate">${note}</p>` : ''}
      <button class="btn btn--primary btn--block" type="submit">${submit}</button>
    </form>`,
  });
  const input = $('#prompt-input', dialog.el);
  input.addEventListener('input', () => input.classList.contains('is-invalid') && MRP.setError(input, validator(input.value)));
  $('#prompt-form', dialog.el).addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!MRP.setError(input, validator(input.value))) {
      input.focus();
      return;
    }
    try { await MRP.withLoading(event.target.querySelector('[type=submit]'),()=>onSubmit(input.value.trim())); dialog.close(); } catch(error){MRP.toast(error.message,'error');}
  });
}

function familyAction(action) {
  if (action === 'invite') {
    promptDialog({
      title: 'Пригласить игрока',
      label: 'Ник или ID игрока',
      placeholder: 'Nickname #000000',
      submit: 'Отправить приглашение',
      validator: MRP.validate.recipient,
      onSubmit: async (v) => { await game({action:'invite',recipient:v}); MRP.toast(`Заявка на приглашение сохранена: ${v} (демо)`, 'success'); },
    });
  } else if (action === 'deposit') {
    promptDialog({
      title: 'Пополнить казну',
      label: 'Сумма, $',
      placeholder: '100000',
      submit: 'Внести',
      note: `Наличные: <strong>${MRP.usd(char().cash)}</strong>`,
      validator: (v) => {
        const n = Number(v.replace(/\s/g, ''));
        if (!v.trim()) return 'Введите сумму';
        if (!Number.isInteger(n) || n <= 0) return 'Введите целое число';
        return n > char().cash ? 'Недостаточно наличных средств' : '';
      },
      onSubmit: async (v) => {
        const n = Number(v.replace(/\s/g, ''));
        await game({action:'deposit',amount:n,charIndex:state.charIndex});
        renderChars();
        bindChar();
        renderFamily();
        MRP.toast(`В казну внесено ${MRP.usd(n)}`, 'success');
      },
    });
  } else if (action === 'leave') {
    MRP.openDialog({
      title: 'Покинуть семью?',
      body: '<p class="modal__text">Вы потеряете ранг и доступ к хранилищу семьи. Вернуться можно только по новому приглашению.</p>',
      actions: [
        { label: 'Покинуть', variant: 'primary', onClick: async () => {await game({action:'leave'}); MRP.toast('Заявка на выход сохранена (демо)');} },
        { label: 'Отмена', variant: 'outline' },
      ],
    });
  }
}

/* ===================== Настройки ===================== */
const maskEmail = (email) => {
  const [local, domain] = email.split('@');
  return `${'•'.repeat(Math.min(local.length, 8))}@${domain}`;
};

const SETTING_FIELDS = [
  { key: 'email', label: 'Email', type: 'email', mask: (u) => maskEmail(u.email), edit: (u) => u.email, rule: (v) => MRP.validate.email(v) },
  { key: 'password', label: 'Пароль', type: 'password', mask: () => '••••••••••••', edit: () => '', rule: (v) => MRP.validate.password(v), placeholder: 'Новый пароль' },
  { key: 'phone', label: 'Телефон', type: 'tel', mask: (u) => u.phone || '—', edit: (u) => u.phone, rule: (v) => MRP.validate.phone(v), placeholder: '+7 700 000 00 00' },
  { key: 'birth', label: 'Дата рождения', type: 'text', mask: () => '••.••.••••', edit: (u) => u.birth, rule: (v) => MRP.validate.birth(v), placeholder: 'ДД.ММ.ГГГГ' },
];

function initSettings() {
  $$('[data-open-settings]').forEach((btn) => btn.addEventListener('click', openSettings));
}

function openSettings() {
  const rows = SETTING_FIELDS.map((f) => `<div class="setting" data-key="${f.key}">
    <label class="setting__label" for="set-${f.key}">${f.label}</label>
    <input class="field__input field__input--readonly" id="set-${f.key}" type="text" readonly value="${MRP.esc(f.mask(user))}" aria-describedby="set-${f.key}-error">
    <button class="btn btn--outline" type="button" data-edit="${f.key}">Изменить</button>
    <p class="field__error setting__error" id="set-${f.key}-error" role="alert"></p>
  </div>`).join('');

  const dialog = MRP.openDialog({
    title: 'Настройки',
    wide: true,
    body: `
      <div class="profile-box">
        <img class="profile-box__avatar" src="images/avatar.svg" alt="" width="58" height="58">
        <div><p class="profile-box__name">${MRP.esc(user.name)}</p><p class="profile-box__meta">Дата регистрации: ${MRP.esc(user.regDate)}</p></div>
      </div>
      <p class="group-title">Конфиденциальность</p>
      <button class="menu-row" type="button" id="cookies-btn">Управление куками <span aria-hidden="true">›</span></button>
      <p class="group-title">Безопасность</p>
      ${rows}
      <div class="setting setting--2fa">
        <span class="setting__name">Google Authenticator <span class="pill" id="twofa-pill"></span></span>
        <button class="btn btn--outline" type="button" id="twofa-btn"></button>
      </div>`,
  });

  const root = dialog.el;
  $('#twofa-pill',root).textContent = 'Не настроена';
  $('#twofa-btn',root).textContent = 'Недоступно';
  $('#twofa-btn',root).disabled = true;

  $('#cookies-btn', root).addEventListener('click', openCookies);

  root.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-edit]');
    if (btn) toggleEdit(root, btn);
  });
}

async function toggleEdit(root, btn) {
  const field = SETTING_FIELDS.find((f) => f.key === btn.dataset.edit);
  const input = $(`#set-${field.key}`, root);
  const editing = !input.readOnly;

  if (!editing) {
    input.readOnly = false;
    input.type = field.type;
    input.value = field.edit(user);
    input.placeholder = field.placeholder || '';
    input.classList.remove('field__input--readonly');
    btn.textContent = 'Сохранить';
    input.focus();
    return;
  }

  const value = input.value.trim();
  let message = field.rule(field.key === 'password' ? input.value : value);
  if (!MRP.setError(input, message)) {
    input.focus();
    return;
  }

  const patch = {[field.key]: field.key==='password' ? input.value : value};
  if (['email','password'].includes(field.key)) {
    MRP.openDialog({title:'Подтвердите текущий пароль',body:'<div class="field"><label class="field__label" for="confirm-password">Текущий пароль</label><input class="field__input" id="confirm-password" type="password" autocomplete="current-password"></div>',actions:[{label:'Подтвердить',variant:'primary',onClick:async (dialog)=>{patch.currentPassword=$('#confirm-password',dialog.el).value; await MRP.updateUser(patch); finish();}},{label:'Отмена'}]});
    return;
  }
  try {await MRP.withLoading(btn,()=>MRP.updateUser(patch));finish();}catch(error){MRP.setError(input,error.message);}
  function finish(){
  input.readOnly = true;
  input.type = 'text';
  input.value = field.mask(user);
  input.classList.add('field__input--readonly');
  btn.textContent = 'Изменить';
  MRP.toast(`${field.label}: изменения сохранены`, 'success');
  }
}

function openCookies() {
  const saved = user.cookies;
  const row = (id, title, note, checked, disabled = false) => `
    <div class="switch-row">
      <div>${title}<small>${note}</small></div>
      <label class="check"><input class="check__input" type="checkbox" id="${id}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}><span class="check__box" aria-hidden="true"></span><span class="visually-hidden">${title}</span></label>
    </div>`;
  const dialog = MRP.openDialog({
    title: 'Управление куками',
    body: `${row('ck-need', 'Необходимые', 'Работа сайта и вход в аккаунт', true, true)}
      ${row('ck-analytics', 'Аналитика', 'Помогает улучшать сайт', saved.analytics)}
      ${row('ck-marketing', 'Маркетинг', 'Персональные предложения', saved.marketing)}`,
    actions: [
      {
        label: 'Сохранить',
        variant: 'primary',
        onClick: async (api) => {
          await MRP.updateUser({cookies:{
            analytics: $('#ck-analytics', api.el).checked,
            marketing: $('#ck-marketing', api.el).checked,
          }});
          MRP.toast('Настройки куков сохранены', 'success');
        },
      },
      { label: 'Отмена', variant: 'outline' },
    ],
  });
  return dialog;
}
