// Supabase Edge Function: admin-create-user
// Allows only usernames listed in the ADMIN_USERNAMES secret to create a new KuMi member
// in auth.users (auto-confirmed) and public.profiles atomically.

import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const USERNAME_PATTERN = /^[a-z0-9._-]{3,24}$/;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function jsonResponse(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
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

function getAllowedAdmins(): string[] {
  const raw = Deno.env.get('ADMIN_USERNAMES') ?? '';
  return raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function getAuthEmailDomain(): string {
  const raw = (Deno.env.get('AUTH_EMAIL_DOMAIN') ?? 'kumi.local').trim().toLowerCase();
  return raw.replace(/^@+/, '') || 'kumi.local';
}

function formatDefaultDisplayName(username: string): string {
  const parts = username.split(/[._-]+/).filter(Boolean);
  if (parts.length === 0) return 'Anggota';
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Metode tidak diizinkan.' }, 405);
  }

  const allowedAdmins = getAllowedAdmins();
  if (allowedAdmins.length === 0) {
    return jsonResponse(
      { error: 'Secret ADMIN_USERNAMES belum diatur pada Edge Function admin-create-user.' },
      500
    );
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return jsonResponse({ error: 'Token sesi tidak ditemukan.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const adminKey = getAdminApiKey();
  if (!supabaseUrl || !adminKey) {
    return jsonResponse({ error: 'Konfigurasi server Supabase belum lengkap.' }, 500);
  }

  const adminClient = createClient(supabaseUrl, adminKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const { data: userData, error: userErr } = await adminClient.auth.getUser(token);
  if (userErr || !userData?.user) {
    return jsonResponse({ error: 'Sesi tidak valid atau sudah habis.' }, 401);
  }

  const { data: callerProfile, error: callerErr } = await adminClient
    .from('profiles')
    .select('id, username')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (callerErr || !callerProfile) {
    return jsonResponse({ error: 'Profil pemanggil tidak ditemukan.' }, 403);
  }

  if (!allowedAdmins.includes(String(callerProfile.username).trim().toLowerCase())) {
    return jsonResponse({ error: 'Hanya akun admin yang dapat menambahkan user baru.' }, 403);
  }

  let body: { username?: unknown; password?: unknown; namaTampil?: unknown };
  try {
    body = (await req.json()) as { username?: unknown; password?: unknown; namaTampil?: unknown };
  } catch {
    return jsonResponse({ error: 'Format data permintaan tidak valid.' }, 400);
  }

  const rawUsername = String(body.username ?? '').trim().toLowerCase();
  const cleanUsername = rawUsername.includes('@') ? rawUsername.split('@')[0] ?? '' : rawUsername;
  const password = typeof body.password === 'string' ? body.password : '';
  const cleanDisplayName =
    String(body.namaTampil ?? '').trim() || formatDefaultDisplayName(cleanUsername);

  if (!USERNAME_PATTERN.test(cleanUsername)) {
    return jsonResponse(
      {
        error:
          'Username harus 3 sampai 24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).'
      },
      400
    );
  }

  if (password.length < 10) {
    return jsonResponse({ error: 'Password minimal 10 karakter.' }, 400);
  }

  if (cleanDisplayName.length < 2 || cleanDisplayName.length > 60) {
    return jsonResponse({ error: 'Nama tampil harus antara 2 sampai 60 karakter.' }, 400);
  }

  const { data: existingProfile } = await adminClient
    .from('profiles')
    .select('id')
    .ilike('username', cleanUsername)
    .maybeSingle();

  if (existingProfile) {
    return jsonResponse({ error: 'Username sudah terdaftar.' }, 409);
  }

  const email = `${cleanUsername}@${getAuthEmailDomain()}`;
  const { data: createdAuth, error: createAuthErr } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      username: cleanUsername,
      nama_tampil: cleanDisplayName
    }
  });

  if (createAuthErr || !createdAuth?.user) {
    const rawMsg = createAuthErr?.message ?? 'Gagal membuat akun autentikasi.';
    const isDuplicate = /already|exists|registered/i.test(rawMsg);
    return jsonResponse(
      { error: isDuplicate ? 'Username atau email tersebut sudah terdaftar.' : rawMsg },
      isDuplicate ? 409 : 400
    );
  }

  const { data: profileRow, error: profileErr } = await adminClient
    .from('profiles')
    .insert({
      id: createdAuth.user.id,
      username: cleanUsername,
      nama_tampil: cleanDisplayName,
      jam_ringkasan_pagi: '07:00',
      pengingat_aktif: true,
      pengingat_jadwal_aktif: true
    })
    .select(
      'id, username, nama_tampil, jam_ringkasan_pagi, pengingat_aktif, pengingat_jadwal_aktif'
    )
    .single();

  if (profileErr || !profileRow) {
    await adminClient.auth.admin.deleteUser(createdAuth.user.id);
    return jsonResponse(
      { error: profileErr?.message ?? 'Gagal menyimpan profil user baru.' },
      500
    );
  }

  return jsonResponse({ profile: profileRow }, 201);
});
