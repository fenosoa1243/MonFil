import type { Task } from '@/types/task';
import { formatDateTime } from './date';

/** Délai entre le rappel et l'échéance (0 = à l'heure de l'échéance). */
export const REMINDER_LEAD_MINUTES = 0;

export interface ReminderExtra {
  kind: 'task-reminder';
  uid: string;
  listId: string;
  taskId: string;
}

export interface ReminderSpec {
  id: number;
  at: Date;
  title: string;
  body: string;
  extra: ReminderExtra;
}

/** Identifiant de notification (entier 32 bits positif) déterministe, dérivé de l'ID Firestore (FNV-1a). */
export function notificationIdFor(taskId: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < taskId.length; i++) {
    hash ^= taskId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0) & 0x7fffffff) || 1;
}

/** Relit les données jointes à une notification (null si ce n'est pas un rappel de MonFil). */
export function readReminderExtra(value: unknown): ReminderExtra | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;

  if (
    data.kind !== 'task-reminder' ||
    typeof data.uid !== 'string' ||
    typeof data.listId !== 'string' ||
    typeof data.taskId !== 'string'
  ) {
    return null;
  }

  return { kind: 'task-reminder', uid: data.uid, listId: data.listId, taskId: data.taskId };
}

/** Heure du rappel, ou null s'il ne faut pas en programmer (terminée, sans échéance, déjà passée). */
export function reminderTime(task: Task, now = Date.now()): Date | null {
  if (task.status !== 'pending' || !task.dueDate) return null;

  const at = new Date(task.dueDate.toMillis() - REMINDER_LEAD_MINUTES * 60_000);
  return at.getTime() > now ? at : null;
}

export function buildReminders(
  uid: string,
  list: { id: string; title: string },
  tasks: Task[],
  now = Date.now()
): ReminderSpec[] {
  const specs: ReminderSpec[] = [];

  for (const task of tasks) {
    const at = reminderTime(task, now);
    if (!at || !task.dueDate) continue;

    specs.push({
      id: notificationIdFor(task.id),
      at,
      title: task.title,
      body: `Échéance : ${formatDateTime(task.dueDate)} · Liste « ${list.title} »`,
      extra: { kind: 'task-reminder', uid, listId: list.id, taskId: task.id },
    });
  }

  return specs;
}
