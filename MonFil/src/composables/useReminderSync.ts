import { watch } from 'vue';
import type { Unsubscribe } from 'firebase/firestore';
import type { Router } from 'vue-router';
import { subscribeToLists } from '@/services/list.service';
import {
  cancelPending,
  clearAllDelivered,
  clearDeliveredReminders,
  getPendingReminders,
  getReminderPermission,
  isReminderSupported,
  isSameReminder,
  onAppResumed,
  onReminderTapped,
  scheduleReminders,
  ensureReminderChannel,
} from '@/services/reminder.service';
import { subscribeToTasks } from '@/services/task.service';
import type { TaskList } from '@/types/list';
import type { Task } from '@/types/task';
import { buildReminders, notificationIdFor, readReminderExtra } from '@/utils/reminders';
import { useAuth } from './useAuth';

let started = false;
let resyncAll: (() => void) | null = null;

/** Force une nouvelle synchronisation (ex. après l'octroi de la permission). */
export function resyncReminders(): void {
  resyncAll?.();
}

/**
 * Garde les rappels programmés sur l'appareil synchronisés avec les tâches Firestore.
 * À appeler une seule fois, depuis App.vue. Sans effet hors application native.
 */
export function startReminderSync(router: Router): void {
  if (started || !isReminderSupported()) return;
  started = true;

  const { user, initialized } = useAuth();

  // Les opérations sont exécutées l'une après l'autre pour ne jamais s'entremêler
  let queue: Promise<void> = Promise.resolve();
  const enqueue = (job: () => Promise<void>) => {
    queue = queue
      .then(job)
      .catch((error) => console.error('Synchronisation des rappels impossible :', error));
  };

  let stopLists: Unsubscribe | null = null;
  const stopTasks = new Map<string, Unsubscribe>();
  const listTitles = new Map<string, string>();
  const lastTasks = new Map<string, Task[]>();
  const knownNotificationIds = new Map<string, Set<number>>();

  function stopAll() {
    stopLists?.();
    stopLists = null;
    stopTasks.forEach((stop) => stop());
    stopTasks.clear();
    listTitles.clear();
    lastTasks.clear();
    knownNotificationIds.clear();
  }

  /** Aligne les rappels d'UNE liste sur ses tâches actuelles. */
  async function reconcileList(
    uid: string,
    listId: string,
    tasks: Task[],
    authoritative: boolean // false si les données viennent du cache (peut être incomplet)
  ): Promise<void> {
    const listTitle = listTitles.get(listId);
    if (listTitle === undefined) return; // liste supprimée entre-temps
    if ((await getReminderPermission()) !== 'granted') return;

    await ensureReminderChannel();

    const taskIds = new Set(tasks.map((task) => task.id));
    const desired = new Map(
      buildReminders(uid, { id: listId, title: listTitle }, tasks).map((spec) => [spec.id, spec])
    );

    const pending = (await getPendingReminders()).filter((item) => {
      const extra = readReminderExtra(item.extra);
      return extra?.uid === uid && extra.listId === listId;
    });
    const pendingById = new Map(pending.map((item) => [item.id, item]));

    // 1. Rappels à annuler : tâche terminée / sans échéance / date passée, ou tâche supprimée.
    //    Une tâche ABSENTE des données n'est annulée que si les données sont fiables (serveur).
    const cancelIds = pending
      .filter((item) => {
        if (desired.has(item.id)) return false;
        const extra = readReminderExtra(item.extra);
        return !!extra && (authoritative || taskIds.has(extra.taskId));
      })
      .map((item) => item.id);

    // 2. Rappels à programmer, ou à reprogrammer (heure, titre ou liste modifiés)
    const toSchedule = [...desired.values()].filter((spec) => {
      const existing = pendingById.get(spec.id);
      return !existing || !isSameReminder(existing, spec);
    });
    const rescheduleIds = toSchedule.filter((spec) => pendingById.has(spec.id)).map((spec) => spec.id);

    await cancelPending([...cancelIds, ...rescheduleIds]);
    await scheduleReminders(toSchedule);

    // 3. Notifications déjà affichées dans le tiroir : retirer celles des tâches terminées ou supprimées
    const currentIds = new Set(tasks.map((task) => notificationIdFor(task.id)));
    const staleIds = tasks
      .filter((task) => task.status === 'completed')
      .map((task) => notificationIdFor(task.id));

    if (authoritative) {
      knownNotificationIds.get(listId)?.forEach((id) => {
        if (!currentIds.has(id)) staleIds.push(id);
      });
      knownNotificationIds.set(listId, currentIds);
    }

    await clearDeliveredReminders(staleIds);
  }

  /** Annule les rappels d'un autre compte ou d'une liste qui n'existe plus. */
  async function pruneOrphans(uid: string, listIds: Set<string>): Promise<void> {
    const orphanIds = (await getPendingReminders())
      .filter((item) => {
        const extra = readReminderExtra(item.extra);
        return !!extra && (extra.uid !== uid || !listIds.has(extra.listId));
      })
      .map((item) => item.id);

    await cancelPending(orphanIds);
    await clearDeliveredReminders(orphanIds);
  }

  /** Déconnexion : plus aucun rappel de MonFil ne doit rester sur l'appareil. */
  async function cancelAll(): Promise<void> {
    const ids = (await getPendingReminders())
      .filter((item) => readReminderExtra(item.extra) !== null)
      .map((item) => item.id);

    await cancelPending(ids);
    await clearAllDelivered();
  }

  function handleLists(uid: string, lists: TaskList[], fromCache: boolean) {
    const listIds = new Set(lists.map((list) => list.id));

    for (const list of lists) {
      const previousTitle = listTitles.get(list.id);
      listTitles.set(list.id, list.title);

      if (!stopTasks.has(list.id)) {
        stopTasks.set(
          list.id,
          subscribeToTasks(
            uid,
            list.id,
            (tasks, tasksFromCache) => {
              lastTasks.set(list.id, tasks);
              enqueue(() => reconcileList(uid, list.id, tasks, !tasksFromCache));
            },
            (error) => console.error('Lecture des tâches (rappels) impossible :', error)
          )
        );
      } else if (previousTitle !== list.title) {
        // Liste renommée : le texte des rappels change
        const tasks = lastTasks.get(list.id);
        if (tasks) enqueue(() => reconcileList(uid, list.id, tasks, false));
      }
    }

    // Listes supprimées : on arrête d'écouter leurs tâches
    for (const [listId, stop] of stopTasks) {
      if (listIds.has(listId)) continue;
      stop();
      stopTasks.delete(listId);
      listTitles.delete(listId);
      lastTasks.delete(listId);
      knownNotificationIds.delete(listId);
    }

    if (!fromCache) enqueue(() => pruneOrphans(uid, listIds));
  }

  // Session : `undefined` tant qu'elle n'est pas restaurée (on n'annule rien à ce stade)
  watch(
    () => (initialized.value ? (user.value?.uid ?? null) : undefined),
    (uid) => {
      if (uid === undefined) return;

      stopAll();

      if (uid === null) {
        enqueue(cancelAll);
        return;
      }

      stopLists = subscribeToLists(
        uid,
        (lists, fromCache) => handleLists(uid, lists, fromCache),
        (error) => console.error('Lecture des listes (rappels) impossible :', error)
      );
    },
    { immediate: true }
  );

  // Retour au premier plan : permission ou alarmes exactes modifiées, alarmes supprimées par Android…
  resyncAll = () => {
    const uid = user.value?.uid;
    if (!uid) return;
    lastTasks.forEach((tasks, listId) => {
      enqueue(() => reconcileList(uid, listId, tasks, false));
    });
  };
  onAppResumed(() => resyncAll?.());

  // Toucher un rappel ouvre la tâche concernée
  onReminderTapped((extra) => {
    void router.isReady().then(() =>
      router.push(
        `/tabs/lists/${encodeURIComponent(extra.listId)}/tasks/${encodeURIComponent(extra.taskId)}`
      )
    );
  });
}
