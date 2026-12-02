import { effectScope, ref, watch } from 'vue';
import {
  createList as createListService,
  deleteList as deleteListService,
  subscribeToLists,
  updateList as updateListService,
} from '@/services/list.service';
import type { ListInput, TaskList } from '@/types/list';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { useAuth } from './useAuth';
import type { ImageSaveOptions } from '@/types/image';

// État partagé (singleton) : un seul écouteur Firestore pour toute l'application
const lists = ref<TaskList[]>([]);
const loading = ref(false);
const error = ref('');

let unsubscribe: (() => void) | null = null;
let syncStarted = false;

function stopSync() {
  unsubscribe?.();
  unsubscribe = null;
}

function startSync() {
  if (syncStarted) return;
  syncStarted = true;

  const { user } = useAuth();

  // Scope détaché : le watcher ne doit pas s'arrêter quand la page qui l'a démarré est détruite
  effectScope(true).run(() => {
    watch(
      () => user.value?.uid,
      (uid) => {
        stopSync();
        lists.value = [];
        error.value = '';

        if (!uid) {
          loading.value = false;
          return;
        }

        loading.value = true;
        unsubscribe = subscribeToLists(
          uid,
          (data) => {
            lists.value = data;
            error.value = '';
            loading.value = false;
          },
          (err) => {
            error.value = getErrorMessage(err);
            loading.value = false;
          }
        );
      },
      { immediate: true }
    );
  });
}

export function useLists() {
  startSync();
  const { user } = useAuth();

  function requireUid(): string {
    if (!user.value) throw new Error('Aucun utilisateur connecté.');
    return user.value.uid;
  }

  const createList = (input: ListInput, options?: ImageSaveOptions) =>
  createListService(requireUid(), input, options);

  const updateList = (list: TaskList, input: ListInput, options?: ImageSaveOptions) =>
    updateListService(requireUid(), list, input, options);

  const deleteList = (listId: string) => deleteListService(requireUid(), listId);

  return { lists, loading, error, createList, updateList, deleteList };
}
