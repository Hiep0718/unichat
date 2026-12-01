import '../notification-bell.css';

interface NotificationBadgeProps {
  readonly count: number;
}

/** The unread number on a bell. Its button's label says it to screen readers. */
export function NotificationBadge({ count }: NotificationBadgeProps) {
  if (count <= 0) return null;
  return (
    <span className="notification-bell__badge" aria-hidden="true">
      {count > 9 ? '9+' : count}
    </span>
  );
}
