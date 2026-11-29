import React, { useMemo, useState } from 'react';
import { CitationItem } from '../chat-api';
import { deduplicateCitations } from './citation-renumber';
import './citation-panel.css';

interface CitationPanelProps {
  citations: CitationItem[];
  onSelectCitation?: ((citation: CitationItem) => void) | undefined;
}

export const CitationPanel: React.FC<CitationPanelProps> = ({ citations, onSelectCitation }) => {
  const [activeHoverIdx, setActiveHoverIdx] = useState<number | null>(null);

  const uniqueCitations = useMemo(() => deduplicateCitations(citations), [citations]);

  if (!uniqueCitations || uniqueCitations.length === 0) return null;

  return (
    <div className="citation-panel">
      <div className="citation-panel__header">
        <span className="material-symbols-outlined citation-panel__icon" aria-hidden="true">find_in_page</span>
        <span className="citation-panel__label">
          Nguồn trích dẫn RAG ({uniqueCitations.length}):
        </span>
      </div>

      <div className="citation-pills-list">
        {uniqueCitations.map((c, idx) => {
          const scorePercent = Math.round((c.score || 0.75) * 100);
          const locatorLabel = c.locator
            ? c.locator.replace('page:', 'Trang ').replace('paragraph:', 'Đoạn ').replace('line:', 'Dòng ')
            : 'Tài liệu';
          const title = c.fileName && c.fileName !== 'Tài liệu' ? c.fileName : 'Tài liệu tham khảo';

          return (
            <div
              key={idx}
              className="citation-pill-container"
              onMouseEnter={() => setActiveHoverIdx(idx)}
              onMouseLeave={() => setActiveHoverIdx(null)}
            >
              <button
                className="citation-pill-btn"
                type="button"
                onClick={() => onSelectCitation?.(c)}
                title="Nhấp để xem trích dẫn chi tiết trong tài liệu gốc"
              >
                <span className="material-symbols-outlined citation-pill-icon" aria-hidden="true">description</span>
                <span className="citation-pill-name">[{idx + 1}] {title} ({locatorLabel})</span>
                <span className="citation-pill-score">{scorePercent}%</span>
              </button>

              {activeHoverIdx === idx && (
                <div className="citation-popover" onClick={() => onSelectCitation?.(c)}>
                  <div className="citation-popover__header">
                    <span className="citation-popover__filename">{title}</span>
                    <span className="citation-popover__score">{scorePercent}% khớp</span>
                  </div>
                  <div className="citation-popover__locator">
                    <span className="material-symbols-outlined" aria-hidden="true">push_pin</span>
                    <span>Vị trí: {locatorLabel}</span>
                  </div>
                  <div className="citation-popover__excerpt">"{c.excerpt}"</div>
                  <div className="citation-popover__footer">
                    <span>Mở xem chi tiết bên cạnh</span><span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
