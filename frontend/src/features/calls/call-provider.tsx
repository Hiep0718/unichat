/* eslint-disable react-refresh/only-export-components */
/**
 * Holds the one call this browser can be on, wherever the user has navigated.
 *
 * Above the routes for the same reason the socket is: a call that only exists
 * while the chat screen is open is not a call. The provider owns the peer
 * connection, the signalling subscriptions and the element the other side's
 * audio plays through.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { useRealtime } from '../realtime/realtime-provider';
import { acceptCall, declineCall, endCall, getIceServers, reportCallFailed, startCall, toRtcIceServers } from './call-api';
import { isAlreadyOver, microphoneAvailable, NO_MICROPHONE, NOT_REPORTED, setupErrorText } from './call-failure';
import { callReducer, IDLE, isBusy } from './call-machine';
import { onCallEvents, onCallSignals, sendSignal } from './call-signalling';
import { CallPeer } from './peer-connection';
import { useCallTimers } from './use-call-timers';
import { useRingtone } from './use-ringtone';

import type { ReactNode } from 'react';
import type { CallEndReason } from './call-api';
import type { CallState } from './call-machine';
import type { RelayedSignal, SignalKind } from './call-signalling';

interface CallContextValue {
  readonly state: CallState;
  /** Why the last attempt could not start, for a message the user reads. */
  readonly error: string | null;
  /**
   * Goes up each time the server has recorded the end of a call, which is when
   * its history is worth reading again. The panel closes before that.
   */
  readonly recordedCalls: number;
  /** `peerName` labels the panel; incoming calls get it from the server. */
  readonly placeCall: (conversationId: string, peerName: string) => Promise<void>;
  readonly answer: () => Promise<void>;
  readonly decline: () => Promise<void>;
  readonly hangUp: () => Promise<void>;
  readonly toggleMute: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

