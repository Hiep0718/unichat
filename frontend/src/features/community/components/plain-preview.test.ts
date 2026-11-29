import { describe, expect, it } from 'vitest';

import { normalizeLegacyPostMarkdown, toPlainPreview } from './plain-preview';

describe('plainPreview', () => {
  it('should strip legacy <details><summary> HTML and Markdown headings from feed previews', () => {
    const raw =
      'Mình cần thêm thông tin.\n\n<details><summary>AI đã trả lời gì dựa trên tài liệu hiện có</summary>\n### 1. Thông tin chung về môn học\n**Lập trình** hướng đối tượng\n</details>';

    expect(toPlainPreview(raw)).toBe(
      'Mình cần thêm thông tin. AI đã trả lời gì dựa trên tài liệu hiện có — 1. Thông tin chung về môn học Lập trình hướng đối tượng',
    );
  });

  it('should preserve generic type parameters such as List<String> and Map<UUID, User>', () => {
    const codeQuestion = 'Cho mình hỏi khác biệt giữa List<String> và Map<UUID, User> trong Java?';

    expect(toPlainPreview(codeQuestion)).toBe(codeQuestion);
    expect(normalizeLegacyPostMarkdown(codeQuestion)).toBe(codeQuestion);
  });

  it('should convert legacy <details><summary> into bold Markdown without raw tags', () => {
    const raw = '<details><summary>Tóm tắt từ AI</summary>Nội dung chi tiết</details>';
    const converted = normalizeLegacyPostMarkdown(raw);

    expect(converted).not.toContain('<details>');
    expect(converted).not.toContain('<summary>');
    expect(converted).toContain('**Tóm tắt từ AI**');
    expect(converted).toContain('Nội dung chi tiết');
  });
});

