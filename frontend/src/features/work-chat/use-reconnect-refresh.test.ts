import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useReconnectRefresh } from './use-reconnect-refresh';

// Vitest `globals` is disabled project-wide, so RTL auto-cleanup is not installed.
afterEach(cleanup);

function render(initiallyConnected: boolean) {
  const onReconnect = vi.fn();
  const hook = renderHook(
    ({ connected }: { connected: boolean }) => useReconnectRefresh(connected, onReconnect),
    { initialProps: { connected: initiallyConnected } },
  );
  return { onReconnect, setConnected: (connected: boolean) => hook.rerender({ connected }) };
}

describe('useReconnectRefresh', () => {
  it('should reload when the connection comes back after being lost', () => {
    // Arrange
    const { onReconnect, setConnected } = render(true);

    // Act
    setConnected(false);
    setConnected(true);

    // Assert
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  it('should not reload on the first connection, which the page load already covers', () => {
    // Arrange
    const { onReconnect, setConnected } = render(false);

    // Act
    setConnected(true);

    // Assert
    expect(onReconnect).not.toHaveBeenCalled();
  });

  it('should reload once per reconnection', () => {
    // Arrange
    const { onReconnect, setConnected } = render(false);
    setConnected(true);

    // Act
    setConnected(false);
    setConnected(true);
    setConnected(false);
    setConnected(true);

    // Assert
    expect(onReconnect).toHaveBeenCalledTimes(2);
  });

  it('should not reload while the connection simply stays up', () => {
    // Arrange
    const { onReconnect, setConnected } = render(true);

    // Act
    setConnected(true);

    // Assert
    expect(onReconnect).not.toHaveBeenCalled();
  });
});
