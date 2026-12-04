# Pomo.Material v6 🎯

A minimalist, multi-user Pomodoro focus timer with a task manager, built with React, Tailwind CSS and Upstash Redis. Works as a guest (data stays in your browser) or with a cloud account that syncs across devices. Installable as a PWA.

---

## ✨ Features

* **Reliable timer:** driven by an absolute end time and a Web Worker, so it stays accurate when the window is minimized or the tab is in the background. Survives page reloads. The countdown also shows in the tab title.
* **Full Pomodoro cycle:** focus / short break / long break (after N sessions), optional auto-start of the next interval, all configurable.
* **Task-aware focus:** pin a task to the timer; completed focus time is tracked per task.
* **Task management:** add, edit, delete, complete and **restore** tasks; categories; priority and due dates with overdue highlighting; sort by priority, due date or **manual drag-and-drop**; an "All / Today" filter.
* **Statistics:** last-7-days completion chart (proportional priority breakdown), plus focus sessions and minutes.
* **Alerts:** end-of-interval chime and desktop notification, task-completion chime, and periodic pending-task reminders. Notification permission is requested on first Start (or from the settings panel).
* **Accounts or guest mode:** guests can later "Sign up to sync" and their data is carried over.
* **Keyboard:** `Space` starts / pauses the timer.
* **Offline-capable PWA** (service worker caches the app shell; API calls always hit the network).

## 🔐 Security model

* Passwords are hashed with PBKDF2-SHA512 (210,000 iterations, per-user salt) and compared in constant time. Older, weaker hashes are upgraded automatically at next login.
* The browser never stores your password: sign-in returns a random **session token** (30-day sliding expiry; only its SHA-256 is stored server-side). Sign Out revokes it.
* Login and sign-up are **rate limited**; request payloads are validated and size-limited.
* Sign-up username claims are atomic (`SET NX`).
* Saves are **version-checked**: if another device saved first, the latest data is loaded instead of silently overwritten.

---

## 🛠️ Tech Stack

* **Frontend:** React 19 + Vite, Tailwind CSS (compiled at build time), Lucide icons
* **Backend:** Vercel serverless function (`api/sync.js`)
* **Database:** Upstash Redis

## 🗄️ Redis keys

| Key | Contents |
| --- | --- |
| `pomo_user:[username]` | `{ salt, hash, iter }` |
| `pomo_session:[sha256(token)]` | username (TTL 30 days) |
| `pomo_data:[username]` | `{ tasks, completedTasks, buckets, preferences, focusLog, version }` |
| `pomo_rl:*` | rate-limit counters (short TTL) |

Legacy `pomo_tasks:` / `pomo_completed:` / `pomo_buckets:` keys from v3–v5 are read as a fallback and migrated on the first save.

---

## 🚀 Development

```bash
npm install
npm run dev      # Vite dev server (guest mode works; /api needs Vercel)
npm test         # vitest: API + utility tests
npm run lint     # ESLint
npm run build    # production build into dist/
```

To run the API locally, use `vercel dev` with `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` set.

## ☁️ Deployment

1. In your Vercel project, add a **Upstash Redis** database under **Storage** (this injects `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`).
2. Push to `main`; Vercel builds the Vite app and deploys `api/sync.js` as a serverless function.

> Upgrading from v5: existing users stay signed in only until their next request: sessions now use tokens, so they will be asked to sign in once. Their data and passwords carry over.

## 📂 Layout

```text
├── api/sync.js                  # Auth (sign up / log in / log out), sessions, cloud load & save
├── public/                      # manifest, icons, service worker
├── src/
│   ├── App.jsx                  # Composition: session, timer, reminders, task actions
│   ├── api.js                   # fetch helpers
│   ├── alerts.js                # chimes + desktop notifications
│   ├── utils.js                 # dates, formatting, defaults, normalisation
│   ├── hooks/
│   │   ├── usePomodoro.js       # timer engine (worker-driven, persisted)
│   │   └── useWorkspaceData.js  # load / debounced save / conflict handling
│   └── components/              # AuthGate, TimerPanel, TaskPanel, StatsView, ProjectFooter
└── tests/                       # vitest suites
```
