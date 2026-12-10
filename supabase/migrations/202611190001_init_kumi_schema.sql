-- KuMi (Kuliah Kami) initial PostgreSQL schema and strict RLS policies.
-- Designed for Supabase Free tier: all timestamps stored in UTC (timestamptz),
-- displayed and evaluated in the configured application timezone by clients and Edge Functions.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (char_length(trim(username)) >= 3),
  nama_tampil text not null check (char_length(trim(nama_tampil)) >= 1),
  jam_ringkasan_pagi time not null default '07:00',
  pengingat_aktif boolean not null default true,
  pengingat_jadwal_aktif boolean not null default true,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now()
);

create table if not exists public.semester (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(trim(nama)) >= 1),
  mulai date not null,
  selesai date not null check (selesai >= mulai),
  aktif boolean not null default false,
  dibuat_pada timestamptz not null default now()
);

create table if not exists public.mata_kuliah (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semester(id) on delete cascade,
  nama text not null check (char_length(trim(nama)) >= 1),
  kode text not null default '',
  dosen text not null default '',
  warna text not null default 'terracotta' check (
    warna in ('terracotta', 'cobalt', 'emerald', 'plum', 'teal', 'crimson', 'amber', 'slate')
  ),
  dibuat_pada timestamptz not null default now()
);

create table if not exists public.jadwal_kuliah (
  id uuid primary key default gen_random_uuid(),
  mata_kuliah_id uuid not null references public.mata_kuliah(id) on delete cascade,
  hari smallint not null check (hari between 1 and 7),
  jam_mulai time not null,
  jam_selesai time not null check (jam_selesai > jam_mulai)
);

create table if not exists public.tugas (
  id uuid primary key default gen_random_uuid(),
  mata_kuliah_id uuid references public.mata_kuliah(id) on delete set null,
  judul text not null check (char_length(trim(judul)) >= 1),
  jenis text not null default 'Tugas' check (
    jenis in ('Tugas', 'Kuis', 'UTS', 'UAS', 'Proyek', 'Makalah', 'Presentasi', 'Praktikum')
  ),
  catatan text not null default '',
  deadline timestamptz not null,
  prioritas text not null default 'Sedang' check (prioritas in ('Rendah', 'Sedang', 'Tinggi')),
  status text not null default 'Belum Mulai' check (status in ('Belum Mulai', 'Dikerjakan', 'Selesai')),
  link jsonb not null default '[]'::jsonb check (jsonb_typeof(link) = 'array'),
  pengingat_menit jsonb not null default '[4320, 1440, 180, 60]'::jsonb check (jsonb_typeof(pengingat_menit) = 'array'),
  dibuat_oleh uuid references public.profiles(id) on delete set null,
  diubah_oleh uuid references public.profiles(id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  diubah_pada timestamptz not null default now(),
  dihapus_pada timestamptz
);

create table if not exists public.subtugas (
  id uuid primary key default gen_random_uuid(),
  tugas_id uuid not null references public.tugas(id) on delete cascade,
  teks text not null check (char_length(trim(teks)) >= 1),
  selesai boolean not null default false,
  urutan integer not null default 0
);

create table if not exists public.pengingat_terkirim (
  id uuid primary key default gen_random_uuid(),
  tugas_id uuid references public.tugas(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  jenis text not null,
  referensi_kunci text not null default '',
  dikirim_pada timestamptz not null default now(),
  constraint pengingat_terkirim_dedup_key unique (user_id, jenis, referensi_kunci)
);

create table if not exists public.langganan_push (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  kunci jsonb not null,
  perangkat text not null default '',
  dibuat_pada timestamptz not null default now()
);

-- Indexes for all FKs and frequent queries
create index if not exists idx_semester_aktif on public.semester(aktif);
create index if not exists idx_mata_kuliah_semester_id on public.mata_kuliah(semester_id);
create index if not exists idx_jadwal_kuliah_mata_kuliah_id on public.jadwal_kuliah(mata_kuliah_id);
create index if not exists idx_jadwal_kuliah_hari on public.jadwal_kuliah(hari);
create index if not exists idx_tugas_mata_kuliah_id on public.tugas(mata_kuliah_id);
create index if not exists idx_tugas_dibuat_oleh on public.tugas(dibuat_oleh);
create index if not exists idx_tugas_diubah_oleh on public.tugas(diubah_oleh);
create index if not exists idx_tugas_active_deadline
  on public.tugas(deadline)
  where dihapus_pada is null and status <> 'Selesai';
create index if not exists idx_tugas_deleted_at
  on public.tugas(dihapus_pada)
  where dihapus_pada is not null;
create index if not exists idx_subtugas_tugas_id_urutan on public.subtugas(tugas_id, urutan);
create index if not exists idx_pengingat_terkirim_tugas_id on public.pengingat_terkirim(tugas_id);
create index if not exists idx_pengingat_terkirim_user_id on public.pengingat_terkirim(user_id);
create index if not exists idx_langganan_push_user_id on public.langganan_push(user_id);

-- Automatic updated_at trigger
create or replace function public.touch_diubah_pada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.diubah_pada := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_touch_diubah_pada on public.profiles;
create trigger trg_profiles_touch_diubah_pada
  before update on public.profiles
  for each row execute function public.touch_diubah_pada();

drop trigger if exists trg_tugas_touch_diubah_pada on public.tugas;
create trigger trg_tugas_touch_diubah_pada
  before update on public.tugas
  for each row execute function public.touch_diubah_pada();

-- Membership guard in unexposed private schema
create or replace function private.is_kumi_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
  );
$$;

revoke all on function private.is_kumi_member() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_kumi_member() to authenticated;

-- Enable RLS on all 8 tables
alter table public.profiles enable row level security;
alter table public.semester enable row level security;
alter table public.mata_kuliah enable row level security;
alter table public.jadwal_kuliah enable row level security;
alter table public.tugas enable row level security;
alter table public.subtugas enable row level security;
alter table public.pengingat_terkirim enable row level security;
alter table public.langganan_push enable row level security;

-- Profiles: both registered members can read both profiles for creator attribution; each updates own settings.
drop policy if exists profiles_select_member on public.profiles;
create policy profiles_select_member on public.profiles
  for select to authenticated
  using ((select private.is_kumi_member()));

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and (select private.is_kumi_member()))
  with check (id = (select auth.uid()) and (select private.is_kumi_member()));

