package com.unichat.core.workspace.api;

import java.util.UUID;

import com.unichat.core.workspace.domain.WorkspaceRole;

/**
 * One member as every other member of the group sees them.
 *
 * <p>The read-only counterpart of {@link WorkspaceMemberResponse}, which stays
 * the owner's: it carries each member's email address and who invited them,
 * and a member's address is not something everyone they share a group with
 * should be able to collect. What is here is what the Thành viên tab draws —
 * who someone is, their picture and what they may do.
 *
 * @param userId      the member
 * @param displayName name to show; null when the user row could not be read
 * @param hasAvatar   whether to fetch the member's picture or draw a letter
 * @param avatarColor chosen letter-avatar colour key, null to derive from the name
 * @param role        what the member may do in the group
 */
public record WorkspaceMemberDirectoryEntry(
        UUID userId,
        String displayName,
        boolean hasAvatar,
        String avatarColor,
        WorkspaceRole role
) {
}
