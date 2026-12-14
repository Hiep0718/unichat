/**
 * The sounds of a call that nobody has answered yet.
 *
 * Synthesised rather than played from a file: nothing to download before the
 * first ring, and no recording whose licence has to be kept track of. The
 * whole pattern, silence included, is one looping buffer, so the browser's
 * audio clock keeps the rhythm; timers slow down in a background tab, which is
 * exactly where a ring matters most.
 */

/** Whether we are being rung, or waiting for somebody to pick up. */
export type RingKind = 'incoming' | 'outgoing';

interface Note {
  readonly at: number;
  readonly seconds: number;
  readonly hertz: number;
}

interface RingPattern {
  /** Length of one round, the silence before the next included. */
  readonly seconds: number;
  readonly volume: number;
  readonly notes: readonly Note[];
  /** A bell dies away; the ringback tone on a telephone line is level. */
  readonly bell: boolean;
}

const chime = (start: number): Note[] => [659.25, 830.61, 987.77, 830.61].map(
  (hertz, index) => ({ at: start + index * 0.17, seconds: 0.6, hertz }));

const PATTERNS: Readonly<Record<RingKind, RingPattern>> = {
  incoming: { seconds: 3, volume: 0.32, notes: [...chime(0), ...chime(0.85)], bell: true },
  // 425 Hz, one second on and four off: what a Vietnamese line plays.
  outgoing: { seconds: 5, volume: 0.1, notes: [{ at: 0, seconds: 1, hertz: 425 }], bell: false },
};

/** Longer than the server lets a call ring, so this only ends a ring nobody stopped. */
const MAX_RING_MS = 60_000;

/** Ramp at both ends of a note; a tone that starts or stops dead clicks. */
const EDGE_SECONDS = 0.012;

function loudness(note: Note, elapsed: number, bell: boolean): number {
  const edge = Math.min(1, elapsed / EDGE_SECONDS, (note.seconds - elapsed) / EDGE_SECONDS);
  return edge * (bell ? Math.exp(-elapsed * 6) : 1);
}

/** One round of the ring, as samples between -1 and 1. */
export function ringSamples(kind: RingKind, sampleRate: number): Float32Array<ArrayBuffer> {
  const { seconds, volume, notes, bell } = PATTERNS[kind];
  const samples = new Float32Array(Math.round(seconds * sampleRate));
  for (const note of notes) {
    const first = Math.round(note.at * sampleRate);
    const count = Math.round(note.seconds * sampleRate);
    for (let index = 0; index < count; index += 1) {
      const elapsed = index / sampleRate;
      const turn = 2 * Math.PI * note.hertz * elapsed;
      const tone = bell ? Math.sin(turn) + 0.3 * Math.sin(2 * turn) : Math.sin(turn);
      samples[first + index] = (samples[first + index] ?? 0) + tone * volume * loudness(note, elapsed, bell);
    }
  }
  return samples;
}

/**
 * Starts ringing and returns the function that stops it.
 *
 * Browsers keep a page silent until its reader has pressed something on it. A
 * call that arrives before that starts to sound at the first press or key.
 */
export function startRinging(kind: RingKind): () => void {
  if (typeof AudioContext === 'undefined') return () => undefined;
  const context = new AudioContext();
  const samples = ringSamples(kind, context.sampleRate);
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);
  buffer.copyToChannel(samples, 0);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(context.destination);
  source.start();

  const resume = () => { void context.resume().catch(() => undefined); };
  const stop = () => {
    window.clearTimeout(limit);
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
    if (context.state !== 'closed') void context.close().catch(() => undefined);
  };
  const limit = window.setTimeout(stop, MAX_RING_MS);
  window.addEventListener('pointerdown', resume);
  window.addEventListener('keydown', resume);
  resume();
  return stop;
}
