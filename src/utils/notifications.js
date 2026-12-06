/**
 * Capacitor Local Notifications Bridge with Web Notifications & In-App Banner Fallback.
 * Supports:
 * 1) Daily Check-In Reminders (multiple custom times, IDs 100 + index, channel 'daily-checkin')
 * 2) Spending Limit Crossed Alerts (immediate + remaining dates to To Date, IDs 2000 + index, channel 'limit-alerts')
 */

const CHECKIN_ID_BASE = 100;
const CHECKIN_CHANNEL_ID = 'daily-checkin';
const CHECKIN_TITLE = '📝 Daily Balance Check-In';
const CHECKIN_BODY = 'Have you spent on anything today? Tap to update your balance.';

const LIMIT_IMMEDIATE_ID = 1999;
const LIMIT_ID_BASE = 2000;
const LIMIT_CHANNEL_ID = 'limit-alerts';
const LIMIT_TITLE = '🚨 Spending Limit Crossed!';

const MAX_SCHEDULED_LIMIT_NOTIFICATIONS = 200;

export function isCapacitorNative() {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.Capacitor &&
        typeof window.Capacitor.isNativePlatform === 'function' &&
        window.Capacitor.isNativePlatform(),
    );
  } catch {
    return false;
  }
}

async function getLocalNotificationsPlugin() {
  if (!isCapacitorNative()) return null;

  try {
    const capPlugins = window.Capacitor && window.Capacitor.Plugins;
    if (capPlugins && capPlugins.LocalNotifications) {
      return capPlugins.LocalNotifications;
    }

    const pluginId = '@capacitor/local-notifications';
    const mod = await import(/* @vite-ignore */ pluginId);
    return (mod && mod.LocalNotifications) || null;
  } catch {
    return null;
  }
}

async function ensureChannels(localNotifications) {
  if (!localNotifications || typeof localNotifications.createChannel !== 'function') {
    return;
  }

  try {
    await localNotifications.createChannel({
      id: CHECKIN_CHANNEL_ID,
      name: 'Daily Check-In Reminders',
      description: 'Daily reminders to log expenses at your chosen times',
      importance: 4,
      visibility: 1,
    });
  } catch {
    // Ignore on platforms that do not support channels
  }

  try {
    await localNotifications.createChannel({
      id: LIMIT_CHANNEL_ID,
      name: 'Spending Limit Crossed Alerts',
      description: 'High-priority alerts when spending exceeds your budget limit',
      importance: 5,
      visibility: 1,
    });
  } catch {
    // Ignore on platforms that do not support channels
  }
}

function parseTimeParts(timeString = '21:00') {
  const [hourRaw, minuteRaw] = String(timeString).split(':');
  const hour = Number.isFinite(Number(hourRaw)) ? Math.min(23, Math.max(0, Number(hourRaw))) : 21;
  const minute = Number.isFinite(Number(minuteRaw))
    ? Math.min(59, Math.max(0, Number(minuteRaw)))
    : 0;
  return { hour, minute };
}

function getLocalTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKeyLocal(dateKey) {
  const [y, m, d] = String(dateKey).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

function formatDateKeyLocal(date) {
  return getLocalTodayKey(date);
}

export function isDateWithinWindow(dateKey, fromDate, toDate) {
  if (!dateKey || !fromDate || !toDate) return false;
  if (fromDate > toDate) return false;
  return dateKey >= fromDate && dateKey <= toDate;
}

export function formatAlertINR(amount) {
  const safe = Number.isFinite(Number(amount)) ? Math.max(0, Number(amount)) : 0;
  const hasDecimals = Math.round(safe * 100) % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(hasDecimals ? safe : Math.round(safe));
  return `₹${formatted}`;
}

export function buildLimitCrossedBody(overAmount, limitAmount) {
  return `⚠️ You've spent ${formatAlertINR(overAmount)} over your ${formatAlertINR(limitAmount)} spending limit! Hold off on extra expenses. 🛑💸`;
}

export async function requestNotificationPermission() {
  const localNotifications = await getLocalNotificationsPlugin();
  if (localNotifications) {
    try {
      const result = await localNotifications.requestPermissions();
      return {
        granted: result?.display === 'granted',
        platform: 'capacitor',
      };
    } catch {
      return { granted: false, platform: 'capacitor' };
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (window.Notification.permission === 'granted') {
        return { granted: true, platform: 'web' };
      }
      if (window.Notification.permission === 'denied') {
        return { granted: false, platform: 'web' };
      }
      const permission = await window.Notification.requestPermission();
      return { granted: permission === 'granted', platform: 'web' };
    } catch {
      return { granted: false, platform: 'web' };
    }
  }

  return { granted: false, platform: 'in-app' };
}

async function cancelNotificationRange(localNotifications, minId, maxId, extraIds = []) {
  if (!localNotifications) return;

  const idsToCancel = new Set(extraIds);
  for (let id = minId; id <= maxId; id += 1) {
    idsToCancel.add(id);
  }

  try {
    if (typeof localNotifications.getPending === 'function') {
      const pending = await localNotifications.getPending();
      if (pending && Array.isArray(pending.notifications)) {
        for (const item of pending.notifications) {
          const numId = Number(item?.id);
          if (Number.isFinite(numId) && numId >= minId && numId <= maxId + 5000) {
            idsToCancel.add(numId);
          }
        }
      }
    }
  } catch {
    // Proceed with static range cancellation
  }

  if (idsToCancel.size === 0) return;

  try {
    await localNotifications.cancel({
      notifications: Array.from(idsToCancel).map((id) => ({ id })),
    });
  } catch {
    // Ignore if none were pending
  }
}

/**
 * Schedules all enabled Daily Check-In reminder slots (IDs: 100 + index) on channel 'daily-checkin'.
 * Never fires outside the user's added enabled times.
 */
export async function syncCheckInReminders(slots = []) {
  const enabledSlots = Array.isArray(slots)
    ? slots.filter((slot) => slot && slot.enabled && /^\d{2}:\d{2}$/.test(slot.time))
    : [];

  const localNotifications = await getLocalNotificationsPlugin();

  if (localNotifications) {
    try {
      await ensureChannels(localNotifications);
      await cancelNotificationRange(localNotifications, CHECKIN_ID_BASE, CHECKIN_ID_BASE + 199);

      if (enabledSlots.length === 0) {
        return {
          ok: true,
          platform: 'capacitor',
          scheduledCount: 0,
          message: 'All daily check-in reminders cleared.',
        };
      }

      const permission = await localNotifications.requestPermissions();
      if (permission?.display !== 'granted') {
        return {
          ok: false,
          platform: 'capacitor',
          scheduledCount: 0,
          message: 'Notification permission was denied in Android settings.',
        };
      }

      const notifications = enabledSlots.map((slot, index) => {
        const { hour, minute } = parseTimeParts(slot.time);
        return {
          id: CHECKIN_ID_BASE + index,
          channelId: CHECKIN_CHANNEL_ID,
          title: CHECKIN_TITLE,
          body: CHECKIN_BODY,
          ongoing: false,
          autoCancel: true,
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: true,
          },
        };
      });

      await localNotifications.schedule({ notifications });

      return {
        ok: true,
        platform: 'capacitor',
        scheduledCount: notifications.length,
        message: `Scheduled ${notifications.length} daily check-in reminder${notifications.length === 1 ? '' : 's'} on Android.`,
      };
    } catch {
      return {
        ok: false,
        platform: 'capacitor',
        scheduledCount: 0,
        message: 'Could not update Android check-in reminders.',
      };
    }
  }

  if (enabledSlots.length === 0) {
    return {
      ok: true,
      platform: 'in-app',
      scheduledCount: 0,
      message: 'Daily check-in reminders paused (no active time slots).',
    };
  }

  const webPerm = await requestNotificationPermission();
  return {
    ok: true,
    platform: webPerm.granted ? 'web' : 'in-app',
    scheduledCount: enabledSlots.length,
    message: `${enabledSlots.length} check-in time slot${enabledSlots.length === 1 ? '' : 's'} active.`,
  };
}

/**
 * Immediately cancels all pending 2000+ Limit Alert notifications (and immediate 1999 alert).
 */
