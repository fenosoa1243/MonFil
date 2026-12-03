import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { parsePushTarget, type PushTarget } from '@/utils/push';
import { removeFcmToken } from './user.service';

export const PUSH_CHANNEL_ID = 'monfil-push';
const TOKEN_STORAGE_KEY = 'monfil.fcmToken';

/** Les notifications push ne sont gérées que dans l'application native. */
export const isPushSupported = (): boolean => Capacitor.isNativePlatform();

export interface StoredToken {
  uid: string;
  token: string;
}

// ---------- Jeton mémorisé sur l'appareil ----------

export function readStoredToken(): StoredToken | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === 'object') {
      const { uid, token } = value as Record<string, unknown>;
      if (typeof uid === 'string' && typeof token === 'string') return { uid, token };
    }
  } catch {
    // stockage indisponible ou contenu invalide : on l'ignore
  }
  return null;
}

export function storeToken(value: StoredToken): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // sans conséquence : le jeton sera simplement réenregistré au prochain démarrage
  }
}

function clearStoredToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignoré
  }
}

// ---------- Plugin ----------

export async function getPushPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  const { receive } = await PushNotifications.checkPermissions();
  if (receive === 'granted') return 'granted';
  if (receive === 'denied') return 'denied';
  return 'prompt';
}

/** Canal Android des notifications push (référencé par le serveur et par le manifeste). */
export async function ensurePushChannel(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;

  await PushNotifications.createChannel({
    id: PUSH_CHANNEL_ID,
    name: 'Notifications',
    description: 'Notifications push de MonFil',
    importance: 4,
    visibility: 1,
    vibration: true,
  });
}

/** Demande un jeton à FCM : le résultat arrive par l'événement `registration`. */
export async function registerForPush(): Promise<void> {
  await PushNotifications.register();
}

export interface ForegroundPush {
  title: string;
  body: string;
  target: PushTarget | null;
}

interface PushHandlers {
  onToken: (token: string) => void;
  onError: (message: string) => void;
  onForeground: (push: ForegroundPush) => void;
  onTapped: (target: PushTarget) => void;
}

/** Branche les écouteurs du plugin. À appeler une seule fois. */
export function addPushListeners(handlers: PushHandlers): void {
  // Jeton obtenu, ou jeton rafraîchi par FCM
  void PushNotifications.addListener('registration', (token) => handlers.onToken(token.value));

  void PushNotifications.addListener('registrationError', (error) => {
    handlers.onError(typeof error.error === 'string' ? error.error : "Enregistrement push impossible.");
  });

  // Notification reçue pendant que l'application est au premier plan
  void PushNotifications.addListener('pushNotificationReceived', (notification) => {
    handlers.onForeground({
      title: notification.title ?? '',
      body: notification.body ?? '',
      target: parsePushTarget(notification.data),
    });
  });

  // L'utilisateur a touché une notification
  void PushNotifications.addListener('pushNotificationActionPerformed', (event) => {
    const target = parsePushTarget(event.notification.data);
    if (target) handlers.onTapped(target);
  });
}

/**
 * Désenregistre cet appareil pour ce compte : retire le jeton de Firestore, puis le supprime côté FCM.
 * Ne lève jamais d'erreur (la déconnexion ne doit pas être bloquée).
 */
export async function disablePushForUser(uid: string): Promise<void> {
  if (!isPushSupported()) return;

  try {
    const stored = readStoredToken();
    if (stored && stored.uid === uid) await removeFcmToken(uid, stored.token);
  } catch (error) {
    console.warn('Retrait du jeton push impossible :', error);
  }

  try {
    await PushNotifications.unregister();
  } catch (error) {
    console.warn('Désenregistrement push impossible :', error);
  }

  clearStoredToken();
}
