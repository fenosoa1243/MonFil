import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type FirestoreError,
  type Unsubscribe,
} from 'firebase/firestore';
import type { ListInput, TaskList } from '@/types/list';
import { db } from './firebase';
import { deleteAllTasks } from './task.service';

const listsCollection = (uid: string) => collection(db, 'users', uid, 'lists');
const listRef = (uid: string, listId: string) => doc(db, 'users', uid, 'lists', listId);

// Pendant l'écriture, serverTimestamp() n'a pas encore de valeur : on utilise une estimation locale.
const SNAPSHOT_OPTIONS = { serverTimestamps: 'estimate' } as const;

export function subscribeToLists(
  uid: string,
  onData: (lists: TaskList[]) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  const listsQuery = query(listsCollection(uid), orderBy('createdAt', 'desc'));

  return onSnapshot(
    listsQuery,
    (snapshot) => {
      onData(
        snapshot.docs.map(
          (document) => ({ ...document.data(SNAPSHOT_OPTIONS), id: document.id }) as TaskList
        )
      );
    },
    onError
  );
}

/** Écoute une seule liste. Retourne null si elle n'existe pas (ou plus). */
export function subscribeToList(
  uid: string,
  listId: string,
  onData: (list: TaskList | null) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  return onSnapshot(
    listRef(uid, listId),
    (snapshot) => {
      onData(
        snapshot.exists()
          ? ({ ...snapshot.data(SNAPSHOT_OPTIONS), id: snapshot.id } as TaskList)
          : null
      );
    },
    onError
  );
}

export async function createList(uid: string, input: ListInput): Promise<string> {
  const ref = doc(listsCollection(uid)); // génère l'identifiant

  await setDoc(ref, {
    id: ref.id,
    title: input.title.trim(),
    description: input.description.trim(),
    color: input.color,
    imageUrl: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

export async function updateList(uid: string, listId: string, input: ListInput): Promise<void> {
  await updateDoc(listRef(uid, listId), {
    title: input.title.trim(),
    description: input.description.trim(),
    color: input.color,
    updatedAt: serverTimestamp(),
  });
}

/** Supprime la liste ET toutes ses tâches. */
export async function deleteList(uid: string, listId: string): Promise<void> {
  await deleteAllTasks(uid, listId);
  await deleteDoc(listRef(uid, listId));
}
