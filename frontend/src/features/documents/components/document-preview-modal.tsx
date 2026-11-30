/**
 * Modal wrapper around {@link DocumentPreview} so members can inspect PDF, TXT,
 * or downloadable DOCX files directly from the workspace document table.
 */
import { useEffect } from 'react';

import { Icon } from '../../../components/icon';
import { DocumentPreview } from './document-preview';

import type { DocumentResponse } from '../document-api';
import './document-preview-modal.css';

interface DocumentPreviewModalProps {
  readonly workspaceId: string;
  readonly document: DocumentResponse;
  readonly onClose: () => void;
}

/** Displays an accessible inline document preview dialog dismissed via Escape or backdrop. */
export function DocumentPreviewModal({
  workspaceId,
  document,
  onClose,
}: DocumentPreviewModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="doc-preview-modal__backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Xem trước ${document.originalName}`}
      onClick={onClose}
    >
      <div
        className="doc-preview-modal__panel"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="doc-preview-modal__head">
          <h3 className="doc-preview-modal__title" title={document.originalName}>
            {document.originalName}
          </h3>
          <button
            type="button"
            className="doc-preview-modal__close"
            onClick={onClose}
            aria-label="Đóng xem trước tài liệu"
          >
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="doc-preview-modal__body">
          <DocumentPreview
            workspaceId={workspaceId}
            documentId={document.id}
            originalName={document.originalName}
            mediaType={document.mediaType}
          />
        </div>
      </div>
    </div>
  );
}

