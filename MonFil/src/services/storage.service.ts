import { FirebaseError } from 'firebase/app';
import {
  deleteObject,
  getDownloadURL,
  listAll,
  ref,
  uploadBytesResumable,
  type StorageReference,
} from 'firebase/storage';
import type { ImageChange } from '@/types/image';
import { storage } from './firebase';

export class UploadCancelledError extends Error {
  constructor() {
    super('Envoi annulé.');
    this.name = 'UploadCancelledError';
  }
}

/** Envoie un fichier avec suivi de progression. Retourne l'URL de téléchargement. */
export function uploadImage(
  path: string,
  blob: Blob,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new UploadCancelledError());
      return;
    }

    const fileRef = ref(storage, path);
    const task = uploadBytesResumable(fileRef, blob, { contentType: blob.type || 'image/jpeg' });

    const abort = () => task.cancel();
    signal?.addEventListener('abort', abort);
    const cleanup = () => signal?.removeEventListener('abort', abort);

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress?.(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        cleanup();
        reject(error.code === 'storage/canceled' ? new UploadCancelledError() : error);
      },
      () => {
        cleanup();
        getDownloadURL(task.snapshot.ref)
          .then(resolve)
          .catch(async (error) => {
            await deleteObject(fileRef).catch(() => undefined);
            reject(error);
          });
      }
    );
  });
}

/** Supprime un fichier à partir de son URL de téléchargement. Ne lève jamais d'erreur. */
export async function deleteImageQuietly(url: string | null | undefined): Promise<void> {
  if (!url) return;
  try {
    await deleteObject(ref(storage, url));
  } catch (error) {
    const alreadyGone = error instanceof FirebaseError && error.code === 'storage/object-not-found';
    if (!alreadyGone) console.warn("Suppression de l'ancienne image impossible :", error);
  }
}

async function deleteFolder(folderRef: StorageReference): Promise<void> {
  const { items, prefixes } = await listAll(folderRef);
  await Promise.all(items.map((item) => deleteObject(item)));
  await Promise.all(prefixes.map((prefix) => deleteFolder(prefix)));
}

/** Supprime récursivement un « dossier » Storage. Ne lève jamais d'erreur. */
export async function deleteFolderQuietly(path: string): Promise<void> {
  try {
    await deleteFolder(ref(storage, path));
  } catch (error) {
    console.warn('Nettoyage Storage impossible :', error);
  }
}

interface ApplyImageChangeParams {
  /** Dossier Storage où ranger la nouvelle image. */
  folder: string;
  /** URL de l'image actuelle (null s'il n'y en a pas). */
  currentUrl: string | null;
  change?: ImageChange;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
  /** Enregistre la nouvelle URL (ou null) dans Firestore. */
  save: (imageUrl: string | null) => Promise<void>;
}

/**
 * Orchestre une modification d'image :
 *  - keep    : enregistre sans toucher à l'image ;
 *  - remove  : enregistre null, puis supprime l'ancien fichier ;
 *  - replace : envoie le nouveau fichier, enregistre, puis supprime l'ancien.
 *              Si l'enregistrement échoue, le fichier envoyé est supprimé.
 */
export async function applyImageChange(params: ApplyImageChangeParams): Promise<void> {
  const { folder, currentUrl, change = { type: 'keep' }, onProgress, signal, save } = params;

  if (change.type === 'keep') {
    await save(currentUrl);
    return;
  }

  if (change.type === 'remove') {
    await save(null);
    await deleteImageQuietly(currentUrl);
    return;
  }

  const newUrl = await uploadImage(`${folder}/${Date.now()}.jpg`, change.blob, onProgress, signal);

  try {
    await save(newUrl);
  } catch (error) {
    await deleteImageQuietly(newUrl);
    throw error;
  }

  await deleteImageQuietly(currentUrl);
}
