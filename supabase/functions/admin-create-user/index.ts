// Supabase Edge Function: admin-create-user
// Allows only usernames listed in the ADMIN_USERNAMES secret to perform full CRUD
// (create, update, delete) on KuMi member accounts in auth.users and public.profiles.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.1';

const USERNAME_PATTERN = /^[a-z0-9._-]{3,24}$/;

const PROFILE_SELECT =
  'id, username, nama_tampil, jam_ringkasan_pagi, pengingat_aktif, pengingat_jadwal_aktif';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

interface RequestBody {
  action?: unknown;
  userId?: unknown;
  username?: unknown;
  password?: unknown;
  namaTampil?: unknown;
}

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

function normalizeUsername(raw: unknown): string {
  const lower = String(raw ?? '').trim().toLowerCase();
  if (lower.includes('@')) return lower.split('@')[0] ?? '';
  return lower;
}

function formatDefaultDisplayName(username: string): string {
  const parts = username.split(/[._-]+/).filter(Boolean);
  if (parts.length === 0) return 'Anggota';
  return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

function isDuplicateError(message: string): boolean {
  return /already|exists|registered|duplicate/i.test(message);
}

async function handleCreateUser(adminClient: SupabaseClient, body: RequestBody): Promise<Response> {
  const cleanUsername = normalizeUsername(body.username);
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
    const dup = isDuplicateError(rawMsg);
    return jsonResponse(
      { error: dup ? 'Username atau email tersebut sudah terdaftar.' : rawMsg },
      dup ? 409 : 400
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
    .select(PROFILE_SELECT)
    .single();

  if (profileErr || !profileRow) {
    await adminClient.auth.admin.deleteUser(createdAuth.user.id);
    return jsonResponse(
      { error: profileErr?.message ?? 'Gagal menyimpan profil user baru.' },
      500
    );
  }

  return jsonResponse({ profile: profileRow }, 201);
}

async function handleUpdateUser(
  adminClient: SupabaseClient,
  callerId: string,
  allowedAdmins: string[],
  body: RequestBody
): Promise<Response> {
  const userId = String(body.userId ?? '').trim();
  if (!userId) {
    return jsonResponse({ error: 'ID user wajib diisi.' }, 400);
  }

  const { data: targetProfile, error: targetErr } = await adminClient
    .from('profiles')
    .select(PROFILE_SELECT)
    .eq('id', userId)
    .maybeSingle();

  if (targetErr || !targetProfile) {
    return jsonResponse({ error: 'User tidak ditemukan.' }, 404);
  }

  const oldUsername = String(targetProfile.username).trim().toLowerCase();
  const cleanUsername =
    body.username !== undefined ? normalizeUsername(body.username) : oldUsername;
  const cleanDisplayName =
    String(body.namaTampil ?? '').trim() || String(targetProfile.nama_tampil);
  const newPassword =
    typeof body.password === 'string' && body.password.length > 0 ? body.password : undefined;

  if (!USERNAME_PATTERN.test(cleanUsername)) {
    return jsonResponse(
      {
        error:
          'Username harus 3 sampai 24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).'
      },
      400
    );
  }
  if (userId === callerId && !allowedAdmins.includes(cleanUsername)) {
    return jsonResponse(
      { error: 'Username akun admin aktif tidak dapat diubah keluar dari daftar admin.' },
      400
    );
  }
  if (cleanDisplayName.length < 2 || cleanDisplayName.length > 60) {
    return jsonResponse({ error: 'Nama tampil harus antara 2 sampai 60 karakter.' }, 400);
  }
  if (newPassword !== undefined && newPassword.length < 10) {
    return jsonResponse({ error: 'Password baru minimal 10 karakter.' }, 400);
  }

  if (cleanUsername !== oldUsername) {
    const { data: dupProfile } = await adminClient
      .from('profiles')
      .select('id')
      .ilike('username', cleanUsername)
      .neq('id', userId)
      .maybeSingle();

    if (dupProfile) {
      return jsonResponse({ error: 'Username sudah dipakai user lain.' }, 409);
    }
  }

  const { data: authBefore } = await adminClient.auth.admin.getUserById(userId);
  const authPatch: {
    email?: string;
    email_confirm?: boolean;
    password?: string;
    user_metadata: { username: string; nama_tampil: string };
  } = {
    user_metadata: {
      username: cleanUsername,
      nama_tampil: cleanDisplayName
    }
  };

  if (cleanUsername !== oldUsername) {
    authPatch.email = `${cleanUsername}@${getAuthEmailDomain()}`;
    authPatch.email_confirm = true;
  }
  if (newPassword !== undefined) {
    authPatch.password = newPassword;
  }

  const { error: authUpdateErr } = await adminClient.auth.admin.updateUserById(userId, authPatch);
  if (authUpdateErr) {
    const rawMsg = authUpdateErr.message || 'Gagal memperbarui kredensial user.';
    const dup = isDuplicateError(rawMsg);
    return jsonResponse(
      { error: dup ? 'Username atau email tersebut sudah terdaftar.' : rawMsg },
      dup ? 409 : 400
    );
  }

  const { data: updatedProfile, error: profUpdateErr } = await adminClient
    .from('profiles')
    .update({
      username: cleanUsername,
      nama_tampil: cleanDisplayName
    })
    .eq('id', userId)
    .select(PROFILE_SELECT)
    .single();

  if (profUpdateErr || !updatedProfile) {
    if (authBefore?.user && cleanUsername !== oldUsername) {
      await adminClient.auth.admin.updateUserById(userId, {
        email: authBefore.user.email,
        user_metadata: {
          username: oldUsername,
          nama_tampil: targetProfile.nama_tampil
        }
      });
    }
    return jsonResponse(
      { error: profUpdateErr?.message ?? 'Gagal memperbarui profil user.' },
      500
    );
  }

  return jsonResponse({ profile: updatedProfile }, 200);
}

async function handleDeleteUser(
  adminClient: SupabaseClient,
  callerId: string,
  body: RequestBody
): Promise<Response> {
  const userId = String(body.userId ?? '').trim();
  if (!userId) {
    return jsonResponse({ error: 'ID user wajib diisi.' }, 400);
  }
  if (userId === callerId) {
    return jsonResponse({ error: 'Tidak dapat menghapus akun yang sedang aktif.' }, 400);
  }

  const { data: targetProfile, error: targetErr } = await adminClient
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (targetErr || !targetProfile) {
    return jsonResponse({ error: 'User tidak ditemukan.' }, 404);
  }

  const { error: authDelErr } = await adminClient.auth.admin.deleteUser(userId);
  if (authDelErr && !/not found/i.test(authDelErr.message || '')) {
    return jsonResponse(
      { error: authDelErr.message || 'Gagal menghapus user dari autentikasi.' },
      500
    );
  }

  await adminClient.from('profiles').delete().eq('id', userId);
  return jsonResponse({ deletedUserId: userId }, 200);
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
    return jsonResponse({ error: 'Hanya akun admin yang dapat mengelola user.' }, 403);
  }

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return jsonResponse({ error: 'Format data permintaan tidak valid.' }, 400);
  }

  const action = String(body.action ?? 'create').trim().toLowerCase();
  if (action === 'create') {
    return handleCreateUser(adminClient, body);
  }
  if (action === 'update') {
    return handleUpdateUser(adminClient, callerProfile.id as string, allowedAdmins, body);
  }
  if (action === 'delete') {
    return handleDeleteUser(adminClient, callerProfile.id as string, body);
  }

  return jsonResponse({ error: 'Aksi manajemen user tidak dikenali.' }, 400);
});
