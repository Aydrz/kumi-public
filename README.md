<div align="center">

<p>
  <img src="public/icons/icon.svg" alt="KuMi Logo" width="80" height="80" />
</p>

<h1>KuMi (Kuliah Kami)</h1>

<p><strong>A shared university task and weekly class schedule web app (PWA) with per-account task completion.</strong></p>

<p>
  <a href="https://github.com/Aydrz/kumi-public/releases/latest"><img src="https://img.shields.io/badge/Release-v1.0.0-18181B?style=flat-square&logo=github&logoColor=FFFFFF" alt="Release v1.0.0" /></a>
  <img src="https://img.shields.io/badge/React-19-18181B?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-18181B?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Vite-6-18181B?style=flat-square&logo=vite&logoColor=646CFF" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-18181B?style=flat-square&logo=tailwindcss&logoColor=06B6D4" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-18181B?style=flat-square&logo=supabase&logoColor=3ECF8E" alt="Supabase" />
  <img src="https://img.shields.io/badge/PWA-Web_Push-C2410C?style=flat-square" alt="PWA Web Push" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-15803D?style=flat-square" alt="MIT License" /></a>
</p>

<p>
  <a href="https://github.com/Aydrz/kumi-public/releases/latest">
    <img src="https://img.shields.io/badge/Download-KuMi_v1.0.0_PWA_ZIP-0F172A?style=for-the-badge&logo=github&logoColor=FFFFFF" alt="Download KuMi v1.0.0 PWA ZIP" />
  </a>
  &nbsp;
  <a href="https://github.com/Aydrz/kumi-public/releases/download/v1.0.0/kumi-public-promo.mp4">
    <img src="https://img.shields.io/badge/Watch-Promo_Video_(25s)-1E6BF1?style=for-the-badge" alt="Watch KuMi Promo Video" />
  </a>
</p>

<p>
  <a href="#promo-video">Preview</a> &middot;
  <a href="#operating-modes">Modes</a> &middot;
  <a href="#core-features">Features</a> &middot;
  <a href="#tech-stack">Stack</a> &middot;
  <a href="#local-quick-start-local-demo-mode">Quick Start</a> &middot;
  <a href="#self-hosted-production-setup-supabase">Supabase Setup</a> &middot;
  <a href="#testing-and-build">Tests</a>
</p>

</div>

**KuMi (Kuliah Kami)** is a responsive web app and Progressive Web App (PWA) for tracking shared university assignments, weekly class schedules, academic calendars, and semester archives in one workspace. The in-app interface is written in Bahasa Indonesia.

Semesters, courses, class schedules, and assignments are shared across all members in the same workspace, while **task completion is tracked per account**. When one member checks off an assignment, other members still see it as unfinished until they mark it done themselves.

> [!NOTE]
> This public edition contains no private database credentials, campus data, preconfigured accounts, or default passwords. Try it in the browser using local accounts or connect your own Supabase project.

---

## Promo Video

<p align="center">
  <a href="https://github.com/Aydrz/kumi-public/releases/download/v1.0.0/kumi-public-promo.mp4">
    <img src="docs/media/kumi-public-preview.gif" alt="KuMi (Kuliah Kami) 25-Second Promo Video Preview" width="100%" />
  </a>
</p>

<p align="center">
  <sub>Auto-playing animated preview. Click the preview to watch or download the full 1080p HD MP4 with audio (<a href="https://github.com/Aydrz/kumi-public/releases/download/v1.0.0/kumi-public-promo.mp4">Direct HD MP4</a> | <a href="docs/media/kumi-public-promo.mp4">Repository MP4</a>).</sub>
</p>

## Operating Modes

KuMi uses a dual repository adapter (`src/data/supabaseAdapter.ts` and `src/data/localDemoAdapter.ts`):

| Mode | Trigger | Data Storage | Authentication |
| :--- | :--- | :--- | :--- |
| **Local Demo Mode** | `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are empty | Browser `localStorage` | Users create their own local accounts on the login screen (min. 10-character password hashed with `PBKDF2-SHA256`). No default password exists. |
| **Cloud Mode (Supabase)** | `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured | Supabase PostgreSQL with Row Level Security (RLS) | Users sign in via Supabase Auth using accounts created in your own Supabase project. |

