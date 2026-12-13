export type HaraPartCategory =
  | 'all'
  | 'pelepah_tua'
  | 'pucuk_daun_muda'
  | 'pertumbuhan_umum';

export const HARA_PART_FILTER_OPTIONS: Array<{
  id: HaraPartCategory;
  label: string;
}> = [
  { id: 'all', label: 'Semua' },
  { id: 'pelepah_tua', label: 'Pelepah Tua' },
  { id: 'pucuk_daun_muda', label: 'Pucuk & Daun Muda' },
  { id: 'pertumbuhan_umum', label: 'Pertumbuhan / Umum' },
];

export function getHaraPartCategory(card: {
  tag: string;
  title: string;
}): Exclude<HaraPartCategory, 'all'> {
  const tagUpper = card.tag.trim().toUpperCase();
  const titleLower = card.title.toLowerCase();

  if (tagUpper === 'N' || tagUpper === 'K' || tagUpper === 'MG') {
    return 'pelepah_tua';
  }

  if (
    tagUpper === 'B' ||
    tagUpper.includes('CU') ||
    tagUpper.includes('ZN') ||
    titleLower.includes('gambut') ||
    titleLower.includes('mikronutrien')
  ) {
    return 'pucuk_daun_muda';
  }

  return 'pertumbuhan_umum';
}

export function filterHaraVisualCards<T extends { tag: string; title: string }>(
  cards: T[],
  category: HaraPartCategory
): T[] {
  if (category === 'all') return cards;
  return cards.filter((card) => getHaraPartCategory(card) === category);
}
