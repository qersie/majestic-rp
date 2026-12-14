'use strict';

/* Страницы входа, регистрации, восстановления пароля и 2FA */
document.addEventListener('DOMContentLoaded', async () => {
  await MRP.ready;
  // Уже вошедших отправляем в кабинет
  if (MRP.currentUser() && document.body.dataset.page !== 'twofa') {
    location.replace('cabinet.html');
    return;
  }

  initPasswordToggle();
  const handlers = {
    login: initLogin,
    register: initRegister,
    recovery: initRecovery,
    twofa: initTwofa,
  };
  const init = handlers[document.body.dataset.page];
  if (init) init();
});

const afterLogin = () => MRP.nextParam() || 'cabinet.html';

/* ===== Показать / скрыть пароль ===== */
function initPasswordToggle() {
  document.querySelectorAll('[data-toggle-password]').forEach((button) => {
    const input = document.getElementById(button.dataset.togglePassword);
    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Скрыть' : 'Показать';
      button.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
    });
  });
}

/* ===== Вход ===== */
function initLogin() {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const remember = document.getElementById('remember');
  const alertBox = document.getElementById('login-alert');
  const submit = document.getElementById('login-submit');
  form.addEventListener('submit', async event => {
    event.preventDefault(); alertBox.hidden = true;
    const e = MRP.validate.email(email.value), p = password.value ? '' : 'Введите пароль';
    MRP.setError(email,e); MRP.setError(password,p); if(e||p)return;
    try {
      const result = await MRP.withLoading(submit, () => MRP.api('/api/login',{method:'POST',body:{email:email.value,password:password.value,remember:remember.checked}}));
      MRP.startSession(result,remember.checked); MRP.flash(`С возвращением, ${result.user.name}!`); location.href=afterLogin();
    } catch(error) { alertBox.textContent=error.message; alertBox.hidden=false; }
  });
}

/* ===== Регистрация ===== */
function initRegister() {
  const form = document.getElementById('register-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const birth = document.getElementById('birth');
  const terms = document.getElementById('terms');
  const personal = document.getElementById('personal');

  // Маска ДД.ММ.ГГГГ
  birth.addEventListener('input', () => {
    const digits = birth.value.replace(/\D/g, '').slice(0, 8);
    const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean);
    birth.value = parts.join('.');
  });

  const rules = [
    [email, () => MRP.validate.email(email.value)],
    [password, () => MRP.validate.password(password.value)],
    [birth, () => MRP.validate.birth(birth.value)],
    [terms, () => (terms.checked ? '' : 'Примите условия оферты')],
    [personal, () => (personal.checked ? '' : 'Необходимо согласие на обработку данных')],
  ];

  rules.forEach(([field, rule]) => {
    const event = field.type === 'checkbox' ? 'change' : 'blur';
    field.addEventListener(event, () => {
      if (field.type === 'checkbox' || field.value !== '') MRP.setError(field, rule());
    });
    field.addEventListener('input', () => field.classList.contains('is-invalid') && MRP.setError(field, rule()));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    let firstBad = null;
    rules.forEach(([field, rule]) => {
      if (!MRP.setError(field, rule()) && !firstBad) firstBad = field;
    });
    if (firstBad) {
      firstBad.focus();
      return;
    }

    try {
      const result = await MRP.withLoading(form.querySelector('[type="submit"]'), () => MRP.api('/api/register',{method:'POST',body:{email:email.value,password:password.value,birth:birth.value,terms:terms.checked,personal:personal.checked}}));
      MRP.startSession(result,true); MRP.flash('Аккаунт создан. Добро пожаловать!'); location.href=afterLogin();
    } catch(error) { if(error.status===409) MRP.setError(email,error.message); else MRP.toast(error.message,'error'); }
  });
}

/* SMTP и настоящая 2FA не подключены: не имитируем отправку писем и проверку кодов. */
function initRecovery() {
  const form = document.getElementById('recovery-form');
  form.addEventListener('submit', event => { event.preventDefault(); MRP.toast('Восстановление по email пока не настроено. Если вы вошли, смените пароль в настройках.', 'error'); });
}
function initTwofa() { location.replace('login.html'); }
