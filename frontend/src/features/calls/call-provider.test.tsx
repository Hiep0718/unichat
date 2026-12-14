// The peer connection and the API are stubbed: jsdom has neither WebRTC nor a
// server. What is tested is what the provider does when frames, requests and
// button presses arrive in an order it did not choose.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../lib/api-client';
import * as callApi from './call-api';
import { CallProvider, useCall } from './call-provider';
import { CallOverlay } from './components/call-overlay';
import { CONNECT_TIMEOUT_MS, ENDED_NOTICE_MS } from './use-call-timers';

import type { CallDto } from './call-api';
import type { CallEvent } from './call-machine';
import type { SignalKind } from './call-signalling';
import type { PeerCallbacks } from './peer-connection';

const realtime = vi.hoisted(() => ({
  handlers: new Map<string, (body: string) => void>(),
  connection: {
    subscribe: (destination: string, handler: (body: string) => void) => {
      realtime.handlers.set(destination, handler);
      return () => realtime.handlers.delete(destination);
    },
    publish: () => true,
  },
}));

const peers = vi.hoisted(() => ({
  built: [] as {
    callbacks: PeerCallbacks;
    offer: ReturnType<typeof vi.fn>;
    answer: ReturnType<typeof vi.fn>;
    acceptAnswer: ReturnType<typeof vi.fn>;
    addCandidate: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  }[],
  /** What opening the microphone does, for the tests where it goes wrong. */
  offer: () => Promise.resolve(),
}));

vi.mock('../realtime/realtime-provider', () => ({ useRealtime: () => realtime.connection }));
vi.mock('./call-api');
const ring = vi.hoisted(() => ({ sounding: [] as string[] }));
vi.mock('./ringtone', () => ({
  startRinging: (kind: string) => {
    ring.sounding.push(kind);
    return () => { ring.sounding.splice(ring.sounding.indexOf(kind), 1); };
  },
}));
vi.mock('./peer-connection', () => ({
  CallPeer: function FakePeer(_configuration: unknown, _send: unknown, callbacks: PeerCallbacks) {
    const peer = {
      callbacks,
      offer: vi.fn(() => peers.offer()),
      answer: vi.fn(() => Promise.resolve()),
      acceptAnswer: vi.fn(() => Promise.resolve()),
      addCandidate: vi.fn(() => Promise.resolve()),
      setMuted: vi.fn(),
      close: vi.fn(),
    };
    peers.built.push(peer);
    return peer;
  },
}));

const CALL: CallDto = {
  id: 'call-1',
  conversationId: 'conv-1',
  callerId: 'me',
  calleeId: 'peer-1',
  media: 'AUDIO',
  status: 'RINGING',
  startedAt: '2026-12-14T06:55:34Z',
  answeredAt: null,
  endedAt: null,
  endReason: null,
};

const RINGING_IN: CallEvent = {
  callId: 'call-1',
  conversationId: 'conv-1',
  peerId: 'peer-1',
  peerName: 'Trần Bình',
  incoming: true,
  media: 'AUDIO',
  status: 'RINGING',
  endReason: null,
};

function PlaceCall() {
  const call = useCall();
  return (
    <>
      <button type="button" onClick={() => void call?.placeCall('conv-1', 'Trần Bình')}>Gọi</button>
      <output aria-label="recorded">{call?.recordedCalls}</output>
    </>
  );
}

async function serverSays(event: Partial<CallEvent>) {
  await act(async () => realtime.handlers.get('/user/queue/calls')?.(
    JSON.stringify({ ...RINGING_IN, ...event }),
  ));
}

async function signalArrives(kind: SignalKind, payload: string, callId = 'call-1') {
  await act(async () => realtime.handlers.get('/user/queue/calls/signal')?.(
    JSON.stringify({ callId, kind, payload }),
  ));
}

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

/** A promise settled by hand, for a request still on its way. */
function pending<T>() {
  const handle = { resolve: (_value: T) => {} };
  const promise = new Promise<T>((resolve) => { handle.resolve = resolve; });
  return { promise, resolve: (value: T) => handle.resolve(value) };
}

