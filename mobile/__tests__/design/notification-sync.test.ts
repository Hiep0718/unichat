import { readFileSync } from 'fs';
import { join } from 'path';

import {
  POST_UNAVAILABLE_TEXT,
  isPostUnavailable,
  notificationIcon,
  notificationPath,
  notificationSentence,
} from '../../src/features/notifications/notification-presentation';

import type { NotificationItem } from '../../src/features/notifications/notification-api';

const WEB = join(__dirname, '../../../frontend/src/features/community');
const webSource = readFileSync(join(WEB, 'notification-presentation.ts'), 'utf8');
const webItem = readFileSync(join(WEB, 'components/notification-item.tsx'), 'utf8');

const BASE: NotificationItem = {
  id: 'n1', type: 'MENTION', workspaceId: 'ws-1', isRead: false, createdAt: '2026-12-01T00:00:00Z',
  actorName: 'Minh Anh', discussionId: 'post-1', replyId: null, discussionTitle: 'Hỏi về B-Tree', workspaceName: 'CSDL',
};

/** Câu chung của web, đọc thẳng từ mã nguồn. */
function webGenericText(): Array<[string, string]> {
  const block = /GENERIC_TEXT[^{]*\{([^}]*)\}/.exec(webSource)?.[1] ?? '';
  return [...block.matchAll(/([A-Z_]+): '([^']+)'/g)].map((match) => [match[1] as string, match[2] as string]);
}

describe('notification wording', () => {
  it('reads the web source it compares with', () => {
    expect(webGenericText().length).toBeGreaterThanOrEqual(7);
  });

  it.each(webGenericText())('says the same as the web about %s without details', (type, text) => {
    expect(notificationSentence({ id: 'n', type, workspaceId: null, isRead: false, createdAt: '' }))
      .toEqual({ actor: null, action: text, title: null });
  });

  it.each([
    ['a comment', { type: 'DISCUSSION_REPLY' }],
    ['a mention in a post', {}],
    ['a mention in a comment', { replyId: 'r1' }],
  ])('says the same as the web about %s', (_name, overrides) => {
    const sentence = notificationSentence({ ...BASE, ...overrides });

    expect(sentence).toMatchObject({ actor: 'Minh Anh', title: 'Hỏi về B-Tree' });
    expect(webSource).toContain(`'${sentence.action}'`);
  });

  it('tells the three sentences apart', () => {
    const actions = [{ type: 'DISCUSSION_REPLY' }, {}, { replyId: 'r1' }]
      .map((overrides) => notificationSentence({ ...BASE, ...overrides }).action);

    expect(new Set(actions).size).toBe(3);
  });

  it('keeps the title when the person is unknown', () => {
    expect(notificationSentence({ ...BASE, actorName: null }).actor).toBe('Có người');
    expect(webSource).toContain("'Có người'");
  });

  it('explains a missing post in the words of the web', () => {
    expect(webItem).toContain(POST_UNAVAILABLE_TEXT);
  });
});

describe('notification target', () => {
  it('opens the post in its Workspace, or nothing', () => {
    expect(notificationPath(BASE)).toBe('/post/ws-1/post-1');
    expect(notificationPath({ ...BASE, discussionId: null })).toBeNull();
    expect(notificationPath({ ...BASE, workspaceId: null })).toBeNull();
  });

  it('believes only a server that says the post is gone', () => {
    expect(isPostUnavailable({ ...BASE, discussionId: null })).toBe(true);
    expect(isPostUnavailable({ ...BASE, type: 'DOCUMENT_APPROVED', discussionId: null })).toBe(false);
    expect(isPostUnavailable({ id: 'n', type: 'MENTION', workspaceId: 'w', isRead: false, createdAt: '' })).toBe(false);
  });

  it('has an icon for types it does not know', () => {
    expect(notificationIcon('MENTION')).toBe('alternate-email');
    expect(notificationIcon('SOMETHING_NEW')).toBe('notifications');
  });
});
