export type ImageSource = 'camera' | 'gallery';

/** Modification d'image demandée par l'utilisateur dans un formulaire. */
export type ImageChange =
  | { type: 'keep' }
  | { type: 'replace'; blob: Blob }
  | { type: 'remove' };

export interface ImageSaveOptions {
  image?: ImageChange;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}
