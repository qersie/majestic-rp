'use strict';

/* Страница документов: форма обращения в поддержку */
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('support-form');
  const email = document.getElementById('s-email');
  const message = document.getElementById('s-message');
  const user = MRP.currentUser();
  if (user) email.value = user.email;

  email.addEventListener('input', () => email.classList.contains('is-invalid') && MRP.setError(email, MRP.validate.email(email.value)));
  message.addEventListener('input', () => message.classList.contains('is-invalid') && MRP.setError(message, MRP.validate.message(message.value)));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const okEmail = MRP.setError(email, MRP.validate.email(email.value));
    const okMessage = MRP.setError(message, MRP.validate.message(message.value));
    if (!okEmail || !okMessage) {
      (okEmail ? message : email).focus();
      return;
    }
    const ticket = `№ ${String(Math.floor(Math.random() * 900000) + 100000)}`;
    message.value = '';
    MRP.openDialog({
      title: 'Обращение отправлено',
      body: `<p class="modal__text">Номер обращения: <strong>${ticket}</strong>. Ответ придёт на ${MRP.esc(email.value.trim())} в течение рабочего дня.</p>`,
      actions: [{ label: 'Закрыть', variant: 'primary' }],
    });
  });

  // Подсветка раздела по якорю
  const mark = () => {
    document.querySelectorAll('#legal-nav .chip').forEach((chip) => {
      chip.classList.toggle('is-active', chip.getAttribute('href') === location.hash);
    });
  };
  window.addEventListener('hashchange', mark);
  mark();
});
