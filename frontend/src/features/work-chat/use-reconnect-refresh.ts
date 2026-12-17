/**
 * Catching up after the realtime connection comes back.
 *
 * Messages pushed while the socket was down are stored on the server but never
 * reach the page, so without this a thread went on missing them until the
 * reader switched conversations or reloaded.
 */
import { useEffect, useRef } from 'react';

/**
 * Calls `onReconnect` each time the connection returns after being lost.
 *
 * Not on the first connection: the page loads its data when it mounts, and
 * refreshing again the moment the socket first opens would only repeat that.
 *
 * @param connected   whether the realtime connection is up now
 * @param onReconnect what to reload; read at the moment of reconnecting, so it
 *                    may change between renders without re-subscribing
 */
export function useReconnectRefresh(connected: boolean, onReconnect: () => void): void {
  const wasLost = useRef(false);
  const everConnected = useRef(connected);
  const latest = useRef(onReconnect);

  useEffect(() => {
    latest.current = onReconnect;
  }, [onReconnect]);

  useEffect(() => {
    if (!connected) {
      wasLost.current = everConnected.current;
      return;
    }
    everConnected.current = true;
    if (wasLost.current) {
      wasLost.current = false;
      latest.current();
    }
  }, [connected]);
}
