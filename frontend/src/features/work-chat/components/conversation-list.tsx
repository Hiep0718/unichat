/**
 * The caller's conversations, most recently active first.
 *
 * A group and a one-to-one thread render as the same row: the server fills the
 * title for both, so only the avatar differs — one face, or the faces of the
 * first few members.
 */
import { Icon } from '../../../components/icon';
import { ConversationAvatar } from './conversation-avatar';
import { formatRelativeTime } from '../../../lib/format-time';
import { describeCall } from '../../calls/call-log';
import type { Conversation } from '../work-chat-api';
import './conversation-list.css';

/** Large enough that a group's two faces stay recognisable inside one square. */
const AVATAR_SIZE = 44;

/**
 * A row's modifiers. Unread is its own state rather than riding on "active":
 * the open conversation is already being read, so emphasis belongs to the ones
 * that are waiting.
 */
function rowClass(conversation: Conversation, active: boolean): string {
  const classes = ['conversation-list__row'];
  if (active) classes.push('conversation-list__row--active');
  if (conversation.unreadCount > 0) classes.push('conversation-list__row--unread');
  return classes.join(' ');
}

/** The latest thing that happened: a call, when it is newer than any message. */
function LatestActivity({ conversation }: { readonly conversation: Conversation }) {
  if (conversation.lastCall) {
    return (
      <span className="conversation-list__preview conversation-list__preview--call">
        <Icon name="call" size={14} />
        {describeCall(conversation.lastCall)}
      </span>
    );
  }
  return (
    <span className="conversation-list__preview">
      {conversation.lastMessage ?? 'Chưa có tin nhắn'}
    </span>
  );
}

interface ConversationRowProps {
  readonly conversation: Conversation;
  readonly active: boolean;
  readonly onSelect: (conversationId: string) => void;
}

function ConversationRow({ conversation, active, onSelect }: ConversationRowProps) {
  const latestAt = conversation.lastCall?.startedAt ?? conversation.lastMessageAt;
  return (
    <button
      type="button"
      className={rowClass(conversation, active)}
      onClick={() => onSelect(conversation.id)}
      aria-current={active}
    >
      <ConversationAvatar conversation={conversation} size={AVATAR_SIZE} />
      <span className="conversation-list__body">
        <span className="conversation-list__top">
          <span className="conversation-list__name">{conversation.title}</span>
          {latestAt && (
            <time className="conversation-list__time" dateTime={latestAt}>
              {formatRelativeTime(latestAt)}
            </time>
          )}
        </span>
        <LatestActivity conversation={conversation} />
      </span>
      {conversation.unreadCount > 0 && (
        <span className="conversation-list__unread" aria-label="Tin chưa đọc">
          {conversation.unreadCount}
        </span>
      )}
    </button>
  );
}

interface ConversationListProps {
  readonly conversations: readonly Conversation[];
  readonly activeId: string | null;
  readonly onSelect: (conversationId: string) => void;
}

export function ConversationList({
  conversations,
  activeId,
  onSelect,
}: ConversationListProps) {
  if (conversations.length === 0) {
    return (
      <p className="conversation-list__empty">
        <Icon name="chat" size={18} />
        Chưa có cuộc trò chuyện nào.
      </p>
    );
  }

  return (
    <ul className="conversation-list">
      {conversations.map((conversation) => (
        <li key={conversation.id}>
          <ConversationRow
            conversation={conversation}
            active={conversation.id === activeId}
            onSelect={onSelect}
          />
        </li>
      ))}
    </ul>
  );
}

