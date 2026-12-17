import type { DocumentResponse } from '../../documents/document-api';
import './chat-welcome.css';

interface ChatWelcomeProps {
  workspaceName?: string | undefined;
  documents?: DocumentResponse[] | undefined;
  onSelectPrompt: (prompt: string) => void;
}

const PROMPTS = [
  { icon: 'menu_book', label: 'Giải thích một khái niệm trong tài liệu và chỉ rõ nguồn trích dẫn.' },
  { icon: 'compare_arrows', label: 'So sánh các phương pháp được trình bày trong tài liệu.' },
  { icon: 'summarize', label: 'Tóm tắt toàn bộ tài liệu trong kho tri thức.' },
  { icon: 'psychology', label: 'Phân tích một vấn đề dựa trên bằng chứng trong tài liệu.' },
];

/** Offers document questions without inferring corpus contents from file names. */
export function ChatWelcome({ workspaceName = 'Kho tri thức', documents = [], onSelectPrompt }: ChatWelcomeProps) {
  const readyCount = documents.filter((doc) => doc.status === 'PROCESSED').length;
  const metaText = documents.length === 0
    ? 'Chưa có tài liệu nào trong Workspace'
    : readyCount === documents.length
      ? `${documents.length} nguồn tài liệu sẵn sàng`
      : `${readyCount}/${documents.length} nguồn tài liệu sẵn sàng`;
  return <div className="chat-welcome">
    <div className="chat-welcome__header"><h1 className="chat-welcome__title">Kho tri thức <span>{workspaceName}</span></h1>
      <div className="chat-welcome__meta"><span className="material-symbols-outlined" aria-hidden="true">library_books</span>{metaText}</div></div>
    <div className="chat-welcome__overview"><p className="chat-welcome__overview-text">
      Đặt câu hỏi cụ thể về tài liệu. Câu trả lời cần có bằng chứng từ nguồn bạn được phép truy cập.
      Nếu thiếu bằng chứng, hệ thống sẽ yêu cầu làm rõ hoặc từ chối trả lời.</p></div>
    <div className="chat-welcome__suggestions-zone"><p>Gợi ý câu hỏi:</p><div className="chat-welcome__grid">
      {PROMPTS.map((item) => <button key={item.icon} type="button" className="chat-welcome__card" onClick={() => onSelectPrompt(item.label)}>
        <div className="chat-welcome__card-icon"><span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span></div>
        <span className="chat-welcome__card-text">{item.label}</span></button>)}
    </div></div>
  </div>;
}
