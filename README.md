# FlatFit

**Find a flatmate you can actually live with.**

FlatFit is a full stack web app for finding flatmates in Indian cities. You build a short profile about your habits, swipe on people who fit your life, match, chat in real time, and agree on house rules before you move in.

## Contents

1. [Live links](#live-links)
2. [Try it in 2 minutes](#try-it-in-2-minutes)
3. [Features](#features)
4. [Tech stack](#tech-stack)
5. [Architecture](#architecture)
6. [Project structure](#project-structure)
7. [How the main parts work](#how-the-main-parts-work)
8. [Sign up, log in and greetings](#sign-up-log-in-and-greetings)
9. [Install app and notifications](#install-app-and-notifications)
10. [Real time events](#real-time-events)
11. [API overview](#api-overview)
12. [Run it on your computer](#run-it-on-your-computer)
13. [Tests and checks](#tests-and-checks)
14. [Deployment](#deployment)
15. [Author](#author)

---

## Live links

| | Link |
|---|---|
| Live app | https://flatmate-five-zeta.vercel.app |
| Live API | https://flatfit-api-1.onrender.com |
| API health check | https://flatfit-api-1.onrender.com/health |
| API docs (Swagger) | https://flatfit-api-1.onrender.com/docs |

> The API runs on Render's free plan. If nobody has used it for a while, the first request can take up to a minute while the server wakes up. After that it is fast.

---

## Try it in 2 minutes

### Option 1: a demo account

Password for all of them: `demo12345`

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

### Option 2: sign up fresh

Use email or **Continue with Google** to see the full new user journey.

### What to try

| Step | What to do | What you will see |
|---|---|---|
| 1 | Sign up, tap **Sign in** on the "Signed up successfully" popup, log in, then finish the short profile (the photo step can be skipped) | "You're in" with your first name the first time, "Welcome back" on later logins |
| 2 | Swipe on Discover: drag the card or use the buttons | The swipe counter goes down by one on every swipe |
| 3 | Make 3 or 4 swipes | A demo match pops up, a red dot lights up on Matches, and they message you first |
| 4 | Chat with them in English or Hinglish | Replies about rent, the flat, work and the area, in your language |
| 5 | Open the Agreement tab and press **Save and accept** | The house rules celebration |
| 6 | Tap the ⚡ Boost button (2 free a day) | A third boost opens the boost packs (+2, +4 or +8) |
| 7 | Use all 10 free swipes | The upgrade sheet with Razorpay test checkout |
| 8 | Open the app on two phones (same gender, same city) | Each person appears in the other's deck live, a like sends a "Match request" pop-up, and Accept matches you both |

**Test payments** (no real money moves): UPI `success@razorpay`, or the Indian test card `4100 2800 0000 1007` with any future date, any CVV and OTP `1234`.

---

## Features

### Account and security
- Email sign up (then a "Signed up successfully" popup and log in), or **Continue with Google**. First login says "You're in", later ones say "Welcome back", both with a good morning/afternoon/evening greeting.
- You stay logged in after a refresh until you press Log out. A normal refresh is quiet; "Restoring your session" only shows after a long break.
- **Forgot password** emails a one-time reset link (dies once used, logs out every device). New email accounts get a **confirm your email** link.
- **Account takeover guard:** if someone signs up with your email first, your first Google sign in removes their password and logs them out.
- **Report** someone from a chat (also blocks them) and **Delete account** from your profile.
- **Install it like an app:** a banner with the logo offers Install on Android and Chrome, and on iPhone or other browsers its Install app button shows the exact taps (Share → Add to Home Screen).
- **Phone notifications** (Web Push): a like, a match, a message while the app is closed, and one friendly nudge a day (10 am to 9 pm India time). Logout turns them off on that device.
- No page or API route works without a login (only sign in, password reset links, health and the signed payment webhook are open). Logout ends the session on the server, disconnects live updates, and wipes cookies and storage in every open tab.

### Finding flatmates
- 10 step onboarding with autosave, so you never lose progress.
- Swipe deck with drag gestures, sounds and a match popup.
- Same gender matching: men see men, women see women.
- Compatibility score from 0 to 100, with the reasons you match.
- 15 cities, each with its own local areas and office hubs. Spellings like Bengaluru or Gurgaon are understood.
- Saved filters for city, budget and deal breakers, stored on the server.
- The deck always holds at least as many people as you have swipes left.

### Real time
- Chat with typing indicator and read receipts.
- A new person in your city appears in your deck without a reload.
- Match requests shown as a swipeable stack: swipe right to accept, left to decline. They arrive live, and requests that came in while you were away are waiting when you open the app.
- Email alerts (Brevo or Resend) when someone wants to match with you and when a match is made.
- Real people always come first in the deck, newest sign-up on top. Demo flatmates fill the rest.
- House rules agreement: rule changes show on the other phone at once, and both phones celebrate when both accept.
- Block and unblock that works instantly on both phones.

### Plans and payments (Razorpay)
| Plan | Price | What you get |
|---|---|---|
| Free | ₹0 | 10 swipes and 2 boosts in any 24 hours |
| Swipe Pack | ₹199 | +40 swipes that never expire, plus a Verified badge |
| Unlimited | ₹299 | Unlimited swipes for 30 days |
| Boost packs | ₹49 / ₹89 / ₹149 | +2 / +4 / +8 boosts |

A boost puts you at the top of the other person's deck with a "Boosted you" badge and pings them live.
- **Test and live payments side by side.** Demo accounts always pay with Razorpay test details, so the checkout can be shown without real money. Once live keys are set, everyone else pays real money. The server picks the mode from the account, saves it on the order, and checks each payment with the keys of that order's own mode, so a test payment can never confirm a live order.
- People who pay real money never spend a bought swipe or boost on a demo flatmate.
- Refund, shipping and contact pages for payment provider checks.

### Search engines (SEO)
- A public guide page for each of the 15 cities (`/flatmates/gurugram` and so on) with areas, work hubs, rent and common questions.
- `sitemap.xml` and `robots.txt`; pages that need a login are kept out of search results.
- Titles, descriptions, canonical links, a link preview image and schema.org data for search engines.

### Demo flatmates
- Every sample profile carries a **Demo** badge, and real people always come before them in the deck.
- Each one has a fixed life story: job, company, office, local area, commute, hometown, budget and habits.
- They chat like real people in English or Hinglish and ask real questions back about the flat, hobbies and the area.

---

## Tech stack

| Part | Tools |
|---|---|
| Frontend | Next.js 16 (App Router), React, TypeScript, Tailwind CSS, Framer Motion, Zustand, SWR, Socket.IO client |
| Backend | Node.js 20, Express, TypeScript, Socket.IO, Zod |
| Database | PostgreSQL on Supabase, Prisma ORM |
| File storage | Supabase Storage (signed upload links) |
| Auth | JWT access and refresh tokens, Google Identity Services |
| Payments | Razorpay (with a mock mode for demos) |
| Testing | Vitest (130 tests), ESLint, GitHub Actions |
| Hosting | Vercel (frontend), Render (backend) |

---

## Architecture

```mermaid
flowchart LR
  User[Browser or phone] -->|pages| Vercel[Next.js app on Vercel]
  User -->|REST API calls| API[Express API on Render]
  User <-->|Socket.IO: messages, matches, requests| API
  User -->|photo upload with signed link| Storage[Supabase Storage]
  User -->|Google sign in| Google[Google Identity]
  API -->|Prisma| DB[(PostgreSQL on Supabase)]
  API -->|create signed upload link| Storage
  API -->|orders and payment check| Razorpay
  API -->|check ID token| Google
  API -->|signed notifications| Push[Push service: Google or Apple]
  Push -->|likes, matches, messages| User
```

---

## Project structure

```
flatfit/
├── frontend/                 Next.js app
│   ├── app/                  Pages (discover, matches, profile, onboarding, pricing)
│   ├── components/           Screens and UI pieces (swipe deck, chat, paywall, boosts, ...)
│   ├── lib/                  API client, auth, sockets, sounds, cities, payments
│   └── store/                Small client state stores (Zustand)
├── backend/                  Express API
│   ├── src/
│   │   ├── routes/           URL to handler mapping
│   │   ├── controllers/      Request handlers
│   │   ├── services/         Business logic (auth, matching, chat, payments, demo flatmates)
│   │   ├── repositories/     Database queries for the swipe deck
│   │   ├── sockets/          Real time events
│   │   ├── validators/       Request validation with Zod
│   │   ├── middleware/       Auth, rate limits, error handling
│   │   └── lib/              Prisma, JWT, cache, limits, cities
│   ├── prisma/               Database schema, migrations and seed data
│   ├── tests/                Unit tests
│   ├── scripts/              Demo accounts, data clean up and smoke tests
│   └── docs/                 API reference and OpenAPI spec
└── .github/workflows/        CI and a keep alive job (every 5 minutes)
```

---

## How the main parts work

**Staying logged in.** After login the API returns a short lived access token (15 minutes) and a refresh token (30 days). The access token lives only in memory. The refresh token is kept as an httpOnly cookie and also in local storage, because Safari and mobile browsers block cookies between two different domains (Vercel and Render). Every refresh gives a new refresh token, and an old token that is reused is treated as stolen.

**Continue with Google.** The browser gets an ID token from Google. The API checks it with Google's public keys and our client id, then finds the account by Google id, links it to an email account with the same verified address, or creates a new one. After that it is a normal session.

**Compatibility score.** Two lifestyles are compared on six things:

| Factor | Weight |
|---|---|
| Sleep schedule | 25 |
| Cleanliness | 20 |
| Smoking and drinking | 15 |
| Guests and noise | 15 |
| Budget overlap | 15 |
| Pets, diet and cooking | 10 |

**The swipe deck.** The server picks people in your city (or your saved filter city), of the same gender, inside your budget, who you have not swiped, blocked, or been blocked by. Real people always come before demo flatmates: first anyone who boosted or liked you, then the newest sign-ups. Demo flatmates fill the rest of the deck. If a city is short of people, more demo flatmates are created so the deck always covers your swipes.

**Limits.** Free users get 10 swipes and 2 boosts in any rolling 24 hours. Each one frees up exactly 24 hours after it was used. Bought swipes and boosts never expire. The counter on screen drops the moment you swipe, and the server's answer then sets the exact number.

**Fast reloads.** Each tab keeps a small copy of your deck and counters in session storage, so a refresh shows them at once while fresh data loads. It is cleared when the tab closes or you log out.

**Demo flatmates.** Replies come from a small rule based engine that understands around 45 kinds of questions in English and Hinglish, uses the right Hindi verb forms for their gender, asks a question back, and never repeats itself. If an `ANTHROPIC_API_KEY` is set on the server, replies are written by Claude using the same facts, and the rule engine is the fallback.

## Sign up, log in and greetings

**One line for an interview:** "Sign up only creates the account. The person then logs in, and the server tells the app if this is their first ever login, so a new user sees *You're in* and a returning user sees *Welcome back*, both with a time of day greeting."

| Step | What the person sees | What happens behind it |
|---|---|---|
| 1. Sign up | Name, email, password, then **Create account** (button shows a spinner) | `POST /auth/email/signup` saves the account. No tokens, no session. A confirm email link is sent. |
| 2. Popup | **Signed up successfully** with a **Sign in** button | Nothing is stored in the browser yet. |
| 3. Sign in | The log in form, email already filled. Spinner on **Log in** | `POST /auth/email/signin` checks the password and returns tokens plus `isNewUser`. |
| 4a. First login | "Good morning · a new chapter. **You're in, Asha.**" | `lastLoginAt` was empty, so `isNewUser = true`. It is saved now. |
| 4b. Every later login | "Good evening · good to see you again. **Welcome back, Asha.**" | `lastLoginAt` already had a date, so `isNewUser = false`. |

```mermaid
sequenceDiagram
    actor U as Person
    participant W as Website (Next.js)
    participant A as API (Express)
    participant D as Database
    U->>W: Fill sign up form, tap Create account
    W->>A: POST /auth/email/signup
    A->>D: Create user (lastLoginAt = empty)
    A-->>W: 201 user only, no tokens
    W-->>U: Popup "Signed up successfully" + Sign in button
    U->>W: Tap Sign in, type password, tap Log in
    W->>A: POST /auth/email/signin
    A->>D: Read lastLoginAt, then set it to now
    A-->>W: tokens + isNewUser (true if lastLoginAt was empty)
    alt first login
        W-->>U: "Good morning! You're in, Asha."
    else returned
        W-->>U: "Good evening! Welcome back, Asha."
    end
```

**Google works the same way:** a brand new Google account, or an account that never logged in before, gets *You're in*. Everyone else gets *Welcome back*.

**The log in card itself never says "Welcome back".** It says "Log in to Flatfit", because we do not know who you are until the password is checked.

**Loaders.** Every button that waits on the server shows a small spinning ring and a "doing it" label: Create account, Log in, Forgot password, Pay, Apply filters, Accept or Decline a request, Block, Unblock, Report, Delete account, Send confirm link, onboarding Next, and Turn on notifications. The button is disabled while it waits, so a double tap cannot send twice.

**Feels instant on a phone.**
- **Chat:** your message appears the moment you tap send (marked "Sending…", then "Sent"). The box clears at once so you can keep typing. If it fails, the bubble is removed and your text comes back.
- **Match requests:** only the button you tapped spins. Decline is instant: the card goes away and the answer is sent in the background.
- **Filters:** one database write, the drawer closes right away, the new deck loads behind it, and the choice is saved on the server so it survives a refresh.
- **Bottom bar:** pinned to the bottom on every phone. A cream strip under it covers the gap that iPhone Safari's floating toolbar leaves, so cards never show through.
- **Fewer requests:** the Matches badge and the Matches page share one cached request, and a burst of chat events triggers one refetch, not many.

**Why no auto login after sign up?** It confirms to the person that the account was made, makes them type the password once more (catches typos early), and keeps one single place, the log in, where every session starts.

---

## Install app and notifications

FlatFit is a **PWA (Progressive Web App)**: the same website can be installed on a phone like an app, and it can send notifications like Zomato or Swiggy. No Play Store or App Store needed.

### In one line (for interviews)

> "The site has a web manifest and a service worker, so phones can install it. For notifications I use the Web Push standard: the browser gives me a subscription, I save it in Postgres, and my Express server signs each notification with VAPID keys and sends it through the browser's own push service (Google for Chrome, Apple for Safari). The service worker shows it, even when the app is closed."

### The 4 pieces

| Piece | File | What it does |
|---|---|---|
| Manifest | `frontend/app/manifest.ts` | App name, logo, colours, opens full screen. This makes "Install" possible. |
| Service worker | `frontend/public/sw.js` | A small script the browser keeps running in the background. It receives a push and shows the notification, and opens the right page when tapped. |
| Prompts | `frontend/components/app-prompts.tsx` | The "Get the FlatFit app" banner and the "Don't miss a match 🔔" card. |
| Push service | `backend/src/services/push.ts` | Saves devices, sends likes, matches, messages and a daily nudge. |

### How "Install app" works

```mermaid
flowchart TD
  A[Someone opens the website] --> B{Which phone?}
  B -->|Android or Chrome| C[Browser fires 'beforeinstallprompt']
  C --> D[We show our banner with the logo]
  D -->|taps Install app| E[Browser's real install dialog]
  B -->|iPhone, Samsung, in-app browsers| F[Same banner; Install app opens the exact taps for that phone]
  F -->|iPhone| F1[Share, then Add to Home Screen, then Add]
  F -->|Android| F2[Menu ⋮, then Install app / Add to Home screen]
  E --> G[FlatFit icon on the home screen, opens full screen]
  F1 --> G
  F2 --> G
  D -->|closes it| H[Hidden for 3 days]
```

### How a notification travels

```mermaid
sequenceDiagram
  participant P as Phone (FlatFit app)
  participant API as Express API
  participant DB as Postgres
  participant PS as Push service (Google / Apple)
  Note over P: 1. Turn on
  P->>P: Ask permission (Allow)
  P->>PS: Subscribe with our PUBLIC key
  PS-->>P: Subscription (a unique URL + keys)
  P->>API: POST /push/subscribe
  API->>DB: Save in PushSub table
  Note over API: 2. Something happens (like, match, message)
  API->>API: Sign with our PRIVATE key (VAPID) and encrypt
  API->>PS: Send to the saved URL
  PS->>P: Delivers, even if the app is closed
  P->>P: Service worker shows "It's a match with Priya! 🎉"
  P->>P: Tap opens /matches
```

### When notifications are sent

| Event | Example | Rule |
|---|---|---|
| Someone likes you | "Priya wants to be your flatmate 👀" | At most one per 10 minutes |
| A match | "It's a match with Priya! 🎉" | At most one per 10 minutes |
| A chat message | "Priya sent you a message 💬" | Only when the app is closed |
| Daily nudge | "Chai + swipes = perfect break ☕" | Once a day, 10 am to 9 pm India time |

### Safety and privacy

- Push needs a login: every `/push` route uses `requireAuth`.
- The private VAPID key lives only on the server (Render settings), never in the code.
- Logout unsubscribes the device, so the next person on that phone never sees the old account's notifications.
- When a phone turns notifications off, the push service answers `410 Gone` and we delete that device.
- Deleting the account deletes all its devices (database cascade).

### Likely interview questions

- **Why not a native app?** One codebase, no store approval, instant updates, free. A PWA covers install and notifications, which is what we needed.
- **What is VAPID?** A key pair that proves the notification really comes from our server. The browser gets the public key; only our server has the private key.
- **Why a service worker?** Notifications must show when the app is closed. Only a service worker runs in the background.
- **iPhone?** Works on iOS 16.4+, but only after the app is added to the Home Screen. That is an Apple rule.
- **Why can't the iPhone button install it directly?** Apple does not let any website start an install. So on iPhone (and on Android browsers that do not offer it, like Samsung Internet) the **Install app** button opens step-by-step taps instead. The home screen icon comes from an `apple-touch-icon` (180px), so it shows the FlatFit logo, not a screenshot.
- **How do you avoid spam?** Quiet periods, messages only when you're away, one nudge a day, and never at night.

---

## Real time events

Each logged in user joins a private Socket.IO room. The server sends:

| Event | When |
|---|---|
| `message` | A new chat message |
| `typing` | The other person is typing |
| `read` | Your messages were read |
| `match` | A new match (mutual like, accepted request, or demo match) |
| `like:received` | Someone online liked or boosted you (the Accept / Decline pop-up) |
| `agreement` | The other person changed or accepted the house rules |
| `blocked`, `unblocked` | A block changed |
| `discover:refresh` | Someone in your city and gender updated their profile |

---

## API overview

All endpoints are listed in the [Swagger docs](https://flatfit-api-1.onrender.com/docs). The main ones:

| Method | Path | What it does |
|---|---|---|
| POST | `/auth/email/signup` | Create an account (no session; log in next) |
| POST | `/auth/email/signin` | Log in (returns `isNewUser` for the greeting) |
| POST | `/auth/google` | Continue with Google |
| POST | `/auth/refresh` | Get a new access token |
| POST | `/auth/logout` | End the session everywhere |
| GET | `/me` | Your profile, lifestyle and settings |
| PUT | `/me/profile`, `/me/lifestyle`, `/me/filters` | Save your profile, habits and filters |
| POST | `/me/photos/upload-url` | Get a signed link to upload a photo |
| GET | `/discover` | Your swipe deck, swipes left and boosts left |
| POST | `/swipes` | Like, pass or boost someone |
| GET | `/swipes/requests` | Match requests still waiting for your answer |
| POST | `/swipes/respond` | Accept or decline a match request |
| GET | `/matches` | Your matches |
| GET, POST | `/matches/:id/messages` | Read and send chat messages |
| GET | `/matches/:id/compatibility` | Score breakdown for a match |
| POST, PUT | `/matches/:id/agreement`, `/agreements/:id/accept` | House rules agreement |
| POST, DELETE | `/blocks`, `/blocks/:userId` | Block and unblock |
| GET | `/payments/mode` | Whether this account pays in test mode or with real money |
| POST | `/payments/order`, `/payments/verify` | Buy a plan or boost pack with Razorpay |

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

**Settings** (full list in `backend/.env.example`):

| Name | What it is |
|---|---|
| `DATABASE_URL`, `DIRECT_URL` | Postgres connection strings from Supabase |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Long random strings used to sign tokens |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | For photo uploads |
| `FRONTEND_ORIGIN` | The frontend URL, so the browser is allowed to call the API |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Optional. The Razorpay test keys. Without them payments run in mock mode |
| `RAZORPAY_LIVE_KEY_ID`, `RAZORPAY_LIVE_KEY_SECRET`, `RAZORPAY_LIVE_WEBHOOK_SECRET` | Optional. The Razorpay live keys. Real payments switch on when the first two are set |
| `TEST_PAYMENT_USERS` | Optional. Comma list of emails that always pay in test mode. The demo accounts are always included |
| `BREVO_API_KEY` | Optional. Brevo API key for email alerts (free, only needs a verified sender address) |
| `RESEND_API_KEY` | Optional. Resend API key, used when no Brevo key is set. With neither key no emails are sent |
| `EMAIL_FROM` | Optional. Sender shown on emails, for example `FlatFit <hello@yourdomain.com>` |
| `NEXT_PUBLIC_SITE_URL` | Frontend, optional. The public site address used in the sitemap and link previews |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Frontend, optional. The code from Google Search Console |
| `DEMO_USERS` | Optional. `all` (default): everyone sees demo flatmates. A comma list of emails: only those accounts get demo flatmates and planned matches, everyone else sees real people only |
| `GOOGLE_CLIENT_ID` | Optional. Google OAuth client id (the frontend uses `NEXT_PUBLIC_GOOGLE_CLIENT_ID`) |
| `ANTHROPIC_API_KEY` | Optional. Lets demo flatmates reply with Claude |

---

## Tests and checks

```bash
cd backend
npm run lint        # ESLint
npm run typecheck   # TypeScript
npm test            # 130 unit tests
```

GitHub Actions runs lint, type check, tests and a security audit for the backend, and a type check and production build for the frontend, on every push.

---

## Deployment

| Part | Where | Notes |
|---|---|---|
| Frontend | Vercel | Needs `NEXT_PUBLIC_API_URL` set to the API address |
| Backend | Render | Database migrations run automatically on every deploy |
| Keep alive | GitHub Actions | Runs every 5 minutes: pings the API so the free Render server never sleeps, checks the database (so the free Supabase project never pauses) and loads the frontend. A failed run emails the owner, so it doubles as an uptime alert |

---

## Author

Built by **Varun Kumar** ([@vkkumars1](https://github.com/vkkumars1)).
