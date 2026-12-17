/**
 * The two ways a call moves on when nobody does anything.
 */
import { useEffect } from 'react';

import type { CallState } from './call-machine';

/** How long the reason for an ended call stays on screen. */
export const ENDED_NOTICE_MS = 4000;

/**
 * How long a call may sit on "Đang kết nối…" before it is given up.
 *
 * Long enough to read a microphone prompt and press allow. Without a limit, a
 * signalling frame lost on the way leaves both people waiting for good.
 */
export const CONNECT_TIMEOUT_MS = 30_000;

/**
 * Clears a finished call from the screen, and gives up on one that never
 * connects.
 *
 * Both callbacks must be stable: a new function on every render would restart
 * the clock every time.
 *
 * @param state       the call on screen
 * @param onCleared   the closing notice has been up long enough
 * @param onTimedOut  this call never connected
 */
export function useCallTimers(
  state: CallState,
  onCleared: () => void,
  onTimedOut: (callId: string) => void,
): void {
  const { phase, callId } = state;

  // The panel says why the call ended, then goes away on its own. Waiting for
  // a dismissal would leave "Người này đang bận" on screen until noticed.
  useEffect(() => {
    if (phase !== 'ended') return undefined;
    const timer = window.setTimeout(onCleared, ENDED_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [phase, callId, onCleared]);

  useEffect(() => {
    if (phase !== 'connecting' || !callId) return undefined;
    const timer = window.setTimeout(() => onTimedOut(callId), CONNECT_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [phase, callId, onTimedOut]);
}
