/**
 * Behaviour of a floating panel that belongs to a button in the sidebar.
 */
import { useEffect, useLayoutEffect, useState } from 'react';

import type { CSSProperties, RefObject } from 'react';

/** Width of the open sidebar, `--sidebar-width`: on a desktop the panel stands clear of it. */
const SIDEBAR_WIDTH = 260;
const DESKTOP_MIN_WIDTH = 768;
const GAP = 12;
const MARGIN = 16;

function positionBeside(anchor: HTMLElement): CSSProperties {
  const rect = anchor.getBoundingClientRect();
  const minLeft = window.innerWidth >= DESKTOP_MIN_WIDTH ? SIDEBAR_WIDTH + GAP : MARGIN;
  return {
    position: 'fixed',
    left: `${Math.max(rect.right + GAP, minLeft)}px`,
    bottom: `${Math.max(MARGIN, window.innerHeight - rect.bottom)}px`,
    zIndex: 1000,
  };
}

/** Keeps a floating panel beside its button while it is open. */
export function useAnchoredPanel(anchor: RefObject<HTMLElement | null>, open: boolean): CSSProperties {
  const [position, setPosition] = useState<CSSProperties>({});

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      if (anchor.current) setPosition(positionBeside(anchor.current));
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [anchor, open]);

  return position;
}

/** Closes a floating panel on Escape, or on a press outside it and its button. */
export function useDismissPanel(
  anchor: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
): void {
  useEffect(() => {
    if (!open) return;
    const onPress = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !anchor.current?.contains(target)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onPress);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPress);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [anchor, panel, open, onClose]);
}
