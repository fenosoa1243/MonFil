import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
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
