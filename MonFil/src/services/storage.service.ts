import type { ImageChange } from '@/types/image';
import { ImageError } from '@/utils/image';

/**
 * Stockage des images avec Cloudinary (envoi « non signé » via un upload preset).
 * Le fichier garde le nom et les fonctions de l'ancienne version Firebase Storage
 * pour que le reste de l'application n'ait pas à changer.
 */

export class UploadCancelledError extends Error {
  constructor() {
    super('Envoi annulé.');
    this.name = 'UploadCancelledError';
  }
}

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
const API_BASE = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}`;

const UPLOAD_TIMEOUT_MS = 60_000;
// Le jeton Cloudinary est valable 10 minutes ; on garde une marge
const DELETE_TOKEN_TTL_MS = 9 * 60 * 1000;

interface CloudinaryResponse {
  secure_url?: string;
  delete_token?: string;
  error?: { message?: string };
}

// Jetons de suppression des fichiers envoyés pendant cette session (URL → jeton)
const deleteTokens = new Map<string, { token: string; expiresAt: number }>();

function pruneExpiredTokens(): void {
  const now = Date.now();
  deleteTokens.forEach((entry, url) => {
    if (entry.expiresAt < now) deleteTokens.delete(url);
  });
}

function uploadErrorMessage(status: number, serverMessage?: string): string {
  const message = (serverMessage ?? '').toLowerCase();

  if (message.includes('preset')) {
    return 'Configuration Cloudinary invalide : vérifiez le nom du preset dans le fichier .env.';
  }
  if (message.includes('cloud_name') || message.includes('cloud name')) {
    return 'Configuration Cloudinary invalide : vérifiez le nom du compte dans le fichier .env.';
  }
  if (status === 420 || status === 429) {
    return "Limite d'utilisation de Cloudinary atteinte. Réessayez plus tard.";
  }
  return "L'envoi de l'image a échoué.";
}

/**
 * Envoie une image avec suivi de progression et retourne son URL (https).
 * Le premier paramètre (chemin) n'est pas utilisé : avec un envoi non signé, le dossier
 * et le nom des fichiers sont définis par le preset Cloudinary.
 */
export function uploadImage(
  _path: string,
  blob: Blob,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    if (!CLOUD_NAME || !UPLOAD_PRESET) {
      reject(new ImageError("Cloudinary n'est pas configuré : complétez le fichier .env."));
      return;
    }
    if (signal?.aborted) {
      reject(new UploadCancelledError());
      return;
    }

    const formData = new FormData();
    formData.append('file', blob, 'image.jpg');
    formData.append('upload_preset', UPLOAD_PRESET);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/image/upload`);
    xhr.timeout = UPLOAD_TIMEOUT_MS;

    const abort = () => xhr.abort();
    signal?.addEventListener('abort', abort);
    const cleanup = () => signal?.removeEventListener('abort', abort);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      cleanup();

      let response: CloudinaryResponse = {};
      try {
        response = JSON.parse(xhr.responseText) as CloudinaryResponse;
      } catch {
        // réponse illisible : traitée comme un échec ci-dessous
      }

      if (xhr.status >= 200 && xhr.status < 300 && response.secure_url) {
        pruneExpiredTokens();
        if (response.delete_token) {
          deleteTokens.set(response.secure_url, {
            token: response.delete_token,
            expiresAt: Date.now() + DELETE_TOKEN_TTL_MS,
          });
        }
        onProgress?.(100);
        resolve(response.secure_url);
        return;
      }

      console.error("Échec de l'envoi Cloudinary :", xhr.status, response.error?.message ?? xhr.responseText);
      reject(new ImageError(uploadErrorMessage(xhr.status, response.error?.message)));
    };

    xhr.onerror = () => {
      cleanup();
      reject(new ImageError('Envoi impossible : vérifiez votre connexion internet.'));
    };
    xhr.ontimeout = () => {
      cleanup();
      reject(new ImageError("L'envoi a pris trop de temps. Réessayez avec une meilleure connexion."));
    };
    xhr.onabort = () => {
      cleanup();
      reject(new UploadCancelledError());
    };

    xhr.send(formData);
  });
}

/**
 * Supprime un fichier si c'est encore possible. Ne lève jamais d'erreur.
 * Cloudinary n'autorise la suppression depuis l'application que dans les 10 minutes
 * qui suivent l'envoi (jeton de suppression). Au-delà, le fichier reste sur Cloudinary.
 */
export async function deleteImageQuietly(url: string | null | undefined): Promise<void> {
  if (!url) return;

  const entry = deleteTokens.get(url);
  deleteTokens.delete(url);
  if (!entry || entry.expiresAt < Date.now()) return;

  try {
    const body = new FormData();
    body.append('token', entry.token);

    const response = await fetch(`${API_BASE}/delete_by_token`, { method: 'POST', body });
    if (!response.ok) console.warn('Suppression Cloudinary refusée :', response.status);
  } catch (error) {
    console.warn('Suppression Cloudinary impossible :', error);
  }
}

/** Sans effet avec Cloudinary (pas de suppression de dossier sans clé secrète). Conservée pour compatibilité. */
export async function deleteFolderQuietly(_path: string): Promise<void> {
  // volontairement vide
}

interface ApplyImageChangeParams {
  /** Dossier logique de l'image (non utilisé par Cloudinary, conservé pour compatibilité). */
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
 *  - remove  : enregistre null, puis supprime l'ancien fichier (si possible) ;
 *  - replace : envoie le nouveau fichier, enregistre, puis supprime l'ancien (si possible).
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
