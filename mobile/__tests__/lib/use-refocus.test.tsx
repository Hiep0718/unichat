import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { useFocusEffect } from 'expo-router';

import { useRefocus } from '../../src/lib/use-refocus';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));

function Probe({ onRefocus }: { readonly onRefocus: () => void }) {
  useRefocus(onRefocus);
  return <Text>x</Text>;
}

function focus() {
  const calls = jest.mocked(useFocusEffect).mock.calls;
  calls[calls.length - 1][0]();
}

describe('useRefocus', () => {
  it('skips the first showing, then calls the latest callback each time the screen returns', async () => {
    const first = jest.fn();
    const second = jest.fn();
    const screen = await render(<Probe onRefocus={first} />);

    focus();
    expect(first).not.toHaveBeenCalled();
    focus();
    expect(first).toHaveBeenCalledTimes(1);

    await screen.rerender(<Probe onRefocus={second} />);
    focus();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
