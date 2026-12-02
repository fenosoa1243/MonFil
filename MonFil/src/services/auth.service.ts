import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import type { UserProfile } from '@/types/user';
import { auth } from './firebase';
import { createUserProfile } from './user.service';

// E-mails Firebase (réinitialisation du mot de passe) en français
auth.languageCode = 'fr';

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function observeAuthState(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string
): Promise<{ user: User; profile: UserProfile }> {
  const cleanEmail = normalizeEmail(email);
  const cleanName = name.trim();

  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  const user = credential.user;

  try {
    await updateProfile(user, { displayName: cleanName });
    const profile = await createUserProfile(user.uid, cleanName, cleanEmail);
    return { user, profile };
  } catch (error) {
    // Évite un compte Auth sans profil Firestore
    await deleteUser(user).catch(() => undefined);
    throw error;
  }
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
  return credential.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function sendResetEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, normalizeEmail(email));
}

export async function updateDisplayName(user: User, name: string): Promise<void> {
  await updateProfile(user, { displayName: name });
}

export async function changeUserPassword(currentPassword: string, newPassword: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error('Aucun utilisateur connecté.');

  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function updateAuthPhoto(user: User, photoURL: string | null): Promise<void> {
  await updateProfile(user, { photoURL });
}
