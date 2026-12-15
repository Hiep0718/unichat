/**
 * "Xoá" on a comment's action line, asking once before it acts.
 *
 * The question replaces the word in place rather than opening a dialog: the
 * comment stays in sight while the reader decides, and nothing has to be
 * dismissed if they change their mind. It warns about replies only when there
 * are some, because those go with the comment.
 */
import { useState } from 'react';

interface ReplyDeleteActionProps {
  /** How many replies sit under this comment and would go with it. */
  readonly replyCount: number;
  readonly onDelete: () => void;
}

export function ReplyDeleteAction({ replyCount, onDelete }: ReplyDeleteActionProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" className="reply-node__link" onClick={() => setConfirming(true)}>
        Xoá
      </button>
    );
  }

  return (
    <span className="reply-node__confirm" role="group" aria-label="Xác nhận xoá bình luận">
      <span>{replyCount > 0 ? `Xoá bình luận và ${replyCount} trả lời?` : 'Xoá bình luận này?'}</span>
      <button type="button" className="reply-node__link" onClick={() => setConfirming(false)}>
        Huỷ
      </button>
      <button
        type="button"
        className="reply-node__link reply-node__link--danger"
        onClick={() => {
          setConfirming(false);
          onDelete();
        }}
      >
        Xoá
      </button>
    </span>
  );
}
