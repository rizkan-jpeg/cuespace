# Deployment guide

> **Status: not deployed.** There is no public URL for CueSpace. This guide describes how it *could* be deployed. Nothing here has been run against a real server.

## What production needs

| Need | Recommended | Why |
|---|---|---|
| PHP | 8.2+ with `pdo_mysql`, `intl`, `gd`, `zip`, `mbstring` | Laravel 12, dompdf, image validation |
| Database | MySQL 8 (or MariaDB 10.6+) | The schema and queries are MySQL-compatible; SQLite is for local development only |
| Web server | Nginx + PHP-FPM, document root `public/` | Never expose the project root |
| Process manager | Optional today: Supervisor (or systemd) for `queue:work` | Notifications are written synchronously to the database; a worker is only needed if jobs are queued later |
| Scheduler | cron: `* * * * * php /path/artisan schedule:run` | Runs `cuespace:sweep` every five minutes (hold expiry, no-shows) |
| HTTPS | Required | Session cookies, HSTS (sent automatically over HTTPS) |
| Node | Build step only | `npm ci && npm run build` produces `public/build` |

## Environment

Start from `.env.example` and change at least:

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://your-domain.example
CUESPACE_DEMO_MODE=false      # hides the one-click demo accounts on the login page

DB_CONNECTION=mysql
DB_HOST=...
DB_PORT=3306
DB_DATABASE=cuespace
DB_USERNAME=...
DB_PASSWORD=...               # set on the server, never committed

SESSION_SECURE_COOKIE=true
MAIL_MAILER=smtp              # only password-reset and verification emails use mail
```

`PHP_CLI_SERVER_WORKERS` in `.env.example` only affects `php artisan serve` locally and can be removed in production.

## Deploy steps

```bash
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan key:generate          # first deploy only
php artisan migrate --force
php artisan storage:link
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

For a public **demo** instance with synthetic data, run `php artisan db:seed --force` once and keep `CUESPACE_DEMO_MODE=true`. Never seed demo accounts into an instance with real users.

## Options considered (none set up)

| Option | Fit | Notes |
|---|---|---|
| A small VPS + Laravel Forge or Ploi | Good | Full control of cron and queue workers; paid |
| Laravel Cloud | Good | Managed queue and scheduler; paid |
| Railway / Render | Workable | Needs separate worker and cron services |
| Shared hosting | Poor | Usually no long-running queue worker or reliable cron |

All of these cost money. Choosing one and enabling it is the owner's decision, not part of this repository.

## Post-deploy checklist

- [ ] `APP_DEBUG=false`, demo mode decided deliberately
- [ ] HTTPS works and HSTS header is present
- [ ] `schedule:run` cron is firing (check that an unpaid hold expires after 15 minutes)
- [ ] A booking confirmation appears in the member's notification bell (notifications use the database channel only)
- [ ] `/owner/reports/export?format=pdf` downloads (dompdf fonts and storage are writable)
- [ ] Backups for the database and `storage/app/public`
