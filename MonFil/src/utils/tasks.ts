import type { ListStats, Task, TaskFilter, TaskPriority } from '@/types/task';

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Basse',
  medium: 'Moyenne',
  high: 'Haute',
};

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: 'success',
  medium: 'warning',
  high: 'danger',
};

export function computeStats(tasks: Task[]): ListStats {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.status === 'completed').length;
  return {
    total,
    completed,
    remaining: total - completed,
    progress: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

export function filterTasks(tasks: Task[], filter: TaskFilter): Task[] {
  if (filter === 'all') return tasks;
  return tasks.filter((task) => task.status === filter);
}

export function isOverdue(task: Task): boolean {
  return task.status === 'pending' && !!task.dueDate && task.dueDate.toMillis() < Date.now();
}

/** Version de isOverdue qui prend l'heure en paramètre (pour un affichage qui se met à jour). */
export function isOverdueAt(task: Task, nowMs: number): boolean {
  return task.status === 'pending' && !!task.dueDate && task.dueDate.toMillis() < nowMs;
}
