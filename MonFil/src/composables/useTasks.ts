import {
  createTask as createTaskService,
  deleteTask as deleteTaskService,
  setTaskStatus,
  updateTask as updateTaskService,
} from '@/services/task.service';
import type { Task, TaskInput, TaskStatus } from '@/types/task';
import { useAuth } from './useAuth';

export function useTasks() {
  const { user } = useAuth();

  function requireUid(): string {
    if (!user.value) throw new Error('Aucun utilisateur connecté.');
    return user.value.uid;
  }

  const createTask = (listId: string, input: TaskInput) =>
    createTaskService(requireUid(), listId, input);

  const updateTask = (listId: string, taskId: string, input: TaskInput) =>
    updateTaskService(requireUid(), listId, taskId, input);

  /** Bascule terminée ⇄ en cours. Retourne le nouveau statut. */
  async function toggleTaskStatus(listId: string, task: Task): Promise<TaskStatus> {
    const next: TaskStatus = task.status === 'completed' ? 'pending' : 'completed';
    await setTaskStatus(requireUid(), listId, task.id, next);
    return next;
  }

  const removeTask = (listId: string, taskId: string) =>
    deleteTaskService(requireUid(), listId, taskId);

  return { createTask, updateTask, toggleTaskStatus, removeTask };
}
