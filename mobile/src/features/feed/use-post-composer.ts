/**
 * Trạng thái của màn soạn bài.
 *
 * Tệp đính kèm cần mã bài nên chỉ gửi được sau khi bài đã tồn tại. Một tệp
 * hỏng không được làm mất bài, và bấm gửi lại không được đăng bài lần hai: vì
 * thế bài đã tạo được giữ lại, lần gửi sau chỉ gửi những tệp còn thiếu.
 */
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../auth/auth-context';
import { workspaceApi } from '../workspaces/workspace-api';
import { feedApi } from './feed-api';
import { uploadPostAttachment } from './post-attachment-api';
import { canUseBackground } from './post-background';
import { addAttachments, labelsFor } from './post-draft';
import { FEED_KEY, FEED_STATS_KEY } from './use-feed';

import type { UploadFile } from '../../lib/upload-file';
import type { PostLabel } from './feed-types';
import type { PostBackgroundKey } from './post-background';
import type { PickedAsset } from './post-draft';

export interface CreatedPost {
  readonly id: string;
  readonly workspaceId: string;
}

/** Loại bài chọn sẵn, giống nút tạo bài ở Bảng tin trên web. */
export const INITIAL_LABEL: PostLabel = 'QUESTION';

interface UploadOutcome {
  readonly failed: UploadFile[];
  readonly reason: string;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Không rõ nguyên nhân';
}

/** Gửi lần lượt từng tệp; một tệp hỏng không chặn các tệp sau. */
async function uploadAll(
  post: CreatedPost,
  files: readonly UploadFile[],
  onStep: (position: number) => void,
): Promise<UploadOutcome> {
  const failed: UploadFile[] = [];
  let reason = '';
  for (const [index, file] of files.entries()) {
    onStep(index + 1);
    try {
      await uploadPostAttachment(post.workspaceId, post.id, file);
    } catch (error) {
      failed.push(file);
      reason = messageOf(error);
    }
  }
  return { failed, reason };
}

/** Các nhóm đăng bài được; luôn tải mới khi mở để thấy nhóm vừa tham gia. */
function usePostGroups() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['post-composer', 'groups'],
    queryFn: async () => (await workspaceApi.getWorkspaces({ page: 0, size: 100 })).content ?? [],
    enabled: isAuthenticated,
    staleTime: 0,
  });
}

/** Nội dung bản nháp và các quyền suy ra từ nhóm đang chọn. */
function usePostDraft(initialWorkspaceId?: string) {
  const groups = usePostGroups();
  const [pickedGroup, pickGroup] = useState(initialWorkspaceId);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pickedLabel, pickLabel] = useState<PostLabel>(INITIAL_LABEL);

  const list = groups.data ?? [];
  // Chỉ tự chọn khi không có gì để nhầm: người dùng có đúng một nhóm.
  const group = list.find((item) => item.id === pickedGroup) ?? (list.length === 1 ? list[0] : undefined);
  const labels = labelsFor(group?.userRole);
  const label = labels.includes(pickedLabel) ? pickedLabel : 'DISCUSSION';
  const filled = title.trim() !== '' && body.trim() !== '';

  return { groups, group, labels, label, title, body, filled, pickGroup, pickLabel, setTitle, setBody };
}

/** Soạn và đăng một bài, kèm tệp. */
export function usePostComposer(initialWorkspaceId?: string) {
  const queryClient = useQueryClient();
  const draft = usePostDraft(initialWorkspaceId);
  const { group, title, body, label, filled } = draft;
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [pickedBackground, pickBackground] = useState<PostBackgroundKey | null>(null);
  const [created, setCreated] = useState<CreatedPost | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Chặn bấm đúp trước cả khi state kịp vẽ lại nút.
  const running = useRef(false);

  // Nền chọn trước khi bài dài ra hoặc có tệp thì rút lại, thay vì bị từ chối.
  const backgroundAllowed = canUseBackground(body, files.length);
  const backgroundKey = backgroundAllowed ? pickedBackground : null;

  const refreshLists = () => {
    void queryClient.invalidateQueries({ queryKey: FEED_KEY });
    void queryClient.invalidateQueries({ queryKey: FEED_STATS_KEY });
  };

  const ensureCreated = async (): Promise<CreatedPost | null> => {
    if (created) return created;
    if (!group || !filled) return null;
    setStatus('Đang đăng bài...');
    const post = await feedApi.createPost(group.id, { title, body, label, backgroundKey });
    const next = { id: post.id, workspaceId: group.id };
    setCreated(next);
    return next;
  };

  const publish = async (): Promise<CreatedPost | null> => {
    const post = await ensureCreated();
    if (!post) return null;
    const outcome = await uploadAll(post, files, (n) => setStatus(`Đang gửi tệp ${n}/${files.length}...`));
    setFiles(outcome.failed);
    refreshLists();
    if (outcome.failed.length === 0) return post;
    setError(`Bài đã đăng, nhưng còn ${outcome.failed.length} tệp chưa gửi được: ${outcome.reason}`);
    return null;
  };

  /** Đăng bài rồi gửi tệp; null khi còn việc người dùng phải xử lý. */
  const submit = async (): Promise<CreatedPost | null> => {
    if (running.current) return null;
    running.current = true;
    setError(null);
    try {
      return await publish();
    } catch (cause) {
      setError(`Đăng bài thất bại: ${messageOf(cause)}`);
      return null;
    } finally {
      running.current = false;
      setStatus(null);
    }
  };

  const addFiles = (assets: readonly PickedAsset[]) => {
    const next = addAttachments(files, assets);
    setFiles(next.files);
    setError(next.rejected.length > 0 ? next.rejected.join('\n') : null);
  };

  return {
    ...draft,
    files,
    /** Bài đã đăng nhưng còn tệp chưa gửi được; null khi chưa đăng. */
    created,
    /** Việc đang chạy, để hiện cho người dùng; null khi đang rảnh. */
    status,
    error,
    canSubmit: status === null && (created !== null || (group !== undefined && filled)),
    dirty: title.trim() !== '' || body.trim() !== '' || files.length > 0,
    backgroundKey,
    canUseBackground: backgroundAllowed,
    pickBackground,
    addFiles,
    removeFile: (uri: string) => setFiles((old) => old.filter((file) => file.uri !== uri)),
    reportError: setError,
    submit,
  };
}

export type PostComposer = ReturnType<typeof usePostComposer>;
