/**
 * The list of notifications, the same in the desktop panel and the phone sheet.
 */
import { useMarkAllRead, useMarkRead, useNotificationList, useUnreadCount } from '../use-notifications';
import { NotificationItem } from './notification-item';
import '../notification-bell.css';

interface NotificationPanelProps {
  /** Called when a notification opens its post. */
  readonly onClose: () => void;
}

interface LoadFailureProps {
  readonly retrying: boolean;
  readonly onRetry: () => void;
}

function LoadFailure({ retrying, onRetry }: LoadFailureProps) {
  return (
    <div className="notification-dropdown__notice" role="alert">
      <p>Không tải được thông báo.</p>
      <button type="button" className="notification-dropdown__retry" onClick={onRetry} disabled={retrying}>
        {retrying ? 'Đang thử lại…' : 'Thử lại'}
      </button>
    </div>
  );
}

/** Header, list, and the loading, failed and empty states of notifications. */
export function NotificationPanel({ onClose }: NotificationPanelProps) {
  const list = useNotificationList();
  const unreadCount = useUnreadCount();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const items = list.data ?? [];
  const hasUnread = unreadCount > 0 || items.some((item) => !item.isRead);

  return (
    <>
      <div className="notification-dropdown__header">
        <h2 className="notification-dropdown__title">Thông báo</h2>
        {hasUnread && (
          <button
            type="button"
            className="notification-dropdown__mark-all"
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
          >
            Đánh dấu tất cả đã đọc
          </button>
        )}
      </div>
      <div className="notification-dropdown__list">
        {(markRead.isError || markAllRead.isError) && (
          <p className="notification-dropdown__error" role="alert">Chưa đánh dấu được đã đọc. Vui lòng thử lại.</p>
        )}
        {list.isPending && <p className="notification-dropdown__notice" role="status">Đang tải thông báo…</p>}
        {list.isError && <LoadFailure retrying={list.isFetching} onRetry={() => void list.refetch()} />}
        {list.isSuccess && items.length === 0 && (
          <p className="notification-dropdown__notice">Chưa có thông báo nào</p>
        )}
        {items.map((item) => (
          <NotificationItem key={item.id} notification={item} onRead={markRead.mutate} onOpen={onClose} />
        ))}
      </div>
    </>
  );
}