---

## Core Features

### 1. Shared Workspace, Per-Account Completion
- Semesters, courses, schedules, subtasks, and task details are shared across all accounts.
- The `public.tugas_selesai` table isolates completion state per user, and the task detail sheet displays who has already finished each task.
- Scheduled Web Push reminders stop only for accounts that have completed the task.

### 2. Dashboard and Fast Task Management
- Split frosted-glass date card (`FrostedDateCard`) with a live clock in the configured IANA timezone (`VITE_TIMEZONE`), unfinished task summary, and overdue counter.
- Quick task creation via `Enter`, automatic deadline grouping (`Terlambat`, `Hari ini`, `Besok`, `Minggu ini`, `Nanti`, `Selesai`), course and task-type filters, title/note search, and sorting by nearest deadline or newest.
- Swipe right to toggle completion (with an Undo toast action) and swipe left to move tasks to the 30-day trash.

### 3. Weekly Schedule and Academic Calendar
- **Schedule view:** Displays upcoming class sessions calculated from the current day and time, followed by a weekly breakdown from Monday through Sunday for the active semester.
- **Calendar view:** Supports Month and Week layouts with course-colored indicators for assignment deadlines and recurring class sessions within the active semester date range.

### 4. Semesters and Courses
- Manage multiple semesters with one active semester and archived previous terms.
- Full CRUD for courses (name, class code, lecturer, 8 WCAG AA color tokens for light and dark themes) and multi-session weekly schedules.

### 5. Account Security, Profile Rename, and Full Admin User CRUD
- Account passwords require at least 10 characters (hashed locally with `PBKDF2-SHA256` and a random 16-byte salt in Local Demo Mode, or managed by Supabase Auth in Cloud Mode).
- Signing in takes you directly to the workspace without an extra post-login PIN screen, and active sessions stay open across reloads until you sign out or the session expires.
- Every active account can rename its display name (`Ubah nama`) and update its password from Settings.
- Workspace admins (configured via `VITE_ADMIN_USERNAMES` and Edge Function secret `ADMIN_USERNAMES`, or the first local account in Local Demo Mode) get full member CRUD in Settings via **Kelola Anggota**: **Create** (`Tambahkan User`), **Read** member list, **Update** username/display name/optional password (`Ubah`), and **Delete** non-self members (`Hapus`, safely nullifying task authorship while keeping shared tasks intact) backed by the `admin-create-user` Edge Function.

### 6. JSON Backup, 30-Day Soft Delete, and Web Push PWA
- **JSON Backup and Restore:** Strict schema validation (`src/core/backupSchema.ts`) with an automatic safety backup download before overwriting existing data.
- **Recently Deleted (30 Days):** Deleted tasks stay recoverable for 30 days before permanent cleanup.
- **PWA and Web Push:** Installable to mobile and desktop home screens with scheduled notifications (3 days before, 1 day before, 30 minutes before class, and daily morning summary) powered by a Supabase Edge Function and `pg_cron`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| Frontend | React 19, TypeScript 5.7, Vite 6 |
| Styling and Motion | Tailwind CSS v4, Framer Motion 12, `@fontsource/montserrat`, `@fontsource/poppins` |
| PWA and Service Worker | `vite-plugin-pwa`, Workbox (`injectManifest`) |
| Cloud Backend (Optional) | Supabase (PostgreSQL, Auth, RLS, Vault, `pg_cron`, Deno Edge Functions) |
| Testing | Vitest 3, React Testing Library, jsdom |

---

## Project Structure

