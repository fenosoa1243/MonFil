import type { Timestamp } from 'firebase/firestore';

export interface TaskList {
  id: string;
  title: string;
  description: string;
  color: string;
  imageUrl: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Données saisies par l'utilisateur dans le formulaire. */
export interface ListInput {
  title: string;
  description: string;
  color: string;
}
