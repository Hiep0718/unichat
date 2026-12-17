/**
 * Tracks the assistant's pending answer to a comment.
 *
 * Kept out of the page so the page renders the thread and this owns the one
 * piece of state the wait needs: whether an answer is still coming.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { AI_ANSWER_DEADLINE_MS, awaitAiReply, findUnansweredAiMention } from './await-ai-reply';
import type { ReplyResponse } from './community-api';

interface AiReplyWatch {
  /** True while the assistant's answer is still being waited for. */
  readonly pending: boolean;
  /** Set when the wait failed or timed out; null otherwise. */
  readonly error: string | null;
  /** Starts waiting for an answer to the comment that mentioned the assistant. */
  readonly watch: (triggerReplyId: string) => void;
}

/**
 * @param onAnswer called once with the assistant's reply when it arrives
 * @param replies  the thread as loaded; when it holds a question to the
 *                 assistant still within its deadline and unanswered, the wait
 *                 resumes, so a reload no longer drops "Trợ lý đang trả lời"
 */
export function useAiReplyWatch(
  workspaceId: string | null,
  discussionId: string | undefined,
  onAnswer: (reply: ReplyResponse) => void,
  replies?: readonly ReplyResponse[],
): AiReplyWatch {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The poll outlives the render that started it, so it reads its stop signal
  // from a ref rather than from a captured value.
  const leftPage = useRef(false);
  // Comments already waited on, so a resumed wait never starts twice and one
  // that timed out is not restarted by the next render.
  const watched = useRef(new Set<string>());
  const answerRef = useRef(onAnswer);

  useEffect(() => {
    answerRef.current = onAnswer;
  }, [onAnswer]);

  // Cleared again on every mount: React's StrictMode mounts, unmounts and
  // remounts each component in development, and a flag set by that rehearsal
  // would stop the first poll before it ever looked for the answer.
  useEffect(() => {
    leftPage.current = false;
    return () => {
      leftPage.current = true;
    };
  }, []);

  const start = useCallback((triggerReplyId: string, giveUpAt?: number) => {
    if (!workspaceId || !discussionId) {
      return;
    }
    watched.current.add(triggerReplyId);
    setPending(true);
    setError(null);
    awaitAiReply(workspaceId, discussionId, triggerReplyId, () => leftPage.current, giveUpAt)
      .then((answer) => {
        if (answer) {
          answerRef.current(answer);
          return;
        }
        if (!leftPage.current) {
          setError('Trợ lý chưa trả lời. Hãy tải lại trang sau ít phút.');
        }
      })
      .catch(() => setError('Không kiểm tra được câu trả lời của trợ lý.'))
      .finally(() => setPending(false));
  }, [workspaceId, discussionId]);

  useEffect(() => {
    if (!replies || pending) return;
    const waiting = findUnansweredAiMention(replies, Date.now());
    if (!waiting || watched.current.has(waiting.id)) return;
    start(waiting.id, Date.parse(waiting.createdAt) + AI_ANSWER_DEADLINE_MS);
  }, [replies, pending, start]);

  const watch = useCallback((triggerReplyId: string) => start(triggerReplyId), [start]);

  return { pending, error, watch };
}
