import { useState } from 'react';
import { Icon } from '../../../components/icon';
import aiAvatar from '../../../assets/ai-avatar.png';
import { CitationPanel } from './citation-panel';
import { RefusalCard } from './refusal-card';
import { ChatMarkdown } from './chat-markdown';
import { WorkspaceSummaryDocuments } from '../workspace-summary-documents';
import { canAskCommunity } from '../chat-refusal-policy';
import type { ReactNode } from 'react';
import type { QuestionResponse, CitationItem, SseThoughtPayload } from '../chat-api';
import './chat-message-item.css';

/** View model with canonical response separate from provisional transport text. */
export interface MessageItem {
  id: string; role: 'USER' | 'ASSISTANT'; content: string;
  response?: QuestionResponse | undefined; timestamp?: string | undefined; isStreaming?: boolean | undefined;
  thoughts?: SseThoughtPayload[] | undefined; sequence?: number | undefined; redacted?: boolean | undefined;
}
interface MessageProps {
  readonly message: MessageItem;
  readonly workspaceId?: string | undefined;
  readonly onSelectCitation?: ((citation: CitationItem) => void) | undefined;
  readonly onSelectPrompt?: ((prompt: string) => void) | undefined;
  readonly onSaveNote?: ((title: string, content: string, messageId?: string) => void) | undefined;
  readonly onAskCommunity?: ((message: MessageItem) => void) | undefined;
  /**
   * The asker's own face beside their question. Passed in rather than looked
   * up here, so the message still renders on its own, without a session.
   * Absent, a plain person mark stands in.
   */
  readonly askerAvatar?: ReactNode;
}

/** Compact inline trigger in the UniChat AI header row; keeps progress unobtrusive. */
function PipelineTrigger({
  count,
  open,
  streaming,
  controlsId,
  onToggle,
}: {
  readonly count: number;
  readonly open: boolean;
  readonly streaming: boolean;
  readonly controlsId: string;
  readonly onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={`chat-thoughts__trigger${open ? ' chat-thoughts__trigger--open' : ''}${streaming ? ' chat-thoughts__trigger--live' : ''}`}
      aria-expanded={open}
      aria-controls={controlsId}
      onClick={onToggle}
      title="Xem chi tiết tiến trình xử lý"
    >
      <Icon name="account_tree" size={14} />
      <span>Tiến trình · {count} bước</span>
      <Icon name="expand_more" size={15} className="chat-thoughts__toggle-icon" />
    </button>
  );
}

