'use strict';

/* Страница «Донат / Магазин» */
const PACKS = [
  { mc: 200, rub: 100, bonus: 0, badge: '' },
  { mc: 500, rub: 250, bonus: 0, badge: '' },
  { mc: 1000, rub: 500, bonus: 100, badge: 'Популярно', hot: true },
  { mc: 2500, rub: 1250, bonus: 375, badge: '+15%' },
  { mc: 5000, rub: 2500, bonus: 1000, badge: 'Выгодно' },
];

const PREMIUM = [
  { days: 30, price: 1290 },
  { days: 90, price: 3290 },
  { days: 365, price: 9990 },
];

const view = { server: '', method: 'СБП', premium: PREMIUM[0] };

document.addEventListener('DOMContentLoaded', async () => {
  await MRP.ready;
  const user = MRP.currentUser();
  if (user) view.server = user.server;

  renderServers();
  renderPacks();
  renderPremium();
  renderMethods();

  document.getElementById('premium-buy').addEventListener('click', () => {
    MRP.openPremium(view.premium.days, view.premium.price, view.method);
  });

  if (location.hash === '#premium') document.getElementById('premium').scrollIntoView();
});

function chip(label, active, attrs = '') {
  return `<button class="chip" type="button" aria-pressed="${active}" ${attrs}>${MRP.esc(label)}</button>`;
}

/* Выбор сервера зачисления: карточки по данным API, онлайн обновляется раз в 5 секунд */
function renderServers() {
  const box = document.getElementById('donate-servers');

  const balanceNote = (name) => {
    const user = MRP.currentUser();
    return user ? `Ваш баланс: ${MRP.fmt(MRP.balanceOf(user, name))} МС` : '';
  };

  const markSelected = () => {
    box.querySelectorAll('.server--pick').forEach((card) => {
      card.setAttribute('aria-pressed', String(card.dataset.server === view.server));
    });
  };

  const render = (list) => {
    if (!list.length) {
      box.innerHTML = '<p class="toolbar__label">Серверов пока нет.</p>';
      delete box.dataset.ids;
      return;
    }
    view.server = MRP.resolveServer(view.server);

    MRP.syncServers(box, list, (s) => MRP.serverPickMarkup(s, { selected: s.name === view.server, note: balanceNote(s.name) }));
    list.forEach((s) => {
      const note = box.querySelector(`[data-id="${s.id}"] .server__note`);
      if (note) note.textContent = balanceNote(s.name);
    });
    markSelected();
  };

  box.addEventListener('click', async (event) => {
    const card = event.target.closest('.server--pick');
    if (!card) return;
    const server = card.dataset.server;
    try { if(MRP.currentUser()) await MRP.updateUser({server}); view.server=server; markSelected(); } catch(error){ MRP.toast(error.message,'error'); }
  });

  MRP.watchServers(render, MRP.serverStateHandler(box));
}

/* Пакеты МС */
function renderPacks() {
  const list = document.getElementById('packs');
  list.innerHTML = PACKS.map((p, i) => {
    const badge = p.badge ? `<span class="pack__badge">${p.badge}</span>` : '<span class="pack__badge pack__badge--empty">·</span>';
    const bonus = p.bonus
      ? `<p class="pack__bonus">+${MRP.fmt(p.bonus)} бонус</p>`
      : '<p class="pack__bonus pack__bonus--none">Без бонуса</p>';
    return `<li class="pack${p.hot ? ' pack--hot' : ''}">
      ${badge}
      <img class="pack__icon" src="images/coin.svg" alt="" width="40" height="40">
      <h3 class="pack__amount">${MRP.fmt(p.mc)} МС</h3>
      <p class="pack__price">${MRP.fmt(p.rub)} ₽</p>
      ${bonus}
      <button class="btn ${p.hot ? 'btn--primary' : 'btn--outline'}" type="button" data-pack="${i}">Купить</button>
    </li>`;
  }).join('');

  list.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-pack]');
    if (!btn) return;
    const pack = PACKS[Number(btn.dataset.pack)];
    MRP.openTopup({ amount: pack.rub, bonus: pack.bonus, server: view.server, method: view.method });
  });
}

/* Premium: выбор срока */
function renderPremium() {
  const box = document.getElementById('premium-periods');
  box.innerHTML = PREMIUM.map((p, i) => chip(`${p.days} дней`, i === 0, `data-period="${i}"`)).join('');
  box.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-period]');
    if (!btn) return;
    view.premium = PREMIUM[Number(btn.dataset.period)];
    box.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
    document.getElementById('premium-price').textContent = `${MRP.fmt(view.premium.price)} ₽`;
    document.getElementById('premium-note').textContent = `за ${view.premium.days} дней · автопродление отключено`;
  });
}

/* Способы оплаты */
function renderMethods() {
  const box = document.getElementById('donate-methods');
  box.innerHTML = MRP.METHODS.map((m) => chip(m, m === view.method, `data-method="${m}"`)).join('');
  box.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-method]');
    if (!btn) return;
    view.method = btn.dataset.method;
    box.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === btn)));
    MRP.toast(`Способ оплаты: ${view.method}`);
  });
}
