import type { Timestamp } from 'firebase/firestore';

export function formatDate(value: Timestamp | null | undefined): string {
  if (!value) return '—';
  return value.toDate().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
