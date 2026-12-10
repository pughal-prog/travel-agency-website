# Yatra: travel agency booking platform

Booking site for tours and industrial visits on the agency's own fleet, built from the project document: all phases (MVP, phase 2 college and trip tools, phase 3 growth, and the "later" items).

**Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS 4, PostgreSQL (via `postgres`), Razorpay, Resend (email sign-in codes and confirmations), MSG91 (optional phone codes). Deploys to Cloudflare Workers through OpenNext (see HOSTING.md); also runs on any Node host. No ORM and no Redis: the "one vehicle per date" rule is a `UNIQUE (vehicle_id, date)` constraint in Postgres, and payment holds are rows with an expiry time, as the brief's Supabase-route recommendation describes.

## Run it locally

```bash
npm install
cp .env.example .env
npm run db:local        # terminal 1: a throwaway Postgres on :5432 (or use Docker / your own)
npm run db:migrate      # terminal 2 (applies db/001-core.sql, db/002-phases.sql)
npm run db:seed
npm run dev             # http://localhost:3000   admin: http://localhost:3000/admin/login
npm test                # booking engine tests (needs the database)
```

Without Razorpay keys, development uses a clearly labelled test checkout. Without Resend or MSG91 keys, the sign-in code is shown on screen (development only) and printed to the server log.

`npm run preview` builds for Cloudflare Workers and runs it locally (use WSL on Windows). `npm run deploy` deploys from your machine; normally Cloudflare builds from GitHub instead.

## What's built (phase 1 in the brief)

| Brief feature | Where |
|---|---|
| Public pages, WhatsApp button, custom quote form | `src/app/(site)` |
| Package filters (destination, days, group, budget, theme) | `/packages` |
| Hour-by-hour timeline, map (when a stop has coordinates), prices by bus size | `/packages/[slug]` |
| Public availability calendar (Available / Limited / Fully booked) | `/calendar`, booking panel |
| Per-vehicle calendars, block / release / mark booked offline, drag to select | `/admin/calendar` |
| Double-booking prevention (database rule + all-or-nothing hold + re-check on payment) | `src/lib/engine.ts`, `db/schema.sql` |
| 15-minute hold with countdown, auto release | `createHold`, `/pay/[ref]` |
| Vehicle suggestion (Best fit / Lowest price / Most room, up to 4 buses) | `vehicleCombos`, `rankOptions` |
| Instant quote with offers by bus size, coupons (better of the two), per-head items, GST | `priceQuote` |
| Razorpay advance / full / balance, server-side verification, webhook, auto refund if a hold was lost | `src/app/api/pay`, `src/app/api/razorpay` |
| GST invoice and itinerary as printable PDF pages | `/account/bookings/[ref]/invoice`, `/itinerary` |
| Cancellation and refund rules stored in settings and applied automatically | `refundFor`, Admin → Settings |
| Admin: vehicles, packages + drag-and-drop itinerary builder, destinations, bookings, manual bookings, offline payments, bus reassignment, coupons, offers, enquiries, staff, audit log | `src/app/admin` |
| Customers sign up / sign in with an email code (Resend) or a phone code (MSG91), no passwords; admins use email + password + authenticator code | `src/lib/auth.ts`, `/login` |
| Mobile first, SEO (metadata, sitemap, robots, TouristTrip structured data) | throughout |
| Animated navbar, custom cursor, scroll reveal, animated timeline (all off with reduced motion) | `src/components` |

The engine tests check the brief's own examples (the vehicle table in section 8.4 and the ₹71,800 quote in section 10.4), 10 simultaneous holds on one bus (exactly one wins), dynamic pricing with discounts never stacking, a full split payment by students, and the waitlist being texted after a cancellation.

## Phase 2: college and trip tools

| Brief feature | Where |
|---|---|
| Coordinator dashboard: trips, paid vs pending, reminders | `/coordinator`, `/coordinator/[id]` |
| Split payments: share link, student OTP sign-in, own Razorpay payment, equal split with free seats and custom amounts | `/t/[token]`, `lib/trips.ts` |
| Student list upload (CSV or rows pasted from Excel) with emergency contacts | coordinator trip page |
| Consent forms and college permission letter (stored privately in Postgres, 3 MB limit, visible only to uploader, coordinator and staff) | `/api/files/[id]` |
| Bulk quotes for several batches; repeat-college discount | `/coordinator/bulk`, Settings |
| Driver trip sheet (route, timings, pickup, headcount, contacts, navigate buttons) | `/driver`, `/driver/[id]` |
| Live tracking link for faculty and parents; status updates (departed, reached, lunch, returning, completed) | `/track/[token]`, `/api/track` |
| Expense and profit report per trip and per month | `/admin/trips/[id]`, `/admin/reports` |
| Waitlist with automatic text when a bus frees up | `/waitlist`, `notifyWaitlist` |

## Phase 3 and later

| Brief feature | Where |
|---|---|
| Dynamic pricing (season, weekend, weekday, early bird, last minute) | `/admin/pricing`, `priceAdjustments` |
| Referral codes and student ambassador credits | `/r/CODE`, My bookings, `/admin/growth` |
| Travel insurance add-on | booking panel, Settings |
| Verified reviews (only completed trips), moderation, star ratings in search results | booking page, `/admin/reviews` |
| English, Malayalam, Tamil, Telugu, Hindi (UI + per-package translations) | `lib/i18n.ts`, package editor |
| Pickup city option (e.g. Hyderabad) with per-bus surcharge and extra travel days | package editor, booking panel |
| AI trip planner (works without a key; uses Claude if `ANTHROPIC_API_KEY` is set; prices always from the engine) | `/planner`, `lib/planner.ts` |
| Installable app (PWA) with offline page | `app/manifest.ts`, `public/sw.js` |
| Hotel and houseboat partners with their own availability and requests | `/stays`, `/admin/partners` |

Every confirmed booking automatically gets a trip record (share link + tracking link).

## Notes and deliberate choices

- Money is stored in whole rupees. Razorpay amounts are converted to paise only at the API edge.
- PDFs are print-styled pages ("Download PDF" opens the browser's save-as-PDF). No Puppeteer to host.
- SMS sending beyond OTP (confirmations, student reminders, waitlist alerts) needs DLT-approved templates; these are logged as `[sms]` until you wire templates into `src/lib/notify.ts`.
- Translations of the interface were drafted by AI: have a native speaker check each language before launch, as the brief requires.
- Live tracking runs from the driver's phone browser (keep the page open; it asks the screen to stay awake). A native driver app would track more reliably in the background.
- The sample fleet, prices, offers and refund tiers are the brief's assumptions. Change them in the admin panel.

See **HOSTING.md** for deployment and costs.
