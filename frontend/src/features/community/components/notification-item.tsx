import { Link, useLocation } from 'react-router-dom';

import { Icon } from '../../../components/icon';
import { formatRelativeTime } from '../../../lib/format-time';
import {
  isPostUnavailable,
  notificationIcon,
  notificationPath,
  notificationSentence,
} from '../notification-presentation';
import { postLinkState } from '../post-link';

import type { NotificationResponse } from '../community-api';

interface NotificationItemProps {
  readonly notification: NotificationResponse;
  readonly onRead: (id: string) => void;
  /** Called as the post opens, so the panel can get out of its way. */
  readonly onOpen: () => void;
}

function NotificationContent({ notification }: Pick<NotificationItemProps, 'notification'>) {
  const icon = notificationIcon(notification.type);
  const sentence = notificationSentence(notification);
  const meta = [notification.workspaceName, formatRelativeTime(notification.createdAt)].filter(Boolean);
  return (
    <>
      <span className={`notification-item__icon notification-item__icon--${icon.tone}`} aria-hidden="true">
        <Icon name={icon.name} size={18} />
      </span>
      <span className="notification-item__body">
        <span className="notification-item__text">
          {sentence.actor && <strong>{sentence.actor} </strong>}
          {sentence.action}
          {sentence.title && <span className="notification-item__title"> “{sentence.title}”</span>}
        </span>
        {notification.replyExcerpt && (
          <span className="notification-item__excerpt">
            <Icon name="chat_bubble" size={14} />
            <span className="notification-item__quote">{notification.replyExcerpt}</span>
          </span>
        )}
        <span className="notification-item__meta">{meta.join(' · ')}</span>
        {isPostUnavailable(notification) && (
          <span className="notification-item__meta">Bài viết đã bị xóa hoặc bạn không còn quyền xem.</span>
        )}
      </span>
      {!notification.isRead && <span className="sr-only">Chưa đọc</span>}
    </>
  );
}

/** One notification: a link to its post, or a button that only marks it read. */
export function NotificationItem({ notification, onRead, onOpen }: NotificationItemProps) {
  const location = useLocation();
  const path = notificationPath(notification);
  const className = `notification-item${notification.isRead ? '' : ' notification-item--unread'}`;
  const markRead = () => {
    if (!notification.isRead) onRead(notification.id);
  };
  if (!path) {
    return (
      <button type="button" className={className} onClick={markRead}>
        <NotificationContent notification={notification} />
      </button>
    );
  }
  const open = () => {
    markRead();
    onOpen();
  };
  return (
    <Link to={path} state={postLinkState(location)} className={className} onClick={open}>
      <NotificationContent notification={notification} />
    </Link>
  );
}
