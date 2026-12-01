/**
 * Closing a panel that opens in place, under the control that opened it.
 */
import { useEffect } from 'react';

/**
 * While open, closes on Escape, on a press outside, and when focus moves on.
 *
 * @param open whether the panel is showing
 * @param rootRef the element holding both the control and its panel
 * @param close told whether focus should return to the control
 */
export function useDismiss(
  open: boolean,
  rootRef: React.RefObject<HTMLElement | null>,
  close: (refocus: boolean) => void,
): void {
  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (event: Event) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) close(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('focusin', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('focusin', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, rootRef, close]);
}
