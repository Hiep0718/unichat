/**
 * A comment's own words, made editable in the place they were shown.
 *
 * Opens holding the current text with the caret at its end. "Lưu" stays off
 * while the text is blank or unchanged, since saving either would do nothing
 * but mark the comment as edited. Escape or "Huỷ" puts the comment back as it
 * was. A failed save keeps the form open with the text as typed, so nothing
 * written is lost.
 */
import { useState } from 'react';

import { MentionTextarea } from './mention-textarea';

import './reply-form.css';

interface ReplyEditFormProps {
  readonly initialBody: string;
  /** Enables member suggestions when the writer types `@`. */
  readonly workspaceId?: string | null | undefined;
  /** Resolves once saved; rejects to keep the form open. */
  readonly onSave: (body: string) => Promise<void>;
  readonly onCancel: () => void;
}

export function ReplyEditForm({ initialBody, workspaceId, onSave, onCancel }: ReplyEditFormProps) {
  const [body, setBody] = useState(initialBody);
  const [saving, setSaving] = useState(false);
  const unchanged = !body.trim() || body === initialBody;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (unchanged || saving) return;
    setSaving(true);
    try {
      await onSave(body);
    } catch {
      // The thread says what went wrong; the text stays here to try again.
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="reply-form reply-form--inline reply-edit"
      aria-label="Sửa bình luận"
      onSubmit={(event) => void save(event)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <div className="reply-form__field">
        <MentionTextarea
          workspaceId={workspaceId}
          className="reply-form__input"
          value={body}
          onChange={setBody}
          rows={1}
          autoFocus
        />
        <p className="reply-edit__hint">Esc để huỷ</p>
      </div>
      <button type="button" className="reply-form__cancel-link" onClick={onCancel}>
        Huỷ
      </button>
      <button type="submit" className="reply-edit__save" disabled={unchanged || saving}>
        {saving ? 'Đang lưu…' : 'Lưu'}
      </button>
    </form>
  );
}
