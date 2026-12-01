import { onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { subscribeToTasks } from '@/services/task.service';
import type { ListStats } from '@/types/task';
import { computeStats } from '@/utils/tasks';
import { useAuth } from './useAuth';

export function useListProgress(listId: MaybeRefOrGetter<string>) {
  const { user } = useAuth();
  const stats = ref<ListStats>(computeStats([]));

  let unsubscribe: (() => void) | null = null;
  const stop = () => {
    unsubscribe?.();
    unsubscribe = null;
  };

  watch(
    [() => user.value?.uid, () => toValue(listId)],
    ([uid, id]) => {
      stop();
      stats.value = computeStats([]);
      if (!uid || !id) return;

      unsubscribe = subscribeToTasks(
        uid,
        id,
        (tasks) => {
          stats.value = computeStats(tasks);
        },
        (err) => console.error('Lecture des tâches impossible :', err)
      );
    },
    { immediate: true }
  );

  onScopeDispose(stop);

  return { stats };
}
