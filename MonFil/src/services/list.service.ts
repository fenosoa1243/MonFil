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
import type { ImageSaveOptions } from '@/types/image';
import type { ListInput, TaskList } from '@/types/list';
import { db } from './firebase';
import { applyImageChange, deleteFolderQuietly } from './storage.service';
import { deleteAllTasks } from './task.service';

const listsCollection = (uid: string) => collection(db, 'users', uid, 'lists');
const listRef = (uid: string, listId: string) => doc(db, 'users', uid, 'lists', listId);
const listFolder = (uid: string, listId: string) => `users/${uid}/lists/${listId}`;

// Pendant l'écriture, serverTimestamp() n'a pas encore de valeur : on utilise une estimation locale.
const SNAPSHOT_OPTIONS = { serverTimestamps: 'estimate' } as const;

export function subscribeToLists(
  uid: string,
  onData: (lists: TaskList[], fromCache: boolean) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  const listsQuery = query(listsCollection(uid), orderBy('createdAt', 'desc'));

  return onSnapshot(
    listsQuery,
    (snapshot) => {
      onData(
        snapshot.docs.map(
          (document) => ({ ...document.data(SNAPSHOT_OPTIONS), id: document.id }) as TaskList
        ),
        snapshot.metadata.fromCache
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

export async function createList(
  uid: string,
  input: ListInput,
  options: ImageSaveOptions = {}
): Promise<string> {
  const ref = doc(listsCollection(uid)); // génère l'identifiant

  await applyImageChange({
    folder: `${listFolder(uid, ref.id)}/cover`,
    currentUrl: null,
    change: options.image,
    onProgress: options.onProgress,
    signal: options.signal,
    save: async (imageUrl) => {
      await setDoc(ref, {
        id: ref.id,
        title: input.title.trim(),
        description: input.description.trim(),
        color: input.color,
        imageUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    },
  });

  return ref.id;
}

export async function updateList(
  uid: string,
  list: TaskList,
  input: ListInput,
  options: ImageSaveOptions = {}
): Promise<void> {
  await applyImageChange({
    folder: `${listFolder(uid, list.id)}/cover`,
    currentUrl: list.imageUrl,
    change: options.image,
    onProgress: options.onProgress,
    signal: options.signal,
    save: async (imageUrl) => {
      await updateDoc(listRef(uid, list.id), {
        title: input.title.trim(),
        description: input.description.trim(),
        color: input.color,
        imageUrl,
        updatedAt: serverTimestamp(),
      });
    },
  });
}

/** Supprime la liste, toutes ses tâches et tous ses fichiers Storage (couverture + images des tâches). */
export async function deleteList(uid: string, listId: string): Promise<void> {
  await deleteAllTasks(uid, listId);
  await deleteDoc(listRef(uid, listId));
  await deleteFolderQuietly(listFolder(uid, listId));
}
