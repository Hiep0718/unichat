import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';

import { palette, workplace } from '../../../src/design/tokens';
import { DiscussionCard } from '../../../src/features/feed/components/discussion-card';
import { FeedPost } from '../../../src/features/feed/feed-types';

jest.mock('../../../src/lib/toast-context', () => ({ useToast: () => ({ showToast: jest.fn() }) }));

const BASE: FeedPost = {
  id: 'p-1',
  workspaceId: '0193a1f0-aaaa-7000-8000-00000000000a',
  workspaceName: 'Khoa CNTT',
  authorId: 'u-1',
  authorName: 'Nguyễn Văn A',
  authorAvatar: null,
  title: 'Câu hỏi về Adaptive RAG',
  body: 'Làm thế nào để điều chỉnh ngưỡng tương đồng vector?',
  label: 'QUESTION',
  voteScore: 12,
  replyCount: 4,
  reactions: { counts: {}, total: 0, myReaction: null },
  backgroundKey: null,
  acceptedReplyId: null,
  isBookmarked: false,
  createdAt: new Date().toISOString(),
  attachments: [],
};

const renderCard = async (overrides: Partial<FeedPost> = {}, onBookmark?: jest.Mock) =>
  await render(
    <DiscussionCard post={{ ...BASE, ...overrides }} index={0} onBookmark={onBookmark} />
  );

describe('DiscussionCard', () => {
  it('should lead with the group, not the author, the way the web card does', async () => {
    const { getByText } = await renderCard();

    expect(getByText('Khoa CNTT')).toBeTruthy();
    expect(getByText(/Nguyễn Văn A/)).toBeTruthy();
    expect(getByText('Câu hỏi về Adaptive RAG')).toBeTruthy();
    expect(getByText('4 bình luận')).toBeTruthy();
  });

  it('should draw a coloured post on its background instead of a preview line', async () => {
    const { getByTestId, getAllByText } = await renderCard({ backgroundKey: 'ocean', body: 'Họp lúc 3 giờ' });

    expect(getByTestId('post-background').props.children).toBe('Họp lúc 3 giờ');
    expect(getAllByText('Họp lúc 3 giờ')).toHaveLength(1);
  });

  it('should fall back to the preview for a background it does not know', async () => {
    const { queryByTestId, getByText } = await renderCard({ backgroundKey: 'neon', body: 'Họp lúc 3 giờ' });

    expect(queryByTestId('post-background')).toBeNull();
    expect(getByText('Họp lúc 3 giờ')).toBeTruthy();
  });

  it('should report a question as discussing once it has replies but no accepted one', async () => {
    expect((await renderCard()).getByText('Đang thảo luận')).toBeTruthy();
  });

  it('should report a question with no replies as unanswered', async () => {
    expect((await renderCard({ replyCount: 0 })).getByText('Chưa có lời giải')).toBeTruthy();
  });

  it('should report a question as resolved once an answer is accepted', async () => {
    expect((await renderCard({ acceptedReplyId: 'r-9' })).getByText('Đã có lời giải')).toBeTruthy();
  });

  it('should give an announcement its label and no resolution state', async () => {
    // Nobody is waiting on an announcement, so "chưa có lời giải" would be a
    // claim about it that is not true of any announcement.
    const { getByText, queryByText } = await renderCard({ label: 'ANNOUNCEMENT' });

    expect(getByText('Thông báo')).toBeTruthy();
    expect(queryByText('Chưa có lời giải')).toBeNull();
    expect(queryByText('Đang thảo luận')).toBeNull();
  });

  it('should strip Markdown from the preview rather than show the source', async () => {
    const { getByText, queryByText } = await renderCard({
      body: '## Tiêu đề\nMột đoạn **in đậm** và `mã nguồn`.',
    });

    expect(getByText('Tiêu đề Một đoạn in đậm và mã nguồn.')).toBeTruthy();
    expect(queryByText(/##|\*\*/)).toBeNull();
  });

  it('should show the reaction faces that were actually used', async () => {
    const { getByText } = await renderCard({
      reactions: { counts: { LIKE: 7, LOVE: 2 }, total: 9, myReaction: null },
    });

    expect(getByText('👍❤️')).toBeTruthy();
    expect(getByText('9')).toBeTruthy();
  });

  it('should say how many files are attached', async () => {
    const { getByText } = await renderCard({
      attachments: [
        {
          id: 'a-1',
          kind: 'DOCUMENT',
          originalName: 'slide.pdf',
          mediaType: 'application/pdf',
          byteSize: 1000,
        },
      ],
    });

    expect(getByText('1 tệp đính kèm')).toBeTruthy();
  });

  it('should hand the post id back when the bookmark is pressed', async () => {
    const onBookmark = jest.fn();
    const { getByLabelText } = await renderCard({}, onBookmark);

    await fireEvent.press(getByLabelText('Lưu bài viết'));

    expect(onBookmark).toHaveBeenCalledWith('p-1');
  });
});

/** The card's outermost node; `toJSON` widens to an array it never returns. */
function rootStyle(tree: Awaited<ReturnType<typeof renderCard>>) {
  const root = tree.toJSON();
  const node = Array.isArray(root) ? root[0] : root;
  return StyleSheet.flatten(node!.props.style);
}

describe('DiscussionCard visual contract', () => {
  it('should separate the card by one hairline in the border colour, never by a drop shadow', async () => {
    // Web's card is `--ws-card-shadow: 0 0 0 1px var(--vien)` with no shadow
    // at rest; a border and a shadow together read as a wireframe. Mobile
    // follows the same rule so a post looks the same on both.
    const style = rootStyle(await renderCard());

    expect(style.backgroundColor).toBe(workplace.card);
    expect(style.borderWidth).toBe(1);
    expect(style.borderColor).toBe(palette.vien);
    expect(style.shadowOpacity ?? 0).toBe(0);
  });

  it('should keep the title in ink, leaving accent for what can be acted on', async () => {
    const style = StyleSheet.flatten(
      (await renderCard()).getByText('Câu hỏi về Adaptive RAG').props.style
    );

    expect(style.color).toBe(workplace.ink);
    expect(style.color).not.toBe(workplace.accent);
  });

  it('should draw body text in the softer ink, not the heading ink', async () => {
    const style = StyleSheet.flatten(
      (await renderCard()).getByText('Làm thế nào để điều chỉnh ngưỡng tương đồng vector?').props
        .style
    );

    expect(style.color).toBe(workplace.inkSoft);
  });
});
