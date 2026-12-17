import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatMessageItem } from './chat-message-item';
import type { MessageItem } from './chat-message-item';

afterEach(cleanup);

const refusalMessage: MessageItem = {
  id: 'assistant-1',
  role: 'ASSISTANT',
  content: 'Workspace chưa cho phép xử lý bằng AI.',
  thoughts: [{ stepIndex: 1, stepKey: 'evidence', title: 'Kiểm tra bằng chứng', detail: 'Không có tài liệu phù hợp.' }],
  response: {
    messageId: 'assistant-1', conversationId: 'conversation-1', decision: 'REFUSE', answer: null,
    intent: 'FACT', strategyVersion: 'v1', citations: [], refusalCode: 'NO_ALLOWED_DOCUMENTS',
    refusalReason: 'Workspace chưa cho phép xử lý bằng AI.', requestId: 'request-1',
  },
};

describe('ChatMessageItem', () => {
  it('should place the compact progress trigger inline in the UniChat AI header and expand steps on click', () => {
    const onAskCommunity = vi.fn();
    const { container } = render(<ChatMessageItem message={refusalMessage} onAskCommunity={onAskCommunity} />);

    expect(container.querySelector('.chat-msg__ai-avatar-img')).toBeInTheDocument();
    expect(container.querySelector('.chat-msg__content-zone')).toBeInTheDocument();
    const header = container.querySelector('.chat-msg__header');
    const trigger = screen.getByRole('button', { name: /Tiến trình · 1 bước/ });
    expect(screen.getByText('UniChat AI')).toHaveClass('chat-msg__author');
    expect(header).toContainElement(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('.chat-thoughts__panel')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelector('.chat-thoughts__step')).toBeInTheDocument();
    expect(container.querySelector('.chat-thoughts__step-node')).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Sao chép câu trả lời' })).toHaveClass('chat-msg__action-btn');
    expect(screen.queryByRole('button', { name: 'Hỏi cộng đồng' })).not.toBeInTheDocument();
    expect(onAskCommunity).not.toHaveBeenCalled();
  });

  it('should style a document answer and keep note/citation actions usable', () => {
    const onSaveNote = vi.fn();
    const onSelectCitation = vi.fn();
    const citation = {
      documentId: 'document-1', fileName: 'Quy chế học tập.pdf', locator: 'page:3',
      excerpt: 'Nội dung đã xác minh', score: 0.95,
    };
    const message: MessageItem = {
      ...refusalMessage,
      content: 'Nội dung đã xác minh',
      response: {
        ...refusalMessage.response!, decision: 'ANSWER', answer: 'Nội dung đã xác minh',
        providerModel: 'deepseek-ai/deepseek-v4.1-flash',
        refusalCode: null, citations: [citation],
        sections: [{ type: 'DOCUMENT', content: 'Nội dung đã xác minh', claims: [] }],
      },
    };
    const { container } = render(<ChatMessageItem message={message} onSaveNote={onSaveNote} onSelectCitation={onSelectCitation} />);

    expect(container.querySelector('.chat-msg__markdown')).toBeInTheDocument();
    expect(screen.getByText('deepseek-ai/deepseek-v4.1-flash')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu vào Ghi chú/ })).toHaveClass('chat-msg__action-btn');
    fireEvent.click(screen.getByRole('button', { name: /Lưu vào Ghi chú/ }));
    fireEvent.click(screen.getByRole('button', { name: /Quy chế học tập.pdf/ }));

    expect(onSaveNote).toHaveBeenCalledWith('Ghi chú từ chat AI', message.content, message.id);
    expect(onSelectCitation).toHaveBeenCalledWith(citation);
  });

  it('should disclose when expanded mode has no configured web search', () => {
    const message: MessageItem = {
      ...refusalMessage,
      content: 'Câu trả lời dựa trên tài liệu.',
      response: {
        ...refusalMessage.response!,
        decision: 'ANSWER',
        answer: 'Câu trả lời dựa trên tài liệu.',
        knowledgeMode: 'EXPANDED',
        warningMessage: 'Chưa cấu hình tìm kiếm web; câu trả lời hiện chỉ dựa trên tài liệu.',
      },
    };

    render(<ChatMessageItem message={message} />);

    expect(screen.getByText(/Chưa cấu hình tìm kiếm web/)).toHaveAttribute('role', 'note');
  });

  it('should retain the community action for a genuine knowledge gap', () => {
    const onAskCommunity = vi.fn();
    const message = { ...refusalMessage, response: { ...refusalMessage.response!, refusalCode: 'EVIDENCE_INSUFFICIENT' } };
    render(<ChatMessageItem message={message} onAskCommunity={onAskCommunity} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hỏi cộng đồng' }));
    expect(onAskCommunity).toHaveBeenCalledWith(message);
  });

  it('should keep user messages right aligned without assistant actions', () => {
    const message: MessageItem = { id: 'user-1', role: 'USER', content: 'Tóm tắt các ý chính.' };
    const { container } = render(<ChatMessageItem message={message} />);

    expect(container.querySelector('.chat-msg--user .chat-msg__content-zone')).toBeInTheDocument();
    expect(screen.getByText('Bạn')).toHaveClass('chat-msg__author');
    expect(screen.queryByRole('button', { name: 'Sao chép câu trả lời' })).not.toBeInTheDocument();
  });

  it('should show the asker the face it is given beside their question', () => {
    const message: MessageItem = { id: 'user-2', role: 'USER', content: 'Index là gì?' };
    const { container } = render(
      <ChatMessageItem message={message} askerAvatar={<span data-testid="asker-face" />} />,
    );

    expect(container.querySelector('.chat-msg--user .chat-msg__avatar')).toContainElement(screen.getByTestId('asker-face'));
  });

  it('should render the animated thinking bubble with the latest step title when streaming', () => {
    const message: MessageItem = { id: 'assistant-pending', role: 'ASSISTANT', content: '', isStreaming: true };
    const { container, rerender } = render(<ChatMessageItem message={message} />);

    expect(container.querySelector('.chat-msg__bubble--thinking')).toBeInTheDocument();
    expect(container.querySelector('.chat-msg__thinking-dots')).toBeInTheDocument();
    expect(screen.getByText('UniChat AI đang suy nghĩ…')).toBeInTheDocument();

    rerender(
      <ChatMessageItem
        message={{
          ...message,
          thoughts: [{ stepIndex: 1, stepKey: 'retrieve', title: 'Đang tra cứu tài liệu', detail: '7 nguồn' }],
        }}
      />,
    );
    expect(screen.getByText('Đang tra cứu tài liệu…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tiến trình · 1 bước/ })).toHaveClass('chat-thoughts__trigger--live');
  });

  it('should not render a ghost bubble after an assistant request fails', () => {
    const message: MessageItem = { id: 'assistant-failed', role: 'ASSISTANT', content: '', isStreaming: false };
    const { container } = render(<ChatMessageItem message={message} />);

    expect(container).toBeEmptyDOMElement();
  });
});
