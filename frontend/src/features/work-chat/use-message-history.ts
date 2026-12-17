/**
 * The messages of the open conversation, page by page.
 *
 * The page used to load page 0 and nothing else, so a thread showed its latest
 * twenty messages and no way to read further back although the server pages.
 * This holds the loaded history, newest first as the server returns it, and
 * the means to add to either end of it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchMessages, MESSAGE_PAGE_SIZE } from './work-chat-api';

import type { DirectMessage } from './work-chat-api';

/** What the open thread needs to show and extend its history. */
export interface MessageHistory {
  /** Loaded messages, newest first. */
  readonly messages: readonly DirectMessage[];
  /** Whether the server may hold older messages than the oldest loaded. */
  readonly hasOlder: boolean;
  readonly loadingOlder: boolean;
  /** Fetches the next page back in time. */
  readonly loadOlder: () => void;
  /** Re-reads the newest page and merges it in, keeping older pages. */
  readonly refreshNewest: () => void;
  /** Adds one message that arrived or was sent; ignored for another thread. */
  readonly addNewest: (message: DirectMessage) => void;
  readonly clear: () => void;
}

/**
 * Merges two newest-first lists, dropping duplicates by id.
 *
 * Paging is by offset, so a page fetched after new messages arrived repeats
 * the ones the arrivals pushed down; deduplicating is what keeps that from
 * showing a message twice.
 */
export function mergeNewestFirst(
  current: readonly DirectMessage[],
  incoming: readonly DirectMessage[],
): DirectMessage[] {
  const byId = new Map<string, DirectMessage>();
  [...current, ...incoming].forEach((message) => byId.set(message.id, message));
  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/**
 * Loads and extends the history of one conversation.
 *
 * @param conversationId the open conversation, or null for none
 * @param onError        told when a page cannot be loaded; read at the time of
 *                       the failure, so a new function each render does not
 *                       reload the conversation
 */
export function useMessageHistory(
  conversationId: string | null,
  onError: (message: string) => void,
): MessageHistory {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const nextPage = useRef(1);
  // Answers for a conversation the reader has already left are dropped.
  const current = useRef(conversationId);
  const reportError = useRef(onError);

  useEffect(() => {
    reportError.current = onError;
  }, [onError]);

  useEffect(() => {
    current.current = conversationId;
    setMessages([]);
    setHasOlder(false);
    nextPage.current = 1;
    if (!conversationId) return;
    fetchMessages(conversationId, 0)
      .then((page) => {
        if (current.current !== conversationId) return;
        setMessages(page);
        setHasOlder(page.length === MESSAGE_PAGE_SIZE);
      })
      .catch(() => reportError.current('Không tải được tin nhắn.'));
  }, [conversationId]);

  const loadOlder = useCallback(() => {
    if (!conversationId || loadingOlder) return;
    setLoadingOlder(true);
    fetchMessages(conversationId, nextPage.current)
      .then((page) => {
        if (current.current !== conversationId) return;
        nextPage.current += 1;
        setMessages((previous) => mergeNewestFirst(previous, page));
        setHasOlder(page.length === MESSAGE_PAGE_SIZE);
      })
      .catch(() => reportError.current('Không tải được tin nhắn cũ hơn.'))
      .finally(() => setLoadingOlder(false));
  }, [conversationId, loadingOlder]);

  const refreshNewest = useCallback(() => {
    if (!conversationId) return;
    fetchMessages(conversationId, 0)
      .then((page) => {
        if (current.current !== conversationId) return;
        setMessages((previous) => mergeNewestFirst(previous, page));
      })
      .catch(() => reportError.current('Không tải được tin nhắn.'));
  }, [conversationId]);

  const addNewest = useCallback((message: DirectMessage) => {
    if (message.conversationId !== current.current) return;
    setMessages((previous) => mergeNewestFirst(previous, [message]));
  }, []);

  const clear = useCallback(() => setMessages([]), []);

  return { messages, hasOlder, loadingOlder, loadOlder, refreshNewest, addNewest, clear };
}
