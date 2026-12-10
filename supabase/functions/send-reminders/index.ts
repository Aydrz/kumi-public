// Supabase Edge Function: send-reminders
// Invoked every 15 minutes by pg_cron + pg_net to send Web Push reminders
// using the configured APP_TIMEZONE (default: Asia/Jakarta).

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import postgres from 'npm:postgres@3.4.5';
import webpush from 'npm:web-push@3.6.7';

const DEFAULT_TIMEZONE = 'Asia/Jakarta';

const WEEKDAY_EN_TO_ISO: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7
};

const KNOWN_TZ_LABELS: Record<string, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Pontianak': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT'
};

interface ProfileRow {
  id: string;
  username: string;
  nama_tampil: string;
  jam_ringkasan_pagi: string;
  pengingat_aktif: boolean;
  pengingat_jadwal_aktif: boolean;
}

interface PushSubRow {
  id: string;
  user_id: string;
  endpoint: string;
  kunci: { p256dh?: string; auth?: string };
}

interface TaskRow {
  id: string;
  judul: string;
  deadline: string;
  pengingat_menit: number[] | null;
  mata_kuliah: { nama?: string } | null;
}

interface TaskCompletionRow {
  tugas_id: string;
  user_id: string;
}

interface ScheduleRow {
  id: string;
  hari: number;
  jam_mulai: string;
  jam_selesai: string;
  mata_kuliah: {
    nama?: string;
    kode?: string;
    semester?: { aktif?: boolean; mulai?: string; selesai?: string } | null;
  } | null;
}

interface RuntimeSecrets {
  cronSecret: string;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
}

function getConfiguredTimezone(): string {
  const raw = Deno.env.get('APP_TIMEZONE')?.trim();
  if (!raw) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: raw }).format(new Date());
    return raw;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function getTimezoneLabel(timeZone: string): string {
  const explicit = Deno.env.get('APP_TIMEZONE_LABEL')?.trim();
  if (explicit) return explicit;
  if (KNOWN_TZ_LABELS[timeZone]) return KNOWN_TZ_LABELS[timeZone];
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short'
    }).formatToParts(new Date());
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
  } catch {
    return 'WIB';
  }
}

function getAdminApiKey(): string | undefined {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  const rawSecretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (rawSecretKeys) {
    try {
      const parsed = JSON.parse(rawSecretKeys) as Record<string, string>;
      return parsed.default ?? Object.values(parsed)[0];
    } catch {
      return undefined;
    }
  }
  return Deno.env.get('SUPABASE_SECRET_KEY');
}

async function loadRuntimeSecrets(): Promise<RuntimeSecrets> {
  let cronSecret = Deno.env.get('KUMI_CRON_SECRET') ?? '';
  let vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
  let vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
  let vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? '';

  if (!cronSecret || !vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    const dbUrl = Deno.env.get('SUPABASE_DB_URL');
    if (dbUrl) {
      const sql = postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 5 });
      try {
        const rows = await sql<{ name: string; decrypted_secret: string }[]>`
          select name, decrypted_secret
          from vault.decrypted_secrets
          where name in (
            'kumi_cron_secret',
            'kumi_vapid_public_key',
            'kumi_vapid_private_key',
            'kumi_vapid_subject'
          )
        `;
        const byName = new Map(rows.map((r) => [r.name, r.decrypted_secret]));
        cronSecret = cronSecret || byName.get('kumi_cron_secret') || '';
        vapidPublicKey = vapidPublicKey || byName.get('kumi_vapid_public_key') || '';
        vapidPrivateKey = vapidPrivateKey || byName.get('kumi_vapid_private_key') || '';
        vapidSubject = vapidSubject || byName.get('kumi_vapid_subject') || '';
      } finally {
        await sql.end({ timeout: 2 });
      }
    }
  }

  return {
    cronSecret,
    vapidPublicKey,
    vapidPrivateKey,
    vapidSubject
  };
}

