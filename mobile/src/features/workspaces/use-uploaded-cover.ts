import { useEffect, useState } from 'react';

import { loadWorkspaceCover } from './workspace-cover-cache';

/**
 * Ảnh bìa nhóm tự tải lên, hoặc null khi không có, chưa về hay tải hỏng.
 *
 * Mã nhóm được giữ cạnh ảnh: một thẻ được dùng lại cho nhóm khác sẽ không hiện
 * ảnh của nhóm trước trong một khung hình.
 */
export function useUploadedCover(workspaceId: string, hasCover: boolean, version = ''): string | null {
  const [loaded, setLoaded] = useState<{ id: string; uri: string } | null>(null);

  useEffect(() => {
    if (!hasCover) return undefined;
    let cancelled = false;
    void loadWorkspaceCover(workspaceId, version).then((uri) => {
      if (!cancelled && uri) setLoaded({ id: workspaceId, uri });
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, hasCover, version]);

  return hasCover && loaded?.id === workspaceId ? loaded.uri : null;
}
