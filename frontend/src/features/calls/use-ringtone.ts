import { useEffect } from 'react';

import { startRinging } from './ringtone';

import type { CallState } from './call-machine';

/** Rings while a call waits to be answered, on both sides, and stops with it. */
export function useRingtone({ phase, callId }: CallState): void {
  useEffect(() => {
    if (phase !== 'incoming' && phase !== 'outgoing') return undefined;
    return startRinging(phase);
  }, [phase, callId]);
}
