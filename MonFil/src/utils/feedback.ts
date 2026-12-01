import { toastController } from '@ionic/vue';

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
