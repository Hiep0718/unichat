import { describe, expect, it } from 'vitest';

import {
  backToFeedState,
  isPostUnavailable,
  notificationIcon,
  notificationPath,
  notificationSentence,
} from './notification-presentation';

import type { NotificationResponse } from './community-api';

function notification(overrides: Partial<NotificationResponse> = {}): NotificationResponse {
  return {
    id: 'n1', type: 'MENTION', workspaceId: 'ws-1', payload: '{}', isRead: false,
    createdAt: '2026-12-01T00:00:00Z', actorName: 'Minh Anh', discussionId: 'post-1', replyId: null,
    discussionTitle: 'Hỏi về B-Tree', workspaceName: 'Cơ sở dữ liệu', ...overrides,
  };
}

/** What a server from before the details were added answers. */
const FROM_OLDER_SERVER: NotificationResponse = {
  id: 'n1', type: 'MENTION', workspaceId: 'ws-1', payload: '{}', isRead: false, createdAt: '2026-12-01T00:00:00Z',
};

describe('notificationSentence', () => {
  it('tells a mention in the post from a mention in a comment', () => {
    expect(notificationSentence(notification()).action).toBe('đã nhắc bạn trong bài viết:');
    expect(notificationSentence(notification({ replyId: 'r1' })).action)
      .toBe('đã nhắc bạn trong bình luận ở bài viết:');
  });

  it('keeps the title when the person is unknown', () => {
    expect(notificationSentence(notification({ type: 'DISCUSSION_REPLY', actorName: null }))).toEqual({
      actor: 'Có người', action: 'đã bình luận bài viết của bạn:', title: 'Hỏi về B-Tree',
    });
  });

  it.each([
    ['MENTION', 'Bạn được nhắc tên trong một bài viết'],
    ['DISCUSSION_REPLY', 'Có người bình luận bài viết của bạn'],
    ['DOCUMENT_APPROVED', 'Tài liệu của bạn đã được duyệt'],
    ['SOMETHING_NEW', 'Bạn có thông báo mới'],
  ])('falls back to a general sentence for %s without details', (type, action) => {
    expect(notificationSentence({ ...FROM_OLDER_SERVER, type })).toEqual({ actor: null, action, title: null });
  });
});

describe('notificationPath', () => {
  it('leads to the post in its Workspace', () => {
    expect(notificationPath(notification())).toBe('/feed/posts/post-1?workspaceId=ws-1');
  });

  it('leads nowhere without a post or a Workspace', () => {
    expect(notificationPath(notification({ discussionId: null }))).toBeNull();
    expect(notificationPath(notification({ workspaceId: null }))).toBeNull();
    expect(notificationPath(FROM_OLDER_SERVER)).toBeNull();
  });
});

describe('isPostUnavailable', () => {
  it('believes the server saying there is no post to open', () => {
    expect(isPostUnavailable(notification({ discussionId: null }))).toBe(true);
    expect(isPostUnavailable(notification())).toBe(false);
  });

  it('says nothing about a post when the server said nothing', () => {
    expect(isPostUnavailable(FROM_OLDER_SERVER)).toBe(false);
  });

  it('never applies to notifications that are not about a post', () => {
    expect(isPostUnavailable(notification({ type: 'DOCUMENT_APPROVED', discussionId: null }))).toBe(false);
  });
});

describe('backToFeedState', () => {
  it('remembers the feed with its filters', () => {
    expect(backToFeedState({ pathname: '/feed', search: '?sort=MINE', state: null })).toEqual({ fromFeed: '/feed?sort=MINE' });
  });

  it('passes on what a post opened from the feed remembers', () => {
    const state = { fromFeed: '/feed?sort=MINE' };
    expect(backToFeedState({ pathname: '/feed/posts/1', search: '', state })).toEqual(state);
    expect(backToFeedState({ pathname: '/feed/posts/1', search: '', state: null })).toBeUndefined();
  });

  it('remembers nothing from other pages', () => {
    expect(backToFeedState({ pathname: '/workspaces', search: '', state: { fromFeed: '/feed' } })).toBeUndefined();
  });
});

describe('notificationIcon', () => {
  it('has an icon for types it does not know', () => {
    expect(notificationIcon('MENTION').tone).toBe('mention');
    expect(notificationIcon('SOMETHING_NEW')).toEqual({ name: 'notifications', tone: 'reply' });
  });
});
