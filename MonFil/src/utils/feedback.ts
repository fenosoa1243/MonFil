import { alertController, toastController } from '@ionic/vue';

export async function showToast(
  message: string,
  color: 'success' | 'danger' | 'medium' = 'medium'
): Promise<void> {
  const toast = await toastController.create({
    message,
    duration: 2500,
    color,
    position: 'top',
  });
  await toast.present();
}

interface ConfirmOptions {
  header: string;
  message: string;
  confirmText?: string;
}

/** Affiche une confirmation. Retourne true si l'utilisateur confirme. */
export async function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  const alert = await alertController.create({
    header: options.header,
    message: options.message,
    buttons: [
      { text: 'Annuler', role: 'cancel' },
      { text: options.confirmText ?? 'Confirmer', role: 'confirm' },
    ],
  });
  await alert.present();
  const { role } = await alert.onDidDismiss();
  return role === 'confirm';
}
