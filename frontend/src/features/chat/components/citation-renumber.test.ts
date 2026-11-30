import { describe, expect, it } from 'vitest';

import { deduplicateCitations, prepareCitedMarkdown } from './citation-renumber';

import type { CitationItem } from '../chat-api';

const makeCitation = (id: string, fileName: string, locator: string): CitationItem => ({
  citationId: id,
  documentId: `doc-${id}`,
  fileName,
  locator,
  excerpt: `Đoạn trích ${id}`,
  score: 0.85,
});

describe('citationRenumber', () => {
  it('should remap skipped post-verification markers [1][2][3][5] to [1][2][3][4]', () => {
    const citations = [
      makeCitation('1', 'OOP_01.pdf', 'page:10'),
      makeCitation('2', 'OOP_02.pdf', 'page:12'),
      makeCitation('3', 'OOP_03.pdf', 'page:15'),
      makeCitation('5', 'OOP_04.pdf', 'page:22'),
    ];

    const { markdown, uniqueCitations } = prepareCitedMarkdown(
      'Bốn tính chất gồm đóng gói [1], kế thừa [2], đa hình [3] và trừu tượng [5].',
      citations,
      false,
    );

    expect(uniqueCitations).toHaveLength(4);
    expect(markdown).toContain('[[1]](#citation-1)');
    expect(markdown).toContain('[[4]](#citation-4)');
    expect(markdown).not.toContain('[[5]]');
  });

  it('should collapse duplicate adjacent badges when two citations share one page', () => {
    const citations = [
      makeCitation('1', 'OOP_01.pdf', 'page:10'),
      makeCitation('2', 'OOP_01.pdf', 'page:10'),
    ];

    expect(deduplicateCitations(citations)).toHaveLength(1);
    const { markdown } = prepareCitedMarkdown('Định nghĩa lớp [1] [2].', citations, false);
    expect(markdown).toBe('Định nghĩa lớp [[1]](#citation-1).');
  });
});