-- Shared tables: both registered KuMi members have shared read/write access.
drop policy if exists semester_member_all on public.semester;
create policy semester_member_all on public.semester
  for all to authenticated
  using ((select private.is_kumi_member()))
  with check ((select private.is_kumi_member()));

drop policy if exists mata_kuliah_member_all on public.mata_kuliah;
create policy mata_kuliah_member_all on public.mata_kuliah
  for all to authenticated
  using ((select private.is_kumi_member()))
  with check ((select private.is_kumi_member()));

drop policy if exists jadwal_kuliah_member_all on public.jadwal_kuliah;
create policy jadwal_kuliah_member_all on public.jadwal_kuliah
  for all to authenticated
  using ((select private.is_kumi_member()))
  with check ((select private.is_kumi_member()));

drop policy if exists tugas_member_all on public.tugas;
create policy tugas_member_all on public.tugas
  for all to authenticated
  using ((select private.is_kumi_member()))
  with check ((select private.is_kumi_member()));

drop policy if exists subtugas_member_all on public.subtugas;
create policy subtugas_member_all on public.subtugas
  for all to authenticated
  using ((select private.is_kumi_member()))
  with check ((select private.is_kumi_member()));

drop policy if exists pengingat_terkirim_member_select on public.pengingat_terkirim;
create policy pengingat_terkirim_member_select on public.pengingat_terkirim
  for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_kumi_member()));

drop policy if exists langganan_push_member_all on public.langganan_push;
create policy langganan_push_member_all on public.langganan_push
  for all to authenticated
  using (user_id = (select auth.uid()) and (select private.is_kumi_member()))
  with check (user_id = (select auth.uid()) and (select private.is_kumi_member()));

-- Explicit least-privilege Data API table grants (RLS enforces row-level authorization)
revoke all on all tables in schema public from anon;
revoke truncate on all tables in schema public from authenticated;

grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table
  public.semester,
  public.mata_kuliah,
  public.jadwal_kuliah,
  public.tugas,
  public.subtugas,
  public.langganan_push
to authenticated;
grant select on table public.pengingat_terkirim to authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage on schema private to authenticated, service_role;
grant execute on function private.is_kumi_member() to authenticated, service_role;
