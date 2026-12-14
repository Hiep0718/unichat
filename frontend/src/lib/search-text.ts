/**
 * Folds a string for matching typed text against Vietnamese names and titles:
 * case, accents and the "đ" no longer matter, so "do an" finds "Đồ án".
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}
