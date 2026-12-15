import { afterEach, describe, expect, it, vi } from 'vitest';

import { ringSamples, startRinging } from './ringtone';

const RATE = 8000;
const loudest = (samples: Float32Array) => samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);

/** Enough of the Web Audio API to see what is played; jsdom has none of it. */
class FakeAudioContext {
  static last: FakeAudioContext;
  readonly sampleRate = RATE;
  readonly destination = {};
  state = 'suspended';
  readonly source = { buffer: null, loop: false, connect: vi.fn(), start: vi.fn() };
  readonly resume = vi.fn(() => Promise.resolve());
  readonly close = vi.fn(() => { this.state = 'closed'; return Promise.resolve(); });
  constructor() { FakeAudioContext.last = this; }
  createBuffer = () => ({ copyToChannel: vi.fn() });
  createBufferSource = () => this.source;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('ringSamples', () => {
  it.each(['incoming', 'outgoing'] as const)('should be audible, undistorted and silent at the seam: %s', (kind) => {
    const samples = ringSamples(kind, RATE);

    expect(loudest(samples)).toBeGreaterThan(0.05);
    expect(loudest(samples)).toBeLessThan(1);
    // The buffer loops, so a sound cut off at its end would click every round.
    expect(samples[0]).toBe(0);
    expect(loudest(samples.slice(-RATE))).toBe(0);
  });

  it('should play the ringback of a Vietnamese line: one second on, four off', () => {
    const samples = ringSamples('outgoing', RATE);

    expect(samples).toHaveLength(5 * RATE);
    expect(loudest(samples.slice(0, RATE))).toBeGreaterThan(0.05);
    expect(loudest(samples.slice(RATE))).toBe(0);
  });
});

describe('startRinging', () => {
  it('should loop until stopped, and release the audio then', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);

    const stop = startRinging('incoming');

    const { source, close } = FakeAudioContext.last;
    expect(source.loop).toBe(true);
    expect(source.start).toHaveBeenCalledOnce();
    stop();
    stop();
    expect(close).toHaveBeenCalledOnce();
  });

  it('should sound at the first press when the browser held the page silent', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const stop = startRinging('incoming');
    const { resume } = FakeAudioContext.last;
    resume.mockClear();

    window.dispatchEvent(new Event('pointerdown'));
    expect(resume).toHaveBeenCalledOnce();

    stop();
    window.dispatchEvent(new Event('pointerdown'));
    expect(resume).toHaveBeenCalledOnce();
  });

  it('should stop by itself when nobody ends the ring', () => {
    vi.useFakeTimers();
    vi.stubGlobal('AudioContext', FakeAudioContext);
    startRinging('incoming');

    vi.advanceTimersByTime(60_000);

    expect(FakeAudioContext.last.close).toHaveBeenCalledOnce();
  });

  it('should stay silent where the browser has no audio', () => {
    expect(() => startRinging('incoming')()).not.toThrow();
  });
});
