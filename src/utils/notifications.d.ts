import type { ReminderTimeSlot } from '../types/finance';

export interface NotificationPermissionResult {
  granted: boolean;
  platform: 'capacitor' | 'web' | 'in-app';
}

export interface CheckInSyncResult {
  ok: boolean;
  platform: 'capacitor' | 'web' | 'in-app';
  scheduledCount: number;
  message: string;
}

export interface LimitAlertSyncParams {
  isLimitCrossed: boolean;
  overAmount: number;
  limitAmount: number;
  fromDate: string;
  toDate: string;
  slots: ReminderTimeSlot[];
  fireImmediate?: boolean;
}

export interface LimitAlertSyncResult {
  ok: boolean;
  active: boolean;
  scheduledCount: number;
  immediateAlert: { title: string; body: string } | null;
  platform: 'capacitor' | 'web' | 'in-app';
}

export interface TestAlertResult {
  ok: boolean;
  platform: 'capacitor' | 'web' | 'in-app';
  title: string;
  body: string;
}

export function isCapacitorNative(): boolean;
export function isDateWithinWindow(dateKey: string, fromDate: string, toDate: string): boolean;
export function buildLimitCrossedBody(overAmount: number, limitAmount: number): string;
export function requestNotificationPermission(): Promise<NotificationPermissionResult>;
export function syncCheckInReminders(slots: ReminderTimeSlot[]): Promise<CheckInSyncResult>;
export function cancelLimitCrossedAlerts(): Promise<{ cancelled: boolean }>;
export function triggerWebNotification(title: string, body: string): boolean;
export function syncLimitCrossedAlerts(params: LimitAlertSyncParams): Promise<LimitAlertSyncResult>;
export function sendTestCheckInAlert(): Promise<TestAlertResult>;
export function sendTestLimitAlert(overAmount?: number, limitAmount?: number): Promise<TestAlertResult>;
