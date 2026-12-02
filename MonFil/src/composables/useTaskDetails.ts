import { computed, onScopeDispose, ref, watch, type Ref } from 'vue';
import { subscribeToList } from '@/services/list.service';
import { subscribeToTask } from '@/services/task.service';
import type { TaskList } from '@/types/list';
import type { Task } from '@/types/task';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { useAuth } from './useAuth';

export function useTaskDetails(listId: Ref<string>, taskId: Ref<string>) {
  const { user } = useAuth();

  const task = ref<Task | null>(null);
  const list = ref<TaskList | null>(null);
  const taskLoading = ref(true);
  const notFound = ref(false);
  const error = ref('');

  let unsubscribeTask: (() => void) | null = null;
  let unsubscribeList: (() => void) | null = null;

  function stop() {
    unsubscribeTask?.();
    unsubscribeList?.();
    unsubscribeTask = null;
    unsubscribeList = null;
  }

  watch(
    [() => user.value?.uid, listId, taskId],
    ([uid, lId, tId]) => {
      stop();
      task.value = null;
      list.value = null;
      notFound.value = false;
      error.value = '';

      if (!uid || !lId || !tId) {
        taskLoading.value = false;
        return;
      }

      taskLoading.value = true;

      unsubscribeTask = subscribeToTask(
        uid,
        lId,
        tId,
        (data) => {
          task.value = data;
          notFound.value = data === null;
          taskLoading.value = false;
        },
        (err) => {
          error.value = getErrorMessage(err);
          taskLoading.value = false;
        }
      );

      // Le nom de la liste est facultatif : une erreur ici n'empêche pas d'afficher la tâche
      unsubscribeList = subscribeToList(
        uid,
        lId,
        (data) => {
          list.value = data;
        },
        (err) => console.error('Lecture de la liste impossible :', err)
      );
    },
    { immediate: true }
  );

  onScopeDispose(stop);

  const loading = computed(() => taskLoading.value);

  return { task, list, loading, notFound, error };
}
