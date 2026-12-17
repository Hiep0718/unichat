import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { GroupHero, coverHeight } from '../../../src/features/workspaces/components/group-hero';
import { WorkspaceCard } from '../../../src/features/workspaces/components/workspace-card';
import { COVER_ASPECT, WorkspaceCover } from '../../../src/features/workspaces/components/workspace-cover';
import { WorkspaceQuickCard, quickCardWidth } from '../../../src/features/workspaces/components/workspace-quick-card';
import { loadWorkspaceCover } from '../../../src/features/workspaces/workspace-cover-cache';
import { WithTopics } from '../../support/topics';

import type { WorkspaceDetail } from '../../../src/features/workspaces/workspace-types';

jest.mock('../../../src/features/workspaces/workspace-cover-cache', () => ({ loadWorkspaceCover: jest.fn() }));

const load = jest.mocked(loadWorkspaceCover);
const URI = 'data:image/jpeg;base64,AQ==';

interface Node {
  readonly type: string;
  readonly props: Record<string, never>;
  readonly children: readonly (Node | string)[] | null;
}

function images(node: unknown): Node[] {
  if (!node || typeof node === 'string') return [];
  const { type, children } = node as Node;
  return [...(type === 'Image' ? [node as Node] : []), ...(children ?? []).flatMap(images)];
}

const sourceOf = (node: Node): unknown => (node.props.source as { uri?: string }).uri;

function group(extra: Partial<WorkspaceDetail> = {}): WorkspaceDetail {
  return { id: 'ws-1', name: 'Mongodb', visibility: 'PUBLIC', documentCount: 2, memberCount: 3, ...extra };
}

describe('WorkspaceCover', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    load.mockResolvedValue(URI);
  });

  it('asks for nothing when no picture was uploaded', async () => {
    const screen = await render(<WorkspaceCover workspaceId="ws-1" name="a" />);

    expect(images(screen.toJSON())).toHaveLength(1);
    expect(load).not.toHaveBeenCalled();
  });

  it('shows the uploaded picture, for the version the group is at', async () => {
    const screen = await render(<WorkspaceCover workspaceId="ws-1" name="a" hasCover version="v2" />);

    await waitFor(() => expect(sourceOf(images(screen.toJSON())[0])).toBe(URI));
    expect(load).toHaveBeenCalledWith('ws-1', 'v2');
  });

  it('keeps the default picture when the uploaded one cannot be loaded', async () => {
    load.mockResolvedValue(null);
    const screen = await render(<WorkspaceCover workspaceId="ws-1" name="a" hasCover />);

    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(sourceOf(images(screen.toJSON())[0])).not.toBe(URI);
  });

  it('never shows one group the picture of another while it loads', async () => {
    const screen = await render(<WorkspaceCover workspaceId="ws-1" name="a" hasCover />);
    await waitFor(() => expect(sourceOf(images(screen.toJSON())[0])).toBe(URI));
    load.mockReturnValue(new Promise(() => undefined));

    await screen.rerender(<WorkspaceCover workspaceId="ws-2" name="b" hasCover />);

    expect(sourceOf(images(screen.toJSON())[0])).not.toBe(URI);
  });

  it('draws an uploaded picture whole when asked to, over a blurred copy', async () => {
    const screen = await render(<WorkspaceCover workspaceId="ws-1" name="a" hasCover fit="whole" />);

    const whole = await screen.findByTestId('cover-whole');
    expect(whole.props.resizeMode).toBe('contain');
    expect(images(screen.toJSON())[0].props.blurRadius).toBeGreaterThan(0);
  });

  it('falls back to the initial when no picture can be decoded', async () => {
    const screen = await render(<WorkspaceCover workspaceId="ws-1" name="mongodb" />);

    await fireEvent(screen.getByTestId('cover-image'), 'error');

    expect(screen.getByText('M')).toBeTruthy();
  });
});

describe('covers are not cropped', () => {
  beforeEach(() => load.mockResolvedValue(URI));

  it('gives list and quick cards the shape of the picture', async () => {
    const card = await render(<WorkspaceCard workspace={group()} mode="mine" />, { wrapper: WithTopics });
    const quick = await render(<WorkspaceQuickCard workspace={group()} onPress={jest.fn()} />, { wrapper: WithTopics });

    const quickStyle = StyleSheet.flatten(quick.getByLabelText('Mở Workspace Mongodb').props.style);
    expect(quickStyle.height).toBeUndefined();
    expect(StyleSheet.flatten(card.getByTestId('workspace-card-ws-1').props.style).aspectRatio).toBe(COVER_ASPECT);
    expect(quickStyle.aspectRatio).toBe(COVER_ASPECT);
  });

  it('shows uploaded pictures on both kinds of card', async () => {
    const workspace = group({ hasCover: true, updatedAt: 'v1' });
    const card = await render(<WorkspaceCard workspace={workspace} mode="explore" />, { wrapper: WithTopics });
    const quick = await render(<WorkspaceQuickCard workspace={workspace} onPress={jest.fn()} />, { wrapper: WithTopics });

    await waitFor(() => expect(sourceOf(images(card.toJSON())[0])).toBe(URI));
    await waitFor(() => expect(sourceOf(images(quick.toJSON())[0])).toBe(URI));
    expect(load).toHaveBeenCalledWith('ws-1', 'v1');
  });

  it('makes the group page band as tall as the whole picture', () => {
    expect(coverHeight(390, 44, false)).toBe(Math.round(390 / COVER_ASPECT));
    // Ảnh tải lên 3:1 nằm trọn dưới thanh trạng thái.
    expect(coverHeight(390, 44, true)).toBe(44 + 130);
  });

  it('fits a quick card inside the narrowest phone, margins included', () => {
    expect(quickCardWidth(320) + 2 * 16).toBeLessThanOrEqual(320);
    expect(quickCardWidth(390)).toBe(300);
  });

  it('stops growing the band on a tablet', () => {
    expect(coverHeight(1024, 0, false)).toBe(coverHeight(640, 0, false));
  });
});

describe('GroupHero', () => {
  it('writes the name under the picture, and wires its three actions', async () => {
    const handlers = { onBack: jest.fn(), onMenu: jest.fn(), onAskAssistant: jest.fn() };
    const screen = await render(<GroupHero workspace={group()} documentCount={2} memberCount={3} {...handlers} />);

    await fireEvent.press(screen.getByLabelText('Quay lại'));
    await fireEvent.press(screen.getByLabelText('Thêm tuỳ chọn'));
    await fireEvent.press(screen.getByLabelText('Hỏi Trợ lý AI'));

    Object.values(handlers).forEach((handler) => expect(handler).toHaveBeenCalledTimes(1));
    expect(screen.getByText('Workspace công khai · 3 thành viên · 2 tệp')).toBeTruthy();
    expect(images(screen.getByTestId('group-cover').parent ? screen.toJSON() : null)).toHaveLength(1);
  });
});
