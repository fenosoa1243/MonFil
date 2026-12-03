import { computed, ref, shallowRef } from 'vue';
import type { User } from 'firebase/auth';
import {
  changeUserPassword,
  loginWithEmail,
  logoutUser,
  observeAuthState,
  registerWithEmail,
  sendResetEmail,
  updateAuthPhoto,
  updateDisplayName,
} from '@/services/auth.service';
import { changeProfilePhoto, ensureUserProfile, updateUserName } from '@/services/user.service';
import type { ImageChange } from '@/types/image';
import type { UserProfile } from '@/types/user';
import { disablePushForUser } from '@/services/push.service';

// État partagé (singleton) : un seul écouteur pour toute l'application.
// shallowRef : on évite de rendre l'objet User de Firebase profondément réactif.
const currentUser = shallowRef<User | null>(null);
const profile = ref<UserProfile | null>(null);
const initialized = ref(false);

let initPromise: Promise<void> | null = null;
let registrationInProgress = false;

async function loadProfile(user: User): Promise<void> {
  try {
    const loaded = await ensureUserProfile(user);
    if (currentUser.value?.uid === user.uid) profile.value = loaded;
  } catch (error) {
    console.error('Chargement du profil impossible :', error);
  }
}

/** Démarre l'écoute de la session (une seule fois) et attend la restauration de la session. */
export function initAuth(): Promise<void> {
  if (!initPromise) {
    initPromise = new Promise<void>((resolve) => {
      observeAuthState((user) => {
        currentUser.value = user;

        if (!user) {
          profile.value = null;
        } else if (!registrationInProgress) {
          // Chargé en arrière-plan : ne bloque pas le démarrage de l'application
          void loadProfile(user);
        }

        initialized.value = true;
        resolve();
      });
    });
  }
  return initPromise;
}

export function useAuth() {
  const user = computed(() => currentUser.value);
  const isAuthenticated = computed(() => currentUser.value !== null);
  const displayName = computed(
    () => profile.value?.name ?? currentUser.value?.displayName ?? currentUser.value?.email ?? ''
  );

  async function register(name: string, email: string, password: string): Promise<void> {
    registrationInProgress = true;
    try {
      const result = await registerWithEmail(name, email, password);
      currentUser.value = result.user;
      profile.value = result.profile;
    } finally {
      registrationInProgress = false;
    }
  }

  async function login(email: string, password: string): Promise<void> {
    await loginWithEmail(email, password);
  }

  async function logout(): Promise<void> {
    const uid = currentUser.value?.uid;

    // Désenregistre cet appareil pour ce compte, sans bloquer la déconnexion plus de 5 s
    if (uid) {
      await Promise.race([
        disablePushForUser(uid),
        new Promise<void>((resolve) => setTimeout(resolve, 5000)),
      ]);
    }

    await logoutUser();
  }
  
  async function resetPassword(email: string): Promise<void> {
    await sendResetEmail(email);
  }

  async function updateName(name: string): Promise<void> {
    const authUser = currentUser.value;
    if (!authUser) throw new Error('Aucun utilisateur connecté.');

    const cleanName = name.trim();
    await updateDisplayName(authUser, cleanName);
    await updateUserName(authUser.uid, cleanName);
    if (profile.value) profile.value = { ...profile.value, name: cleanName };
  }

  /** Ajoute, remplace ou supprime la photo de profil. */
  async function updatePhoto(
    change: ImageChange,
    onProgress?: (percent: number) => void
  ): Promise<void> {
    const authUser = currentUser.value;
    if (!authUser) throw new Error('Aucun utilisateur connecté.');

    const currentUrl = profile.value?.photoURL ?? null;
    const newUrl = await changeProfilePhoto(authUser.uid, currentUrl, change, onProgress);

    try {
      await updateAuthPhoto(authUser, newUrl); // garde Firebase Auth synchronisé (non bloquant)
    } catch (error) {
      console.warn('Synchronisation de la photo avec Firebase Auth impossible :', error);
    }

    if (profile.value) profile.value = { ...profile.value, photoURL: newUrl };
  }

  async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await changeUserPassword(currentPassword, newPassword);
  }

  return {
    user,
    profile,
    initialized,
    isAuthenticated,
    displayName,
    register,
    login,
    logout,
    resetPassword,
    updateName,
    updatePhoto,
    changePassword,
  };
}
