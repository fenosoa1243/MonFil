export type PushTarget =
  | { type: 'test' }
  | { type: 'task'; listId: string; taskId: string };

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/** Ne retient que les destinations prévues. Tout le reste est ignoré. */
export function parsePushTarget(data: unknown): PushTarget | null {
  if (!data || typeof data !== 'object') return null;
  const values = data as Record<string, unknown>;

  if (values.type === 'test') return { type: 'test' };

  if (
    values.type === 'task' &&
    typeof values.listId === 'string' &&
    typeof values.taskId === 'string' &&
    ID_PATTERN.test(values.listId) &&
    ID_PATTERN.test(values.taskId)
  ) {
    return { type: 'task', listId: values.listId, taskId: values.taskId };
  }

  return null;
}

export function routeForTarget(target: PushTarget): string {
  if (target.type === 'test') return '/tabs/profile';
  return `/tabs/lists/${encodeURIComponent(target.listId)}/tasks/${encodeURIComponent(target.taskId)}`;
}
