/**
 * The left column of Tin nhắn: the page's title and its two ways to start a
 * conversation, a search box, and the list they act on.
 */
import { useState } from 'react';

import { Icon } from '../../../components/icon';
import { PageHeader } from '../../../components/page-header';
import { searchConversations } from '../conversation-search';
import { ConversationList } from './conversation-list';
import type { Conversation } from '../work-chat-api';
import './conversation-sidebar.css';

interface ConversationSidebarProps {
  readonly conversations: readonly Conversation[];
  readonly activeId: string | null;
  /** Whether live delivery is up; a notice shows while it is not. */
  readonly connected: boolean;
  readonly onSelect: (conversationId: string) => void;
  readonly onNewGroup: () => void;
  readonly onNewConversation: () => void;
}

type SidebarActions = Pick<ConversationSidebarProps, 'onNewGroup' | 'onNewConversation'>;

/** Icons alone, since the column has no room for words; each carries its name. */
function NewConversationButtons({ onNewGroup, onNewConversation }: SidebarActions) {
  return (
    <>
      <button
        type="button"
        className="page-header__button page-header__button--secondary page-header__button--icon"
        aria-label="Tạo nhóm chat"
        title="Tạo nhóm chat"
        onClick={onNewGroup}
      >
        <Icon name="group_add" size={20} />
      </button>
      <button
        type="button"
        className="page-header__button page-header__button--icon"
        aria-label="Cuộc trò chuyện mới"
        title="Cuộc trò chuyện mới"
        onClick={onNewConversation}
      >
        <Icon name="add_comment" size={20} />
      </button>
    </>
  );
}

/** Renders the column. The search filters rows already loaded, so it is instant. */
export function ConversationSidebar({
  conversations,
  activeId,
  connected,
  onSelect,
  onNewGroup,
  onNewConversation,
}: ConversationSidebarProps) {
  const [query, setQuery] = useState('');
  const matches = searchConversations(conversations, query);
  const noMatch = conversations.length > 0 && matches.length === 0;

  return (
    <aside className="conversation-sidebar" aria-label="Danh sách trò chuyện">
      <PageHeader
        className="conversation-sidebar__header"
        title="Tin nhắn"
        actions={<NewConversationButtons onNewGroup={onNewGroup} onNewConversation={onNewConversation} />}
      />

      <div className="conversation-sidebar__search">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm cuộc trò chuyện..."
          aria-label="Tìm cuộc trò chuyện"
        />
      </div>

      {!connected && (
        <p className="conversation-sidebar__offline" role="status">
          <Icon name="cloud_off" size={14} />
          Đang kết nối lại — tin nhắn vẫn gửi được.
        </p>
      )}

      {noMatch ? (
        <p className="conversation-sidebar__no-match" role="status">
          Không có cuộc trò chuyện nào khớp với “{query.trim()}”.
        </p>
      ) : (
        <ConversationList conversations={matches} activeId={activeId} onSelect={onSelect} />
      )}
    </aside>
  );
}
