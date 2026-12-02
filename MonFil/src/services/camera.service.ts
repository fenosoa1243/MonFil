import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import type { ImageSource } from '@/types/image';

export class ImagePickCancelledError extends Error {
  constructor() {
    super('Sélection annulée.');
    this.name = 'ImagePickCancelledError';
  }
}

export class ImagePermissionError extends Error {
  constructor() {
    super('Accès refusé.');
    this.name = 'ImagePermissionError';
  }
}

/** Ouvre l'appareil photo ou la galerie et retourne l'image sous forme de Blob. */
export async function pickImage(source: ImageSource): Promise<Blob> {
  let webPath: string | undefined;

  try {
    const photo = await Camera.getPhoto({
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      resultType: CameraResultType.Uri,
      quality: 85,
      width: 1600,
      height: 1600,
      correctOrientation: true,
      webUseInput: true, // sur le web : sélecteur de fichier (pas besoin de PWA Elements)
    });
    webPath = photo.webPath;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel/i.test(message)) throw new ImagePickCancelledError();
    if (/denied|permission/i.test(message)) throw new ImagePermissionError();
    throw error;
  }

  if (!webPath) throw new Error("Aucune image n'a été retournée.");

  const response = await fetch(webPath);
  if (!response.ok) throw new Error("Lecture de l'image impossible.");
  return response.blob();
}