```text
.
├── .env.example                                  # Environment template (no secrets)
├── .github/workflows/keep-alive.yml              # Optional Supabase Free-tier keep-alive workflow
├── LICENSE                                       # MIT License
├── DESIGN.md                                     # Visual tokens, typography, and layout specs
├── PRODUCT.md                                    # Product scope and behavior specification
├── index.html                                    # HTML entry and early theme bootstrap
├── public/icons/                                 # App and PWA icons
├── src/
│   ├── App.tsx                                   # Main router and workspace layout
│   ├── components/                               # Reusable UI components
│   ├── context/AppContext.tsx                    # App state, auth session, and CRUD actions
│   ├── core/
│   │   ├── appDate.ts                            # IANA timezone conversion and weekly schedule logic
│   │   ├── backupSchema.ts                       # Backup JSON v1 creation and validation
│   │   ├── courseColors.ts                       # 8 WCAG AA course color tokens
│   │   └── motion.ts                             # Spring animation presets
│   ├── data/
│   │   ├── localDemoAdapter.ts                   # Browser-local adapter with user-created accounts
│   │   ├── pushClient.ts                         # Browser Web Push subscription helpers
│   │   ├── repository.ts                         # Repository interface and username email mapping
│   │   └── supabaseAdapter.ts                    # Supabase PostgreSQL and Auth adapter
│   ├── pages/                                    # Dashboard, Tasks, Schedule, Calendar, Courses, Settings, Login
│   ├── styles/                                   # Light/dark theme CSS tokens and base styles
│   ├── sw.ts                                     # Service worker precaching and push event handlers
│   └── types/domain.ts                           # Domain TypeScript types
├── supabase/
│   ├── migrations/
│   │   ├── 202611190001_init_kumi_schema.sql     # Core tables, RLS policies, and triggers
│   │   ├── 202611190002_pg_cron_reminders.sql    # pg_cron + Vault schedule and 30-day cleanup
│   │   └── 202611210001_per_user_task_completion.sql # Per-account completion table and RLS
│   ├── functions/
│   │   ├── admin-create-user/index.ts            # Admin-only Edge Function for member CRUD (create, update, delete)
│   │   └── send-reminders/index.ts               # Scheduled Web Push Edge Function
│   └── seed_example.sql                          # Placeholder SQL template for profiles and sample courses
└── tests/                                        # 5 unit and UI integration test suites
```

---

## Local Quick Start (Local Demo Mode)

Prerequisites: **Node.js 20+** and **npm**.

