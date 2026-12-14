/**
 * Where the column of posts behind an open post lies.
 *
 * The columns beside it are not equally wide, so the middle of the screen is
 * not the middle of the posts: a post centred on the screen sits a little off
 * from the card it opened from. Placed over the column it seems to rise out
 * of its card.
 */
import { useLayoutEffect, useState } from 'react';

/** Marks the element whose width and place an open post takes. */
export const POST_COLUMN = { 'data-post-column': '' } as const;

/** A column narrower than this is too tight to read a post in. */
const MIN_WIDTH = 600;

export interface PostPlace {
  readonly left: number;
  readonly width: number;
}

const findColumn = (): Element | null => document.querySelector('[data-post-column]');

function placeOver(column: Element): PostPlace | null {
  const { left, width } = column.getBoundingClientRect();
  return width < MIN_WIDTH ? null : { left, width };
}

/** Calls back once the page behind has drawn a column, if it ever does. */
function whenColumnAppears(found: (column: Element) => void): () => void {
  const page = document.querySelector('.page-layer');
  if (!page) return () => undefined;
  const observer = new MutationObserver(() => {
    const column = findColumn();
    if (!column) return;
    observer.disconnect();
    found(column);
  });
  observer.observe(page, { childList: true, subtree: true });
  return () => observer.disconnect();
}

/** Calls back whenever the column may have moved: it, its page or the window changed size. */
function followColumn(column: Element, moved: () => void): () => void {
  window.addEventListener('resize', moved);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(moved);
  observer?.observe(column);
  const page = column.closest('main');
  if (page) observer?.observe(page);
  return () => {
    window.removeEventListener('resize', moved);
    observer?.disconnect();
  };
}

/** The place over the column of posts, or null to stay in the middle of the screen. */
export function usePostColumn(): PostPlace | null {
  const [place, setPlace] = useState<PostPlace | null>(null);

  useLayoutEffect(() => {
    let stop: () => void = () => undefined;
    const follow = (column: Element) => {
      const measure = () => {
        const next = placeOver(column);
        setPlace((now) => (now?.left === next?.left && now?.width === next?.width ? now : next));
      };
      measure();
      stop = followColumn(column, measure);
    };
    const column = findColumn();
    if (column) follow(column);
    else stop = whenColumnAppears(follow);
    return () => stop();
  }, []);

  return place;
}
