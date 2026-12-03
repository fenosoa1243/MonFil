import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

initializeApp();

// Doit correspondre à FUNCTIONS_REGION dans src/services/firebase.ts
const REGION = 'europe-west1';

// Canal Android créé par l'application (voir usePushNotifications)
const ANDROID_CHANNEL_ID = 'monfil-push';

// Jetons qui ne seront plus jamais valides : on les supprime de Firestore
const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

/**
 * Envoie une notification de test à tous les appareils du compte appelant.
 * L'utilisateur est identifié par Firebase Auth : on ne peut notifier que soi-même.
 */
export const sendTestPush = onCall({ region: REGION, maxInstances: 3 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Vous devez être connecté.');
  }

  const userRef = getFirestore().doc(`users/${uid}`);
  const snapshot = await userRef.get();

  const rawTokens: unknown = snapshot.data()?.fcmTokens;
  const tokens = Array.isArray(rawTokens)
    ? rawTokens.filter((token): token is string => typeof token === 'string' && token.length > 0)
    : [];

  if (tokens.length === 0) {
    throw new HttpsError(
      'failed-precondition',
      "Aucun appareil enregistré. Activez les notifications sur votre téléphone."
    );
  }

  const response = await getMessaging().sendEachForMulticast({
    tokens,
    notification: {
      title: 'MonFil',
      body: 'Les notifications push fonctionnent ✅',
    },
    data: { type: 'test' },
    android: {
      priority: 'high',
      notification: { channelId: ANDROID_CHANNEL_ID },
    },
  });

  const invalidTokens = tokens.filter((_, index) => {
    const result = response.responses[index];
    return !result.success && !!result.error && INVALID_TOKEN_CODES.has(result.error.code);
  });

  if (invalidTokens.length > 0) {
    await userRef.update({ fcmTokens: FieldValue.arrayRemove(...invalidTokens) });
  }

  logger.info('sendTestPush', {
    uid,
    sent: response.successCount,
    failed: response.failureCount,
    removed: invalidTokens.length,
  });

  return {
    sent: response.successCount,
    failed: response.failureCount,
    removed: invalidTokens.length,
  };
});
