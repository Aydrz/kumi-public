-- KuMi (Kuliah Kami) per-account task completion migration.
-- Keeps tugas, mata_kuliah, jadwal_kuliah, and semester shared across accounts,
-- while storing each account's completion status independently in public.tugas_selesai.

create table if not exists public.tugas_selesai (
  tugas_id uuid not null references public.tugas(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  selesai_pada timestamptz not null default now(),
  primary key (tugas_id, user_id)
);

create index if not exists idx_tugas_selesai_user_id
  on public.tugas_selesai(user_id);

create index if not exists idx_tugas_active_not_deleted
  on public.tugas(deadline)
  where dihapus_pada is null;

-- Backfill legacy globally-completed tasks to the last editor/creator only,
-- then reset shared tugas.status so completion is governed exclusively by public.tugas_selesai.
insert into public.tugas_selesai (tugas_id, user_id, selesai_pada)
select
  t.id,
  coalesce(t.diubah_oleh, t.dibuat_oleh) as user_id,
  coalesce(t.diubah_pada, now()) as selesai_pada
from public.tugas t
inner join public.profiles p
  on p.id = coalesce(t.diubah_oleh, t.dibuat_oleh)
where t.status = 'Selesai'
on conflict (tugas_id, user_id) do nothing;

update public.tugas
set status = 'Belum Mulai'
where status = 'Selesai';

-- Enable RLS and enforce strict per-account write authorization.
alter table public.tugas_selesai enable row level security;

drop policy if exists tugas_selesai_select_member on public.tugas_selesai;
create policy tugas_selesai_select_member on public.tugas_selesai
  for select to authenticated
  using ((select private.is_kumi_member()));

drop policy if exists tugas_selesai_insert_self on public.tugas_selesai;
create policy tugas_selesai_insert_self on public.tugas_selesai
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select private.is_kumi_member())
  );

drop policy if exists tugas_selesai_update_self on public.tugas_selesai;
create policy tugas_selesai_update_self on public.tugas_selesai
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_kumi_member())
  )
  with check (
    user_id = (select auth.uid())
    and (select private.is_kumi_member())
  );

drop policy if exists tugas_selesai_delete_self on public.tugas_selesai;
create policy tugas_selesai_delete_self on public.tugas_selesai
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_kumi_member())
  );

-- Explicit least-privilege Data API grants (RLS enforces row-level authorization).
revoke all on table public.tugas_selesai from anon;
revoke truncate on table public.tugas_selesai from authenticated;
grant select, insert, update, delete on table public.tugas_selesai to authenticated;
grant select, insert, update, delete on table public.tugas_selesai to service_role;
