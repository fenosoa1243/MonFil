import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  writeBatch,
  type FirestoreError,
  type Unsubscribe,
} from 'firebase/firestore';
import type { Task } from '@/types/task';
import { db } from './firebase';

const tasksCollection = (uid: string, listId: string) =>
  collection(db, 'users', uid, 'lists', listId, 'tasks');

export function subscribeToTasks(
  uid: string,
  listId: string,
  onData: (tasks: Task[]) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  const tasksQuery = query(tasksCollection(uid, listId), orderBy('createdAt', 'desc'));

  return onSnapshot(
    tasksQuery,
    (snapshot) => {
      onData(
        snapshot.docs.map(
          (document) =>
            ({ ...document.data({ serverTimestamps: 'estimate' }), id: document.id }) as Task
        )
      );
    },
    onError
  );
}

/** Supprime toutes les tâches d'une liste, par lots (limite Firestore : 500 opérations par lot). */
export async function deleteAllTasks(uid: string, listId: string): Promise<void> {
  const BATCH_SIZE = 400;

  for (;;) {
    const snapshot = await getDocs(query(tasksCollection(uid, listId), limit(BATCH_SIZE)));
    if (snapshot.empty) return;

    const batch = writeBatch(db);
    snapshot.docs.forEach((document) => batch.delete(document.ref));
    await batch.commit();
  }
}
