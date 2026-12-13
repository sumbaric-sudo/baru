export type OptPartCategory =
  | 'all'
  | 'pembibitan'
  | 'pucuk_daun'
  | 'pangkal_akar'
  | 'bunga_tandan';

export const OPT_PART_FILTER_OPTIONS: Array<{
  id: OptPartCategory;
  label: string;
}> = [
  { id: 'all', label: 'Semua' },
  { id: 'pembibitan', label: 'Pembibitan' },
  { id: 'pucuk_daun', label: 'Pucuk & Daun' },
  { id: 'pangkal_akar', label: 'Pangkal & Akar' },
  { id: 'bunga_tandan', label: 'Bunga & Tandan' },
];

export function getOptPartCategory(card: {
  title: string;
  badge: string;
}): Exclude<OptPartCategory, 'all'> {
  const titleLower = card.title.toLowerCase();
  const badgeLower = card.badge.toLowerCase();

  if (
    titleLower.includes('curvularia') ||
    titleLower.includes('antraknosa') ||
    titleLower.includes('tajuk') ||
    badgeLower.includes('pembibitan') ||
    badgeLower.includes('tbm')
  ) {
    return 'pembibitan';
  }

  if (
    titleLower.includes('ganoderma') ||
    titleLower.includes('rayap') ||
    titleLower.includes('fusarium') ||
    badgeLower.includes('pangkal') ||
    badgeLower.includes('akar') ||
    badgeLower.includes('pembuluh')
  ) {
    return 'pangkal_akar';
  }

  if (
    titleLower.includes('marasmius') ||
    titleLower.includes('tirathaba') ||
    titleLower.includes('tikus') ||
    titleLower.includes('rhabdocelus') ||
    badgeLower.includes('tandan') ||
    badgeLower.includes('bunga') ||
    badgeLower.includes('mamalia')
  ) {
    return 'bunga_tandan';
  }

  return 'pucuk_daun';
}

export function filterOptVisualCards<T extends { title: string; badge: string }>(
  cards: T[],
  category: OptPartCategory
): T[] {
  if (category === 'all') return cards;
  return cards.filter((card) => getOptPartCategory(card) === category);
}
