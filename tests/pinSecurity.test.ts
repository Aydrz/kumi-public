import { beforeEach, describe, expect, it } from 'vitest';
import {
  INACTIVITY_LOCK_MS,
  MAX_PIN_ATTEMPTS,
  clearBackgroundTimestamp,
  clearPinRecord,
  getPinRecord,
  hashPin,
  markBackgroundTimestamp,
  recordFailedPinAttempt,
  resetFailedPinAttempts,
  setCustomPinRecord,
  shouldLockAfterBackground,
  validateNewPin,
  verifyPin
} from '../src/core/pinSecurity';

describe('pinSecurity', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('rejects weak, repeated, sequential, and non-numeric PINs', () => {
    for (const weak of ['123123', '111111', '000000', '123456', '654321', '454545', '12ab56', '12345']) {
      expect(validateNewPin(weak).valid).toBe(false);
    }
    expect(validateNewPin('482915').valid).toBe(true);
  });

  it('hashes PIN with PBKDF2-SHA256 random salt and verifies accurately', async () => {
    const a = await hashPin('482915');
    const b = await hashPin('482915');
    expect(a.saltHex).not.toBe(b.saltHex);
    expect(a.hashHex).not.toBe(b.hashHex);

    const record = await setCustomPinRecord('user-member-1', '482915');
    expect(record.failedAttempts).toBe(0);
    expect(await verifyPin('482915', record)).toBe(true);
    expect(await verifyPin('999111', record)).toBe(false);
  });

  it('locks out after 5 failed attempts and tracks background timeout of 5 minutes', async () => {
    await setCustomPinRecord('user-member-2', '739154');
    const saved = getPinRecord('user-member-2');
    expect(saved).not.toBeNull();

    for (let i = 1; i < MAX_PIN_ATTEMPTS; i += 1) {
      const attempt = recordFailedPinAttempt('user-member-2');
      expect(attempt.lockedOut).toBe(false);
      expect(attempt.remaining).toBe(MAX_PIN_ATTEMPTS - i);
    }

    const fifth = recordFailedPinAttempt('user-member-2');
    expect(fifth.lockedOut).toBe(true);
    expect(fifth.remaining).toBe(0);

    resetFailedPinAttempts('user-member-2');
    expect(getPinRecord('user-member-2')?.failedAttempts).toBe(0);

    clearPinRecord();
    expect(getPinRecord('user-member-2')).toBeNull();

    const base = 1_700_000_000_000;
    markBackgroundTimestamp(base);
    expect(shouldLockAfterBackground(base + INACTIVITY_LOCK_MS - 1000)).toBe(false);
    expect(shouldLockAfterBackground(base + INACTIVITY_LOCK_MS + 1000)).toBe(true);
    clearBackgroundTimestamp();
    expect(shouldLockAfterBackground(base + INACTIVITY_LOCK_MS + 5000)).toBe(false);
  });
});
