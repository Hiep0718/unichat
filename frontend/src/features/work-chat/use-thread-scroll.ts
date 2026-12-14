/**
 * Where an open conversation is scrolled to.
 *
 * A conversation opens on its newest message and stays there while messages,
 * calls and pictures keep arriving, until the reader scrolls up.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import { isNearBottom } from '../chat/use-chat-auto-scroll';

import type { RefObject } from 'react';
import type { DirectMessage } from './work-chat-api';

/**
 * Keeps the newest message in view, or the reader's place once they left it.
 *
 * @param scrollerRef    the scrolling box
 * @param contentRef     the box inside it that grows with the messages
 * @param conversationId the open conversation; another one starts at its end
 * @param messages       loaded messages, newest first
 * @returns the scroll handler of the scrolling box
 */
export function useThreadScroll(
  scrollerRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  conversationId: string,
  messages: readonly DirectMessage[],
): () => void {
  const pinned = useRef(true);
  // Measured from the end, which older messages added above do not change.
  const fromEnd = useRef(0);
  const lastTop = useRef(0);
  const newest = messages[0];
  const oldestId = messages.at(-1)?.id;

  const settle = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (pinned.current) scroller.scrollTop = scroller.scrollHeight;
    fromEnd.current = scroller.scrollHeight - scroller.scrollTop;
    lastTop.current = scroller.scrollTop;
  }, [scrollerRef]);

  useLayoutEffect(() => {
    pinned.current = true;
  }, [conversationId]);

  // Someone who sends a message wants to see it, wherever they were reading.
  useLayoutEffect(() => {
    if (newest?.mine) pinned.current = true;
  }, [newest?.id, newest?.mine]);

  // Older messages go in above: hold the place instead of the distance from the top.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller && !pinned.current) scroller.scrollTop = scroller.scrollHeight - fromEnd.current;
  }, [scrollerRef, oldestId]);

  useLayoutEffect(settle, [settle, conversationId, messages]);

  // Calls and pictures arrive after the messages, and the box itself shrinks
  // when files are attached below it.
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(settle);
    [scrollerRef.current, contentRef.current].forEach((box) => box && observer.observe(box));
    return () => observer.disconnect();
  }, [scrollerRef, contentRef, settle]);

  return useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    // Only moving up lets go of the end. A picture that loads also leaves the end
    // further away, and the scroll event of our own last move can report that.
    if (isNearBottom(scroller)) pinned.current = true;
    else if (scroller.scrollTop < lastTop.current) pinned.current = false;
    fromEnd.current = scroller.scrollHeight - scroller.scrollTop;
    lastTop.current = scroller.scrollTop;
  }, [scrollerRef]);
}
