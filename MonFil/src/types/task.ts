import type { Timestamp } from 'firebase/firestore';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';
export type TaskFilter = 'all' | 'pending' | 'completed';

export interface Task {
  id: string;
  title: string;
  description: string;
  dueDate: Timestamp | null;
  priority: TaskPriority;
  status: TaskStatus;
  imageUrl: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  completedAt: Timestamp | null;
}

/** Données saisies par l'utilisateur dans le formulaire. */
export interface TaskInput {
  title: string;
  description: string;
  dueDate: Date | null;
  priority: TaskPriority;
}

export interface ListStats {
  total: number;
  completed: number;
  remaining: number;
  /** Pourcentage entier de 0 à 100 */
  progress: number;
}
