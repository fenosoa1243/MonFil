import { FirebaseError } from 'firebase/app';
import { ImageError } from './image';

const messages: Record<string, string> = {
  'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse e-mail.',
  'auth/invalid-email': "L'adresse e-mail n'est pas valide.",
  'auth/weak-password': 'Le mot de passe est trop faible.',
  'auth/user-not-found': 'E-mail ou mot de passe incorrect.',
  'auth/wrong-password': 'E-mail ou mot de passe incorrect.',
  'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
  'auth/user-disabled': 'Ce compte a été désactivé.',
  'auth/too-many-requests': 'Trop de tentatives. Réessayez dans quelques minutes.',
  'auth/network-request-failed': 'Problème de connexion réseau. Vérifiez votre connexion internet.',
  'auth/requires-recent-login': 'Pour des raisons de sécurité, reconnectez-vous puis réessayez.',
  'auth/operation-not-allowed': "Cette méthode de connexion n'est pas activée dans Firebase.",
  'auth/admin-restricted-operation': "Cette opération n'est pas activée dans Firebase.",
  'permission-denied': 'Accès refusé par les règles de sécurité Firestore.',
  unavailable: 'Service momentanément indisponible. Vérifiez votre connexion.',
  'storage/unauthorized': "Envoi refusé par les règles de sécurité (type ou taille d'image non autorisés).",
  'storage/unauthenticated': 'Vous devez être connecté pour envoyer une image.',
  'storage/retry-limit-exceeded': "L'envoi a échoué : connexion trop instable. Réessayez.",
  'storage/quota-exceeded': 'Quota de stockage dépassé.',
  'storage/object-not-found': "L'image est introuvable.",
  'storage/bucket-not-found': "Firebase Storage n'est pas configuré pour ce projet.",
  'storage/unknown': "Une erreur est survenue pendant l'envoi de l'image.",
  'functions/unauthenticated': 'Vous devez être connecté.',
  'functions/not-found': "La fonction d'envoi n'est pas déployée sur ce projet.",
  'functions/unavailable': 'Service momentanément indisponible. Vérifiez votre connexion.',
  'functions/internal': "Une erreur est survenue côté serveur lors de l'envoi.",
};

export function getErrorMessage(error: unknown): string {
  if (error instanceof ImageError) return error.message;
  if (error instanceof FirebaseError) {
    return messages[error.code] ?? `Une erreur est survenue (${error.code}).`;
  }
  return 'Une erreur inattendue est survenue.';
}
