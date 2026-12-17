import { fireEvent, render, waitFor } from '@testing-library/react-native';

import WorkspaceTabScreen from '../../../app/(tabs)/index';
import { workspaceApi } from '../../../src/features/workspaces/workspace-api';
import { ApiError } from '../../../src/lib/api-error';
import { ToastProvider } from '../../../src/lib/toast-context';
import { WithTopics } from '../../support/topics';

jest.mock('../../../src/features/workspaces/workspace-api');
jest.mock('../../../src/features/notifications/use-notifications', () => ({ useUnreadCount: () => 0 }));
jest.mock('../../../src/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'sinhvien@example.test', role: 'USER' }, logout: jest.fn() }),
}));

const explore = jest.mocked(workspaceApi.getExploreWorkspaces);

const named = (name: string) => ({
  id: name, name, visibility: 'PUBLIC' as const, documentCount: 1, memberCount: 2, topics: ['DATABASE'],
});

/** Máy chủ giả: mỗi chủ đề một danh sách, không chủ đề là tất cả. */
function serve(byTopic: Readonly<Record<string, string[]>>): void {
  explore.mockImplementation(async (params) => {
    const names = byTopic[params?.topic ?? 'ALL'] ?? [];
    return { content: names.map(named), totalElements: names.length };
  });
}

async function openExplore() {
  const screen = await render(<ToastProvider><WorkspaceTabScreen /></ToastProvider>, { wrapper: WithTopics });
  await fireEvent.press(await screen.findByText('Khám phá'));
  return screen;
}

describe('Explore topics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(workspaceApi.getWorkspaces).mockResolvedValue({ content: [], totalElements: 0 });
  });

  it('should offer the topics only on the explore tab', async () => {
    serve({ ALL: ['Mongodb'] });
    const screen = await render(<ToastProvider><WorkspaceTabScreen /></ToastProvider>, { wrapper: WithTopics });
    await screen.findByText('Chưa có Workspace nào');
    expect(screen.queryByLabelText('Cơ sở dữ liệu, 2 Workspace')).toBeNull();

    await fireEvent.press(screen.getByText('Khám phá'));

    expect(await screen.findByLabelText('Cơ sở dữ liệu, 2 Workspace')).toBeTruthy();
  });

  it('should ask the server for the chosen topic, and for all again when it is pressed twice', async () => {
    serve({ ALL: ['Mongodb', 'Java cơ bản'], DATABASE: ['Mongodb'] });
    const screen = await openExplore();
    await screen.findByText('Java cơ bản');

    await fireEvent.press(screen.getByLabelText('Cơ sở dữ liệu, 2 Workspace'));
    await waitFor(() => expect(screen.queryByText('Java cơ bản')).toBeNull());
    expect(explore).toHaveBeenLastCalledWith({ page: 0, size: 20, topic: 'DATABASE' });
    expect(screen.getByLabelText('Cơ sở dữ liệu, 2 Workspace').props.accessibilityState).toEqual({ selected: true });

    await fireEvent.press(screen.getByLabelText('Cơ sở dữ liệu, 2 Workspace'));
    expect(await screen.findByText('Java cơ bản')).toBeTruthy();
  });

  it('should offer a way back when a topic has nothing in it', async () => {
    serve({ ALL: ['Mongodb'] });
    const screen = await openExplore();

    await fireEvent.press(screen.getByLabelText('Lập trình, 1 Workspace'));
    expect(await screen.findByText('Chưa có Workspace công khai nào thuộc chủ đề này.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Xem tất cả chủ đề'));

    expect(await screen.findByText('Mongodb')).toBeTruthy();
  });

  it('should report a failed request instead of claiming there are no public groups', async () => {
    explore.mockRejectedValue(new ApiError(500, 'Lỗi máy chủ'));
    const screen = await openExplore();

    expect(await screen.findByText('Không tải được dữ liệu')).toBeTruthy();
    expect(screen.queryByText('Chưa có Workspace công khai')).toBeNull();
  });
});
