/**
 * React Query hooks for workspace member data fetching and mutations.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  fetchMemberDirectory,
  getMembers,
  inviteMember,
  removeMember,
  updateMemberRole,
} from './member-api';

import type { InviteMemberInput, MemberRole } from './member-schema';

/** Query key factory for member queries. */
const memberKeys = {
  all: (workspaceId: string) => ['workspaces', workspaceId, 'members'] as const,
  // Nested under `all`, so every mutation below refreshes it as well.
  directory: (workspaceId: string) => ['workspaces', workspaceId, 'members', 'directory'] as const,
};

/**
 * Fetches the owner's management list of active members, emails included.
 *
 * @param enabled false for anyone but the owner: the Core API refuses them,
 *                and asking anyway only produces an error to hide.
 */
export function useMembers(workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: memberKeys.all(workspaceId),
    queryFn: () => getMembers(workspaceId),
    enabled: !!workspaceId && enabled,
  });
}

/**
 * Fetches who is in the workspace as any member may see it: names, pictures
 * and roles, no email addresses.
 *
 * @param enabled false where the owner's list is loaded instead
 */
export function useMemberDirectory(workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: memberKeys.directory(workspaceId),
    queryFn: () => fetchMemberDirectory(workspaceId),
    enabled: !!workspaceId && enabled,
  });
}

/**
 * Mutation to invite a new member to the workspace.
 * Invalidates member list on success.
 */
export function useInviteMember(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: InviteMemberInput) => inviteMember(workspaceId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.all(workspaceId) });
    },
  });
}

/**
 * Mutation to update a workspace member's role.
 * Invalidates member list on success.
 */
export function useUpdateMemberRole(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: MemberRole }) =>
      updateMemberRole(workspaceId, userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.all(workspaceId) });
    },
  });
}

/**
 * Mutation to remove a member from the workspace.
 * Invalidates member list on success.
 */
export function useRemoveMember(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => removeMember(workspaceId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: memberKeys.all(workspaceId) });
    },
  });
}
