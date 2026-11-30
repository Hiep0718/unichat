import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Icon } from '../../../components/icon';
import { SelectMenu } from '../../../components/select-menu';
import { pickChatWorkspace } from '../pick-chat-workspace';

import type { WorkspaceDto } from '../workspace-schema';

interface HeroAskProps {
  readonly workspaces: readonly WorkspaceDto[];
}

/**
 * Ô hỏi nhanh trong dải chào.
 *
 * Mockup vẽ một ô hỏi "trong các workspace của bạn", nhưng Core API chỉ có
 * `/workspaces/{id}/questions` — hỏi xuyên nhiều workspace chưa tồn tại, và
 * dựng nó là việc đụng phân quyền vì phải gom tài liệu được phép từ nhiều
 * nhóm. Nên ô này hỏi trong một nhóm do người dùng chọn: cùng số thao tác,
 * không hứa điều hệ thống chưa làm được.
 */
export function HeroAsk({ workspaces }: HeroAskProps) {
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');
  const defaultId = pickChatWorkspace(workspaces) ?? '';
  const [target, setTarget] = useState(defaultId);

  const chosen = (target && workspaces.some((ws) => ws.id === target) ? target : defaultId) || '';
  const chosenWorkspace = workspaces.find((ws) => ws.id === chosen);
  const ready = question.trim().length > 0 && chosen !== '' && chosenWorkspace?.cloudAllowed !== false;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    navigate(`/workspaces/${chosen}/chat?q=${encodeURIComponent(question.trim())}`);
  };

  if (workspaces.length === 0) {
    return null;
  }

  return (
    <form className="hero-ask" onSubmit={submit}>
      <Icon name="auto_awesome" size={18} className="hero-ask__spark" />

      <input
        id="hero-ask-question"
        name="question"
        type="text"
        className="hero-ask__input"
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        placeholder="Hỏi UniChat về tài liệu trong Workspace của bạn..."
        aria-label="Câu hỏi"
      />

      <SelectMenu
        className="hero-ask__select"
        label="Workspace để hỏi"
        value={chosen}
        options={workspaces.map((ws) => ({
          value: ws.id,
          label: ws.cloudAllowed === false ? `${ws.name} (AI đang tắt)` : ws.name,
        }))}
        onChange={setTarget}
      />

      <button type="submit" className="hero-ask__send" disabled={!ready}>
        Hỏi
        <Icon name="arrow_upward" size={16} rounded />
      </button>
    </form>
  );
}
