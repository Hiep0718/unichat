import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { render } from '@testing-library/react-native';

import { HERO_SLOT_HEIGHT, UCTabHero } from '../../src/components/uc-tab-hero';
import { AccountHero } from '../../src/features/account/components/account-hero';
import { AssistantHero } from '../../src/features/chat/components/assistant-hero';
import { FeedHero } from '../../src/features/feed/components/feed-hero';
import { WorkspaceHero } from '../../src/features/workspaces/components/workspace-hero';

interface Node {
  readonly props: { readonly style?: unknown; readonly testID?: string };
  readonly children: readonly (Node | string)[] | null;
}

/** Mọi kiểu đã làm phẳng trong cây, để tìm ô nội dung và thứ lấp đầy nó. */
function stylesOf(node: Node | string | null): Record<string, unknown>[] {
  if (!node || typeof node === 'string') return [];
  const own = StyleSheet.flatten(node.props.style as never) as Record<string, unknown> | undefined;
  return [own ?? {}, ...(node.children ?? []).flatMap(stylesOf)];
}

const noop = () => undefined;

const HEROES: [string, React.ReactElement][] = [
  ['Bảng tin', <FeedHero key="f" stats={{ totalPosts: 1, unansweredCount: 1 }} active="NEW" onSelect={noop} />],
  ['Workspace', <WorkspaceHero key="w" displayName="Lan" workspaceCount={1} documentCount={2} memberCount={3} />],
  ['Trợ lý AI', <AssistantHero key="a" group={null} onPickGroup={noop} onNewChat={noop} onAsk={noop} />],
  ['Tài khoản', <AccountHero key="c" displayName="Lan" email="lan@iuh.edu.vn" />],
];

describe('UCTabHero', () => {
  it('reserves the same title row and slot whatever a tab puts in them', async () => {
    const screen = await render(<UCTabHero title="a" subtitle="b"><Text>c</Text></UCTabHero>);
    const heights = stylesOf(screen.toJSON() as never).map((style) => style.minHeight).filter(Boolean);

    expect(heights).toEqual([44, HERO_SLOT_HEIGHT]);
  });

  it('keeps title and subtitle to one line, so long text cannot grow one tab', async () => {
    const screen = await render(<UCTabHero title="Tiêu đề" subtitle="Dòng phụ"><Text>c</Text></UCTabHero>);

    expect(screen.getByText('Tiêu đề').props.numberOfLines).toBe(1);
    expect(screen.getByText('Dòng phụ').props.numberOfLines).toBe(1);
  });

  it.each(HEROES)('fills the shared slot exactly on %s', async (title, hero) => {
    const screen = await render(hero);
    const tree = screen.toJSON() as unknown;
    const root = (Array.isArray(tree) ? tree[0] : tree) as Node;
    const styles = stylesOf(root);
    const slot = styles.findIndex((style) => style.minHeight === HERO_SLOT_HEIGHT && style.marginTop === 16);
    const heights = styles.slice(slot + 1).map((style) => Number(style.height ?? style.minHeight ?? 0));

    expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    expect(slot).toBeGreaterThan(0);
    expect(Math.max(...heights)).toBe(HERO_SLOT_HEIGHT);
  });
});
