'use strict';

/* Главная страница: серверы, подписка, окно обновления */
document.addEventListener('DOMContentLoaded', () => {
  initProgress();
  initConnect();
  initUpdate();
  initSubscribe();
  loadLiveData();
});

/* ===== Заполненность серверов ===== */
function setProgress(progress) {
  const bar = progress.querySelector('.progress__bar');
  const value = Number(progress.getAttribute('aria-valuenow'));
  const max = Number(progress.getAttribute('aria-valuemax')) || 1;
  if (bar) bar.style.width = `${Math.min(100, Math.round((value / max) * 100))}%`;
}

function initProgress() {
  document.querySelectorAll('.servers .progress').forEach((progress) => {
    requestAnimationFrame(() => setProgress(progress));
  });
}

/* ===== Кнопки «Подключиться» ===== */
// Карточки создаются из ответа API, поэтому клики ловим на списке целиком
function initConnect() {
  const list = document.querySelector('.servers');
  if (!list) return;

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-connect]');
    if (!button) return;

    const card = button.closest('[data-server]');
    const { server, online, max } = card.dataset;
    const user = MRP.currentUser();

    if (!user) {
      MRP.needAuth(`Чтобы подключиться к серверу ${server}, войдите в аккаунт или зарегистрируйтесь.`);
      return;
    }

    MRP.openDialog({
      title: `Сервер ${server}`,
      body: `<p class="modal__text">Сейчас на сервере ${MRP.fmt(online)} из ${MRP.fmt(max)} игроков. Персонаж: <strong>${MRP.esc(user.name)}</strong>.</p>`,
      actions: [
        {
          label: 'Запустить игру',
          variant: 'primary',
          onClick: () => {
            user.server = server;
            MRP.saveUser(user);
            MRP.refreshHeader();
            setTimeout(() => MRP.launchGame(server, user.name), 0);
          },
        },
        { label: 'Отмена', variant: 'outline' },
      ],
    });
  });
}

/* ===== Обновление 4.0 ===== */
function initUpdate() {
  const trigger = document.querySelector('[data-open-update]');
  if (!trigger) return;
  trigger.addEventListener('click', () => {
    MRP.openDialog({
      title: 'Обновление 4.0: новые районы',
      body: `<ul class="list">
        <li class="list__row"><span>Новые районы</span><span class="status status--info">+3 локации</span></li>
        <li class="list__row"><span>Тюнинг транспорта</span><span class="status status--info">Новое</span></li>
        <li class="list__row"><span>Бизнесы и ивенты</span><span class="status status--info">Новое</span></li>
      </ul>`,
      actions: [
        { label: 'Начать играть', variant: 'primary', href: MRP.currentUser() ? 'cabinet.html' : 'register.html' },
        { label: 'Закрыть', variant: 'outline' },
      ],
    });
  });
}

/* ===== Живые данные backend ===== */
const formatPlayers = (count) => (count >= 1_000_000 ? `${Math.floor(count / 1_000_000)}M+` : MRP.fmt(count));

function renderStats(stats) {
  const values = { online: MRP.fmt(stats.online), servers: String(stats.servers), players: formatPlayers(stats.players) };
  Object.entries(values).forEach(([key, text]) => {
    const el = document.querySelector(`[data-stat="${key}"]`);
    if (el) el.textContent = text;
  });
}

/* Карточки серверов строятся по списку из API: новый сервер появляется, удалённый исчезает,
   онлайн и статус обновляются без перезагрузки страницы */
function renderServers(list) {
  const box = document.querySelector('.servers');
  if (!box) return;

  if (!list.length) {
    box.innerHTML = '<li class="servers__empty">Серверов пока нет. Загляните позже.</li>';
    delete box.dataset.ids;
    return;
  }
  MRP.syncServers(box, list, (server) => MRP.serverCardMarkup(server));
}

function loadLiveData() {
  const box = document.querySelector('.servers');

  // Статистика не критична: при ошибке остаются значения из HTML
  const refreshStats = async () => {
    try {
      renderStats(await MRP.api('/api/stats'));
    } catch {
      /* об ошибке сети пользователя уже предупреждает блок серверов */
    }
  };
  refreshStats();
  setInterval(() => {
    if (!document.hidden) refreshStats();
  }, 5000);

  // Загрузка, ошибка с кнопкой «Повторить» и «нет связи» выводятся общим обработчиком
  MRP.watchServers(renderServers, MRP.serverStateHandler(box, { item: true }));
}

/* ===== Подписка на новости ===== */
function initSubscribe() {
  const form = document.getElementById('subscribe-form');
  const input = document.getElementById('email');
  if (!form || !input) return;
  const button = form.querySelector('[type="submit"]');

  const check = () => MRP.setError(input, MRP.validate.email(input.value));

  input.addEventListener('blur', () => {
    if (input.value !== '') check();
  });
  input.addEventListener('input', () => {
    if (input.classList.contains('is-invalid')) check();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!check()) {
      input.focus();
      return;
    }

    const email = input.value.trim().toLowerCase();
    let promoCode;

    try {
      const data = await MRP.withLoading(button, () => MRP.api('/api/subscribe', { method: 'POST', body: { email } }));
      if (data.duplicate) {
        MRP.setError(input, data.error || 'Этот email уже подписан на рассылку');
        input.focus();
        return;
      }
      promoCode = data.promoCode;
    } catch (error) {
      // Ошибка сети или сервера: форма остаётся заполненной, пользователь видит понятное сообщение
      if (error.kind === 'http' && error.status < 500) {
        MRP.setError(input, error.message);
        input.focus();
      } else {
        MRP.toast(error.message, 'error');
      }
      return;
    }

    form.reset();
    MRP.setError(input, '');
    MRP.openDialog({
      title: 'Вы подписаны',
      body: `<p class="modal__text">Ваш промокод: <strong>${MRP.esc(promoCode)}</strong>. Мы также отправим его на <strong>${MRP.esc(email)}</strong>.</p>`,
      actions: [
        { label: 'Начать играть', variant: 'primary', href: MRP.currentUser() ? 'cabinet.html' : 'register.html' },
        { label: 'Закрыть', variant: 'outline' },
      ],
    });
  });
}