/** Lightweight collapsible step list shown only when the user expands the inline trigger. */
function PipelineStepList({ id, steps }: { readonly id: string; readonly steps: readonly SseThoughtPayload[] }) {
  return (
    <ol id={id} className="chat-thoughts__panel">
      {steps.map((step) => (
        <li className="chat-thoughts__step" key={`${step.stepKey}-${step.stepIndex}`}>
          <span className="chat-thoughts__step-node" aria-hidden="true">{step.stepIndex}</span>
          <span className="chat-thoughts__step-content">
            <strong className="chat-thoughts__step-title">{step.title}</strong>
            <span className="chat-thoughts__step-detail">{step.detail}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Keeps every external expansion visibly separated from document-supported sections. */
function AssistantContent({
  message,
  onSelectCitation,
}: {
  readonly message: MessageItem;
  readonly onSelectCitation?: ((citation: CitationItem) => void) | undefined;
}) {
  const response = message.response;
  if (message.redacted || response?.redacted) return <p>Nội dung không còn khả dụng do quyền nguồn đã thay đổi.</p>;
  if (response && response.decision !== 'ANSWER') return <RefusalCard decision={response.decision}
    refusalReason={response.refusalReason ?? message.content} refusalCode={response.refusalCode} intent={response.intent} />;
  if (!response?.sections?.length) return <div className="chat-msg__markdown">
    <ChatMarkdown content={message.content} provisional={Boolean(message.isStreaming)}
      citations={response?.citations} onSelectCitation={onSelectCitation} />
    {message.isStreaming && Boolean(message.content) && <span className="chat-msg__streaming-cursor" aria-hidden="true">▍</span>}
  </div>;
  return <div className="chat-msg__markdown">{response.sections.map((section, index) =>
    <section key={index} className={`chat-answer-section chat-answer-section--${section.type.toLowerCase()}`}>
      <div className={`chat-answer-badge chat-answer-badge--${section.type.toLowerCase()}`}>
        <Icon name={section.type === 'EXTERNAL' ? 'info' : 'verified'} size={15} />
        <span>{section.type === 'EXTERNAL' ? 'Kiến thức mở rộng, chưa được tài liệu kiểm chứng' : 'Dựa trên tài liệu được cấp quyền'}</span>
      </div>
      <ChatMarkdown content={section.content} citations={response.citations} onSelectCitation={onSelectCitation} />
    </section>)}</div>;
}

function MessageActions({ message, onSaveNote, onAskCommunity }: Pick<MessageProps, 'message' | 'onSaveNote' | 'onAskCommunity'>) {
  const [copied, setCopied] = useState(false);
  const final = message.role === 'ASSISTANT' && !message.isStreaming && !message.redacted && !message.response?.redacted;
  const copy = async () => { await navigator.clipboard.writeText(message.content); setCopied(true); };
  if (!final || !message.content) return null;
  return <div className="chat-msg__actions">
    <button className={`chat-msg__action-btn ${copied ? 'chat-msg__action-btn--active' : ''}`} type="button" onClick={() => void copy()}>
      <Icon name={copied ? 'check' : 'content_copy'} size={16} />{copied ? 'Đã sao chép' : 'Sao chép câu trả lời'}
    </button>
    {onSaveNote && message.response?.decision === 'ANSWER' && <button className="chat-msg__action-btn" type="button"
      onClick={() => onSaveNote('Ghi chú từ chat AI', message.content, message.id)}>
      <Icon name="bookmark_add" size={16} />Lưu vào Ghi chú
    </button>}
    {onAskCommunity && canAskCommunity(message.response) && <button className="chat-msg__action-btn" type="button" onClick={() => onAskCommunity(message)}>
      <Icon name="forum" size={16} />Hỏi cộng đồng
    </button>}
  </div>;
}

/** Displays provisional labels, canonical sources and actions only for readable final answers. */
export function ChatMessageItem({ message, workspaceId, onSelectCitation, onSaveNote, onAskCommunity, askerAvatar }: MessageProps) {
  const [stepsOpen, setStepsOpen] = useState(false);
  const isThinking = message.role === 'ASSISTANT' && message.isStreaming && !message.content && !message.response;
  const isEmptyAssistantFailure = message.role === 'ASSISTANT' && !message.isStreaming && !message.content && !message.response;
  if (isEmptyAssistantFailure) return null;

  const thoughts = message.thoughts ?? [];
  const thoughtsId = `chat-thoughts-${message.id}`;
  const latestStep = thoughts.length > 0 ? thoughts[thoughts.length - 1] : undefined;
  const thinkingLabel = latestStep?.title ? `${latestStep.title}…` : 'UniChat AI đang suy nghĩ…';

  return <article className={`chat-msg chat-msg--${message.role.toLowerCase()}`} data-msg-id={message.id}>
    <div className="chat-msg__avatar" aria-hidden="true">{message.role === 'USER'
      ? askerAvatar ?? <Icon name="person" size={20} /> : <img className="chat-msg__ai-avatar-img" src={aiAvatar} alt="" />}</div>
    <div className="chat-msg__content chat-msg__content-zone">
      <header className="chat-msg__header"><strong className="chat-msg__author">{message.role === 'USER' ? 'Bạn' : 'UniChat AI'}</strong>
        {message.role === 'ASSISTANT' && !message.redacted && !message.response?.redacted && message.response?.providerModel
          && <span className="chat-msg__model">{message.response.providerModel}</span>}
        {message.role === 'ASSISTANT' && thoughts.length > 0 && (
          <PipelineTrigger
            count={thoughts.length}
            open={stepsOpen}
            streaming={Boolean(message.isStreaming)}
            controlsId={thoughtsId}
            onToggle={() => setStepsOpen((open) => !open)}
          />
        )}
        {message.timestamp && <span className="chat-msg__time">{message.timestamp}</span>}</header>
      {message.role === 'ASSISTANT' && stepsOpen && thoughts.length > 0 && (
        <PipelineStepList id={thoughtsId} steps={thoughts} />
      )}
      {message.role === 'ASSISTANT' && !message.redacted && !message.response?.redacted
        && message.response?.warningMessage && (
          <p className="chat-msg__warning" role="note">{message.response.warningMessage}</p>
        )}
      {isThinking ? (
        <div className="chat-msg__bubble chat-msg__bubble--thinking" role="status">
          <div className="chat-msg__thinking-dots">
            <span className="dot" />
            <span className="dot" />
            <span className="dot" />
          </div>
          <span className="chat-msg__thinking-text">{thinkingLabel}</span>
        </div>
      ) : (
        <div className="chat-msg__bubble">
          {message.role === 'USER' ? <p>{message.content}</p> : <AssistantContent message={message} onSelectCitation={onSelectCitation} />}
        </div>
      )}
      {message.isStreaming && Boolean(message.content) && (
        <p className="chat-msg__streaming-status" role="status">
          Câu trả lời tạm thời — đang kiểm tra nguồn và lưu kết quả.
        </p>
      )}
      {message.role === 'ASSISTANT' && !message.isStreaming && !message.redacted && !message.response?.redacted
        && Boolean(message.response?.citations.length) && <CitationPanel
          citations={message.response?.citations ?? []} onSelectCitation={onSelectCitation} />}
      {workspaceId && message.response?.workspaceSummaryId && !message.redacted
        && <WorkspaceSummaryDocuments workspaceId={workspaceId} summaryId={message.response.workspaceSummaryId}
          />}
      <MessageActions message={message} onSaveNote={onSaveNote} onAskCommunity={onAskCommunity} />
    </div>
  </article>;
}
