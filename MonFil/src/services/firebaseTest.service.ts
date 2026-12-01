import { FirebaseError } from 'firebase/app';
import { deleteUser, signInAnonymously } from 'firebase/auth';
import { deleteDoc, doc, getDocFromServer, serverTimestamp, setDoc } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, storage } from './firebase';

export interface TestStep {
  name: string;
  ok: boolean;
  detail: string;
}

// Petite image PNG (le contenu importe peu : les règles vérifient le type MIME et la taille)
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function withTimeout<T>(promise: Promise<T>, ms = 10000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Délai dépassé (réseau ou configuration ?)')), ms)
    ),
  ]);
}

function describeError(error: unknown): string {
  if (error instanceof FirebaseError) return `${error.code} : ${error.message}`;
  if (error instanceof Error) return error.message;
  return String(error);
}

export async function runFirebaseConnectionTest(
  onStep: (step: TestStep) => void
): Promise<boolean> {
  const report = (name: string, ok: boolean, detail: string) => onStep({ name, ok, detail });

  let docRef: ReturnType<typeof doc> | null = null;
  let fileRef: ReturnType<typeof ref> | null = null;
  let success = false;

  try {
    // 1. Authentification anonyme
    const credential = await withTimeout(signInAnonymously(auth));
    const uid = credential.user.uid;
    report('Authentification', true, `Connecté en anonyme (uid : ${uid.slice(0, 8)}…)`);

    // 2. Écriture Firestore
    docRef = doc(db, 'users', uid, '_connection_test', 'ping');
    await withTimeout(setDoc(docRef, { message: 'Hello MonFil', createdAt: serverTimestamp() }));
    report('Firestore : écriture', true, `Document users/${uid.slice(0, 8)}…/_connection_test/ping créé`);

    // 3. Lecture depuis le serveur
    const snapshot = await withTimeout(getDocFromServer(docRef));
    if (!snapshot.exists() || snapshot.data().message !== 'Hello MonFil') {
      throw new Error('Le document lu ne correspond pas au document écrit.');
    }
    report('Firestore : lecture', true, 'Document relu depuis le serveur, contenu identique');

    // 4. Isolation : lecture des données d'un autre utilisateur (doit être refusée)
    try {
      await withTimeout(getDocFromServer(doc(db, 'users', 'autre-utilisateur', '_connection_test', 'ping')));
      throw new Error('ISOLATION_FAILED');
    } catch (error) {
      if (error instanceof FirebaseError && error.code === 'permission-denied') {
        report('Règles Firestore : isolation', true, "Accès aux données d'un autre utilisateur refusé (permission-denied)");
      } else if (error instanceof Error && error.message === 'ISOLATION_FAILED') {
        throw new Error("Les règles autorisent la lecture des données d'un autre utilisateur !");
      } else {
        throw error;
      }
    }

    // 5. Upload Storage + URL de téléchargement
    const bytes = Uint8Array.from(atob(PNG_BASE64), (c) => c.charCodeAt(0));
    fileRef = ref(storage, `users/${uid}/_connection_test/test.png`);
    await withTimeout(uploadBytes(fileRef, bytes, { contentType: 'image/png' }), 20000);
    report('Storage : upload', true, 'Fichier users/…/_connection_test/test.png envoyé');

    const url = await withTimeout(getDownloadURL(fileRef));
    report('Storage : URL de téléchargement', true, `${url.slice(0, 60)}…`);

    success = true;
  } catch (error) {
    report('Erreur', false, describeError(error));
  } finally {
    // 6. Nettoyage
    try {
      if (fileRef) await withTimeout(deleteObject(fileRef));
      if (docRef) await withTimeout(deleteDoc(docRef));
      if (auth.currentUser?.isAnonymous) await withTimeout(deleteUser(auth.currentUser));
      report('Nettoyage', true, 'Données de test et compte anonyme supprimés');
    } catch (cleanupError) {
      report('Nettoyage', false, describeError(cleanupError));
    }
  }

  return success;
}
