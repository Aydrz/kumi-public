export const MAX_PIN_ATTEMPTS = 5;
export const INACTIVITY_LOCK_MS = 5 * 60 * 1000;

const PIN_STORAGE_KEY = 'kumi_pin_record_v1';
const LAST_HIDDEN_STORAGE_KEY = 'kumi_last_hidden_at';

const WEAK_PINS = new Set([
  '123123',
  '111111',
  '000000',
  '123456',
  '654321',
  '012345',
  '234567',
  '345678',
  '456789',
  '543210',
  '678901',
  '987654',
  '876543',
  '765432',
  '121212',
  '112233'
]);

export interface PinStorageRecord {
  userId: string;
  hashHex: string;
  saltHex: string;
  failedAttempts: number;
  updatedAt: string;
}

export interface PinValidationResult {
  valid: boolean;
  reason?: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function validateNewPin(pin: string): PinValidationResult {
  if (!/^\d{6}$/.test(pin)) {
    return { valid: false, reason: 'PIN harus terdiri dari 6 angka.' };
  }

  if (WEAK_PINS.has(pin)) {
    return { valid: false, reason: 'PIN terlalu mudah ditebak. Pilih kombinasi 6 angka lain.' };
  }

  if (/^(\d)\1{5}$/.test(pin)) {
    return { valid: false, reason: 'PIN tidak boleh memakai angka yang sama semua.' };
  }

  // Reject any strictly ascending or descending 6-digit run.
  const digits = pin.split('').map(Number);
  const allAsc = digits.every((d, idx) => idx === 0 || d === digits[idx - 1] + 1);
  const allDesc = digits.every((d, idx) => idx === 0 || d === digits[idx - 1] - 1);
  if (allAsc || allDesc) {
    return { valid: false, reason: 'PIN tidak boleh berupa angka berurutan.' };
  }

  // Reject repeating 2-digit or 3-digit cycles such as 454545 or 147147.
  if (pin.slice(0, 2).repeat(3) === pin || pin.slice(0, 3).repeat(2) === pin) {
    return { valid: false, reason: 'PIN tidak boleh mengulang pola angka yang sama.' };
  }

  return { valid: true };
}

export async function hashPin(
  pin: string,
  saltHex?: string
): Promise<{ hashHex: string; saltHex: string }> {
  const saltBytes = saltHex
    ? hexToBytes(saltHex)
    : globalThis.crypto.getRandomValues(new Uint8Array(16));

  const encoder = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derived = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );

  return {
    hashHex: bytesToHex(new Uint8Array(derived)),
    saltHex: bytesToHex(saltBytes)
  };
}

export async function verifyPin(pin: string, record: PinStorageRecord): Promise<boolean> {
  if (!/^\d{6}$/.test(pin)) return false;
  const candidate = await hashPin(pin, record.saltHex);
  return timingSafeEqualHex(candidate.hashHex, record.hashHex);
}

export function getPinRecord(userId: string): PinStorageRecord | null {
  try {
    const raw = localStorage.getItem(PIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PinStorageRecord;
    if (!parsed || parsed.userId !== userId || !parsed.hashHex || !parsed.saltHex) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePinRecord(record: PinStorageRecord): void {
  localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(record));
}

export async function setCustomPinRecord(userId: string, newPin: string): Promise<PinStorageRecord> {
  const validation = validateNewPin(newPin);
  if (!validation.valid) {
    throw new Error(validation.reason ?? 'PIN tidak valid.');
  }
  const { hashHex, saltHex } = await hashPin(newPin);
  const record: PinStorageRecord = {
    userId,
    hashHex,
    saltHex,
    failedAttempts: 0,
    updatedAt: new Date().toISOString()
  };
  savePinRecord(record);
  return record;
}

export function clearPinRecord(): void {
  localStorage.removeItem(PIN_STORAGE_KEY);
}

export function recordFailedPinAttempt(userId: string): {
  attempts: number;
  remaining: number;
  lockedOut: boolean;
} {
  const existing = getPinRecord(userId);
  const nextAttempts = (existing?.failedAttempts ?? 0) + 1;
  const lockedOut = nextAttempts >= MAX_PIN_ATTEMPTS;

  if (existing && !lockedOut) {
    savePinRecord({
      ...existing,
      failedAttempts: nextAttempts
    });
  }

  return {
    attempts: nextAttempts,
    remaining: Math.max(0, MAX_PIN_ATTEMPTS - nextAttempts),
    lockedOut
  };
}

export function resetFailedPinAttempts(userId: string): void {
  const existing = getPinRecord(userId);
  if (existing && existing.failedAttempts !== 0) {
    savePinRecord({
      ...existing,
      failedAttempts: 0
    });
  }
}

export function markBackgroundTimestamp(nowMs: number = Date.now()): void {
  localStorage.setItem(LAST_HIDDEN_STORAGE_KEY, String(nowMs));
}

export function clearBackgroundTimestamp(): void {
  localStorage.removeItem(LAST_HIDDEN_STORAGE_KEY);
}

export function shouldLockAfterBackground(nowMs: number = Date.now()): boolean {
  const raw = localStorage.getItem(LAST_HIDDEN_STORAGE_KEY);
  if (!raw) return false;
  const hiddenAt = Number(raw);
  if (!Number.isFinite(hiddenAt)) return false;
  return nowMs - hiddenAt >= INACTIVITY_LOCK_MS;
}
