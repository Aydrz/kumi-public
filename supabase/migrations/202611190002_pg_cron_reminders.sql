-- KuMi free scheduler using Supabase pg_cron + pg_net (100% free tier).
-- Before running the cron.schedule for send-reminders, store two secrets in Supabase Vault:
--   select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co', 'kumi_project_url');
--   select vault.create_secret('YOUR_LONG_RANDOM_CRON_SECRET', 'kumi_cron_secret');
-- Also set KUMI_CRON_SECRET with the exact same secret in Edge Function Secrets.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- 1. Trigger Web Push reminder evaluation every 15 minutes (also keeps DB active).
select cron.unschedule('kumi-send-reminders')
where exists (select 1 from cron.job where jobname = 'kumi-send-reminders');

select cron.schedule(
  'kumi-send-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (
      select decrypted_secret
      from vault.decrypted_secrets
      where name = 'kumi_project_url'
    ) || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-kumi-cron-secret', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'kumi_cron_secret'
      )
    ),
    body := jsonb_build_object('source', 'pg_cron', 'triggered_at', now())
  ) as request_id;
  $$
);

-- 2. Permanently purge tasks that have been soft-deleted for more than 30 days.
-- Runs daily at 19:00 UTC (03:00 WITA).
select cron.unschedule('kumi-purge-deleted-tasks')
where exists (select 1 from cron.job where jobname = 'kumi-purge-deleted-tasks');

select cron.schedule(
  'kumi-purge-deleted-tasks',
  '0 19 * * *',
  $$
  delete from public.tugas
  where dihapus_pada is not null
    and dihapus_pada < now() - interval '30 days';
  $$
);
