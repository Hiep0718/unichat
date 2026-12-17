import { FEED_PAGE_SIZE, MAX_POST_BODY, MAX_POST_TITLE, MAX_REPLY_LENGTH, feedApi, feedQueryFor, mentionsAi } from '../../../src/features/feed/feed-api';
import { fetchJson } from '../../../src/lib/api-client';

jest.mock('../../../src/lib/api-client', () => ({ fetchJson: jest.fn() }));

const WS = '123e4567-e89b-12d3-a456-426614174000';
const POST = '223e4567-e89b-12d3-a456-426614174000';
const REPLY = '323e4567-e89b-12d3-a456-426614174000';
const BASE = `/workspaces/${WS}/discussions/${POST}`;

describe('feedQueryFor', () => {
  it('sends a sort within the member scope for the three views', () => {
    expect(feedQueryFor('NEW')).toEqual({ sort: 'NEW', scope: 'JOINED' });
    expect(feedQueryFor('UNANSWERED')).toEqual({ sort: 'UNANSWERED', scope: 'JOINED' });
    expect(feedQueryFor('MINE')).toEqual({ sort: 'MINE', scope: 'JOINED' });
  });

  it('asks for the saved scope for bookmarks, the list the web reads too', () => {
    expect(feedQueryFor('SAVED')).toEqual({ sort: 'NEW', scope: 'SAVED' });
  });
});

describe('feedApi', () => {
  const request = jest.mocked(fetchJson);

  beforeEach(() => {
    jest.clearAllMocks();
    request.mockResolvedValue(undefined);
  });

  it('pages the feed with the filter in the query', async () => {
    await feedApi.fetchFeed('SAVED', 2);

    expect(request).toHaveBeenCalledWith(`/feed?sort=NEW&scope=SAVED&page=2&size=${FEED_PAGE_SIZE}`);
  });

  it('toggles a bookmark on the shared endpoint', async () => {
    await feedApi.toggleBookmark(POST);

    expect(request).toHaveBeenCalledWith(`/bookmarks/${POST}`, { method: 'POST' });
  });

  it('posts a reaction for a post or a reply', async () => {
    await feedApi.toggleReaction('DISCUSSION_REPLY', REPLY, 'HAHA');

    expect(request).toHaveBeenCalledWith('/reactions', {
      method: 'POST',
      body: JSON.stringify({ targetType: 'DISCUSSION_REPLY', targetId: REPLY, reactionType: 'HAHA' }),
    });
  });

  it('reads a post and its replies', async () => {
    await feedApi.getDiscussion(WS, POST);
    await feedApi.fetchReplies(WS, POST);

    expect(request).toHaveBeenNthCalledWith(1, BASE);
    expect(request).toHaveBeenNthCalledWith(2, `${BASE}/replies`);
  });

  it('sends a trimmed comment, with its parent when replying', async () => {
    await feedApi.addReply(WS, POST, '  hay quá  ');
    await feedApi.addReply(WS, POST, 'đồng ý', REPLY);

    expect(request).toHaveBeenNthCalledWith(1, `${BASE}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'hay quá' }),
    });
    expect(request).toHaveBeenNthCalledWith(2, `${BASE}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: 'đồng ý', parentReplyId: REPLY }),
    });
  });

  it('creates a post with a trimmed title and body', async () => {
    await feedApi.createPost(WS, { title: '  Hỏi về SOLID ', body: ' Giúp mình với\n', label: 'QUESTION' });

    expect(request).toHaveBeenCalledWith(`/workspaces/${WS}/discussions`, {
      method: 'POST',
      body: JSON.stringify({ title: 'Hỏi về SOLID', body: 'Giúp mình với', label: 'QUESTION', backgroundKey: null }),
    });
  });

  it('sends the background of a short post, and refuses one the server would', async () => {
    const post = { title: 'a', body: 'b', label: 'DISCUSSION' as const };

    await feedApi.createPost(WS, { ...post, backgroundKey: 'ocean' });

    expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toMatchObject({ backgroundKey: 'ocean' });
    expect(() => feedApi.createPost(WS, { ...post, backgroundKey: 'neon' as never })).toThrow();
    expect(() => feedApi.createPost(WS, { ...post, body: 'a'.repeat(281), backgroundKey: 'ocean' })).toThrow('280 ký tự');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('rejects a post the server would refuse, before it leaves the device', () => {
    const post = { title: 'a', body: 'b', label: 'DISCUSSION' as const };

    expect(() => feedApi.createPost('../admin', post)).toThrow('không hợp lệ');
    expect(() => feedApi.createPost(WS, { ...post, title: '  ' })).toThrow('Tiêu đề là bắt buộc');
    expect(() => feedApi.createPost(WS, { ...post, title: 'a'.repeat(MAX_POST_TITLE + 1) })).toThrow('Tiêu đề tối đa');
    expect(() => feedApi.createPost(WS, { ...post, body: ' ' })).toThrow('Nội dung là bắt buộc');
    expect(() => feedApi.createPost(WS, { ...post, body: 'a'.repeat(MAX_POST_BODY + 1) })).toThrow('Nội dung tối đa');
    expect(() => feedApi.createPost(WS, { ...post, label: 'NOTE' as never })).toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  it('accepts and clears an answer', async () => {
    await feedApi.acceptReply(WS, POST, REPLY);
    await feedApi.clearAcceptedReply(WS, POST);

    expect(request).toHaveBeenNthCalledWith(1, `${BASE}/accept-reply/${REPLY}`, { method: 'PUT' });
    expect(request).toHaveBeenNthCalledWith(2, `${BASE}/accept-reply`, { method: 'DELETE' });
  });

  it('rejects invalid input before any request leaves the device', () => {
    expect(() => feedApi.addReply(WS, POST, '   ')).toThrow('không được để trống');
    expect(() => feedApi.addReply(WS, POST, 'a'.repeat(MAX_REPLY_LENGTH + 1))).toThrow('tối đa');
    expect(() => feedApi.getDiscussion('../admin', POST)).toThrow('không hợp lệ');
    expect(() => feedApi.toggleBookmark('nope')).toThrow();
    expect(() => feedApi.toggleReaction('DISCUSSION', POST, 'BOO' as never)).toThrow();
    expect(() => feedApi.fetchFeed('NEW', -1)).toThrow();
    expect(request).not.toHaveBeenCalled();
  });
});

describe('mentionsAi', () => {
  it('spots an @AI mention regardless of case, but not inside a word', () => {
    expect(mentionsAi('@AI giải thích giúp')).toBe(true);
    expect(mentionsAi('hỏi @ai nhé')).toBe(true);
    expect(mentionsAi('email@aiden.vn')).toBe(false);
  });

  it('ignores an e-mail address on the ai domain, matching the server rule', () => {
    expect(mentionsAi('gửi x@ai.edu.vn')).toBe(false);
    expect(mentionsAi('@ai.edu.vn')).toBe(false);
    expect(mentionsAi('cảm ơn @AI.')).toBe(true);
  });
});
