# FlatFit

**Find a flatmate you can actually live with.**

FlatFit is a full stack web app for finding flatmates in Indian cities. You build a short profile about your habits, swipe on people who fit your life, match, chat in real time, and agree on house rules before you move in.

| | Link |
|---|---|
| Live app | https://flatmate-five-zeta.vercel.app |
| Live API | https://flatfit-api-1.onrender.com |
| API health check | https://flatfit-api-1.onrender.com/health |
| API docs (Swagger) | https://flatfit-api-1.onrender.com/docs |

> The API runs on Render's free plan. If nobody has used it for a while, the first request can take up to a minute while the server wakes up. After that it is fast.

---

## Try it in 2 minutes

**Option 1: use a demo account** (password for all: `demo12345`)

| Name | Email |
|---|---|
| Aarav Mehta | aarav@flatfit.app |
| Rahul Singh | rahul@flatfit.app |
| Kabir Malhotra | kabir@flatfit.app |
| Vikram Rao | vikram@flatfit.app |
| Priya Kapoor | priya@flatfit.app |
| Sneha Kulkarni | sneha@flatfit.app |
| Meera Pillai | meera@flatfit.app |
| Isha Verma | isha@flatfit.app |

**Option 2: sign up fresh** to see the full new user journey.

What to try:

1. **Sign up** and finish the short profile. You can skip the photo step.
2. **Swipe** on the Discover page. Drag the card, or use the buttons.
3. **Make 3 or 4 swipes.** One of them brings a demo match (then every 10th swipe), a red dot lights up on Matches, and they message you first.
4. **Chat with them.** Ask anything about the flat, rent, schedule or work. Write in English or Hinglish and they reply in the same language.
5. **Open the Agreement tab**, pick your house rules and press **Save and accept** to see the celebration.
6. **Tap the ⚡ Boost button** (2 free a day). A third boost opens the boost packs (+2, +4 or +8).
7. **Use all 10 free swipes** to see the upgrade screen. Payments run in Razorpay test mode, so no real money moves. Pay with UPI `success@razorpay`, or the Indian test card `4100 2800 0000 1007` (any future date, any CVV, OTP `1234`). The swipes are added the moment the payment succeeds.
8. **Open the app on two phones** with two new accounts of the same gender in the same city. Each person shows up in the other's deck right away. Like or boost the other one and their phone shows a live "Match request" pop-up; Accept puts you both in Matches, ready to chat.

---

## Features

- **Email or Continue with Google** sign in that stays logged in after refresh, until you press Log out. The welcome screen greets you by first name.
- **10 step onboarding** with autosave, so you never lose progress.
- **Swipe deck** with smooth drag gestures, sounds and a match popup.
- **Same gender matching**: men see men, women see women.
- **Compatibility score** from 0 to 100, with the reasons you match and what to talk about.
- **Saved filters** for city, budget and deal breakers. They are stored on the server, so they survive refreshes and devices.
- **Real time chat** with typing indicator and read receipts (Socket.IO).
- **Demo flatmates** who chat like real people, in English or Hinglish, about rent, deposit, flat details, office, schedule, food, pets and more.
- **House rules agreement** that both people accept, with a celebration screen when it is signed.
- **Block and unblock** that works instantly on both phones.
- **Free plan limit** of 10 swipes in any 24 hours, then a Swipe Pack (+40 swipes, ₹199) or Unlimited (30 days, ₹299) through Razorpay. The deck always holds at least as many people as you have swipes.
- **Boosts**: 2 free a day. A boost puts you first in their deck with a "Boosted you" badge and pings them live. Boost packs of 2, 4 or 8 (₹49, ₹89, ₹149).
- **Live match requests**: liking or boosting someone who is online pops up an Accept / Decline card on their phone.
- **Profile photos** uploaded straight to Supabase Storage. People without a photo get a friendly cartoon avatar.
- **Mobile first design** tested on small Android screens (360px) and iPhones.

---

## Tech stack

| Part | Tools |
|---|---|
| Frontend | Next.js 16 (App Router), React, TypeScript, Tailwind CSS, Framer Motion, Zustand, SWR, Socket.IO client |
| Backend | Node.js 20, Express, TypeScript, Socket.IO, Zod |
| Database | PostgreSQL on Supabase, Prisma ORM |
| File storage | Supabase Storage (signed upload links) |
| Payments | Razorpay (with a mock mode for demos) |
| Testing | Vitest (106 tests), ESLint, GitHub Actions |
| Hosting | Vercel (frontend), Render (backend) |

---

## How it fits together

```mermaid
flowchart LR
  User[Browser or phone] -->|pages| Vercel[Next.js app on Vercel]
  User -->|REST API calls| API[Express API on Render]
  User <-->|Socket.IO: messages, matches, typing| API
  User -->|photo upload with signed link| Storage[Supabase Storage]
  API -->|Prisma| DB[(PostgreSQL on Supabase)]
  API -->|create signed upload link| Storage
  API -->|orders and payment check| Razorpay
```

---

## Project structure

```
flatfit/
├── frontend/                 Next.js app
│   ├── app/                  Pages (discover, matches, profile, onboarding, pricing)
│   ├── components/           Screens and UI pieces (swipe deck, chat, paywall, ...)
│   ├── lib/                  API client, auth, sockets, sounds, form schemas
│   └── store/                Small client state stores (Zustand)
├── backend/                  Express API
│   ├── src/
│   │   ├── routes/           URL to handler mapping
│   │   ├── controllers/      Request handlers
│   │   ├── services/         Business logic (auth, matching, chat, payments)
│   │   ├── repositories/     Database queries for the swipe deck
│   │   ├── sockets/          Real time events
│   │   ├── validators/       Request validation with Zod
│   │   ├── middleware/       Auth, rate limits, error handling
│   │   └── lib/              Prisma, JWT, cache, logger, limits
│   ├── prisma/               Database schema, migrations and seed data
│   ├── tests/                Unit tests
│   ├── scripts/              Demo accounts and smoke tests
│   └── docs/                 API reference and OpenAPI spec
└── .github/workflows/        CI and a daily keep alive job
```

