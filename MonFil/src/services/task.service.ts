import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type FirestoreError,
  type Unsubscribe,
} from 'firebase/firestore';
import type { ImageSaveOptions } from '@/types/image';
import type { Task, TaskInput, TaskStatus } from '@/types/task';
import { db } from './firebase';
import { applyImageChange, deleteFolderQuietly } from './storage.service';

const tasksCollection = (uid: string, listId: string) =>
  collection(db, 'users', uid, 'lists', listId, 'tasks');

const taskRef = (uid: string, listId: string, taskId: string) =>
  doc(db, 'users', uid, 'lists', listId, 'tasks', taskId);

const taskFolder = (uid: string, listId: string, taskId: string) =>
  `users/${uid}/lists/${listId}/tasks/${taskId}`;

// Pendant l'écriture, serverTimestamp() n'a pas encore de valeur : on utilise une estimation locale.
const SNAPSHOT_OPTIONS = { serverTimestamps: 'estimate' } as const;

export function subscribeToTasks(
  uid: string,
  listId: string,
  onData: (tasks: Task[], fromCache: boolean) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  const tasksQuery = query(tasksCollection(uid, listId), orderBy('createdAt', 'desc'));

  return onSnapshot(
    tasksQuery,
    (snapshot) => {
      onData(
        snapshot.docs.map(
          (document) => ({ ...document.data(SNAPSHOT_OPTIONS), id: document.id }) as Task
        ),
        snapshot.metadata.fromCache
      );
    },
    onError
  );
}
/** Écoute une seule tâche. Retourne null si elle n'existe pas (ou plus). */
export function subscribeToTask(
  uid: string,
  listId: string,
  taskId: string,
  onData: (task: Task | null) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  return onSnapshot(
    taskRef(uid, listId, taskId),
    (snapshot) => {
      onData(
        snapshot.exists()
          ? ({ ...snapshot.data(SNAPSHOT_OPTIONS), id: snapshot.id } as Task)
          : null
      );
    },
    onError
  );
}

export async function createTask(
  uid: string,
  listId: string,
  input: TaskInput,
  options: ImageSaveOptions = {}
): Promise<string> {
  const ref = doc(tasksCollection(uid, listId)); // génère l'identifiant

  await applyImageChange({
    folder: taskFolder(uid, listId, ref.id),
    currentUrl: null,
    change: options.image,
    onProgress: options.onProgress,
    signal: options.signal,
    save: async (imageUrl) => {
      await setDoc(ref, {
        id: ref.id,
        title: input.title.trim(),
        description: input.description.trim(),
        dueDate: input.dueDate ? Timestamp.fromDate(input.dueDate) : null,
        priority: input.priority,
        status: 'pending',
        imageUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        completedAt: null,
      });
    },
  });

  return ref.id;
}

export async function updateTask(
  uid: string,
  listId: string,
  task: Task,
  input: TaskInput,
  options: ImageSaveOptions = {}
): Promise<void> {
  await applyImageChange({
    folder: taskFolder(uid, listId, task.id),
    currentUrl: task.imageUrl,
    change: options.image,
    onProgress: options.onProgress,
    signal: options.signal,
    save: async (imageUrl) => {
      await updateDoc(taskRef(uid, listId, task.id), {
        title: input.title.trim(),
        description: input.description.trim(),
        dueDate: input.dueDate ? Timestamp.fromDate(input.dueDate) : null,
        priority: input.priority,
        imageUrl,
        updatedAt: serverTimestamp(),
      });
    },
  });
}

export async function setTaskStatus(
  uid: string,
  listId: string,
  taskId: string,
  status: TaskStatus
): Promise<void> {
  await updateDoc(taskRef(uid, listId, taskId), {
    status,
    completedAt: status === 'completed' ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  });
}

/** Supprime la tâche et ses fichiers Storage. */
export async function deleteTask(uid: string, listId: string, taskId: string): Promise<void> {
  await deleteDoc(taskRef(uid, listId, taskId));
  await deleteFolderQuietly(taskFolder(uid, listId, taskId));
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
