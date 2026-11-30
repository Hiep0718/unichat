import React from 'react';
import { BackHandler, Platform, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { useFocusEffect } from 'expo-router';

import { useHardwareBack } from '../../src/lib/use-hardware-back';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));

function Probe({ onBack }: { readonly onBack: () => void }) {
  useHardwareBack(onBack);
  return <Text>x</Text>;
}

/** Màn hiện ra; trả hàm chạy khi bị màn khác che. */
function focus(): () => void {
  const calls = jest.mocked(useFocusEffect).mock.calls;
  return calls[calls.length - 1][0]() as unknown as () => void;
}

describe('useHardwareBack', () => {
  const remove = jest.fn();
  const listen = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove } as never);

  beforeEach(() => {
    jest.clearAllMocks();
    listen.mockReturnValue({ remove } as never);
  });

  it('runs the latest callback and keeps the screen', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    const first = jest.fn();
    const second = jest.fn();
    const screen = await render(<Probe onBack={first} />);
    focus();
    await screen.rerender(<Probe onBack={second} />);

    expect(listen.mock.calls[0][1]({} as never)).toBe(true);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    platform.restore();
  });

  it('lets go of the button while another screen is on top', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    await render(<Probe onBack={jest.fn()} />);

    const blur = focus();
    expect(remove).not.toHaveBeenCalled();
    blur();

    expect(remove).toHaveBeenCalledTimes(1);
    platform.restore();
  });

  it('does nothing where there is no such button', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'ios');
    await render(<Probe onBack={jest.fn()} />);

    focus();

    expect(listen).not.toHaveBeenCalled();
    platform.restore();
  });
});
