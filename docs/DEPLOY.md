# Обновление уже опубликованного проекта

1. Сделайте копию текущей папки проекта и локальной SQLite, предварительно остановив сервер (`Ctrl+C`). Распакуйте архив и скопируйте содержимое папки `lab2` в корень существующего репозитория (рядом с `.git`), заменяя файлы. Сохраните `.git`, `server/.env` и имеющиеся файлы БД. Архив не содержит секретов и настоящих данных.
2. Проверьте адрес в `client/js/config.js`: `qersie.github.io` → `https://majestic-rp-api-vgcz.onrender.com`. Если адрес сервиса другой, замените его. Локально API используется на том же хосте.
3. Запустите `npm test`. Для локальной проверки `npm start`, откройте http://localhost:3000 и зарегистрируйте аккаунт. В другом терминале `npm run db:inspect` выводит таблицы из локального файла.
4. На Render откройте существующий Web Service → Environment. Оставьте текущий ADMIN_API_KEY. Установите NODE_VERSION=22, CORS_ORIGINS=https://qersie.github.io, при необходимости SIMULATE_ONLINE=false (для стабильного онлайна на защите). Убедитесь, что Start Command — `node server/server.js`, Health Check Path — `/api/health`.
5. Если нужно сохранение после остановок/деплоя: на Render вручную выберите платный тариф, добавьте Persistent Disk с Mount Path `/var/data`, Size 1 GB. В Environment установите DB_PATH=/var/data/majestic.db. Путь меняется — создастся новая база, если старую не перенесли заранее. Не удаляйте старую БД и не публикуйте её в GitHub. На бесплатном тарифе постоянное SQLite-хранилище невозможно. Не включайте платный тариф, если не готовы оплачивать.
6. В терминале корня существующего репозитория:

```powershell
git status
git add .
git diff --cached --stat
git commit -m "Перенос аккаунтов и операций в SQLite"
git push
```

Проверьте, что в индекс не попали .env и *.db. Если они ранее отслеживались Git, сначала исключите их из индекса и смените скомпрометированные ключи. `.gitignore` не исключает уже отслеживаемые файлы автоматически.

7. В Render → Manual Deploy → Deploy latest commit (если авто-деплой не запустился). Дождитесь Live. GitHub → Actions → Deploy client to GitHub Pages, дождитесь зелёной отметки. Pages → Source: GitHub Actions.
8. Откройте https://qersie.github.io/majestic-rp/ в новом окне, обновите через Ctrl+F5. Проверьте регистрацию, вход, пополнение и административную страницу https://qersie.github.io/majestic-rp/admin.html. Введите ADMIN_API_KEY из Render и нажмите «Показать таблицы SQLite». Это данные удалённого SQLite, не localhost. Кнопка обновляет выборку; реальные хеши паролей и токены не выводятся.
9. Для просмотра файла удалённой БД в платном Render можно использовать Shell и встроенный скрипт `npm run db:inspect` (он читает DB_PATH). Для локального файла используйте DB Browser for SQLite. Не открывайте БД на скачивание без авторизации.

Официальные ограничения Render: https://render.com/docs/free и https://render.com/docs/disks .
