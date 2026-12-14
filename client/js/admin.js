'use strict';

/* Управление серверами: форма → POST /api/servers, список → GET, кнопка «Удалить» → DELETE.
   Страница не перезагружается: после ответа сервера список обновляется из API. */
document.addEventListener('DOMContentLoaded', () => {
  const $ = (id) => document.getElementById(id);
  const form = $('server-form');
  const list = $('admin-servers');
  const count = $('admin-count');
  const submit = form.querySelector('[type="submit"]');
  const fields = { name: $('srv-name'), online: $('srv-online'), max: $('srv-max'), key: $('srv-key') };

  const NAME_RE = /^[\p{L}\p{N} _.-]{2,32}$/u;
  const KEY_STORAGE = 'mrp_admin_key';

  /* Ключ запоминаем только на время вкладки */
  const rememberKey = (value) => {
    try {
      sessionStorage.setItem(KEY_STORAGE, value);
    } catch {
      /* хранилище недоступно — не страшно */
    }
  };
  try {
    fields.key.value = sessionStorage.getItem(KEY_STORAGE) || '';
  } catch {
    /* пусто */
  }

  /* ===== Проверка полей до отправки ===== */
  const toInt = (value) => (/^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN);

  const rules = {
    name: (v) => (NAME_RE.test(v.trim()) ? '' : 'Название: от 2 до 32 символов (буквы, цифры, пробел, - _ .)'),
    max: (v) => {
      const n = toInt(v);
      return Number.isInteger(n) && n >= 1 && n <= 100000 ? '' : 'Максимум: целое число от 1 до 100 000';
    },
    online: (v) => {
      const n = toInt(v === '' ? '0' : v);
      if (!Number.isInteger(n)) return 'Онлайн: целое число, не меньше 0';
      const max = toInt(fields.max.value);
      return Number.isInteger(max) && n > max ? 'Онлайн не может быть больше максимума' : '';
    },
    key: (v) => (v.trim() ? '' : 'Введите ключ администратора'),
  };

  const check = (name) => MRP.setError(fields[name], rules[name](fields[name].value));

  Object.keys(fields).forEach((name) => {
    fields[name].addEventListener('blur', () => {
      if (fields[name].value !== '') check(name);
    });
    fields[name].addEventListener('input', () => {
      if (fields[name].classList.contains('is-invalid')) check(name);
    });
  });

  /* ===== Ошибки запросов: понятные сообщения, интерфейс не ломается ===== */
  const handleError = (error) => {
    if (error.status === 401) {
      MRP.setError(fields.key, 'Неверный ключ администратора');
      fields.key.focus();
    } else if (error.status === 409) {
      MRP.setError(fields.name, error.message);
      fields.name.focus();
    } else {
      MRP.toast(error.message, 'error'); // сеть, таймаут, ошибка сервера, 400
    }
  };

  /* ===== Добавление (POST) ===== */
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const invalid = Object.keys(fields).filter((name) => !check(name));
    if (invalid.length) {
      fields[invalid[0]].focus();
      return;
    }

    const payload = {
      name: fields.name.value.trim(),
      online: toInt(fields.online.value === '' ? '0' : fields.online.value),
      max: toInt(fields.max.value),
    };
    const key = fields.key.value.trim();

    try {
      const { server } = await MRP.withLoading(submit, () =>
        MRP.api('/api/servers', { method: 'POST', body: payload, headers: { 'X-API-Key': key } }),
      );
      rememberKey(key);
      form.reset();
      fields.key.value = key;
      MRP.toast(`Сервер «${server.name}» добавлен`, 'success');
      await MRP.refreshServers(); // новая карточка появляется без перезагрузки страницы
      const card = list.querySelector(`[data-id="${server.id}"]`);
      if (card) {
        card.classList.add('is-new');
        card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    } catch (error) {
      handleError(error);
    }
  });

  /* ===== Удаление (DELETE) ===== */
  const removeServer = async (id, name, button) => {
    const key = fields.key.value.trim();
    if (!key) {
      MRP.setError(fields.key, 'Введите ключ администратора');
      fields.key.focus();
      MRP.toast('Чтобы удалить сервер, введите ключ администратора.', 'error');
      return;
    }
    try {
      await MRP.withLoading(button, () => MRP.api(`/api/servers/${id}`, { method: 'DELETE', headers: { 'X-API-Key': key } }));
      rememberKey(key);
      MRP.toast(`Сервер «${name}» удалён`, 'success');
      await MRP.refreshServers();
    } catch (error) {
      handleError(error);
      if (error.status === 404) MRP.refreshServers(); // уже удалён — обновляем список
    }
  };

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-delete]');
    if (!button) return;
    const card = button.closest('[data-id]');
    const { id, server } = card.dataset;
    MRP.openDialog({
      title: 'Удалить сервер?',
      body: `<p class="modal__text">Сервер <strong>${MRP.esc(server)}</strong> будет удалён из базы. Действие нельзя отменить.</p>`,
      actions: [
        { label: 'Удалить', variant: 'primary', onClick: () => removeServer(id, server, button) },
        { label: 'Отмена', variant: 'outline' },
      ],
    });
  });

  // Только защищённый просмотр. Запрос идёт на тот же backend, что и остальные формы.
  $('db-show').addEventListener('click', async () => {
    const key=fields.key.value.trim(), target=$('db-tables');
    if(!key){MRP.setError(fields.key,'Введите ключ администратора');fields.key.focus();return;}
    target.hidden=true;target.replaceChildren();
    try {
      const {tables}=await MRP.withLoading($('db-show'),()=>MRP.api('/api/admin/database',{headers:{'X-API-Key':key}}));
      rememberKey(key); target.hidden=false;
      for(const t of tables){
        const details=document.createElement('details');details.style.margin='12px 0';
        const summary=document.createElement('summary');summary.textContent=`${t.name} — ${t.count} записей`;details.append(summary);
        const schema=document.createElement('p');schema.textContent=t.columns.map(c=>`${c.name} ${c.type}`).join(' · ');schema.style.overflowWrap='anywhere';details.append(schema);
        if(t.rows.length){const scroll=document.createElement('div');scroll.style.overflowX='auto';const table=document.createElement('table');table.style.cssText='border-collapse:collapse;width:100%;font-size:14px';const cols=Object.keys(t.rows[0]);
          const add=(values,head)=>{const tr=document.createElement('tr');for(const v of values){const cell=document.createElement(head?'th':'td');cell.textContent=v===null?'NULL':String(v);cell.style.cssText='border:1px solid #777;padding:8px;text-align:left;white-space:nowrap';tr.append(cell);}table.append(tr);};add(cols,true);for(const row of t.rows)add(cols.map(c=>row[c]),false);scroll.append(table);details.append(scroll);}
        else {const p=document.createElement('p');p.textContent='Нет записей';details.append(p);}
        if(t.name==='users'||t.name==='servers')details.open=true;target.append(details);
      }
    }catch(error){handleError(error);}
  });

  /* ===== Список (GET) ===== */
  const render = (servers) => {
    count.textContent = `(${servers.length})`;
    if (!servers.length) {
      list.innerHTML = '<li class="servers__empty">Серверов пока нет. Добавьте первый с помощью формы выше.</li>';
      delete list.dataset.ids;
      return;
    }
    MRP.syncServers(list, servers, (server) => MRP.serverCardMarkup(server, { action: 'delete' }));
  };

  MRP.watchServers(render, MRP.serverStateHandler(list, { item: true }));
});
