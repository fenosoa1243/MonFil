import { onBeforeUnmount, onMounted, ref } from 'vue';
import {
  getExactAlarmState,
  getReminderPermission,
  isReminderSupported,
  onAppResumed,
  openExactAlarmSettings as openExactAlarmSettingsScreen,
  requestReminderPermission,
  scheduleTestReminder,
  type ExactAlarmState,
  type ReminderPermission,
} from '@/services/reminder.service';
import { showToast } from '@/utils/feedback';
import { resyncReminders } from './useReminderSync';
import { syncPushRegistration } from './usePushNotifications';

// État partagé entre tous les composants
const permission = ref<ReminderPermission>('unsupported');
const exactAlarm = ref<ExactAlarmState>('unsupported');
let deniedHintShown = false;

export function useReminderPermission(options: { autoRefresh?: boolean } = {}) {
  const supported = isReminderSupported();

  async function refresh(): Promise<void> {
    permission.value = await getReminderPermission();
    exactAlarm.value = await getExactAlarmState();
  }

  /** Demande la permission si elle ne l'a pas encore été refusée. Retourne l'état final. */
  async function request(): Promise<ReminderPermission> {
    const before = await getReminderPermission();
    const after = before === 'prompt' ? await requestReminderPermission() : before;

    permission.value = after;
    if (after === 'granted' && before !== 'granted') {
      resyncReminders();
      void syncPushRegistration();
    }
    return after;
  }

  /** À appeler après l'enregistrement d'une tâche avec date limite. */
  async function ensureForTask(): Promise<void> {
    if (!supported) return;

    const state = await request();
    if (state === 'denied' && !deniedHintShown) {
      deniedHintShown = true;
      await showToast(
        'Notifications bloquées : activez-les dans les paramètres Android pour recevoir les rappels.',
        'medium'
      );
    }
  }

  async function openExactAlarmSettings(): Promise<void> {
    await openExactAlarmSettingsScreen();
  }

  async function sendTest(): Promise<void> {
    try {
      await scheduleTestReminder();
      await showToast(
        "Notification de test dans 5 secondes. Quittez l'application pour la voir apparaître.",
        'success'
      );
    } catch (error) {
      console.error('Notification de test impossible :', error);
      await showToast('Impossible de programmer la notification de test.', 'danger');
    }
  }

  if (options.autoRefresh) {
    let stopResume: (() => void) | null = null;
    onMounted(() => {
      void refresh();
      stopResume = onAppResumed(() => void refresh());
    });
    onBeforeUnmount(() => stopResume?.());
  }

  return {
    supported,
    permission,
    exactAlarm,
    refresh,
    request,
    ensureForTask,
    openExactAlarmSettings,
    sendTest,
  };
}
