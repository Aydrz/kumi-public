# PRODUCT.md

## Product Identity
- **App Name:** KuMi
- **Subtitle:** Shared Class Schedule & Task Tracker (`Kuliah Kami`)
- **Goal:** Responsive web app and Progressive Web App (PWA) enabling multiple accounts to collaborate on shared coursework tasks and weekly class schedules.
- **Interface Language:** Clean, concise everyday Indonesian for end-user workflows (customizable in UI source).

## Users and Access Model
- **Accounts (Zero Default Passwords):**
  - In **Local Demo Mode** (without Supabase environment variables), users create local accounts directly in the browser with passwords of at least 10 characters (salted and hashed locally using `PBKDF2-SHA256`). Multiple accounts can be registered locally to verify multi-user behavior.
  - In **Cloud Mode (Supabase)**, accounts authenticate via Supabase Authentication and map to `public.profiles`.
- **Data Ownership:** Task lists, courses, semesters, and weekly schedules are shared across all registered workspace members. Completion state lives per user in `public.tugas_selesai`: marking a task done on one account leaves it pending for teammates until they mark it themselves.
- **Creator & Editor Attribution:** Task cards and detail sheets display creator and last-editor display names.
- **Workspace Access:** Username/email and password sign-in (`>= 10` characters) unlocks the workspace directly without a secondary PIN lock. Sessions remain active until sign-out or expiration.

## Feature Scope
- **Home:** Live clock and date card matching `VITE_TIMEZONE`, active and overdue counters, and prioritized pending tasks.
- **Tasks:** Quick-add on `Enter`, automatic grouping (`Overdue`, `Today`, `Tomorrow`, `This Week`, `Later`, `Completed`), filtering by course/type, deadline/recency sorting, keyword search, swipe-right completion toggle (with Undo toast), swipe-left soft deletion, task detail inspection, and multiple URL links.
- **Schedule:** Upcoming class session detector and full Monday-to-Sunday weekly grid for the active semester.
- **Calendar:** Month and week views displaying course-colored indicators for due dates and class times plus day-tap agendas.
- **Courses:** Semester archival controls, course CRUD (title, code/class, instructor, 8 label tokens), multi-slot weekly class schedules, and per-course detail views.
- **Settings:** Theme (`Light`, `Dark`, `System`), active profile display name update, full member CRUD (`Add User`, member list, `Edit` username/display name/optional password, `Delete` non-self account preserving shared tasks via `dibuatOleh: null`) restricted to admin accounts (`VITE_ADMIN_USERNAMES` / `ADMIN_USERNAMES`, or the first created user in Local Demo Mode), Web Push reminders & morning digest time, iOS/iPadOS Home Screen guide, JSON backup export/restore with pre-restore backup guard, 30-day **Recently Deleted** recovery, password updates, and sign-out.

## Timezone and Reliability
- All timestamps store in UTC (`timestamptz`) and format according to the configured IANA timezone (`VITE_TIMEZONE`, defaulting to `Asia/Jakarta` / WIB, configurable to `Asia/Makassar` / WITA, `Asia/Jayapura` / WIT, or any zone).
- Scheduled Web Push reminders run every 15 minutes via Supabase Edge Function `send-reminders` and `pg_cron`, paired with an optional GitHub Actions keep-alive workflow to keep Supabase Free tier active.
- **Dual Adapter Seam:** Automatically connects to Supabase when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` exist, or falls back transparently to browser `LocalDemoAdapter` with zero server dependencies.
