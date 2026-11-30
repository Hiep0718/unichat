import { describe, expect, it } from 'vitest';

import { pickChatWorkspace } from './pick-chat-workspace';

describe('pickChatWorkspace', () => {
  const aiDisabledEmpty = { id: 'ws-ai-off', cloudAllowed: false, documentCount: 0, readyDocumentCount: 0 };
  const aiEnabledEmpty = { id: 'ws-empty', cloudAllowed: true, documentCount: 2, readyDocumentCount: 0 };
  const oopCourse = { id: 'ws-oop', cloudAllowed: true, documentCount: 33, readyDocumentCount: 33 };
  const mongoCourse = { id: 'ws-mongo', cloudAllowed: true, documentCount: 8, readyDocumentCount: 8 };

  it('should skip a first or remembered workspace that has AI disabled', () => {
    const groups = [aiDisabledEmpty, mongoCourse, oopCourse];

    expect(pickChatWorkspace(groups, 'ws-ai-off')).toBe('ws-oop');
    expect(pickChatWorkspace(groups, null)).toBe('ws-oop');
  });

  it('should keep the remembered workspace when it has AI enabled and ready documents', () => {
    const groups = [aiDisabledEmpty, mongoCourse, oopCourse];

    expect(pickChatWorkspace(groups, 'ws-mongo')).toBe('ws-mongo');
  });

  it('should prefer a workspace with ready documents over a remembered empty workspace', () => {
    const groups = [aiEnabledEmpty, oopCourse];

    expect(pickChatWorkspace(groups, 'ws-empty')).toBe('ws-oop');
  });

  it('should fall back to the first workspace only when every workspace has AI disabled', () => {
    expect(pickChatWorkspace([aiDisabledEmpty], null)).toBe('ws-ai-off');
    expect(pickChatWorkspace([], null)).toBeUndefined();
  });
});