```bash
git clone https://github.com/Aydrz/kumi-public.git
cd kumi-public
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

1. Without `.env.local`, KuMi starts automatically in **Local Demo Mode**.
2. Create your first local account on the welcome screen (display name, username, and a password of at least 10 characters) to enter the workspace directly.
3. To test **per-account task completion**, go to Settings -> Sign Out, switch to the Create Account tab, register a second local account, and toggle completion on the same task.

---

## Environment Variables

Copy `.env.example` to `.env.local` to connect KuMi to your own Supabase project:

```bash
cp .env.example .env.local
```

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Cloud Mode | *(empty)* | Your Supabase project URL (`https://<project-ref>.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Cloud Mode | *(empty)* | Your Supabase Anon or Publishable API key. |
| `VITE_VAPID_PUBLIC_KEY` | Optional | *(empty)* | Public VAPID key for Web Push notifications. |
| `VITE_TIMEZONE` | Optional | `Asia/Jakarta` | IANA timezone (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`, etc.). |
| `VITE_TIMEZONE_LABEL` | Optional | *(auto)* | Short timezone label (auto-resolved for `WIB`/`WITA`/`WIT` and standard IANA zones). |
| `VITE_AUTH_EMAIL_DOMAIN` | Optional | `kumi.local` | Internal email domain used when signing in with a bare username (without `@`). |
| `VITE_ADMIN_USERNAMES` | Optional | *(empty)* | Comma-separated admin usernames allowed to manage member CRUD in Settings (must match Edge Function secret `ADMIN_USERNAMES`). |

---

## Self-Hosted Production Setup (Supabase)

### 1. Create a Project and Run SQL Migrations
1. Create a new project on [Supabase](https://supabase.com/).
2. Open the **SQL Editor** and run all three migration files in order:
   - `supabase/migrations/202611190001_init_kumi_schema.sql`
   - `supabase/migrations/202611190002_pg_cron_reminders.sql`
   - `supabase/migrations/202611210001_per_user_task_completion.sql`

### 2. Create User Accounts and Profiles
1. Under **Authentication -> Providers -> Email**, disable public sign-up if your workspace is private, or check **Auto Confirm User** when creating users manually.
2. Under **Authentication -> Users -> Add user**, create member accounts with strong passwords (at least 10 characters).
   - To allow short username sign-in (such as `rina`), create the user with `<username>@<VITE_AUTH_EMAIL_DOMAIN>` (default: `rina@kumi.local`). Standard email addresses also work directly.
3. Open `supabase/seed_example.sql`, replace all `<...>` placeholders with your own account details, and run it in the **SQL Editor**.

### 3. Web Push and Edge Function (Optional)
1. Generate your own VAPID key pair locally:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Set the generated `Public Key` as `VITE_VAPID_PUBLIC_KEY` in `.env.local` and your hosting provider.
3. Deploy the `send-reminders` Edge Function to your Supabase project and configure these secrets (via `supabase secrets set` or Supabase Vault):
   - `KUMI_CRON_SECRET`: random token used to authenticate cron invocations.
   - `VAPID_PUBLIC_KEY`: your public VAPID key.
   - `VAPID_PRIVATE_KEY`: your private VAPID key.
   - `VAPID_SUBJECT`: contact URI for Web Push (for example, `mailto:admin@example.com`).
   - `APP_TIMEZONE` *(optional)*: IANA timezone used by the Edge Function (default `Asia/Jakarta`).
4. Store your project URL and cron secret in Supabase Vault so `pg_cron` can invoke the Edge Function every 15 minutes:
   ```sql
   select vault.create_secret('https://<PROJECT_REF>.supabase.co', 'kumi_project_url');
   select vault.create_secret('<RANDOM_CRON_SECRET>', 'kumi_cron_secret');
   ```

---

## Deploying to Vercel and Keep-Alive

### Vercel Deployment
1. Import this repository into [Vercel](https://vercel.com/) with the **Vite** framework preset (`vercel.json` already configures SPA rewrites and Service Worker cache headers).
2. Add your environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`, `VITE_TIMEZONE`) in the Vercel project settings.
3. Deploy to production.

### Supabase Free-Tier Keep-Alive (Optional)
The workflow in `.github/workflows/keep-alive.yml` pings your Supabase Auth health endpoint every 3 days to prevent Free-tier auto-pausing. Add two GitHub **Repository Secrets** to enable it:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

---

## Testing and Build

```bash
npm run typecheck   # TypeScript type verification
npm test            # Run all Vitest unit and UI integration tests
npm run build       # Production Vite build and PWA Service Worker bundle
```

| Test Suite | Coverage |
| :--- | :--- |
| `tests/accountManagementUi.test.tsx` | Active account display-name renaming, admin-gated full member CRUD (create, update, delete + task preservation), and allowlist protection via SettingsPage. |
| `tests/appDate.test.ts` | UTC-to-IANA timezone round-trips (`WIB`/`WITA`/`WIT`), deadline grouping, calendar grids, and weekly schedule resolution. |
| `tests/backupSchema.test.ts` | JSON v1 backup export/import validation, legacy compatibility, and stale-backup detection. |
| `tests/localDemoAdapter.test.ts` | Zero-default local account registration and PBKDF2 sign-in, CRUD lifecycle, soft delete, and per-account completion. |
| `tests/perUserCompletionUi.test.tsx` | End-to-end `AppProvider` + `TaskDetailSheet` verification of per-account completion isolation. |

---

## Public Release Privacy and Security

- Contains no `.env` files, API keys, private database URLs, or private Git commit history.
- Contains no hardcoded accounts or default passwords in application code or SQL files.
- Sample courses, lecturers, and assignments in Local Demo Mode are fictional and stored only in the local browser.

---

## License

Released under the **MIT License**. See [LICENSE](./LICENSE) for details.
