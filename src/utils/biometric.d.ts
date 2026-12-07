export const BIOMETRIC_ENABLED_STORAGE_KEY: string;

export interface BiometricAvailabilityResult {
  isAvailable: boolean;
  biometryType: number;
  strongBiometryIsAvailable?: boolean;
  reason?: string;
}

export interface BiometricAuthResult {
  ok: boolean;
  canceled?: boolean;
  code?: string;
  message?: string;
}

export function checkBiometricAvailability(): Promise<BiometricAvailabilityResult>;

export function authenticateWithBiometrics(options?: {
  reason?: string;
  cancelTitle?: string;
  allowDeviceCredential?: boolean;
}): Promise<BiometricAuthResult>;

export function getBiometricEnabledPreference(): boolean | null;

export function setBiometricEnabledPreference(enabled: boolean): void;

export function clearBiometricEnabledPreference(): void;
