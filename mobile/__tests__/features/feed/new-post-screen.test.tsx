import React from 'react';
import { Alert, BackHandler, Platform, StyleSheet } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { router, useLocalSearchParams } from 'expo-router';

import NewPostScreen from '../../../app/post/new';
import { useComposeSuggestions, useMentionableMembers } from '../../../src/features/feed/compose-api';
import { feedApi } from '../../../src/features/feed/feed-api';
import { uploadPostAttachment } from '../../../src/features/feed/post-attachment-api';
import { workspaceApi } from '../../../src/features/workspaces/workspace-api';

jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
    useLocalSearchParams: jest.fn(),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock('../../../src/features/feed/compose-api', () => ({ useComposeSuggestions: jest.fn(), useMentionableMembers: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('../../../src/features/feed/feed-api', () => ({
  ...jest.requireActual('../../../src/features/feed/feed-api'),
  feedApi: { createPost: jest.fn() },
}));
jest.mock('../../../src/features/feed/post-attachment-api', () => ({ uploadPostAttachment: jest.fn() }));
jest.mock('../../../src/features/workspaces/workspace-api', () => ({ workspaceApi: { getWorkspaces: jest.fn() } }));
jest.mock('../../../src/features/auth/auth-context', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
const mockShowToast = jest.fn();
jest.mock('../../../src/lib/toast-context', () => ({ useToast: () => ({ showToast: mockShowToast }) }));

const OWNED = '123e4567-e89b-12d3-a456-426614174000';
const VIEWED = '223e4567-e89b-12d3-a456-426614174000';
const POST = '323e4567-e89b-12d3-a456-426614174000';
const GROUPS = [
  { id: OWNED, name: 'Khoa CNTT', visibility: 'PRIVATE', documentCount: 0, memberCount: 3, userRole: 'OWNER' },
  { id: VIEWED, name: 'Mongodb', visibility: 'PUBLIC', documentCount: 2, memberCount: 9, userRole: 'VIEWER' },
];

const createPost = jest.mocked(feedApi.createPost);
const upload = jest.mocked(uploadPostAttachment);
const pickFiles = jest.mocked(DocumentPicker.getDocumentAsync);

function asset(name: string) {
  return { uri: `file:///${name}`, name, mimeType: 'application/pdf', size: 10, lastModified: 0 };
}

async function renderComposer(params: Record<string, string> = { workspaceId: OWNED }) {
  jest.mocked(useLocalSearchParams).mockReturnValue(params);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const screen = await render(
    <QueryClientProvider client={client}>
      <NewPostScreen />
    </QueryClientProvider>,
  );
  return { ...screen, invalidate };
}

type Screen = Awaited<ReturnType<typeof renderComposer>>;

async function fill(screen: Screen) {
  await fireEvent.changeText(screen.getByTestId('post-title'), ' Hỏi về SOLID ');
  await fireEvent.changeText(screen.getByTestId('post-body'), 'Nguyên lý nào quan trọng nhất?');
}

async function attach(screen: Screen, ...names: string[]) {
  pickFiles.mockResolvedValueOnce({ canceled: false, assets: names.map(asset) } as never);
  await fireEvent.press(screen.getByTestId('post-attach'));
  await screen.findByText(names[0]);
}

describe('NewPostScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(router.canGoBack).mockReturnValue(true);
    jest.mocked(workspaceApi.getWorkspaces).mockResolvedValue({ content: GROUPS } as never);
    createPost.mockResolvedValue({ id: POST, workspaceId: OWNED });
    upload.mockResolvedValue({} as never);
    jest.mocked(useComposeSuggestions).mockReturnValue(undefined);
    jest.mocked(useMentionableMembers).mockReturnValue([]);
  });

  it('wears the web’s labels, and says where the post will go', async () => {
    const screen = await renderComposer();

    expect(await screen.findByText('Bài viết sẽ đăng vào: Khoa CNTT')).toBeTruthy();
    ['Tạo bài viết mới', 'Chọn Workspace', 'Loại bài viết', 'Tiêu đề', 'Nội dung', 'Hủy', 'Đăng bài'].forEach((text) => expect(screen.getByText(text)).toBeTruthy());
  });

  it('says so when there is no group to post into', async () => {
    jest.mocked(workspaceApi.getWorkspaces).mockResolvedValue({ content: [] } as never);
    const screen = await renderComposer({});

    expect(await screen.findByText('Bạn chưa tham gia Workspace nào. Hãy tham gia một Workspace trước.')).toBeTruthy();
  });

  it('opens a similar post over the draft, which stays', async () => {
    jest.mocked(useComposeSuggestions).mockReturnValue({ similarPosts: [{ id: POST, title: 'Giống', replyCount: 1, resolved: false }], documentCount: 1 });
    const screen = await renderComposer();
    await screen.findByText('Khoa CNTT');
    await fill(screen);

    await fireEvent.press(screen.getByTestId(`similar-${POST}`));

    expect(router.push).toHaveBeenCalledWith(`/post/${OWNED}/${POST}`);
    expect(screen.getByTestId('post-title').props.value).toBe(' Hỏi về SOLID ');
  });

  it('asks for matches and members in the chosen group', async () => {
    const screen = await renderComposer({ workspaceId: VIEWED });
    await screen.findByText('Mongodb');
    await fireEvent.changeText(screen.getByTestId('post-title'), 'index');

    expect(useComposeSuggestions).toHaveBeenLastCalledWith(VIEWED, 'index');
    expect(useMentionableMembers).toHaveBeenLastCalledWith(VIEWED);
  });

  describe('background', () => {
    it('is previewed behind the words and sent with the post', async () => {
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);

      await fireEvent.press(screen.getByLabelText('Đại dương'));
      expect(screen.getByTestId('post-background').props.children).toBe('Nguyên lý nào quan trọng nhất?');
      await fireEvent.press(screen.getByTestId('post-submit'));

      await waitFor(() => expect(createPost).toHaveBeenCalledWith(OWNED, expect.objectContaining({ backgroundKey: 'ocean' })));
    });

    it('can be taken off again', async () => {
      const screen = await renderComposer();
      await fill(screen);
      await fireEvent.press(screen.getByLabelText('Đại dương'));

      await fireEvent.press(screen.getByLabelText('Không dùng nền'));

      expect(screen.queryByTestId('post-background')).toBeNull();
    });

    it('withdraws, choice included, once the post is too long', async () => {
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);
      await fireEvent.press(screen.getByLabelText('Đại dương'));

      await fireEvent.changeText(screen.getByTestId('post-body'), 'a'.repeat(281));
      expect(screen.queryByLabelText('Đại dương')).toBeNull();
      await fireEvent.press(screen.getByTestId('post-submit'));

      await waitFor(() => expect(createPost).toHaveBeenCalledWith(OWNED, expect.objectContaining({ backgroundKey: null })));
    });

    it('withdraws when a file is attached', async () => {
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);
      await fireEvent.press(screen.getByLabelText('Đại dương'));
      await attach(screen, 'a.pdf');

      expect(screen.queryByTestId('post-background')).toBeNull();
      await fireEvent.press(screen.getByTestId('post-submit'));

      await waitFor(() => expect(createPost).toHaveBeenCalledWith(OWNED, expect.objectContaining({ backgroundKey: null })));
    });
  });

  it('posts into the group it was opened from, then shows the post in its place', async () => {
    const screen = await renderComposer();
    await screen.findByText('Khoa CNTT');
    await fill(screen);

    await fireEvent.press(screen.getByTestId('post-label-QUESTION'));
    await fireEvent.press(screen.getByTestId('post-submit'));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/post/${OWNED}/${POST}?saved=0`));
    expect(createPost).toHaveBeenCalledWith(OWNED, {
      title: ' Hỏi về SOLID ', body: 'Nguyên lý nào quan trọng nhất?', label: 'QUESTION', backgroundKey: null,
    });
    expect(mockShowToast).toHaveBeenCalledWith({ message: 'Đã đăng bài viết', type: 'success' });
  });

  it('refreshes the feed and its counts after posting', async () => {
    const screen = await renderComposer();
    await screen.findByText('Khoa CNTT');
    await fill(screen);

    await fireEvent.press(screen.getByTestId('post-submit'));

    await waitFor(() => expect(screen.invalidate).toHaveBeenCalledWith({ queryKey: ['feed'] }));
    expect(screen.invalidate).toHaveBeenCalledWith({ queryKey: ['feed-stats'] });
  });

  it('cannot be submitted until a group, a title and a body are there', async () => {
    const screen = await renderComposer({});
    await waitFor(() => expect(workspaceApi.getWorkspaces).toHaveBeenCalled());
    await fill(screen);
    expect(screen.getByTestId('post-submit').props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(screen.getByTestId('post-group'));
    await fireEvent.press(await screen.findByTestId(`group-option-${OWNED}`));
    expect(screen.getByTestId('post-submit').props.accessibilityState.disabled).toBe(false);

    await fireEvent.changeText(screen.getByTestId('post-body'), '   ');
    expect(screen.getByTestId('post-submit').props.accessibilityState.disabled).toBe(true);
  });

  it('lets a group without documents be chosen, unlike asking the assistant', async () => {
    const screen = await renderComposer({ workspaceId: VIEWED });
    await screen.findByText('Mongodb');

    await fireEvent.press(screen.getByTestId('post-group'));
    await fireEvent.press(await screen.findByTestId(`group-option-${OWNED}`));

    expect(await screen.findByLabelText('Đăng vào Khoa CNTT')).toBeTruthy();
  });

  it('picks the group by itself only when there is exactly one', async () => {
    jest.mocked(workspaceApi.getWorkspaces).mockResolvedValue({ content: [GROUPS[0]] } as never);
    const screen = await renderComposer({});

    expect(await screen.findByLabelText('Đăng vào Khoa CNTT')).toBeTruthy();
  });

  it('drops the announcement label when the chosen group does not allow it', async () => {
    const screen = await renderComposer();
    await screen.findByText('Khoa CNTT');
    await fireEvent.press(screen.getByTestId('post-label-ANNOUNCEMENT'));
    await fill(screen);

    await fireEvent.press(screen.getByTestId('post-group'));
    await fireEvent.press(await screen.findByTestId(`group-option-${VIEWED}`));
    expect(screen.queryByTestId('post-label-ANNOUNCEMENT')).toBeNull();
    await fireEvent.press(screen.getByTestId('post-submit'));

    await waitFor(() => expect(createPost).toHaveBeenCalledWith(VIEWED, expect.objectContaining({ label: 'DISCUSSION' })));
  });

  it('keeps the draft and says why when posting fails', async () => {
    createPost.mockRejectedValueOnce(new Error('Bạn không phải thành viên'));
    const screen = await renderComposer();
    await screen.findByText('Khoa CNTT');
    await fill(screen);

    await fireEvent.press(screen.getByTestId('post-submit'));

    expect(await screen.findByText('Đăng bài thất bại: Bạn không phải thành viên')).toBeTruthy();
    expect(screen.getByTestId('post-title').props.value).toBe(' Hỏi về SOLID ');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('posts once when the button is pressed twice', async () => {
    let finish: (value: never) => void = () => undefined;
    createPost.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    const screen = await renderComposer();
    await screen.findByText('Khoa CNTT');
    await fill(screen);

    await fireEvent.press(screen.getByTestId('post-submit'));
    await fireEvent.press(screen.getByTestId('post-submit'));
    await act(async () => finish({ id: POST, workspaceId: OWNED } as never));

    expect(createPost).toHaveBeenCalledTimes(1);
  });

  it('offers a retry when the groups cannot be loaded', async () => {
    jest.mocked(workspaceApi.getWorkspaces).mockRejectedValueOnce(new Error('down'));
    const screen = await renderComposer();

    await fireEvent.press(await screen.findByText('Không tải được danh sách Workspace. Chạm để thử lại.'));

    expect(await screen.findByText('Khoa CNTT')).toBeTruthy();
  });

  describe('attachments', () => {
    it('sends every file to the post that was just created', async () => {
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);
      await attach(screen, 'a.pdf', 'b.pdf');

      await fireEvent.press(screen.getByTestId('post-submit'));

      await waitFor(() => expect(router.replace).toHaveBeenCalled());
      expect(upload.mock.calls.map(([ws, post, file]) => [ws, post, file.name])).toEqual([
        [OWNED, POST, 'a.pdf'], [OWNED, POST, 'b.pdf'],
      ]);
    });

    it('does not send a file that was removed again', async () => {
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);
      await attach(screen, 'a.pdf', 'b.pdf');
      await fireEvent.press(screen.getByLabelText('Bỏ a.pdf'));

      await fireEvent.press(screen.getByTestId('post-submit'));

      await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
      expect(upload.mock.calls[0][2].name).toBe('b.pdf');
    });

    it('keeps the post when a file fails, and the retry sends only that file', async () => {
      upload.mockRejectedValueOnce(new Error('Mất kết nối khi gửi tệp')).mockResolvedValue({} as never);
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);
      await attach(screen, 'a.pdf', 'b.pdf');

      await fireEvent.press(screen.getByTestId('post-submit'));
      expect(await screen.findByText(/Bài đã đăng, nhưng còn 1 tệp/)).toBeTruthy();
      expect(router.replace).not.toHaveBeenCalled();
      expect(screen.getByTestId('post-title').props.editable).toBe(false);
      expect(StyleSheet.flatten(screen.getByTestId('post-fields').props.style).opacity).toBeLessThan(1);
      await fireEvent.press(screen.getByText('Gửi lại tệp'));

      await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/post/${OWNED}/${POST}?saved=0`));
      expect(createPost).toHaveBeenCalledTimes(1);
      expect(upload.mock.calls.map(([, , file]) => file.name)).toEqual(['a.pdf', 'b.pdf', 'a.pdf']);
    });

    it('opens the post, without asking, when closed after a file failed', async () => {
      const ask = jest.spyOn(Alert, 'alert');
      upload.mockRejectedValueOnce(new Error('x'));
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);
      await attach(screen, 'a.pdf');
      await fireEvent.press(screen.getByTestId('post-submit'));
      await screen.findByText(/Bài đã đăng/);

      await fireEvent.press(screen.getByTestId('post-close'));

      expect(router.replace).toHaveBeenCalledWith(`/post/${OWNED}/${POST}?saved=0`);
      expect(ask).not.toHaveBeenCalled();
    });

    it('lets the author give up on the failed file and go to the post', async () => {
      upload.mockRejectedValueOnce(new Error('x'));
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);
      await attach(screen, 'a.pdf');
      await fireEvent.press(screen.getByTestId('post-submit'));
      await fireEvent.press(await screen.findByLabelText('Bỏ a.pdf'));

      await fireEvent.press(screen.getByText('Xem bài'));

      await waitFor(() => expect(router.replace).toHaveBeenCalled());
      expect(createPost).toHaveBeenCalledTimes(1);
    });

    it('names the files it refuses', async () => {
      pickFiles.mockResolvedValueOnce({ canceled: false, assets: [{ ...asset('a.zip'), mimeType: 'application/zip' }] } as never);
      const screen = await renderComposer();

      await fireEvent.press(screen.getByTestId('post-attach'));

      expect(await screen.findByText('a.zip: định dạng chưa được hỗ trợ')).toBeTruthy();
    });

    it('changes nothing when the file picker is cancelled, and reports one that breaks', async () => {
      pickFiles.mockResolvedValueOnce({ canceled: true, assets: null });
      const screen = await renderComposer();
      await fireEvent.press(screen.getByTestId('post-attach'));
      expect(screen.queryByLabelText(/^Bỏ /)).toBeNull();

      pickFiles.mockRejectedValueOnce(new Error('busy'));
      await fireEvent.press(screen.getByTestId('post-attach'));
      expect(await screen.findByText(/Không mở được hộp chọn tệp/)).toBeTruthy();
    });

    it('warns a viewer that documents wait for approval', async () => {
      const screen = await renderComposer({ workspaceId: VIEWED });

      expect(await screen.findByText(/sẽ chờ duyệt/)).toBeTruthy();
    });
  });

  describe('leaving', () => {
    it('goes straight back from an empty draft', async () => {
      const screen = await renderComposer();

      await fireEvent.press(screen.getByTestId('post-close'));

      expect(router.back).toHaveBeenCalled();
    });

    it('asks before throwing a draft away', async () => {
      const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      const screen = await renderComposer();
      await fill(screen);

      await fireEvent.press(screen.getByTestId('post-close'));
      expect(router.back).not.toHaveBeenCalled();
      ask.mock.calls[0][2]?.find((option) => option.style === 'destructive')?.onPress?.();

      expect(router.back).toHaveBeenCalled();
    });

    it('asks through the browser on the web, where Alert does nothing', async () => {
      const platform = jest.replaceProperty(Platform, 'OS', 'web');
      const ask = jest.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
      globalThis.confirm = ask;
      const screen = await renderComposer();
      await fill(screen);

      await fireEvent.press(screen.getByTestId('post-close'));
      expect(router.back).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByTestId('post-close'));

      expect(router.back).toHaveBeenCalled();
      platform.restore();
    });

    it('does not leave while the post is being sent', async () => {
      const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      ask.mockClear();
      createPost.mockReturnValueOnce(new Promise(() => undefined));
      const screen = await renderComposer();
      await screen.findByText('Khoa CNTT');
      await fill(screen);
      await fireEvent.press(screen.getByTestId('post-submit'));

      await fireEvent.press(screen.getByTestId('post-close'));

      expect(ask).not.toHaveBeenCalled();
      expect(router.back).not.toHaveBeenCalled();
      expect(screen.getByText('Đang đăng...')).toBeTruthy();
    });

    it('guards the Android back button the same way', async () => {
      const platform = jest.replaceProperty(Platform, 'OS', 'android');
      const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
      const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      const screen = await renderComposer();
      await fill(screen);
      ask.mockClear();

      const handled = listen.mock.calls[listen.mock.calls.length - 1][1]({} as never);

      expect(handled).toBe(true);
      expect(ask).toHaveBeenCalled();
      platform.restore();
    });

    it('falls back to the feed when there is nothing to go back to', async () => {
      jest.mocked(router.canGoBack).mockReturnValue(false);
      const screen = await renderComposer({ workspaceId: 'khong-phai-uuid' });

      await fireEvent.press(screen.getByTestId('post-close'));

      expect(router.replace).toHaveBeenCalledWith('/(tabs)/feed');
    });
  });
});
