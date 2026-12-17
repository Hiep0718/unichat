import React from 'react';
import { Alert, BackHandler, Platform } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from 'expo-router';

import NewWorkspaceScreen from '../../../app/workspace/new';
import { workspaceApi } from '../../../src/features/workspaces/workspace-api';
import { fetchJson } from '../../../src/lib/api-client';

jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock('../../../src/features/workspaces/workspace-api', () => ({ workspaceApi: { createWorkspace: jest.fn() } }));
jest.mock('../../../src/lib/api-client', () => ({ fetchJson: jest.fn() }));
let mockKeys = 0;
jest.mock('../../../src/lib/idempotency', () => ({ generateIdempotencyKey: () => `key-${(mockKeys += 1)}` }));
const mockShowToast = jest.fn();
jest.mock('../../../src/lib/toast-context', () => ({ useToast: () => ({ showToast: mockShowToast }) }));

const topic = (name: string, group = 'TECHNICAL') => ({ name, label: `Chủ đề ${name}`, icon: 'code', group, groupLabel: `Mảng ${group}` });
const TOPICS = [topic('A'), topic('B'), topic('C', 'WORK'), topic('D', 'WORK')];

const create = jest.mocked(workspaceApi.createWorkspace);

async function renderForm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const screen = await render(<QueryClientProvider client={client}><NewWorkspaceScreen /></QueryClientProvider>);
  return { ...screen, invalidate };
}

type Screen = Awaited<ReturnType<typeof renderForm>>;

const named = async (screen: Screen, name = 'Cơ sở dữ liệu') => fireEvent.changeText(screen.getByTestId('workspace-name'), name);
const submit = (screen: Screen) => fireEvent.press(screen.getByTestId('workspace-submit'));

