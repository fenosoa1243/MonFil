import type { User } from 'firebase/auth';
import { arrayRemove, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { ImageChange } from '@/types/image';
import type { UserProfile } from '@/types/user';
import { db } from './firebase';
import { applyImageChange } from './storage.service';

const userRef = (uid: string) => doc(db, 'users', uid);

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const snapshot = await getDoc(userRef(uid));
  return snapshot.exists() ? (snapshot.data() as UserProfile) : null;
}

export async function createUserProfile(uid: string, name: string, email: string): Promise<UserProfile> {
  await setDoc(userRef(uid), {
    uid,
    name,
    email,
    photoURL: null,
    createdAt: serverTimestamp(),
    fcmTokens: [],
  });

  const profile = await fetchUserProfile(uid);
  if (!profile) throw new Error('Le profil utilisateur est introuvable après sa création.');
  return profile;
}

/** Retourne le profil, et le crée s'il n'existe pas encore (ex. échec lors d'une inscription précédente). */
export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const existing = await fetchUserProfile(user.uid);
  if (existing) return existing;

  const email = user.email ?? '';
  const name = user.displayName?.trim() || email.split('@')[0] || 'Utilisateur';
  return createUserProfile(user.uid, name, email);
}

export async function updateUserName(uid: string, name: string): Promise<void> {
  await updateDoc(userRef(uid), { name });
}

/** Ajoute, remplace ou supprime la photo de profil. Retourne la nouvelle URL (ou null). */
export async function changeProfilePhoto(
  uid: string,
  currentUrl: string | null,
  change: ImageChange,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<string | null> {
  let resultUrl: string | null = currentUrl;

  await applyImageChange({
    folder: `users/${uid}/profile`,
    currentUrl,
    change,
    onProgress,
    signal,
    save: async (imageUrl) => {
      await updateDoc(userRef(uid), { photoURL: imageUrl });
      resultUrl = imageUrl;
    },
  });

  return resultUrl;
}

const MAX_FCM_TOKENS = 20; // limite imposée par les règles Firestore

/** Enregistre le jeton de cet appareil (et remplace l'ancien s'il a été rafraîchi). */
export async function saveFcmToken(
  uid: string,
  token: string,
  previousToken: string | null
): Promise<void> {
  const snapshot = await getDoc(userRef(uid));
  const rawTokens: unknown = snapshot.data()?.fcmTokens;
  const existing = Array.isArray(rawTokens)
    ? rawTokens.filter((value): value is string => typeof value === 'string')
    : [];

  // Déjà à jour : aucune écriture
  if (existing.includes(token) && (!previousToken || !existing.includes(previousToken))) return;

  const tokens = [
    ...existing.filter((value) => value !== token && value !== previousToken),
    token,
  ].slice(-MAX_FCM_TOKENS);

  await updateDoc(userRef(uid), { fcmTokens: tokens });
}

export async function removeFcmToken(uid: string, token: string): Promise<void> {
  await updateDoc(userRef(uid), { fcmTokens: arrayRemove(token) });
}
