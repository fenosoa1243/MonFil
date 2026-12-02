import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  readReminderExtra,
  type ReminderExtra,
  type ReminderSpec,
} from '@/utils/reminders';

export type ReminderPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';
export type ExactAlarmState = 'granted' | 'denied' | 'unsupported';

export type PendingReminder = Awaited<ReturnType<typeof LocalNotifications.getPending>>['notifications'][number];

export const REMINDER_CHANNEL_ID = 'task-reminders';
const TEST_NOTIFICATION_ID = 2_147_000_001;

/** Les notifications locales ne sont gérées que dans l'application native. */
export const isReminderSupported = (): boolean => Capacitor.isNativePlatform();

const isAndroid = (): boolean => Capacitor.getPlatform() === 'android';

// ---------- Permissions ----------

function toPermission(state: string): ReminderPermission {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  return 'prompt'; // 'prompt' ou 'prompt-with-rationale'
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  if (!isReminderSupported()) return 'unsupported';
  const { display } = await LocalNotifications.checkPermissions();
  return toPermission(display);
}

export async function requestReminderPermission(): Promise<ReminderPermission> {
  if (!isReminderSupported()) return 'unsupported';
  const { display } = await LocalNotifications.requestPermissions();
  return toPermission(display);
}

export async function getExactAlarmState(): Promise<ExactAlarmState> {
  if (!isReminderSupported() || !isAndroid()) return 'unsupported';
  try {
    const { exact_alarm } = await LocalNotifications.checkExactNotificationSetting();
    return exact_alarm === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

/** Ouvre l'écran Android « Alarmes et rappels » de l'application. */
export async function openExactAlarmSettings(): Promise<void> {
  await LocalNotifications.changeExactNotificationSetting();
}

// ---------- Canal Android ----------

let channelReady = false;

export async function ensureReminderChannel(): Promise<void> {
  if (channelReady || !isAndroid()) return;

  await LocalNotifications.createChannel({
    id: REMINDER_CHANNEL_ID,
    name: 'Rappels de tâches',
    description: "Rappels à l'échéance de vos tâches",
    importance: 4, // haute : notification visible à l'écran
    visibility: 1,
    vibration: true,
  });
  channelReady = true;
}

// ---------- Programmation ----------

export async function getPendingReminders(): Promise<PendingReminder[]> {
  const { notifications } = await LocalNotifications.getPending();
  return notifications;
}

export async function scheduleReminders(specs: ReminderSpec[]): Promise<void> {
  if (specs.length === 0) return;

  await ensureReminderChannel();
  await LocalNotifications.schedule({
    notifications: specs.map((spec) => ({
      id: spec.id,
      title: spec.title,
      body: spec.body,
      channelId: REMINDER_CHANNEL_ID,
      schedule: { at: spec.at, allowWhileIdle: true },
      extra: spec.extra,
    })),
  });
}

/** Annule des rappels programmés (pas encore affichés). */
export async function cancelPending(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) });
}

/** Retire du tiroir de notifications celles qui ont déjà été affichées. Ne lève jamais d'erreur. */
export async function clearDeliveredReminders(ids: number[]): Promise<void> {
  if (ids.length === 0) return;

  try {
    const wanted = new Set(ids);
    const { notifications } = await LocalNotifications.getDeliveredNotifications();
    const matching = notifications.filter((notification) => wanted.has(notification.id));
    if (matching.length > 0) {
      await LocalNotifications.removeDeliveredNotifications({ notifications: matching });
    }
  } catch (error) {
    console.warn('Nettoyage des notifications affichées impossible :', error);
  }
}

/** Retire toutes les notifications affichées (utilisé à la déconnexion). Ne lève jamais d'erreur. */
export async function clearAllDelivered(): Promise<void> {
  try {
    await LocalNotifications.removeAllDeliveredNotifications();
  } catch (error) {
    console.warn('Nettoyage des notifications affichées impossible :', error);
  }
}

/** Vrai si la notification déjà programmée est identique à celle souhaitée. */
export function isSameReminder(pending: PendingReminder, spec: ReminderSpec): boolean {
  const rawAt: unknown = pending.schedule?.at;
  const atMs =
    rawAt instanceof Date
      ? rawAt.getTime()
      : typeof rawAt === 'string' || typeof rawAt === 'number'
        ? new Date(rawAt).getTime()
        : Number.NaN;

  return pending.title === spec.title && pending.body === spec.body && atMs === spec.at.getTime();
}

/** Notification de test, 5 secondes plus tard. */
export async function scheduleTestReminder(): Promise<void> {
  await ensureReminderChannel();
  await LocalNotifications.schedule({
    notifications: [
      {
        id: TEST_NOTIFICATION_ID,
        title: 'MonFil',
        body: 'Les rappels fonctionnent ✅',
        channelId: REMINDER_CHANNEL_ID,
        schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
      },
    ],
  });
}

// ---------- Événements ----------

/** Appelle `handler` quand l'utilisateur touche un rappel. */
export function onReminderTapped(handler: (extra: ReminderExtra) => void): void {
  void LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const extra = readReminderExtra(event.notification.extra);
    if (extra) handler(extra);
  });
}

/** Appelle `handler` à chaque retour de l'app au premier plan. Retourne une fonction d'arrêt. */
export function onAppResumed(handler: () => void): () => void {
  let removeListener: (() => void) | null = null;
  let stopped = false;

  void App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) handler();
  }).then((listener) => {
    if (stopped) void listener.remove();
    else removeListener = () => void listener.remove();
  });

  return () => {
    stopped = true;
    removeListener?.();
  };
}
