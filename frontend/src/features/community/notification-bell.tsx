import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '../../components/icon';
import { NotificationBadge } from './components/notification-badge';
import { NotificationPanel } from './components/notification-panel';
import { useAnchoredPanel, useDismissPanel } from './use-anchored-panel';
import { useUnreadCount } from './use-notifications';
import './notification-bell.css';

export interface NotificationBellProps {
  /** Callback notified whenever the notification panel opens or closes. */
  readonly onOpenChange?: (open: boolean) => void;
}

/** The sidebar's bell: an unread badge, a label and a panel beside it. */
export function NotificationBell({ onOpenChange }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const unreadCount = useUnreadCount();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const position = useAnchoredPanel(buttonRef, open);

  const changeOpen = useCallback((next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  }, [onOpenChange]);
  const close = useCallback(() => changeOpen(false), [changeOpen]);
  useDismissPanel(buttonRef, panelRef, open, close);

  return (
    <div className="notification-bell">
      <button
        ref={buttonRef}
        type="button"
        className={`side-nav__item side-nav__btn ${open ? 'side-nav__item--active' : ''}`}
        onClick={() => changeOpen(!open)}
        title="Thông báo"
        aria-label={`Thông báo${unreadCount > 0 ? ` (${unreadCount} chưa đọc)` : ''}`}
        aria-expanded={open}
      >
        <span className="side-nav__icon-wrap">
          <Icon name="notifications" size={20} rounded />
          <NotificationBadge count={unreadCount} />
        </span>
        <span className="side-nav__label">Thông báo</span>
      </button>
      {open && createPortal(
        <div
          ref={panelRef}
          className="notification-dropdown"
          style={position}
          role="region"
          aria-label="Danh sách thông báo"
        >
          <NotificationPanel onClose={close} />
        </div>,
        document.body,
      )}
    </div>
  );
}
