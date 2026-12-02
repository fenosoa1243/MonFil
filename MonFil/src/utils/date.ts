import type { Timestamp } from 'firebase/firestore';

export function formatDate(value: Timestamp | null | undefined): string {
  if (!value) return '—';
  return value.toDate().toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateTime(value: Timestamp | null | undefined): string {
  if (!value) return '—';
  return value.toDate().toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Date → "2026-12-05T14:30:00" en heure locale (format attendu par ion-datetime). */
export function toLocalIsoString(date: Date): string {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
  );
}

/** Demain à 9h00 : valeur proposée quand on active la date limite. */
export function defaultDueDate(): Date {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return date;
}
