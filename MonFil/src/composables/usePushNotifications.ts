import { ref, watch } from 'vue';
import { toastController } from '@ionic/vue';
import type { Router } from 'vue-router';
import {
  addPushListeners,
  ensurePushChannel,
  getPushPermission,
  isPushSupported,
  readStoredToken,
  registerForPush,
  storeToken,
  type ForegroundPush,
} from '@/services/push.service';
import { PushTestError, requestTestPush } from '@/services/pushTest.service';
import { onAppResumed } from '@/services/reminder.service';
import { saveFcmToken } from '@/services/user.service';
import { showToast } from '@/utils/feedback';
import { getErrorMessage } from '@/utils/firebaseErrors';
import { routeForTarget, type PushTarget } from '@/utils/push';
import { useAuth } from './useAuth';

// État partagé entre tous les composants
const registered = ref(false);
const lastError = ref('');

let started = false;
let currentUid: string | null = null;

/** Demande un jeton à FCM si la permission est accordée. Sans danger à rappeler. */
export async function syncPushRegistration(): Promise<void> {
  if (!isPushSupported() || !currentUid) return;

  try {
    if ((await getPushPermission()) !== 'granted') {
      registered.value = false;
      return;
    }
    await ensurePushChannel();
    await registerForPush();
  } catch (error) {
    console.error("Enregistrement push impossible :", error);
    registered.value = false;
    lastError.value = "Enregistrement des notifications push impossible.";
  }
}

async function handleToken(token: string): Promise<void> {
  const uid = currentUid;
  if (!uid) return;

  const stored = readStoredToken();
  const sameUser = stored !== null && stored.uid === uid;

  // Jeton déjà enregistré pour ce compte : rien à faire
  if (sameUser && stored.token === token) {
    registered.value = true;
    lastError.value = '';
    return;
  }

  try {
    // Jeton nouveau ou rafraîchi : on le sauvegarde et on retire l'ancien du même compte
    await saveFcmToken(uid, token, sameUser ? stored.token : null);
    storeToken({ uid, token });
    registered.value = true;
    lastError.value = '';
  } catch (error) {
    console.error("Sauvegarde du jeton push impossible :", error);
    registered.value = false;
    lastError.value = getErrorMessage(error);
  }
}

function navigate(router: Router, target: PushTarget): void {
  void router.isReady().then(() => router.push(routeForTarget(target)));
}

async function showForegroundToast(router: Router, push: ForegroundPush): Promise<void> {
  const target = push.target;

  const toast = await toastController.create({
    header: push.title || 'MonFil',
    message: push.body,
    duration: 6000,
    position: 'top',
    color: 'primary',
    buttons: target ? [{ text: 'Voir', handler: () => navigate(router, target) }] : undefined,
  });
  await toast.present();
}

/**
 * Enregistre l'appareil auprès de FCM, sauvegarde le jeton et traite les notifications reçues.
 * À appeler une seule fois, depuis App.vue. Sans effet hors application native.
 */
export function startPushNotifications(router: Router): void {
  if (started || !isPushSupported()) return;
  started = true;

  const { user, initialized } = useAuth();

  addPushListeners({
    onToken: (token) => void handleToken(token),
    onError: (message) => {
      console.error('Erreur d’enregistrement push :', message);
      registered.value = false;
      lastError.value = 'Enregistrement des notifications push impossible.';
    },
    onForeground: (push) => void showForegroundToast(router, push),
    onTapped: (target) => navigate(router, target),
  });

  // Session : `undefined` tant qu'elle n'est pas restaurée
  watch(
    () => (initialized.value ? (user.value?.uid ?? null) : undefined),
    (uid) => {
      if (uid === undefined) return;

      currentUid = uid;
      registered.value = false;
      lastError.value = '';
      if (uid) void syncPushRegistration();
    },
    { immediate: true }
  );

  // Permission accordée dans les paramètres Android pendant que l'app était en arrière-plan
  onAppResumed(() => {
    if (!registered.value) void syncPushRegistration();
  });
}

export function usePushNotifications() {
  const supported = isPushSupported();

  /** Envoie une notification push à vos appareils via la Cloud Function. */
  async function sendTest(): Promise<void> {
    try {
      const result = await requestTestPush();
      if (result.sent > 0) {
        await showToast(
          "Notification push envoyée. Quittez l'application pour la voir apparaître.",
          'success'
        );
      } else {
        await showToast("Aucun appareil n'a reçu la notification.", 'medium');
      }
    } catch (error) {
      console.error('Notification push de test impossible :', error);
      await showToast(
        error instanceof PushTestError ? error.message : getErrorMessage(error),
        'danger'
      );
    }
  }

  return { supported, registered, lastError, syncPushRegistration, sendTest };
}
