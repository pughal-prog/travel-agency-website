# Hosting plan: Cloudflare + GoDaddy domain

Prices were checked in December 2026. Check each provider's pricing page before paying.

| Piece | Service | Cost to start |
|---|---|---|
| Website, API, admin, daily job | **Cloudflare Workers Paid**, built by OpenNext from your GitHub repo | $5 a month (10M requests and 30M CPU ms included) |
| Database | **Neon Postgres** (Launch plan), connected through **Cloudflare Hyperdrive** | Neon: pay per use, a few dollars a month at the start. Hyperdrive: included |
| Domain | **GoDaddy**, DNS on Cloudflare (free plan) | About ₹800 to ₹1,200 a year |
| Payments | **Razorpay** | Per-transaction fee only |
| Email sign-up codes and confirmations | **Resend** | Free tier is enough at the start |
| Mobile sign-in codes (optional) | **MSG91** | Prepaid SMS credits |

**Why Workers Paid and not Free:** the Free plan allows 10 ms of CPU per request. Rendering a page and checking an admin password both take longer, so pages would fail at random. Bundle size is fine on either plan: about 6.9 MB, well under the limit.

**Why Workers and not Pages:** Pages only serves static files for Next.js. This site needs a server for bookings, payments and sign-in, which on Cloudflare means Workers. You still get the same GitHub-connected, build-on-every-push setup.

## 1. Database (Neon)

1. Create a Neon project in the region closest to India that Neon offers. Copy the connection string (the direct one, not `-pooler`, since Hyperdrive does the pooling).
2. On your laptop, in the project folder:
   ```bash
   npm install
   copy .env.example .env      # Windows; set DATABASE_URL to the Neon string, ADMIN_EMAIL, ADMIN_PASSWORD
   npm run db:migrate
   npm run db:seed             # first admin + sample data you'll edit in the admin panel
   ```

## 2. Domain (GoDaddy → Cloudflare DNS)

1. Buy the domain on GoDaddy.
2. Create a free Cloudflare account → **Add a domain** → enter it → choose the Free plan. Cloudflare shows two nameservers.
3. In GoDaddy: **My Products → your domain → DNS → Nameservers → Change → "I'll use my own nameservers"**, paste the two Cloudflare nameservers, save.
4. Wait until Cloudflare emails that the domain is active (usually under an hour, can take up to a day).

## 3. Deploy from GitHub (Workers Builds)

1. Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → pick `pughal-prog/travel-agency-website`.
2. Build settings:
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
   - Build variable: `NEXT_PUBLIC_WHATSAPP` = your WhatsApp number with country code, no `+`. It's baked in at build time.
3. Upgrade the account to **Workers Paid** ($5/month) under Workers & Pages → Plans.
4. In `wrangler.jsonc` set `SITE_URL`, `EMAIL_FROM` and `NEXT_PUBLIC_WHATSAPP` to your real values and push.
5. Worker → **Settings → Variables and Secrets**, add as **Secret**:
   `DATABASE_URL`, `SESSION_SECRET`, `CRON_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`, and optionally `MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID`, `ANTHROPIC_API_KEY`.
   Generate `SESSION_SECRET` and `CRON_SECRET` with a password manager (40+ random characters).
6. Worker → **Settings → Domains & Routes → Add → Custom domain** → `yourdomain.in` and `www.yourdomain.in`. Cloudflare creates the DNS records and HTTPS certificate.
7. **Hyperdrive** (recommended, keeps the site fast):
   ```bash
   npx wrangler login
   npx wrangler hyperdrive create yatra-db --connection-string="<your Neon URL>"
   ```
   Uncomment the `hyperdrive` block in `wrangler.jsonc`, paste the id, push. Without it the site still works, connecting to Neon directly with `DATABASE_URL`.
8. The daily job (reminders, waitlist, expired holds) is already set in `wrangler.jsonc` as a Cron Trigger at 09:00 IST. Nothing else to set up.

## 4. Resend (email codes and confirmations)

1. resend.com → **Domains → Add domain** → use a subdomain such as `mail.yourdomain.in` or the root domain.
2. Resend lists DNS records (SPF, DKIM, MX). Add them in Cloudflare → your domain → **DNS**, with the proxy switched **off** (grey cloud).
3. Wait for Resend to show **Verified**, then create an API key → save it as the `RESEND_API_KEY` secret.
4. `EMAIL_FROM` must use the verified domain, e.g. `Yatra Tours <bookings@yourdomain.in>`.

Customers can now sign up and sign in with an email code. Phone codes (MSG91) are optional and can come later, after DLT approval.

## 5. Razorpay

1. Finish KYC (start this early, it can take days).
2. Put the **live** Key ID and Secret in the Worker secrets.
3. Razorpay Dashboard → **Webhooks → Add**: URL `https://yourdomain.in/api/razorpay/webhook`, event `payment.captured`, copy its secret into `RAZORPAY_WEBHOOK_SECRET`.
4. Make sure payments are set to auto-capture.
5. Make a real ₹1 test booking on a test package, then refund it from the admin panel.

## 6. First sign-in

Open `https://yourdomain.in/admin/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, scan the QR code with Google or Microsoft Authenticator, then change the fleet, prices, offers and agency details.

## Test the Cloudflare build on your laptop (optional)

OpenNext doesn't fully support Windows, so use WSL (Ubuntu) for this, or just let Cloudflare build from GitHub:
```bash
cp .dev.vars.example .dev.vars   # point DATABASE_URL at your database
npm run preview                   # builds for Workers and serves it locally
```

## Before launch checklist

- [ ] Real fleet, seat counts and prices entered
- [ ] GST rate, SAC code and refund wording confirmed by your CA and legal adviser
- [ ] Agency GSTIN and address set (printed on invoices)
- [ ] Resend domain verified and a sign-in code received in a real inbox (check spam)
- [ ] Razorpay live keys and webhook working (₹1 test booking + refund)
- [ ] Translations checked by native speakers
- [ ] Student-data consent wording and retention confirmed (DPDP Act 2023)
- [ ] Drivers added in Admin → Trips & drivers
- [ ] Real photos uploaded for packages, destinations and buses

## Other hosting options

The code still runs unchanged on any Node host. For a single VPS, `docker compose up -d --build` uses the included `Dockerfile` and `docker-compose.yml` (app + Postgres + automatic HTTPS). If you use Vercel instead, add a daily cron that calls `/api/cron/cleanup` with `Authorization: Bearer <CRON_SECRET>`.
