import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { workspaceApi } from './workspace-api';

/**
 * Workspace công khai để khám phá, lọc theo một chủ đề hoặc tất cả.
 *
 * Danh sách cũ ở lại trong lúc chủ đề mới đang tải, để màn không nháy trắng
 * mỗi lần đổi chip.
 *
 * @param topic tên chủ đề, null là mọi chủ đề
 */
export function useExploreWorkspaces(topic: string | null) {
  return useQuery({
    queryKey: ['workspaces', 'explore', topic ?? 'ALL'],
    queryFn: async () => {
      const page = await workspaceApi.getExploreWorkspaces({ page: 0, size: 20, ...(topic ? { topic } : {}) });
      return page.content ?? [];
    },
    placeholderData: keepPreviousData,
  });
}
