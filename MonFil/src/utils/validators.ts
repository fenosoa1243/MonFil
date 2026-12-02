const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateName(value: string): string | null {
  const name = value.trim();
  if (!name) return 'Le nom est obligatoire.';
  if (name.length < 2) return 'Le nom doit contenir au moins 2 caractères.';
  if (name.length > 100) return 'Le nom ne doit pas dépasser 100 caractères.';
  return null;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return "L'adresse e-mail est obligatoire.";
  if (!EMAIL_REGEX.test(email)) return "L'adresse e-mail n'est pas valide.";
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Le mot de passe est obligatoire.';
  if (value.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  }
  return null;
}

export function validatePasswordConfirmation(password: string, confirmation: string): string | null {
  if (!confirmation) return 'Veuillez confirmer le mot de passe.';
  if (password !== confirmation) return 'Les mots de passe ne correspondent pas.';
  return null;
}

export function validateListTitle(value: string): string | null {
  const title = value.trim();
  if (!title) return 'Le titre est obligatoire.';
  if (title.length > 100) return 'Le titre ne doit pas dépasser 100 caractères.';
  return null;
}

export function validateListDescription(value: string): string | null {
  if (value.trim().length > 500) return 'La description ne doit pas dépasser 500 caractères.';
  return null;
}

export function validateTaskTitle(value: string): string | null {
  const title = value.trim();
  if (!title) return 'Le titre est obligatoire.';
  if (title.length > 200) return 'Le titre ne doit pas dépasser 200 caractères.';
  return null;
}

export function validateTaskDescription(value: string): string | null {
  if (value.trim().length > 1000) return 'La description ne doit pas dépasser 1000 caractères.';
  return null;
}

/**
 * La date limite est facultative. Elle doit être dans le futur,
 * sauf si elle n'a pas changé (modification d'une tâche déjà en retard).
 */
export function validateDueDate(date: Date | null, original: Date | null): string | null {
  if (!date) return null;
  if (Number.isNaN(date.getTime())) return "La date limite n'est pas valide.";

  const unchanged = original !== null && original.getTime() === date.getTime();
  if (!unchanged && date.getTime() <= Date.now()) {
    return 'La date limite doit être dans le futur.';
  }
  return null;
}
