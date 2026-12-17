import React, { useState } from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { MentionInput } from '../../../src/features/feed/components/mention-input';
import { useMentionableMembers } from '../../../src/features/feed/compose-api';
import { activeMention, insertMention, matchMembers } from '../../../src/features/feed/mention';

jest.mock('../../../src/features/feed/compose-api', () => ({ useMentionableMembers: jest.fn() }));

const MEMBERS = ['lan', 'lam.anh', 'minh'].map((handle) => ({ userId: handle, handle }));

describe('activeMention', () => {
  it('reads the handle right before the caret, and nothing elsewhere', () => {
    expect(activeMention('chào @la', 8)).toBe('la');
    expect(activeMention('chào @', 6)).toBe('');
    expect(activeMention('chào @lan nhé', 13)).toBeNull();
    expect(activeMention('chào @la sau', 8)).toBe('la');
  });
});

describe('matchMembers', () => {
  it('matches by prefix whatever the case, at most six', () => {
    expect(matchMembers(MEMBERS, 'LA').map((m) => m.handle)).toEqual(['lan', 'lam.anh']);
    expect(matchMembers(MEMBERS, null)).toEqual([]);
    expect(matchMembers(Array.from({ length: 9 }, (_, i) => ({ userId: `${i}`, handle: `a${i}` })), '')).toHaveLength(6);
  });
});

describe('insertMention', () => {
  it('completes the handle in place and leaves the caret after it', () => {
    expect(insertMention('chào @la sau', 8, 'lan')).toEqual({ text: 'chào @lan  sau', caret: 10 });
  });
});

describe('MentionInput', () => {
  function Host() {
    const [value, setValue] = useState('');
    return <MentionInput workspaceId="ws" value={value} onChange={setValue} testID="input" />;
  }

  const type = async (screen: Awaited<ReturnType<typeof render>>, text: string, caret = text.length) => {
    await fireEvent.changeText(screen.getByTestId('input'), text);
    await fireEvent(screen.getByTestId('input'), 'selectionChange', { nativeEvent: { selection: { start: caret, end: caret } } });
  };

  beforeEach(() => jest.mocked(useMentionableMembers).mockReturnValue(MEMBERS));

  it('suggests members after @ and writes the chosen one', async () => {
    const screen = await render(<Host />);
    await type(screen, 'nhờ @la');

    expect(screen.queryByTestId('mention-minh')).toBeNull();
    await fireEvent.press(screen.getByTestId('mention-lan'));

    expect(screen.getByTestId('input').props.value).toBe('nhờ @lan ');
    expect(screen.queryByTestId('mention-lan')).toBeNull();
  });

  it('puts the caret after the name once, then leaves it to the keyboard', async () => {
    const screen = await render(<Host />);
    await type(screen, '@mi sau', 3);
    await fireEvent.press(screen.getByTestId('mention-minh'));

    expect(screen.getByTestId('input').props.selection).toEqual({ start: 6, end: 6 });
    await fireEvent(screen.getByTestId('input'), 'selectionChange', { nativeEvent: { selection: { start: 6, end: 6 } } });
    expect(screen.getByTestId('input').props.selection).toBeUndefined();
  });

  it('stays quiet when nobody matches or nothing is being mentioned', async () => {
    const screen = await render(<Host />);

    await type(screen, 'nhờ @zzz');
    expect(screen.queryByText(/^@/)).toBeNull();
    await type(screen, 'nhờ lan');
    expect(screen.queryByText(/^@/)).toBeNull();
  });
});
