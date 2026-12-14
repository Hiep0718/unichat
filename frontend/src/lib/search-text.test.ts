import { describe, expect, it } from 'vitest';

import { normalizeSearchText } from './search-text';

describe('normalizeSearchText', () => {
  it('should ignore accents, case and the letter đ', () => {
    expect(normalizeSearchText('  Nhóm ĐỒ án ')).toBe('nhom do an');
  });

  it('should read a decomposed string the same as a composed one', () => {
    expect(normalizeSearchText('Thảo'.normalize('NFD'))).toBe(normalizeSearchText('Thảo'));
  });
});
