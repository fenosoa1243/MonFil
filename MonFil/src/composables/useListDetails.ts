import { computed, onScopeDispose, ref, watch, type Ref } from 'vue';
import { subscribeToList } from '@/services/list.service';
import { subscribeToTasks } from '@/services/task.service';
import type { TaskList } from '@/types/list';
import type { Task, TaskFilter } from '@/types/task';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { computeStats, filterTasks } from '@/utils/tasks';
import { useAuth } from './useAuth';

export function useListDetails(listId: Ref<string>) {
  const { user } = useAuth();

  const list = ref<TaskList | null>(null);
  const tasks = ref<Task[]>([]);
  const listLoading = ref(true);
  const tasksLoading = ref(true);
  const notFound = ref(false);
  const error = ref('');
  const filter = ref<TaskFilter>('all');

  let unsubscribeList: (() => void) | null = null;
  let unsubscribeTasks: (() => void) | null = null;

  function stop() {
    unsubscribeList?.();
    unsubscribeTasks?.();
    unsubscribeList = null;
    unsubscribeTasks = null;
  }

  watch(
    [() => user.value?.uid, listId],
    ([uid, id]) => {
      stop();
      list.value = null;
      tasks.value = [];
      notFound.value = false;
      error.value = '';

      if (!uid || !id) {
        listLoading.value = false;
        tasksLoading.value = false;
        return;
      }

      listLoading.value = true;
      tasksLoading.value = true;

      const onError = (err: unknown) => {
        error.value = getErrorMessage(err);
        listLoading.value = false;
        tasksLoading.value = false;
      };

      unsubscribeList = subscribeToList(
        uid,
        id,
        (data) => {
          list.value = data;
          notFound.value = data === null;
          listLoading.value = false;
        },
        onError
      );

      unsubscribeTasks = subscribeToTasks(
        uid,
        id,
        (data) => {
          tasks.value = data;
          tasksLoading.value = false;
        },
        onError
      );
    },
    { immediate: true }
  );

  onScopeDispose(stop);

  const loading = computed(() => listLoading.value || tasksLoading.value);
  const stats = computed(() => computeStats(tasks.value));
  const filteredTasks = computed(() => filterTasks(tasks.value, filter.value));

  return { list, tasks, filteredTasks, stats, filter, loading, notFound, error };
}
