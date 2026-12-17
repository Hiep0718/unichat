import { useMemo } from 'react';

import { CoverAssignmentProvider } from '../features/workspaces/cover-assignment';
import { useWorkspaces } from '../features/workspaces/workspace-hooks';

import type { ReactNode } from 'react';

/**
 * Decides once which picture and colour each Workspace wears, for everything
 * on screen together: the rail, the page and a post open over them. A group
 * drawn one colour in the rail and another in the feed would be worse than the
 * duplicates this replaces. The rail already loads this list, and React Query
 * hands every caller the same copy of it.
 */
export function WorkspaceCovers({ children }: { readonly children: ReactNode }) {
  const { data } = useWorkspaces();
  const workspaceIds = useMemo(() => (data?.content ?? []).map((workspace) => workspace.id), [data?.content]);
  return <CoverAssignmentProvider workspaceIds={workspaceIds}>{children}</CoverAssignmentProvider>;
}
