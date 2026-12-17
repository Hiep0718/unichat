import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExploreTab } from './explore-tab';

vi.mock('../workspace-hooks', () => ({ usePublicWorkspaces: vi.fn(), useJoinWorkspace: vi.fn() }));
vi.mock('../workspace-topics', async () => ({
  ...(await vi.importActual<typeof import('../workspace-topics')>('../workspace-topics')),
  useDiscoverableTopics: vi.fn(),
}));

const { usePublicWorkspaces, useJoinWorkspace } = await import('../workspace-hooks');
const { useDiscoverableTopics } = await import('../workspace-topics');

const TOPICS = [
  { name: 'DATABASE', label: 'Cơ sở dữ liệu', icon: 'database', group: 'T', groupLabel: 'T', count: 1 },
];

function givenTopics(data: typeof TOPICS) {
  vi.mocked(useDiscoverableTopics).mockReturnValue(
    { data } as unknown as ReturnType<typeof useDiscoverableTopics>,
  );
}

function setup() {
  render(<ExploreTab />, { wrapper: MemoryRouter });
  return userEvent.setup();
}

beforeEach(() => {
  vi.clearAllMocks();
  givenTopics(TOPICS);
  vi.mocked(usePublicWorkspaces).mockReturnValue({
    data: { content: [] },
    isLoading: false,
    error: null,
  } as unknown as ReturnType<typeof usePublicWorkspaces>);
  vi.mocked(useJoinWorkspace).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useJoinWorkspace>);
});

describe('ExploreTab', () => {
  it('should ask for the groups of the chosen topic', async () => {
    const user = setup();

    await user.click(screen.getByRole('button', { name: /Cơ sở dữ liệu/ }));

    expect(usePublicWorkspaces).toHaveBeenLastCalledWith('', 0, 'DATABASE');
  });

  it('should wait for typing to pause before searching', async () => {
    const user = setup();

    await user.type(screen.getByRole('textbox', { name: 'Tìm kiếm Workspace công khai' }), 'java');

    expect(usePublicWorkspaces).not.toHaveBeenCalledWith('j', 0, undefined);
    await vi.waitFor(() =>
      expect(usePublicWorkspaces).toHaveBeenLastCalledWith('java', 0, undefined),
    );
  });

  it('should say which layout is on', async () => {
    const user = setup();
    const list = screen.getByRole('button', { name: 'Xem dạng danh sách' });

    await user.click(list);

    expect(list).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Xem dạng lưới' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('should keep the heading for screen readers', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Khám phá Workspace' })).toHaveClass('sr-only');
  });

  it('should leave the topic row out when there is no topic to offer', () => {
    givenTopics([]);
    setup();

    expect(screen.queryByRole('group', { name: 'Lọc theo chủ đề' })).not.toBeInTheDocument();
  });
});