function toLocalDateParts(nowUtc: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23'
  });

  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(nowUtc)) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const rawHour = Number(map.hour);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute);
  const weekday = WEEKDAY_EN_TO_ISO[map.weekday] ?? 1;
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return { year, month, day, hour, minute, weekday, dateKey, minutesOfDay: hour * 60 + minute };
}

function parseHhMmToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map((part) => Number(part));
  return (Number.isFinite(h) ? h : 7) * 60 + (Number.isFinite(m) ? m : 0);
}

function formatDeadlineOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes >= 1440) return `${Math.round(offsetMinutes / 1440)} hari lagi`;
  return `${Math.max(1, Math.round(offsetMinutes / 60))} jam lagi`;
}

function isWithinSemesterRange(
  semester: { aktif?: boolean; mulai?: string; selesai?: string } | null | undefined,
  dateKey: string
): boolean {
  if (!semester?.aktif) return false;
  if (semester.mulai && dateKey < semester.mulai) return false;
  if (semester.selesai && dateKey > semester.selesai) return false;
  return true;
}

Deno.serve(async (req: Request) => {
  const secrets = await loadRuntimeSecrets();
  const receivedSecret = req.headers.get('x-kumi-cron-secret') ?? '';

  if (!secrets.cronSecret || receivedSecret !== secrets.cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const adminKey = getAdminApiKey();
  if (
    !supabaseUrl ||
    !adminKey ||
    !secrets.vapidPublicKey ||
    !secrets.vapidPrivateKey ||
    !secrets.vapidSubject
  ) {
    return new Response(
      JSON.stringify({ error: 'Missing SUPABASE or VAPID configuration (including VAPID_SUBJECT)' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  webpush.setVapidDetails(secrets.vapidSubject, secrets.vapidPublicKey, secrets.vapidPrivateKey);

  const supabase = createClient(supabaseUrl, adminKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const timeZone = getConfiguredTimezone();
  const tzLabel = getTimezoneLabel(timeZone);
  const now = new Date();
  const localNow = toLocalDateParts(now, timeZone);

  const [
    { data: profiles },
    { data: pushSubs },
    { data: tasks },
    { data: completions },
    { data: schedules }
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, nama_tampil, jam_ringkasan_pagi, pengingat_aktif, pengingat_jadwal_aktif'),
    supabase.from('langganan_push').select('id, user_id, endpoint, kunci'),
    supabase
      .from('tugas')
      .select('id, judul, deadline, pengingat_menit, mata_kuliah(nama)')
      .is('dihapus_pada', null),
    supabase.from('tugas_selesai').select('tugas_id, user_id'),
    supabase
      .from('jadwal_kuliah')
      .select('id, hari, jam_mulai, jam_selesai, mata_kuliah(nama, kode, semester(aktif, mulai, selesai))')
      .eq('hari', localNow.weekday)
  ]);

  const activeProfiles = (profiles ?? []) as ProfileRow[];
  const allSubs = (pushSubs ?? []) as PushSubRow[];
  const allActiveTasks = (tasks ?? []) as TaskRow[];
  const completedKeys = new Set<string>(
    ((completions ?? []) as TaskCompletionRow[]).map((row) => `${row.user_id}:${row.tugas_id}`)
  );
  const todaySchedules = ((schedules ?? []) as ScheduleRow[]).filter((s) =>
    isWithinSemesterRange(s.mata_kuliah?.semester, localNow.dateKey)
  );

  let sentCount = 0;
  let removedExpiredSubs = 0;

  async function trySendPush(
    profileId: string,
    jenis: string,
    referensiKunci: string,
    tugasId: string | null,
    payload: { title: string; body: string; url: string; tag: string }
  ) {
    const subsForUser = allSubs.filter((sub) => sub.user_id === profileId);
    if (subsForUser.length === 0) return;

    const { error: dedupError } = await supabase.from('pengingat_terkirim').insert({
      tugas_id: tugasId,
      user_id: profileId,
      jenis,
      referensi_kunci: referensiKunci
    });
    if (dedupError) return;

    for (const sub of subsForUser) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.kunci?.p256dh ?? '',
              auth: sub.kunci?.auth ?? ''
            }
          },
          JSON.stringify(payload)
        );
        sentCount += 1;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from('langganan_push').delete().eq('id', sub.id);
          removedExpiredSubs += 1;
        }
      }
    }
  }

  for (const profile of activeProfiles) {
    if (!profile.pengingat_aktif) continue;

    // Evaluate completion per account so finishing a task stops reminders only for that account.
    const userUnfinishedTasks = allActiveTasks.filter(
      (task) => !completedKeys.has(`${profile.id}:${task.id}`)
    );

    for (const task of userUnfinishedTasks) {
      const minutesLeft = (new Date(task.deadline).getTime() - now.getTime()) / 60000;
      if (minutesLeft <= 0) continue;

      const offsets = Array.isArray(task.pengingat_menit)
        ? task.pengingat_menit
        : [4320, 1440, 180, 60];

      for (const offset of offsets) {
        const tolerance = offset >= 1440 ? 20 : 12;
        if (minutesLeft <= offset && minutesLeft >= Math.max(0, offset - tolerance)) {
          const courseName = task.mata_kuliah?.nama ? `${task.mata_kuliah.nama}: ` : '';
          await trySendPush(
            profile.id,
            `deadline_${offset}`,
            `tugas:${task.id}:${offset}`,
            task.id,
            {
              title: `Pengingat Tugas (${formatDeadlineOffsetLabel(offset)})`,
              body: `${courseName}${task.judul}`,
              url: '/?tab=tugas',
              tag: `kumi-task-${task.id}-${offset}`
            }
          );
        }
      }
    }

    if (profile.pengingat_jadwal_aktif) {
      for (const sched of todaySchedules) {
        const diff = parseHhMmToMinutes(sched.jam_mulai) - localNow.minutesOfDay;
        if (diff <= 30 && diff >= 12) {
          const namaMk = sched.mata_kuliah?.nama ?? 'Kuliah';
          await trySendPush(
            profile.id,
            'jadwal_30m',
            `jadwal:${sched.id}:${localNow.dateKey}`,
            null,
            {
              title: 'Jadwal Kuliah 30 Menit Lagi',
              body: `${namaMk} mulai pukul ${sched.jam_mulai.slice(0, 5)} ${tzLabel}`,
              url: '/?tab=jadwal',
              tag: `kumi-sched-${sched.id}-${localNow.dateKey}`
            }
          );
        }
      }
    }

    const diffMorning = localNow.minutesOfDay - parseHhMmToMinutes(profile.jam_ringkasan_pagi ?? '07:00');
    if (diffMorning >= 0 && diffMorning < 20) {
      let overdueCount = 0;
      let dueTodayCount = 0;

      for (const task of userUnfinishedTasks) {
        const deadlineMs = new Date(task.deadline).getTime();
        if (deadlineMs < now.getTime()) {
          overdueCount += 1;
        } else if (toLocalDateParts(new Date(task.deadline), timeZone).dateKey === localNow.dateKey) {
          dueTodayCount += 1;
        }
      }

      if (overdueCount > 0 || dueTodayCount > 0) {
        await trySendPush(
          profile.id,
          'ringkasan_pagi',
          `pagi:${localNow.dateKey}`,
          null,
          {
            title: 'Ringkasan Pagi KuMi',
            body: `Hari ini ${dueTodayCount} tugas, terlambat ${overdueCount} tugas.`,
            url: '/?tab=beranda',
            tag: `kumi-morning-${localNow.dateKey}`
          }
        );
      }
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      timeZone,
      localTime: `${localNow.dateKey} ${String(localNow.hour).padStart(2, '0')}:${String(localNow.minute).padStart(2, '0')}`,
      sentCount,
      removedExpiredSubs
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