describe('NewWorkspaceScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockKeys = 0;
    jest.mocked(router.canGoBack).mockReturnValue(true);
    jest.mocked(fetchJson).mockResolvedValue(TOPICS);
    create.mockResolvedValue({ id: 'ws-new' } as never);
  });

  it('creates a private Workspace by default, then returns to the list', async () => {
    const screen = await renderForm();
    await named(screen, '  Cơ sở dữ liệu ');

    await submit(screen);

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith({ name: 'Cơ sở dữ liệu', description: '', visibility: 'PRIVATE', topics: [] }, 'key-1');
    expect(mockShowToast).toHaveBeenCalledWith({ message: 'Đã tạo Workspace', type: 'success' });
    expect(screen.invalidate).toHaveBeenCalledWith({ queryKey: ['assistant'] });
  });

  it.each(['PRIVATE', 'SHARED', 'PUBLIC'])('can create a %s Workspace', async (visibility) => {
    const screen = await renderForm();
    await named(screen);

    await fireEvent.press(screen.getByTestId(`visibility-${visibility}`));
    await submit(screen);

    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ visibility }), expect.any(String)));
  });

  it('says what each level does', async () => {
    const screen = await renderForm();

    expect(screen.getByText('Bạn mời thành viên bằng email. Không hiện ở trang Khám phá.')).toBeTruthy();
    expect(screen.getByTestId('visibility-PRIVATE').props.accessibilityState.selected).toBe(true);
  });

  it('counts what was typed, as the web does', async () => {
    const screen = await renderForm();

    await named(screen, 'abcd');

    expect(screen.getByText('4/100 ký tự')).toBeTruthy();
    expect(screen.getByText('0/1000 ký tự')).toBeTruthy();
  });

  it('explains a name that is too short, without calling the server', async () => {
    const screen = await renderForm();
    await named(screen, ' a ');

    await submit(screen);

    expect(await screen.findByText('Tên Workspace phải có ít nhất 3 ký tự')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps the draft and says why when the server refuses', async () => {
    create.mockRejectedValueOnce(new Error('Tên đã được dùng'));
    const screen = await renderForm();
    await named(screen);

    await submit(screen);

    expect(await screen.findByText('Tên đã được dùng')).toBeTruthy();
    expect(screen.getByTestId('workspace-name').props.value).toBe('Cơ sở dữ liệu');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('repeats the key for the same draft and changes it with the draft', async () => {
    create.mockRejectedValue(new Error('mất mạng'));
    const screen = await renderForm();
    await named(screen);
    await submit(screen);
    await submit(screen);
    await named(screen, 'Tên khác');
    await submit(screen);

    await waitFor(() => expect(create).toHaveBeenCalledTimes(3));
    expect(create.mock.calls.map(([, key]) => key)).toEqual(['key-1', 'key-1', 'key-2']);
  });

  it('creates once when the button is pressed twice', async () => {
    let finish: (value: never) => void = () => undefined;
    create.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    const screen = await renderForm();
    await named(screen);

    await submit(screen);
    await submit(screen);
    await act(async () => finish({ id: 'x' } as never));

    expect(create).toHaveBeenCalledTimes(1);
  });

  describe('topics', () => {
    it('are shown in bands and sent with the Workspace', async () => {
      const screen = await renderForm();
      await named(screen);

      expect(await screen.findByText('MẢNG TECHNICAL')).toBeTruthy();
      expect(screen.getByText('MẢNG WORK')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('topic-C'));
      await fireEvent.press(screen.getByTestId('topic-A'));
      await submit(screen);

      await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ topics: ['C', 'A'] }), expect.any(String)));
    });

    it('stop at three, and free a place when one is dropped', async () => {
      const screen = await renderForm();
      await screen.findByTestId('topic-A');
      for (const name of ['A', 'B', 'C']) await fireEvent.press(screen.getByTestId(`topic-${name}`));

      expect(screen.getByText('3/3')).toBeTruthy();
      expect(screen.getByTestId('topic-D').props.accessibilityState.disabled).toBe(true);
      await fireEvent.press(screen.getByTestId('topic-A'));

      expect(screen.getByText('2/3')).toBeTruthy();
      expect(screen.getByTestId('topic-D').props.accessibilityState.disabled).toBe(false);
    });

    it('do not block the form when they cannot be loaded', async () => {
      jest.mocked(fetchJson).mockRejectedValue(new Error('down'));
      const screen = await renderForm();
      await named(screen);

      expect(await screen.findByText('Không tải được danh sách chủ đề.')).toBeTruthy();
      await submit(screen);

      await waitFor(() => expect(create).toHaveBeenCalled());
    });
  });

  describe('leaving', () => {
    it('goes straight back from an empty draft, by the header or by Hủy', async () => {
      const screen = await renderForm();

      await fireEvent.press(screen.getByTestId('workspace-close'));
      await fireEvent.press(screen.getByText('Hủy'));

      expect(router.back).toHaveBeenCalledTimes(2);
    });

    it('asks before throwing a draft away', async () => {
      const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      const screen = await renderForm();
      await named(screen);

      await fireEvent.press(screen.getByTestId('workspace-close'));
      expect(router.back).not.toHaveBeenCalled();
      ask.mock.calls[0][2]?.find((option) => option.style === 'destructive')?.onPress?.();

      expect(router.back).toHaveBeenCalled();
    });

    it('does not leave while creating', async () => {
      const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      ask.mockClear();
      create.mockReturnValueOnce(new Promise(() => undefined));
      const screen = await renderForm();
      await named(screen);
      await submit(screen);

      await fireEvent.press(screen.getByTestId('workspace-close'));

      expect(ask).not.toHaveBeenCalled();
      expect(router.back).not.toHaveBeenCalled();
      expect(screen.getByText('Đang tạo...')).toBeTruthy();
    });

    it('guards the Android back button the same way', async () => {
      const platform = jest.replaceProperty(Platform, 'OS', 'android');
      const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() } as never);
      const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      const screen = await renderForm();
      await named(screen);
      ask.mockClear();

      expect(listen.mock.calls[listen.mock.calls.length - 1][1]({} as never)).toBe(true);
      expect(ask).toHaveBeenCalled();
      platform.restore();
    });

    it('falls back to the list when there is nothing to go back to', async () => {
      jest.mocked(router.canGoBack).mockReturnValue(false);
      const screen = await renderForm();

      await fireEvent.press(screen.getByTestId('workspace-close'));

      expect(router.replace).toHaveBeenCalledWith('/(tabs)');
    });
  });
});
