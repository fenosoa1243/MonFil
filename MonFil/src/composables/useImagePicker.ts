import { actionSheetController } from '@ionic/vue';
import { cameraOutline, closeOutline, imagesOutline, trashOutline } from 'ionicons/icons';
import { ImagePermissionError, ImagePickCancelledError, pickImage } from '@/services/camera.service';
import type { ImageSource } from '@/types/image';
import { showToast } from '@/utils/feedback';
import { ImageError, compressImage } from '@/utils/image';

export type ImageMenuAction = ImageSource | 'remove';

interface MenuButton {
  text: string;
  icon: string;
  role?: 'destructive' | 'cancel';
  data?: { action: ImageMenuAction };
}

export function useImagePicker() {
  /** Affiche le menu. Retourne l'action choisie, ou null si l'utilisateur annule. */
  async function chooseAction(hasImage: boolean): Promise<ImageMenuAction | null> {
    const buttons: MenuButton[] = [
      { text: 'Prendre une photo', icon: cameraOutline, data: { action: 'camera' } },
      { text: 'Choisir dans la galerie', icon: imagesOutline, data: { action: 'gallery' } },
    ];

    if (hasImage) {
      buttons.push({
        text: "Supprimer l'image",
        icon: trashOutline,
        role: 'destructive',
        data: { action: 'remove' },
      });
    }

    buttons.push({ text: 'Annuler', icon: closeOutline, role: 'cancel' });

    const sheet = await actionSheetController.create({ header: 'Image', buttons });
    await sheet.present();

    const { data } = await sheet.onDidDismiss<{ action: ImageMenuAction }>();
    return data?.action ?? null;
  }

  /** Récupère et compresse une image. Retourne null en cas d'annulation ou d'erreur (déjà signalée). */
  async function pick(source: ImageSource): Promise<Blob | null> {
    try {
      const raw = await pickImage(source);
      return await compressImage(raw);
    } catch (error) {
      if (error instanceof ImagePickCancelledError) return null;

      if (error instanceof ImagePermissionError) {
        await showToast(
          "Accès à l'appareil photo ou aux photos refusé. Autorisez-le dans les paramètres Android.",
          'danger'
        );
        return null;
      }

      console.error("Sélection de l'image impossible :", error);
      await showToast(
        error instanceof ImageError ? error.message : "Impossible de récupérer l'image.",
        'danger'
      );
      return null;
    }
  }

  return { chooseAction, pick };
}
