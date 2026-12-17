import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useThreadScroll } from './use-thread-scroll';

import type { DirectMessage } from './work-chat-api';

const VIEW = 400;
const ROW = 100;

let resized: () => void;
let picture: number;

beforeEach(() => {
  picture = 0;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resized = callback; }
    observe(): void { /* the test calls back itself */ }
    disconnect(): void { /* nothing was observed */ }
  });
});

// Vitest `globals` is disabled project-wide, so RTL auto-cleanup is not installed.
afterEach(cleanup);
afterEach(() => vi.unstubAllGlobals());

/** Messages `to` down to `from`, newest first as the server returns them. */
function messages(from: number, to: number, mine = false): DirectMessage[] {
  return Array.from({ length: to - from + 1 }, (_, index) => ({
    id: `m${to - index}`, mine: mine && index === 0,
  }) as DirectMessage);
}

function Thread({ id = 'c1', list }: { readonly id?: string; readonly list: readonly DirectMessage[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const onScroll = useThreadScroll(scroller, content, id, list);
  return (
    <div
      data-testid="scroller"
      ref={(element) => {
        scroller.current = element;
        if (!element) return;
        Object.defineProperty(element, 'clientHeight', { value: VIEW, configurable: true });
        Object.defineProperty(element, 'scrollHeight', {
          get: () => element.querySelectorAll('p').length * ROW + picture, configurable: true,
        });
      }}
      onScroll={onScroll}
    >
      <div ref={content}>{list.map((message) => <p key={message.id}>{message.id}</p>)}</div>
    </div>
  );
}

const scroller = (): HTMLElement => screen.getByTestId('scroller');

function scrollTo(top: number): void {
  scroller().scrollTop = top;
  fireEvent.scroll(scroller());
}

describe('useThreadScroll', () => {
  it('should open a conversation on its newest message', () => {
    const { rerender } = render(<Thread list={[]} />);

    rerender(<Thread list={messages(1, 20)} />);

    expect(scroller().scrollTop).toBe(2000);
  });

  it('should stay on the newest message when a picture or call arrives later', () => {
    render(<Thread list={messages(1, 20)} />);

    picture = 300;
    // The event of the hook's own move, reported after the picture has grown.
    fireEvent.scroll(scroller());
    resized();

    expect(scroller().scrollTop).toBe(2300);
  });

  it('should leave a reader who scrolled up where they are when a message arrives', () => {
    const { rerender } = render(<Thread list={messages(1, 20)} />);
    scrollTo(500);

    rerender(<Thread list={messages(1, 21)} />);

    expect(scroller().scrollTop).toBe(500);
  });

  it('should show a message the reader sends while scrolled up', () => {
    const { rerender } = render(<Thread list={messages(1, 20)} />);
    scrollTo(500);

    rerender(<Thread list={messages(1, 21, true)} />);

    expect(scroller().scrollTop).toBe(2100);
  });

  it('should hold the same message in view when older ones load above it', () => {
    const { rerender } = render(<Thread list={messages(21, 40)} />);
    scrollTo(0);

    rerender(<Thread list={messages(1, 40)} />);

    expect(scroller().scrollTop).toBe(2000);
  });

  it('should open the next conversation on its newest message too', () => {
    const { rerender } = render(<Thread list={messages(1, 20)} />);
    scrollTo(500);

    rerender(<Thread id="c2" list={messages(1, 30)} />);

    expect(scroller().scrollTop).toBe(3000);
  });
});
