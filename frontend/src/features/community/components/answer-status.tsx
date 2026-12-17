/* eslint-disable react-refresh/only-export-components */
/**
 * Resolution state of a question — the single most useful signal in the feed.
 *
 * A reader scanning the list wants to know whether a question still needs help
 * before anything else, so this leads every card rather than the vote score.
 */
import { Icon } from '../../../components/icon';
import './answer-status.css';

export type AnswerStatus = 'UNANSWERED' | 'DISCUSSING' | 'RESOLVED';

interface AnswerStatusProps {
  /** The post's kind. Anything but a question has no resolution to report. */
  readonly label: string | null;
  readonly replyCount: number;
  readonly hasAcceptedAnswer: boolean;
  /** Compact rail form used on feed cards; omit for the labelled pill. */
  readonly compact?: boolean;
}

/**
 * What each state is called, wherever a question's state is shown.
 *
 * The feed card and the post page once kept a table each, and a settled
 * question read "Đã có lời giải" in one and "Đã giải đáp" in the other. The
 * resolved name mirrors "Chưa có lời giải" so the pair reads as one scale.
 */
export const ANSWER_STATUS_TEXT: Readonly<Record<AnswerStatus, string>> = {
  UNANSWERED: 'Chưa có lời giải',
  DISCUSSING: 'Đang thảo luận',
  RESOLVED: 'Đã có lời giải',
};

const STATUS_META: Record<
  AnswerStatus,
  { label: string; icon: string; short: string }
> = {
  UNANSWERED: { label: ANSWER_STATUS_TEXT.UNANSWERED, icon: 'help', short: 'Chưa giải' },
  DISCUSSING: { label: ANSWER_STATUS_TEXT.DISCUSSING, icon: 'forum', short: 'Đang bàn' },
  RESOLVED: { label: ANSWER_STATUS_TEXT.RESOLVED, icon: 'check_circle', short: 'Đã giải' },
};

/**
 * Whether a post has a resolution state at all.
 *
 * Only a question does. A discussion is never "chưa có lời giải" — nobody
 * asked for one — and an announcement is not waiting on anybody either. The
 * rule lives here because it was previously written into the feed card's
 * markup alone, so the post page showed the badge on every kind of post.
 */
export function hasResolutionState(label: string | null): boolean {
  return label === 'QUESTION';
}

/**
 * Derives the state from the counters the feed already returns.
 */
export function resolveAnswerStatus(
  replyCount: number,
  hasAcceptedAnswer: boolean
): AnswerStatus {
  if (hasAcceptedAnswer) return 'RESOLVED';
  return replyCount > 0 ? 'DISCUSSING' : 'UNANSWERED';
}

export function AnswerStatusBadge({
  label,
  replyCount,
  hasAcceptedAnswer,
  compact = false,
}: AnswerStatusProps) {
  if (!hasResolutionState(label)) {
    return null;
  }

  const status = resolveAnswerStatus(replyCount, hasAcceptedAnswer);
  const meta = STATUS_META[status];

  if (compact) {
    return (
      <span
        className={`answer-status answer-status--rail answer-status--${status.toLowerCase()}`}
        title={meta.label}
      >
        <Icon name={meta.icon} size={20} />
        <span className="answer-status__count">{replyCount}</span>
      </span>
    );
  }

  return (
    <span className={`answer-status answer-status--pill answer-status--${status.toLowerCase()}`}>
      <Icon name={meta.icon} size={14} />
      {meta.label}
    </span>
  );
}
