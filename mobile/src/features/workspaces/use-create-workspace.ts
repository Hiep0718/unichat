/** Trạng thái của màn tạo Workspace: bản nháp, kiểm tra và gửi đi. */
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { generateIdempotencyKey } from '../../lib/idempotency';
import { workspaceApi } from './workspace-api';
import { MAX_TOPICS_PER_WORKSPACE, toggleTopic } from './workspace-topics';

import type { WorkspaceItem } from './workspace-types';
import type { WorkspaceVisibility } from './workspace-visibility';

export const MIN_WORKSPACE_NAME = 3;
export const MAX_WORKSPACE_NAME = 100;
export const MAX_WORKSPACE_DESCRIPTION = 1000;

/** Cùng luật với `createWorkspaceSchema` của web và `CreateWorkspaceRequest`. */
export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(MIN_WORKSPACE_NAME, `Tên Workspace phải có ít nhất ${MIN_WORKSPACE_NAME} ký tự`)
    .max(MAX_WORKSPACE_NAME, `Tên Workspace tối đa ${MAX_WORKSPACE_NAME} ký tự`),
  description: z.string().trim().max(MAX_WORKSPACE_DESCRIPTION, `Mô tả tối đa ${MAX_WORKSPACE_DESCRIPTION} ký tự`),
  visibility: z.enum(['PRIVATE', 'SHARED', 'PUBLIC']),
  topics: z.array(z.string()).max(MAX_TOPICS_PER_WORKSPACE, `Mỗi Workspace chọn tối đa ${MAX_TOPICS_PER_WORKSPACE} chủ đề`),
});

/**
 * Khoá chống tạo trùng, đổi khi nội dung đổi.
 *
 * Mất mạng sau khi máy chủ đã tạo xong thì bấm lại phải dùng đúng khoá cũ mới
 * không ra hai Workspace; còn sửa nội dung rồi gửi bằng khoá cũ thì bị từ chối.
 */
function useIdempotencyKey(): (payload: string) => string {
  const last = useRef<{ payload: string; key: string } | null>(null);
  return (payload) => {
    if (last.current?.payload !== payload) last.current = { payload, key: generateIdempotencyKey() };
    return last.current.key;
  };
}

/** Soạn và tạo một Workspace. */
export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<WorkspaceVisibility>('PRIVATE');
  const [topics, setTopics] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Chặn bấm đúp trước cả khi state kịp vẽ lại nút.
  const running = useRef(false);

  const send = async (draft: z.infer<typeof createWorkspaceSchema>): Promise<WorkspaceItem> => {
    const created = await workspaceApi.createWorkspace(draft, keyFor(JSON.stringify(draft)));
    // Danh sách Workspace của Trợ lý AI nằm trong React Query.
    void queryClient.invalidateQueries({ queryKey: ['assistant'] });
    return created;
  };

  /** Workspace vừa tạo, hoặc null khi còn việc người dùng phải sửa. */
  const submit = async (): Promise<WorkspaceItem | null> => {
    if (running.current) return null;
    const draft = createWorkspaceSchema.safeParse({ name, description, visibility, topics: [...topics] });
    if (!draft.success) {
      setError(draft.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ');
      return null;
    }
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      return await send(draft.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tạo Workspace');
      return null;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return {
    name,
    description,
    visibility,
    topics,
    busy,
    error,
    dirty: name.trim() !== '' || description.trim() !== '' || topics.length > 0,
    setName,
    setDescription,
    setVisibility,
    toggleTopic: (topic: string) => setTopics((picked) => toggleTopic(picked, topic)),
    submit,
  };
}

export type WorkspaceDraft = ReturnType<typeof useCreateWorkspace>;