beforeEach(() => {
  realtime.handlers.clear();
  peers.built.length = 0;
  peers.offer = () => Promise.resolve();
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator) as object, {
    mediaDevices: { getUserMedia: vi.fn() },
  }));
  vi.mocked(callApi.startCall).mockResolvedValue(CALL);
  vi.mocked(callApi.acceptCall).mockResolvedValue({ ...CALL, status: 'ACTIVE' });
  vi.mocked(callApi.declineCall).mockResolvedValue({ ...CALL, status: 'DECLINED' });
  vi.mocked(callApi.endCall).mockResolvedValue({ ...CALL, status: 'ENDED' });
  vi.mocked(callApi.reportCallFailed).mockResolvedValue({ ...CALL, status: 'FAILED' });
  vi.mocked(callApi.getIceServers).mockResolvedValue({ iceServers: [], ttlSeconds: 600 });
  vi.mocked(callApi.toRtcIceServers).mockReturnValue([]);

  render(<CallProvider><PlaceCall /><CallOverlay /></CallProvider>);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('answering', () => {
  it('should answer an offer that arrives after the call was picked up', async () => {
    await serverSays({});
    await press('Nghe');

    await signalArrives('OFFER', 'late-offer');

    expect(peers.built[0]?.answer).toHaveBeenCalledExactlyOnceWith('late-offer');
  });

  it('should answer an offer that was already waiting, then its candidates', async () => {
    await serverSays({});
    await signalArrives('OFFER', 'early-offer');
    await signalArrives('ICE', 'early-candidate');

    await press('Nghe');

    expect(peers.built[0]?.answer).toHaveBeenCalledExactlyOnceWith('early-offer');
    expect(peers.built[0]?.addCandidate).toHaveBeenCalledExactlyOnceWith('early-candidate');
  });

  it('should ignore frames left over from an earlier call', async () => {
    await signalArrives('OFFER', 'stale-offer', 'call-0');
    await serverSays({});

    await press('Nghe');
    await signalArrives('ICE', 'stale-candidate', 'call-0');

    expect(peers.built[0]?.answer).not.toHaveBeenCalled();
    expect(peers.built[0]?.addCandidate).not.toHaveBeenCalled();
  });

  it('should keep the call when one candidate is unusable', async () => {
    await serverSays({});
    await press('Nghe');
    peers.built[0]?.addCandidate.mockRejectedValueOnce(new Error('bad candidate'));

    await signalArrives('ICE', 'bad');

    expect(screen.getByText('Đang kết nối…')).toBeInTheDocument();
    expect(callApi.reportCallFailed).not.toHaveBeenCalled();
  });
});

describe('placing a call', () => {
  it('should notice the pickup even when the server said so too early', async () => {
    const placed = pending<CallDto>();
    vi.mocked(callApi.startCall).mockReturnValue(placed.promise);
    await press('Gọi');
    await serverSays({ incoming: false, status: 'ACTIVE' });
    await act(async () => placed.resolve(CALL));
    expect(screen.getByText('Đang gọi…')).toBeInTheDocument();

    await signalArrives('ANSWER', 'their-answer');
    act(() => peers.built[0]?.callbacks.onConnected());

    expect(peers.built[0]?.acceptAnswer).toHaveBeenCalledWith('their-answer');
    expect(screen.getByRole('button', { name: 'Tắt micro' })).toBeInTheDocument();
  });
});

