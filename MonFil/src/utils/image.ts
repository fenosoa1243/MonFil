export const MAX_IMAGE_DIMENSION = 1600;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // limite des règles Storage

export class ImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageError';
  }
}

/** Redimensionne (côté max 1600 px) et convertit en JPEG. */
export async function compressImage(
  blob: Blob,
  maxDimension = MAX_IMAGE_DIMENSION,
  quality = 0.85
): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new ImageError("Le fichier choisi n'est pas une image lisible.");
  }

  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new ImageError("Impossible de traiter l'image sur cet appareil.");
  }

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const result = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality)
  );
  if (!result) throw new ImageError("Impossible de traiter l'image.");
  if (result.size > MAX_IMAGE_BYTES) throw new ImageError('Image trop volumineuse (5 Mo maximum).');

  return result;
}
