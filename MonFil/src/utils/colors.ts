export const LIST_COLORS = [
  { value: '#3880ff', label: 'Bleu' },
  { value: '#2dd36f', label: 'Vert' },
  { value: '#ffc409', label: 'Jaune' },
  { value: '#ff7a1a', label: 'Orange' },
  { value: '#eb445a', label: 'Rouge' },
  { value: '#f04ec0', label: 'Rose' },
  { value: '#7044ff', label: 'Violet' },
  { value: '#0cd1e8', label: 'Turquoise' },
] as const;

export const DEFAULT_LIST_COLOR: string = LIST_COLORS[0].value;
