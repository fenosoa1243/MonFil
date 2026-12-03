import { computed, effectScope, ref, shallowReactive, watch } from 'vue';
import type { Unsubscribe } from 'firebase/firestore';
import { subscribeToTasks } from '@/services/task.service';
import type { TaskList } from '@/types/list';
import type { Task } from '@/types/task';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { useAuth } from './useAuth';
import { useLists } from './useLists';

export interface TaskEntry {
  task: Task;
  list: TaskList;
}

// État partagé (singleton) : un seul jeu d'écouteurs pour toute l'application
const tasksByList = shallowReactive(new Map<string, Task[]>());
const waitingLists = shallowReactive(new Set<string>()); // listes dont les tâches ne sont pas encore arrivées
const error = ref('');

const stops = new Map<string, Unsubscribe>();
let activeUid: string | null = null;
let started = false;

function stopAll() {
  stops.forEach((stop) => stop());
  stops.clear();
  tasksByList.clear();
  waitingLists.clear();
  error.value = '';
}

function start() {
  if (started) return;
  started = true;

  const { user } = useAuth();
  const { lists } = useLists();

  // Scope détaché : le watcher ne doit pas s'arrêter quand la page qui l'a démarré est détruite
  effectScope(true).run(() => {
    watch(
      [() => user.value?.uid ?? null, lists],
      ([uid, currentLists]) => {
        if (uid !== activeUid) {
          stopAll();
          activeUid = uid;
        }
        if (!uid) return;

        const listIds = new Set(currentLists.map((list) => list.id));

        // Nouvelles listes : on écoute leurs tâches
        for (const list of currentLists) {
          if (stops.has(list.id)) continue;

          waitingLists.add(list.id);
          stops.set(
            list.id,
            subscribeToTasks(
              uid,
              list.id,
              (tasks) => {
                tasksByList.set(list.id, tasks);
                waitingLists.delete(list.id);
                error.value = '';
              },
              (err) => {
                error.value = getErrorMessage(err);
                waitingLists.delete(list.id);
              }
            )
          );
        }

        // Listes supprimées : on arrête d'écouter
        for (const [listId, stop] of stops) {
          if (listIds.has(listId)) continue;
          stop();
          stops.delete(listId);
          tasksByList.delete(listId);
          waitingLists.delete(listId);
        }
      },
      { immediate: true }
    );
  });
}

export function useAllTasks() {
  start();
  const { lists, loading: listsLoading, error: listsError } = useLists();

  const entries = computed<TaskEntry[]>(() => {
    const result: TaskEntry[] = [];
    for (const list of lists.value) {
      for (const task of tasksByList.get(list.id) ?? []) result.push({ task, list });
    }
    return result;
  });

  const loading = computed(() => listsLoading.value || waitingLists.size > 0);
  const errorMessage = computed(() => listsError.value || error.value);

  return { entries, loading, error: errorMessage };
}
