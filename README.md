# Manga/Novel Platform - Setup and Security Notes

## Local Setup

1. Install dependencies:
   `npm install`
2. Create `.env` from `.env.example` and fill all backend values.
3. Start the app:
   `npm run dev`
4. Type-check:
   `npm run lint`

## Production Checklist

1. Set a strong `APP_JWT_SECRET` (minimum 32 random characters).
2. Set `NODE_ENV=production`.
3. Configure R2 credentials (`R2_*`) and optional Cloudflare metrics token.
4. Configure Turnstile keys:
   - `VITE_TURNSTILE_SITE_KEY`
   - `TURNSTILE_SECRET_KEY`
5. Keep `.env` private (already ignored by `.gitignore`).
6. Run behind HTTPS and a reverse proxy (Cloudflare / Nginx).
7. Create regular backups for `data/app.db`.

## What Was Hardened

- Removed client bundle injection of environment secrets from `vite.config.ts`.
- Applied brute-force middleware only to login/register routes.
- Enforced strong JWT secret requirement in production startup.
- Restricted Cloudflare usage endpoint to admin role.
- Hardened R2 object deletion with payload validation and ownership checks.
- Added basic security headers and lowered API body size limits.
- Added rate limiting and user identity hardening for contact form.
- Added Turnstile captcha in register flow and risk-based login flow.

## Remaining Operational Tasks

- Add CAPTCHA for register/contact if you expect abuse.
- Add centralized rate limiting (Redis) for multi-instance deployments.
- Add legal pages/workflows (KVKK, terms, copyright/DMCA).
- Set up monitoring and alerts (error tracking, uptime, backup checks).
