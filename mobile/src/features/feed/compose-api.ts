/** Những gì ô soạn bài hỏi máy chủ trong lúc người dùng đang gõ. */
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { fetchJson } from '../../lib/api-client';
import { useDebounced } from '../../lib/use-debounced';

import type { MentionableMember } from './mention';

/** Một bài có tiêu đề gần giống bài đang soạn. */
export interface SimilarPost {
  readonly id: string;
  readonly title: string;
  readonly replyCount: number;
  /** Đã có lời giải được chấp nhận. */
  readonly resolved: boolean;
}

export interface ComposeSuggestion {
  readonly similarPosts: SimilarPost[];
  /** Số tài liệu trợ lý được đọc trong Workspace này. */
  readonly documentCount: number;
}

const idSchema = z.string().uuid('Mã không hợp lệ');

const discussions = (workspaceId: string) => `/workspaces/${idSchema.parse(workspaceId)}/discussions`;

/** Các lời gọi của ô soạn bài. */
export const composeApi = {
  async fetchSuggestions(workspaceId: string, draft: string): Promise<ComposeSuggestion> {
    return fetchJson(`${discussions(workspaceId)}/suggestions?q=${encodeURIComponent(draft)}`);
  },

  async fetchMentionable(workspaceId: string): Promise<MentionableMember[]> {
    return fetchJson(`${discussions(workspaceId)}/mentionable-members`);
  },
};

/**
 * Bài tương tự và số tài liệu, theo tiêu đề đang gõ.
 *
 * Chỉ là trợ giúp: tải hỏng thì không hiện gì, không được chặn việc đăng bài.
 */
export function useComposeSuggestions(workspaceId: string | undefined, draft: string): ComposeSuggestion | undefined {
  const settled = useDebounced(draft);
  const { data } = useQuery({
    queryKey: ['compose-suggestions', workspaceId, settled],
    queryFn: () => composeApi.fetchSuggestions(workspaceId ?? '', settled),
    enabled: workspaceId !== undefined,
    retry: false,
    // Giữ kết quả cũ trong lúc gõ để khung không nháy, nhưng không mang gợi ý
    // của Workspace này sang Workspace khác.
    placeholderData: (previous, query) => (query?.queryKey[1] === workspaceId ? previous : undefined),
  });
  return data;
}

/** Thành viên nhắc được; tải hỏng thì gõ tay vẫn nhắc được. */
export function useMentionableMembers(workspaceId: string | undefined): readonly MentionableMember[] {
  const { data } = useQuery({
    queryKey: ['mentionable-members', workspaceId],
    queryFn: () => composeApi.fetchMentionable(workspaceId ?? ''),
    enabled: workspaceId !== undefined,
    retry: false,
  });
  return data ?? [];
}