export function CallProvider({ children }: { readonly children: ReactNode }) {
  const connection = useRealtime();
  const [state, dispatch] = useReducer(callReducer, IDLE);

  const peer = useRef<CallPeer | null>(null);
  /**
   * The call this browser is setting up or on, cleared the moment it ends.
   *
   * Setting a call up waits on the network and on a permission prompt, and the
   * call can end during either. Every step checks this before going on, or the
   * microphone would open for a call that is already over.
   */
  const activeCall = useRef<string | null>(null);
  /** Frames that arrived before there was a peer to give them to. */
  const buffered = useRef<RelayedSignal[]>([]);
  const audio = useRef<HTMLAudioElement | null>(null);
  // State, not a ref: a message held in a ref never reaches the screen,
  // because nothing re-renders when it changes.
  const [error, setError] = useState<string | null>(null);
  const [recordedCalls, setRecordedCalls] = useState(0);
  /** Read inside callbacks that must not re-subscribe when the call changes. */
  const current = useRef(state);
  useEffect(() => {
    current.current = state;
  }, [state]);

  const teardown = useCallback(() => {
    peer.current?.close();
    peer.current = null;
    activeCall.current = null;
    buffered.current = [];
    if (audio.current) audio.current.srcObject = null;
  }, []);

  /**
   * Ends the call on this screen first, then tells the server.
   *
   * The server informs the other side only, on the understanding that this one
   * already knows.
   */
  const finish = useCallback(
    async (callId: string, reason: CallEndReason, report: (id: string) => Promise<unknown>) => {
      teardown();
      dispatch({ type: 'finished', callId, reason });
      try {
        await report(callId);
      } catch (failure) {
        if (!isAlreadyOver(failure)) setError(NOT_REPORTED);
      }
      setRecordedCalls((count) => count + 1);
    },
    [teardown],
  );

  /** Gives up on a call that could not be set up, unless it is already over. */
  const failCall = useCallback((callId: string, cause?: unknown) => {
    if (activeCall.current !== callId) return;
    setError(setupErrorText(cause));
    // Only this browser knows the media never came up, so it has to say so.
    void finish(callId, 'CONNECTION_FAILED', reportCallFailed);
  }, [finish]);

  /** Returns null when the call ended while the servers were being fetched. */
  const buildPeer = useCallback(async (callId: string): Promise<CallPeer | null> => {
    const iceServers = toRtcIceServers(await getIceServers());
    if (activeCall.current !== callId) return null;
    const send = (kind: SignalKind, payload: string) => {
      if (connection) sendSignal(connection, callId, kind, payload);
    };

    return new CallPeer({ iceServers }, send, {
      onConnected: () => dispatch({ type: 'connected' }),
      onFailed: () => failCall(callId),
      onRemoteStream: (stream) => {
        if (audio.current) {
          audio.current.srcObject = stream;
          void audio.current.play().catch(() => undefined);
        }
      },
    });
  }, [connection, failCall]);

  const applySignal = useCallback(async (signal: RelayedSignal) => {
    const active = peer.current;
    if (!active) {
      // The callee has no peer until they answer: building one on the offer
      // would open the microphone while the phone is still ringing.
      buffered.current.push(signal);
      return;
    }
    // A frame still in flight from an earlier call.
    if (signal.callId !== activeCall.current) return;

    // The caller is still fetching servers and opening a microphone while the
    // phone rings, so whoever answers quickly has a peer before the offer.
    if (signal.kind === 'OFFER') await active.answer(signal.payload);
    if (signal.kind === 'ANSWER') {
      dispatch({ type: 'picked-up' });
      await active.acceptAnswer(signal.payload);
    }
    if (signal.kind === 'ICE') await active.addCandidate(signal.payload);
  }, []);

  const receive = useCallback(async (signal: RelayedSignal) => {
    try {
      await applySignal(signal);
    } catch (failure) {
      // One unusable candidate is one path fewer; without a description there
      // is no call.
      if (signal.kind !== 'ICE') failCall(signal.callId, failure);
    }
  }, [applySignal, failCall]);

  // Lifecycle frames. Subscribed once for the session, not per call.
  useEffect(() => {
    if (!connection) return;
    return onCallEvents(connection, (event) => {
      dispatch({ type: 'server', event });
      if (event.callId !== current.current.callId) return;
      // Told to every tab of the person who answered; the one that did has the
      // call in hand, and the others stop ringing.
      if (event.status === 'ACTIVE' && event.incoming && activeCall.current !== event.callId) {
        buffered.current = [];
        dispatch({ type: 'answered-elsewhere', callId: event.callId });
      }
      const terminal = event.status !== 'RINGING' && event.status !== 'ACTIVE';
      // A call this browser ended itself is already closed and recorded here.
      if (!terminal || !isBusy(current.current)) return;
      teardown();
      setRecordedCalls((count) => count + 1);
    });
  }, [connection, teardown]);

  useEffect(() => {
    if (!connection) return;
    return onCallSignals(connection, (signal) => {
      void receive(signal);
    });
  }, [connection, receive]);

  // A call outlives a route change but not the tab, so release the microphone
  // if this unmounts for any reason.
  useEffect(() => teardown, [teardown]);

  const clear = useCallback(() => {
    dispatch({ type: 'cleared' });
    setError(null);
  }, []);
  useCallTimers(state, clear, failCall);
  useRingtone(state);

  const placeCall = useCallback(async (conversationId: string, peerName: string) => {
    if (isBusy(current.current)) return;
    if (!microphoneAvailable()) {
      setError(NO_MICROPHONE);
      return;
    }
    setError(null);

    const call = await startCall(conversationId, 'AUDIO');
    dispatch({
      type: 'placed',
      event: {
        callId: call.id,
        conversationId: call.conversationId,
        peerId: call.calleeId,
        peerName,
        incoming: false,
        media: call.media,
        status: call.status,
        endReason: call.endReason,
      },
    });

    // Offline or busy comes back already finished; there is nothing to negotiate.
    if (call.status !== 'RINGING') {
      setRecordedCalls((count) => count + 1);
      return;
    }

    activeCall.current = call.id;
    try {
      const created = await buildPeer(call.id);
      if (!created) return;
      peer.current = created;
      await created.offer();
    } catch (failure) {
      failCall(call.id, failure);
    }
  }, [buildPeer, failCall]);

  const answer = useCallback(async () => {
    const { callId } = current.current;
    if (!callId || current.current.phase !== 'incoming') return;
    if (!microphoneAvailable()) {
      setError(NO_MICROPHONE);
      return;
    }
    setError(null);

    activeCall.current = callId;
    try {
      await acceptCall(callId);
      dispatch({ type: 'answered' });

      const created = await buildPeer(callId);
      if (!created) return;
      peer.current = created;

      // Whatever arrived while it was ringing. The offer may not be among it
      // yet, in which case it is answered when it comes.
      const early = buffered.current;
      buffered.current = [];
      for (const signal of early) await receive(signal);
    } catch (failure) {
      failCall(callId, failure);
    }
  }, [buildPeer, failCall, receive]);

  const decline = useCallback(async () => {
    const { callId } = current.current;
    if (callId) await finish(callId, 'DECLINED', declineCall);
  }, [finish]);

  const hangUp = useCallback(async () => {
    const { callId } = current.current;
    if (callId) await finish(callId, 'HUNG_UP', endCall);
  }, [finish]);

  const toggleMute = useCallback(() => {
    const muted = !current.current.muted;
    peer.current?.setMuted(muted);
    dispatch({ type: 'muted', muted });
  }, []);

  const value = useMemo<CallContextValue>(
    () => ({ state, error, recordedCalls, placeCall, answer, decline, hangUp, toggleMute }),
    [state, error, recordedCalls, placeCall, answer, decline, hangUp, toggleMute],
  );

  return (
    <CallContext.Provider value={value}>
      {children}
      {/* The other side's audio. Rendered always so the element exists before
          a stream arrives, and hidden because there is nothing to look at. */}
      <audio ref={audio} autoPlay hidden />
    </CallContext.Provider>
  );
}

/** The current call, or null outside the provider. */
export function useCall(): CallContextValue | null {
  return useContext(CallContext);
}
