/**
 * Notifications on a phone: a sheet above the bottom bar, opened from the menu.
 */
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '../../../components/icon';
import { NotificationPanel } from './notification-panel';

interface NotificationSheetProps {
  readonly onClose: () => void;
}

/** Renders the sheet over a backdrop; Escape or a tap outside closes it. */
export function NotificationSheet({ onClose }: NotificationSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sheetRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="notification-sheet-backdrop" onClick={onClose} role="presentation">
      <div
        ref={sheetRef}
        className="notification-dropdown notification-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Danh sách thông báo"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <NotificationPanel onClose={onClose} />
        <button type="button" className="notification-sheet__close" onClick={onClose} aria-label="Đóng thông báo">
          <Icon name="close" size={20} rounded />
        </button>
      </div>
    </div>,
    document.body,
  );
}
