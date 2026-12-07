'use strict';

/* Страницы входа, регистрации, восстановления пароля и 2FA */
document.addEventListener('DOMContentLoaded', () => {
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
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 60;

function initLogin() {
  const form = document.getElementById('login-form');
  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const remember = document.getElementById('remember');
  const alertBox = document.getElementById('login-alert');
  const submit = document.getElementById('login-submit');
  let lockTimer = null;

  const state = () => MRP.read(sessionStorage, MRP.KEYS.attempts, { left: MAX_ATTEMPTS, lockedUntil: 0 });

  const updateLock = () => {
    const { lockedUntil } = state();
    const seconds = Math.ceil((lockedUntil - Date.now()) / 1000);
    if (seconds > 0) {
      submit.disabled = true;
      alertBox.hidden = false;
      alertBox.textContent = `Слишком много попыток. Повторите через ${seconds} с.`;
      return true;
    }
    if (lockedUntil) MRP.write(sessionStorage, MRP.KEYS.attempts, { left: MAX_ATTEMPTS, lockedUntil: 0 });
    submit.disabled = false;
    alertBox.hidden = true;
    clearInterval(lockTimer);
    return false;
  };

  if (updateLock()) lockTimer = setInterval(updateLock, 1000);

  email.addEventListener('input', () => email.classList.contains('is-invalid') && MRP.setError(email, ''));
  password.addEventListener('input', () => password.classList.contains('is-invalid') && MRP.setError(password, ''));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (updateLock()) return;

    const emailError = MRP.validate.email(email.value);
    const passError = password.value ? '' : 'Введите пароль';
    MRP.setError(email, emailError);
    MRP.setError(password, passError);
    if (emailError || passError) {
      (emailError ? email : password).focus();
      return;
    }

    const user = MRP.findUser(email.value);
    if (!user || user.password !== password.value) {
      const current = state();
      current.left -= 1;
      if (current.left <= 0) {
        current.lockedUntil = Date.now() + LOCK_SECONDS * 1000;
        MRP.write(sessionStorage, MRP.KEYS.attempts, current);
        MRP.setError(email, '');
        MRP.setError(password, '');
        updateLock();
        lockTimer = setInterval(updateLock, 1000);
        return;
      }
      MRP.write(sessionStorage, MRP.KEYS.attempts, current);
      MRP.setError(email, 'Неверный email или пароль');
      MRP.setError(password, `Осталось ${current.left} ${pluralAttempts(current.left)} входа`);
      return;
    }

    MRP.remove(sessionStorage, MRP.KEYS.attempts);
    if (user.twofa) {
      MRP.write(sessionStorage, MRP.KEYS.pending, { email: user.email, remember: remember.checked });
      location.href = `twofa.html${MRP.nextParam() ? `?next=${encodeURIComponent(MRP.nextParam())}` : ''}`;
      return;
    }
    MRP.startSession(user.email, remember.checked);
    MRP.flash(`С возвращением, ${user.name}!`);
    location.href = afterLogin();
  });
}

function pluralAttempts(n) {
  if (n === 1) return 'попытка';
  return n >= 2 && n <= 4 ? 'попытки' : 'попыток';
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

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let firstBad = null;
    rules.forEach(([field, rule]) => {
      if (!MRP.setError(field, rule()) && !firstBad) firstBad = field;
    });
    if (firstBad) {
      firstBad.focus();
      return;
    }

    if (MRP.findUser(email.value)) {
      MRP.setError(email, 'Этот email уже зарегистрирован');
      email.focus();
      return;
    }

    const login = email.value.trim().toLowerCase();
    const user = {
      email: login,
      password: password.value,
      name: `Player_${String(MRP.getUsers().length + 1).padStart(2, '0')}`,
      birth: birth.value.trim(),
      phone: '',
      regDate: MRP.formatDate(new Date()),
      twofa: false,
      server: 'Boston',
      balances: { Boston: 0, Detroit: 0, Chicago: 0, Phoenix: 0 },
      subDays: 0,
    };
    MRP.write(localStorage, MRP.KEYS.users, [...MRP.getUsers(), user]);
    MRP.startSession(login, true);
    MRP.flash('Аккаунт создан. Добро пожаловать!');
    location.href = afterLogin();
  });
}

/* ===== Восстановление пароля ===== */
function initRecovery() {
  const form = document.getElementById('recovery-form');
  const email = document.getElementById('email');

  email.addEventListener('input', () => email.classList.contains('is-invalid') && MRP.setError(email, MRP.validate.email(email.value)));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!MRP.setError(email, MRP.validate.email(email.value))) {
      email.focus();
      return;
    }
    const address = email.value.trim();
    form.reset();
    MRP.openDialog({
      title: 'Ссылка отправлена',
      body: `<p class="modal__text">Если аккаунт с адресом <strong>${MRP.esc(address)}</strong> существует, мы отправили на него письмо со ссылкой для создания нового пароля.</p>`,
      actions: [{ label: 'Назад ко входу', variant: 'primary', href: 'login.html' }, { label: 'Закрыть', variant: 'outline' }],
    });
  });
}

/* ===== Подтверждение входа (2FA) ===== */
function initTwofa() {
  const pending = MRP.read(sessionStorage, MRP.KEYS.pending, null);
  if (!pending) {
    location.replace('login.html');
    return;
  }

  const form = document.getElementById('twofa-form');
  const inputs = Array.from(document.querySelectorAll('[data-code]'));
  const error = document.getElementById('code-error');
  const DEMO_CODE = '123456';

  const setState = (message) => {
    error.textContent = message;
    inputs.forEach((i) => i.classList.toggle('is-invalid', Boolean(message)));
  };

  inputs[0].focus();

  inputs.forEach((input, index) => {
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 1);
      setState('');
      if (input.value && inputs[index + 1]) inputs[index + 1].focus();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Backspace' && !input.value && inputs[index - 1]) inputs[index - 1].focus();
      if (event.key === 'ArrowLeft' && inputs[index - 1]) inputs[index - 1].focus();
      if (event.key === 'ArrowRight' && inputs[index + 1]) inputs[index + 1].focus();
    });
    input.addEventListener('paste', (event) => {
      event.preventDefault();
      const digits = (event.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
      digits.split('').forEach((d, i) => {
        inputs[i].value = d;
      });
      inputs[Math.min(digits.length, 5)].focus();
      setState('');
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const code = inputs.map((i) => i.value).join('');
    if (code.length < 6) {
      setState('Введите все 6 цифр кода');
      inputs.find((i) => !i.value).focus();
      return;
    }
    if (code !== DEMO_CODE) {
      setState('Неверный код. Попробуйте ещё раз');
      inputs.forEach((i) => {
        i.value = '';
      });
      inputs[0].focus();
      return;
    }
    MRP.remove(sessionStorage, MRP.KEYS.pending);
    MRP.startSession(pending.email, pending.remember);
    MRP.flash('Вход выполнен');
    location.href = afterLogin();
  });
}