export async function cancelLimitCrossedAlerts() {
  const localNotifications = await getLocalNotificationsPlugin();
  if (localNotifications) {
    await cancelNotificationRange(
      localNotifications,
      LIMIT_ID_BASE,
      LIMIT_ID_BASE + MAX_SCHEDULED_LIMIT_NOTIFICATIONS + 50,
      [LIMIT_IMMEDIATE_ID],
    );
  }
  return { cancelled: true };
}

export function triggerWebNotification(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  try {
    if (window.Notification.permission === 'granted') {
      new window.Notification(title, { body });
      return true;
    }
  } catch {
    // Ignore browser/iframe restrictions
  }
  return false;
}

/**
 * Syncs Spending Limit Crossed alerts:
 * - If spentInPeriod <= limitAmount OR invalid/expired window: immediately cancels all 2000+ alerts.
 * - If spentInPeriod > limitAmount:
 *   1) Fires one immediate swipeable alert (when `fireImmediate` is true and today is inside [fromDate, toDate])
 *   2) Loops through every remaining calendar date from today (clamped >= fromDate) up to `toDate`
 *      and schedules future alerts (IDs 2000 + index) at each enabled custom Limit Alert time.
 */
export async function syncLimitCrossedAlerts({
  isLimitCrossed,
  overAmount,
  limitAmount,
  fromDate,
  toDate,
  slots = [],
  fireImmediate = false,
}) {
  const localNotifications = await getLocalNotificationsPlugin();

  if (localNotifications) {
    await ensureChannels(localNotifications);
    await cancelLimitCrossedAlerts();
  }

  const todayKey = getLocalTodayKey();
  const isValidWindow = Boolean(fromDate && toDate && fromDate <= toDate);

  if (!isLimitCrossed || !isValidWindow || todayKey > toDate) {
    return {
      ok: true,
      active: false,
      scheduledCount: 0,
      immediateAlert: null,
      platform: localNotifications ? 'capacitor' : 'in-app',
    };
  }

  const body = buildLimitCrossedBody(overAmount, limitAmount);
  const todayInsideWindow = isDateWithinWindow(todayKey, fromDate, toDate);
  const enabledSlots = Array.isArray(slots)
    ? slots.filter((slot) => slot && slot.enabled && /^\d{2}:\d{2}$/.test(slot.time))
    : [];

  let immediateAlert = null;
  if (fireImmediate && todayInsideWindow) {
    immediateAlert = { title: LIMIT_TITLE, body };
  }

  // Loop from max(todayKey, fromDate) through toDate so we never schedule outside [fromDate, toDate]
  const loopStartKey = todayKey > fromDate ? todayKey : fromDate;

  if (localNotifications) {
    try {
      const permission = await localNotifications.requestPermissions();
      if (permission?.display !== 'granted') {
        return {
          ok: false,
          active: true,
          scheduledCount: 0,
          immediateAlert,
          platform: 'capacitor',
        };
      }

      const notifications = [];

      if (fireImmediate && todayInsideWindow) {
        notifications.push({
          id: LIMIT_IMMEDIATE_ID,
          channelId: LIMIT_CHANNEL_ID,
          title: LIMIT_TITLE,
          body,
          ongoing: false,
          autoCancel: true,
          schedule: {
            at: new Date(Date.now() + 1000),
          },
        });
      }

      const nowMs = Date.now();
      const cursor = parseDateKeyLocal(loopStartKey);
      const endDate = parseDateKeyLocal(toDate);
      let index = 0;

      while (cursor <= endDate && index < MAX_SCHEDULED_LIMIT_NOTIFICATIONS) {
        const cursorKey = formatDateKeyLocal(cursor);
        if (isDateWithinWindow(cursorKey, fromDate, toDate)) {
          for (const slot of enabledSlots) {
            if (index >= MAX_SCHEDULED_LIMIT_NOTIFICATIONS) break;
            const { hour, minute } = parseTimeParts(slot.time);
            const exactDateTime = new Date(
              cursor.getFullYear(),
              cursor.getMonth(),
              cursor.getDate(),
              hour,
              minute,
              0,
              0,
            );
            if (exactDateTime.getTime() > nowMs) {
              notifications.push({
                id: LIMIT_ID_BASE + index,
                channelId: LIMIT_CHANNEL_ID,
                title: LIMIT_TITLE,
                body,
                ongoing: false,
                autoCancel: true,
                schedule: {
                  at: exactDateTime,
                  allowWhileIdle: true,
                },
              });
              index += 1;
            }
          }
        }
        cursor.setDate(cursor.getDate() + 1);
      }

      if (notifications.length > 0) {
        await localNotifications.schedule({ notifications });
      }

      return {
        ok: true,
        active: true,
        scheduledCount: index,
        immediateAlert,
        platform: 'capacitor',
      };
    } catch {
      return {
        ok: false,
        active: true,
        scheduledCount: 0,
        immediateAlert,
        platform: 'capacitor',
      };
    }
  }

  // Web / Browser fallback
  if (immediateAlert) {
    triggerWebNotification(immediateAlert.title, immediateAlert.body);
  }

  const nowMs = Date.now();
  const cursor = parseDateKeyLocal(loopStartKey);
  const endDate = parseDateKeyLocal(toDate);
  let futureCount = 0;
  while (cursor <= endDate && futureCount < MAX_SCHEDULED_LIMIT_NOTIFICATIONS) {
    const cursorKey = formatDateKeyLocal(cursor);
    if (isDateWithinWindow(cursorKey, fromDate, toDate)) {
      for (const slot of enabledSlots) {
        const { hour, minute } = parseTimeParts(slot.time);
        const exactDateTime = new Date(
          cursor.getFullYear(),
          cursor.getMonth(),
          cursor.getDate(),
          hour,
          minute,
          0,
          0,
        );
        if (exactDateTime.getTime() > nowMs) {
          futureCount += 1;
        }
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return {
    ok: true,
    active: true,
    scheduledCount: futureCount,
    immediateAlert,
    platform:
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
        ? 'web'
        : 'in-app',
  };
}

export async function sendTestCheckInAlert() {
  const localNotifications = await getLocalNotificationsPlugin();
  if (localNotifications) {
    try {
      await ensureChannels(localNotifications);
      const permission = await localNotifications.requestPermissions();
      if (permission?.display === 'granted') {
        await localNotifications.schedule({
          notifications: [
            {
              id: 991,
              channelId: CHECKIN_CHANNEL_ID,
              title: CHECKIN_TITLE,
              body: CHECKIN_BODY,
              ongoing: false,
              autoCancel: true,
              schedule: { at: new Date(Date.now() + 1000) },
            },
          ],
        });
        return {
          ok: true,
          platform: 'capacitor',
          title: CHECKIN_TITLE,
          body: CHECKIN_BODY,
        };
      }
    } catch {
      // Fallback below
    }
  }

  await requestNotificationPermission();
  const deliveredWeb = triggerWebNotification(CHECKIN_TITLE, CHECKIN_BODY);
  return {
    ok: true,
    platform: deliveredWeb ? 'web' : 'in-app',
    title: CHECKIN_TITLE,
    body: CHECKIN_BODY,
  };
}

export async function sendTestLimitAlert(overAmount = 350, limitAmount = 2000) {
  const body = buildLimitCrossedBody(
    overAmount > 0 ? overAmount : 350,
    limitAmount > 0 ? limitAmount : 2000,
  );
  const localNotifications = await getLocalNotificationsPlugin();

  if (localNotifications) {
    try {
      await ensureChannels(localNotifications);
      const permission = await localNotifications.requestPermissions();
      if (permission?.display === 'granted') {
        await localNotifications.schedule({
          notifications: [
            {
              id: 992,
              channelId: LIMIT_CHANNEL_ID,
              title: LIMIT_TITLE,
              body,
              ongoing: false,
              autoCancel: true,
              schedule: { at: new Date(Date.now() + 1000) },
            },
          ],
        });
        return {
          ok: true,
          platform: 'capacitor',
          title: LIMIT_TITLE,
          body,
        };
      }
    } catch {
      // Fallback below
    }
  }

  await requestNotificationPermission();
  const deliveredWeb = triggerWebNotification(LIMIT_TITLE, body);
  return {
    ok: true,
    platform: deliveredWeb ? 'web' : 'in-app',
    title: LIMIT_TITLE,
    body,
  };
}