describe('ending a call', () => {
  it('should close the call at once when hanging up, without waiting for the server', async () => {
    vi.mocked(callApi.endCall).mockReturnValue(pending<CallDto>().promise);
    await serverSays({});
    await press('Nghe');

    await press('Kết thúc');

    expect(screen.getByText('Cuộc gọi đã kết thúc')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kết thúc' })).not.toBeInTheDocument();
    expect(peers.built[0]?.close).toHaveBeenCalled();
    expect(callApi.endCall).toHaveBeenCalledWith('call-1');
  });

  it('should close the call at once when declining', async () => {
    await serverSays({});

    await press('Từ chối');

    expect(screen.getByText('Cuộc gọi bị từ chối')).toBeInTheDocument();
    expect(callApi.declineCall).toHaveBeenCalledWith('call-1');
  });

  it('should announce the ended call only once the server has recorded it', async () => {
    const ended = pending<CallDto>();
    vi.mocked(callApi.endCall).mockReturnValue(ended.promise);
    await serverSays({});
    await press('Nghe');
    await press('Kết thúc');
    const recorded = screen.getByLabelText('recorded');
    expect(recorded).toHaveTextContent('0');

    await act(async () => ended.resolve({ ...CALL, status: 'ENDED' }));

    expect(recorded).toHaveTextContent('1');
  });

  it('should announce a call the other side ended', async () => {
    await serverSays({});

    await serverSays({ status: 'MISSED', endReason: 'HUNG_UP' });

    expect(screen.getByLabelText('recorded')).toHaveTextContent('1');
  });

  it('should say nothing more when the server had already ended the call', async () => {
    vi.mocked(callApi.endCall).mockRejectedValue(new ApiError(409, 'Cuộc gọi đã kết thúc'));
    await serverSays({});
    await press('Nghe');

    await press('Kết thúc');

    expect(screen.getByText('Cuộc gọi đã kết thúc')).toBeInTheDocument();
    expect(screen.queryByText(/Chưa báo được/)).not.toBeInTheDocument();
  });

  it('should warn when the other side may not have been told', async () => {
    vi.mocked(callApi.endCall).mockRejectedValue(new TypeError('Failed to fetch'));
    await serverSays({});
    await press('Nghe');

    await press('Kết thúc');

    expect(screen.getByText(/Chưa báo được cho người kia/)).toBeInTheDocument();
  });

  it('should not open a microphone for a call hung up while it was being set up', async () => {
    const servers = pending<callApi.IceServersDto>();
    vi.mocked(callApi.getIceServers).mockReturnValue(servers.promise);
    await press('Gọi');

    await press('Kết thúc');
    await act(async () => servers.resolve({ iceServers: [], ttlSeconds: 600 }));

    expect(peers.built).toHaveLength(0);
  });

  it('should show somebody ringing back while the last call is still closing', async () => {
    await serverSays({});
    await press('Từ chối');

    await serverSays({ callId: 'call-2' });

    expect(screen.getByRole('button', { name: 'Nghe' })).toBeInTheDocument();
  });
});

describe('ringing', () => {
  it('should ring when called and stop once answered', async () => {
    await serverSays({});
    expect(ring.sounding).toEqual(['incoming']);

    await press('Nghe');

    expect(ring.sounding).toEqual([]);
  });

  it('should stop when the caller gives up', async () => {
    await serverSays({});

    await serverSays({ status: 'MISSED', endReason: 'HUNG_UP' });

    expect(ring.sounding).toEqual([]);
  });

  it('should play the ringback tone until the other person picks up', async () => {
    await press('Gọi');
    expect(ring.sounding).toEqual(['outgoing']);

    await serverSays({ incoming: false, status: 'ACTIVE' });

    expect(ring.sounding).toEqual([]);
  });

  it('should go quiet and step aside when answered in another tab', async () => {
    await serverSays({});

    await serverSays({ status: 'ACTIVE' });

    expect(ring.sounding).toEqual([]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(callApi.acceptCall).not.toHaveBeenCalled();
  });

  it('should keep the call in the tab that answered it when the news comes back', async () => {
    // The frame can overtake the reply to the request that caused it.
    vi.mocked(callApi.acceptCall).mockReturnValue(pending<CallDto>().promise);
    await serverSays({});
    await press('Nghe');

    await serverSays({ status: 'ACTIVE' });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('should record a declined call once, though the server repeats it to this tab', async () => {
    await serverSays({});
    await press('Từ chối');

    await serverSays({ status: 'DECLINED', endReason: 'DECLINED' });

    expect(screen.getByLabelText('recorded')).toHaveTextContent('1');
  });
});

describe('a call that cannot connect', () => {
  it('should give up and report it when nothing connects in time', async () => {
    await serverSays({});
    vi.useFakeTimers();
    // userEvent waits on real timers, so the press is a plain click here.
    await act(async () => screen.getByRole('button', { name: 'Nghe' }).click());

    await act(() => vi.advanceTimersByTimeAsync(CONNECT_TIMEOUT_MS));

    expect(screen.getByText('Không kết nối được')).toBeInTheDocument();
    expect(callApi.reportCallFailed).toHaveBeenCalledExactlyOnceWith('call-1');

    await act(() => vi.advanceTimersByTimeAsync(ENDED_NOTICE_MS));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should not give up on a call that did connect', async () => {
    await serverSays({});
    vi.useFakeTimers();
    await act(async () => screen.getByRole('button', { name: 'Nghe' }).click());
    act(() => peers.built[0]?.callbacks.onConnected());

    await act(() => vi.advanceTimersByTimeAsync(CONNECT_TIMEOUT_MS * 2));

    expect(screen.getByRole('button', { name: 'Kết thúc' })).toBeInTheDocument();
    expect(callApi.reportCallFailed).not.toHaveBeenCalled();
  });

  it('should close on this side too when the connection fails', async () => {
    await serverSays({});
    await press('Nghe');

    await act(async () => peers.built[0]?.callbacks.onFailed());

    expect(screen.getByText('Không kết nối được')).toBeInTheDocument();
    expect(callApi.reportCallFailed).toHaveBeenCalledWith('call-1');
  });

  it('should end the call and say why when the microphone is refused', async () => {
    peers.offer = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));

    await press('Gọi');

    expect(screen.getByText('Bạn chưa cho phép trang này dùng micro.')).toBeInTheDocument();
    expect(callApi.reportCallFailed).toHaveBeenCalledWith('call-1');
  });
});
