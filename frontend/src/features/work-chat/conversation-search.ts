import { normalizeSearchText } from '../../lib/search-text';
import type { Conversation } from './work-chat-api';

/**
 * Conversations whose name, or the name of someone else in them, contains the
 * query. The caller is left out: they are in every conversation, so their own
 * name would match the whole list.
 */
export function searchConversations(
  conversations: readonly Conversation[],
  query: string,
): readonly Conversation[] {
  const needle = normalizeSearchText(query);
  if (!needle) return conversations;
  return conversations.filter(({ title, participants }) => {
    const others = participants.filter((person) => !person.me).map((person) => person.name);
    return [title, ...others].some((name) => normalizeSearchText(name).includes(needle));
  });
}