---

## How the main parts work

**Staying logged in.** After login the API returns a short lived access token (15 minutes) and a refresh token (30 days). The access token lives only in memory. The refresh token is kept as an httpOnly cookie and also in local storage, because Safari and mobile browsers block cookies between two different domains (Vercel and Render). On every page load the app quietly asks for a new access token. Every refresh gives a new refresh token, and an old token that is reused is treated as stolen.

**Compatibility score.** Two lifestyles are compared on six things, each with a weight:

| Factor | Weight |
|---|---|
| Sleep schedule | 25 |
| Cleanliness | 20 |
| Smoking and drinking | 15 |
| Guests and noise | 15 |
| Budget overlap | 15 |
| Pets, diet and cooking | 10 |

Each factor gives a score between 0 and 1. The weighted total is the percentage you see on the card.

**The swipe deck.** The server picks people in your city (or your saved filter city), of the same gender, inside your budget, who you have not swiped, blocked, or been blocked by. Real people come first, mixed with demo flatmates so the deck is never empty. Results are cached for a short time and cleared whenever someone updates their profile, so a friend who just signed up shows up right away.

**Real time.** Each logged in user joins a private Socket.IO room. The server sends events for new messages, typing, read receipts, new matches, blocks and profile updates, and every screen listens for the events it needs.

**Demo flatmates.** Each demo flatmate has a fixed life story: job, company, office area, commute, hometown, budget, schedule and habits, and the flat if they have one. Their replies come from a small rule based engine that understands around 45 kinds of questions in English and Hinglish, uses the right Hindi verb forms for their gender, asks a question back, and never repeats itself. If an `ANTHROPIC_API_KEY` is set on the server, replies are written by Claude using the same facts, and the rule engine is the fallback.

**Free swipe limit.** Free users get 10 swipes and 2 boosts in any rolling 24 hours. Each one frees up again exactly 24 hours after it was used. Bought swipes and boosts never expire.

---

## API overview

All endpoints are listed in the [Swagger docs](https://flatfit-api-1.onrender.com/docs). The main ones:

| Method | Path | What it does |
|---|---|---|
| POST | `/auth/email/signup` | Create an account |
| POST | `/auth/email/signin` | Log in |
| POST | `/auth/google` | Continue with Google |
| POST | `/auth/refresh` | Get a new access token |
| GET | `/me` | Your profile, lifestyle and settings |
| PUT | `/me/profile`, `/me/lifestyle`, `/me/filters` | Save your profile, habits and filters |
| POST | `/me/photos/upload-url` | Get a signed link to upload a photo |
| GET | `/discover` | Your swipe deck |
| POST | `/swipes` | Like, pass or boost someone |
| POST | `/swipes/respond` | Accept or decline a live match request |
| GET | `/matches` | Your matches |
| GET, POST | `/matches/:id/messages` | Read and send chat messages |
| GET | `/matches/:id/compatibility` | Score breakdown for a match |
| POST, PUT | `/matches/:id/agreement`, `/agreements/:id/accept` | House rules agreement |
| POST, DELETE | `/blocks`, `/blocks/:userId` | Block and unblock |
| POST | `/payments/order`, `/payments/verify` | Upgrade with Razorpay |

---

## Run it on your computer

You need Node.js 20 or newer, pnpm, and a Supabase project (free plan is fine).

**1. Backend**

```bash
cd backend
cp .env.example .env        # then fill in your database URL, JWT secrets and Supabase keys
npm install
npx prisma migrate deploy   # create the tables
npm run seed                # optional: sample profiles
npx tsx scripts/demo-accounts.ts   # optional: the demo logins above
npm run dev                 # API on http://localhost:4000
```

**2. Frontend**

```bash
cd frontend
echo "NEXT_PUBLIC_API_URL=http://localhost:4000" > .env.local
pnpm install
pnpm dev                    # app on http://localhost:3000
```

**Main backend settings** (full list in `backend/.env.example`):

| Name | What it is |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | Postgres connection strings from Supabase |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Long random strings used to sign tokens |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | For photo uploads |
| `FRONTEND_ORIGIN` | The frontend URL, so the browser is allowed to call the API |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Optional. Without them payments run in mock mode |
| `ANTHROPIC_API_KEY` | Optional. Lets demo flatmates reply with Claude |
| `GOOGLE_CLIENT_ID` | Optional. Turns on Continue with Google (the frontend uses `NEXT_PUBLIC_GOOGLE_CLIENT_ID`) |

---

## Tests and checks

```bash
cd backend
npm run lint        # ESLint
npm run typecheck   # TypeScript
npm test            # 106 unit tests
```

GitHub Actions runs lint, type check, tests and a security audit for the backend, and a type check and production build for the frontend, on every push.

---

## Deployment

- **Frontend** is on Vercel. It needs `NEXT_PUBLIC_API_URL` set to the API address.
- **Backend** is on Render. Database migrations run automatically on every deploy.
- **Keep alive**: a GitHub Actions job runs once a day. It wakes the API and checks the database, which also stops the free Supabase project from pausing, and it loads the frontend.

---

## Author

Built by **Varun Kumar** ([@vkkumars1](https://github.com/vkkumars1)).
