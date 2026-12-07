import { Capacitor } from '@capacitor/core';
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';

export const BIOMETRIC_ENABLED_STORAGE_KEY = 'rp_biometric_enabled';

/**
 * Safely checks whether native biometric authentication is available and enrolled.
 * Always resolves `{ isAvailable: false }` in web browser previews.
 */
export async function checkBiometricAvailability() {
  try {
    if (!Capacitor.isNativePlatform()) {
      return { isAvailable: false, biometryType: 0 };
    }

    const result = await BiometricAuth.checkBiometry();
    return {
      isAvailable: Boolean(result && result.isAvailable),
      biometryType: result?.biometryType ?? 0,
      strongBiometryIsAvailable: Boolean(result && result.strongBiometryIsAvailable),
      reason: result?.reason || '',
    };
  } catch {
    return { isAvailable: false, biometryType: 0 };
  }
}

/**
 * Prompts native biometric authentication on Capacitor Android/iOS.
 * Returns `{ ok: true }` on success or `{ ok: false, canceled, code, message }` on failure/web.
 */
export async function authenticateWithBiometrics({
  reason = 'Unlock RupeePulse',
  cancelTitle = 'Use 4-Digit PIN',
  allowDeviceCredential = false,
} = {}) {
  try {
    if (!Capacitor.isNativePlatform()) {
      return {
        ok: false,
        canceled: false,
        code: 'biometryNotAvailable',
        message: 'Fingerprint unlock is available on the Android APK.',
      };
    }

    await BiometricAuth.authenticate({
      reason,
      cancelTitle,
      allowDeviceCredential,
    });

    return { ok: true };
  } catch (err) {
    const code = err && typeof err.code === 'string' ? err.code : '';
    const message =
      err && typeof err.message === 'string' && err.message
        ? err.message
        : 'Biometric authentication did not complete.';
    const canceled =
      code === 'userCancel' ||
      code === 'userFallback' ||
      code === 'systemCancel' ||
      code === 'appCancel';

    return {
      ok: false,
      canceled,
      code,
      message,
    };
  }
}

/**
 * Reads persisted `rp_biometric_enabled` from localStorage.
 * Returns `true`, `false`, or `null` if not set yet.
 */
export function getBiometricEnabledPreference() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BIOMETRIC_ENABLED_STORAGE_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

export function setBiometricEnabledPreference(enabled) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      BIOMETRIC_ENABLED_STORAGE_KEY,
      enabled ? 'true' : 'false',
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearBiometricEnabledPreference() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(BIOMETRIC_ENABLED_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}
