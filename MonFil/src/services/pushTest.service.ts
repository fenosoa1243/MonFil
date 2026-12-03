import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

export interface TestPushResult {
  sent: number;
  failed: number;
  removed: number;
}

/** Erreur dont le message est destiné à l'utilisateur. */
export class PushTestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PushTestError';
  }
}

export async function requestTestPush(): Promise<TestPushResult> {
  try {
    const call = httpsCallable<undefined, TestPushResult>(functions, 'sendTestPush');
    const result = await call();
    return result.data;
  } catch (error) {
    // Le serveur renvoie un message lisible quand aucun appareil n'est enregistré
    if (error instanceof FirebaseError && error.code === 'functions/failed-precondition') {
      throw new PushTestError(error.message);
    }
    throw error;
  }
}
