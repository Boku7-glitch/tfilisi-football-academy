# Tfilisi Football Academy website

Next.js 16 (App Router) + Firebase (Auth + Firestore). The site is in Georgian.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
npm test         # unit tests (Vitest, files in tests/)
```

Copy `.env.example` to `.env.local` and fill in the values. Without the Firebase values the site runs
in **local demo mode**: demo data, and everything is stored only in the browser.

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_FIREBASE_*` | Firebase web app config (Firebase console → Project settings) |
| `NEXT_PUBLIC_SITE_URL` | Public address of the live site, for the sitemap and link previews |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Gmail account that sends welcome / sign-in emails, payment reminders and new applications |
| `ACADEMY_NOTIFY_EMAIL` | Optional: where applications from the contact page are emailed (default: `GMAIL_USER`) |
| `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` | Firebase service account: payments, monthly bills, reminders, saving applications |
| `BOG_CLIENT_ID`, `BOG_CLIENT_SECRET` | Bank of Georgia online payments |
| `CRON_SECRET` | Long random text; lets Vercel run the daily billing job |

## Monthly bills, debts and reminders

Vercel calls `/api/cron/billing` every day at 10:00 Tbilisi time ([`vercel.json`](vercel.json)). It:

- creates this month's bill for every child who has none (until the 25th; later joiners start next month).
  Children whose fee staff set to 0 are skipped. Delete children who left, or they keep getting bills;
- emails parents up to 3 days before the due date, and once more after it has passed.

An unpaid bill counts as a debt from the day after its due date. Staff can also send a reminder from the
admin panel. Applications from the contact page appear in the admin panel's "განაცხადები" tab and by email.

## Accounts and roles

- Everyone who signs up on the site is a **parent**.
- To make someone a **coach** or **admin**, open Firestore → `users` → their document and change `role`
  to `coach` or `admin`. Users cannot change their own role.
- The admin panel (`/admin`) only opens for coach/admin accounts.

## Firestore security rules

The rules are in [`firestore.rules`](firestore.rules). After changing them, paste the whole file into
Firebase console → Firestore Database → Rules and press **Publish**.

`scripts/seed-firestore.ts` uploads the demo catalog (locations, groups, coaches, staff, news). With the
security rules published it can no longer write without an admin sign-in, so run it before publishing
the rules, or add the content from the admin panel.

## Where things are

- `src/app/` – pages (`/academy`, `/groups`, `/coaches`, `/portal`, `/admin`, …) and `api/notify`
- `src/components/` – shared UI (Navbar, Footer, modals, sections)
- `src/context/AcademyContext.tsx` – app state and all reads/writes to Firestore
- `src/lib/firebase/` – Firebase setup and helper functions
- `src/data/mockData.ts` – demo data used in local mode and as a fallback
