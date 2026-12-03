import { computed } from 'vue';
import { isOverdueAt } from '@/utils/tasks';
import { useAllTasks, type TaskEntry } from './useAllTasks';
import { useAuth } from './useAuth';
import { useLists } from './useLists';
import { useNow } from './useNow';

/** Fenêtre de la section « À venir » */
export const UPCOMING_DAYS = 7;
const PREVIEW_COUNT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const dueMillis = (entry: TaskEntry) => entry.task.dueDate?.toMillis() ?? 0;

export function useDashboard() {
  const { displayName } = useAuth();
  const { lists } = useLists();
  const { entries, loading, error } = useAllTasks();
  const now = useNow();

  const overdue = computed(() =>
    entries.value
      .filter((entry) => isOverdueAt(entry.task, now.value))
      .sort((a, b) => dueMillis(a) - dueMillis(b))
  );

  const upcoming = computed(() => {
    const limit = now.value + UPCOMING_DAYS * DAY_MS;
    return entries.value
      .filter(({ task }) => {
        if (task.status !== 'pending' || !task.dueDate) return false;
        const due = task.dueDate.toMillis();
        return due >= now.value && due <= limit;
      })
      .sort((a, b) => dueMillis(a) - dueMillis(b));
  });

  const stats = computed(() => {
    const totalTasks = entries.value.length;
    const completed = entries.value.filter((entry) => entry.task.status === 'completed').length;

    return {
      totalLists: lists.value.length,
      totalTasks,
      completed,
      remaining: totalTasks - completed,
      upcoming: upcoming.value.length,
      overdue: overdue.value.length,
      progress: totalTasks === 0 ? 0 : Math.round((completed / totalTasks) * 100),
    };
  });

  const overduePreview = computed(() => overdue.value.slice(0, PREVIEW_COUNT));
  const upcomingPreview = computed(() => upcoming.value.slice(0, PREVIEW_COUNT));

  return {
    displayName,
    lists,
    now,
    loading,
    error,
    stats,
    overdue,
    upcoming,
    overduePreview,
    upcomingPreview,
  };
}
