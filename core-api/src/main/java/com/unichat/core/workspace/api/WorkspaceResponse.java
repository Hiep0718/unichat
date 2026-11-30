package com.unichat.core.workspace.api;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.unichat.core.workspace.domain.Workspace;
import com.unichat.core.workspace.domain.WorkspaceRole;
import com.unichat.core.workspace.domain.WorkspaceTopic;
import com.unichat.core.workspace.domain.WorkspaceVisibility;

/**
 * Output representation of a workspace including aggregated stats
 * and the requesting user's role within that workspace.
 */
public record WorkspaceResponse(
    UUID id,
    UUID ownerId,
    String name,
    String description,
    WorkspaceVisibility visibility,
    boolean cloudAllowed,
    long documentCount,
    /** Processed documents currently indexed and ready for AI retrieval. */
    long readyDocumentCount,
    long memberCount,
    /** Posts in the last week, so a dormant group reads as dormant. */
    long recentPostCount,
    /** Every live post, however old; what the "Bài viết" tab badge counts. */
    long postCount,
    /** A few members to draw as faces on the card, owners first. */
    List<WorkspaceCardStats.MemberFace> faces,
    /** What the group is about. Empty for groups that predate topics. */
    List<WorkspaceTopic> topics,
    /** True when a cover was uploaded; otherwise the card draws a gradient. */
    boolean hasCover,
    long version,
    Instant createdAt,
    Instant updatedAt,
    WorkspaceRole userRole
) {
    /**
     * Maps a Workspace entity to a response, carrying the card statistics
     * gathered for the whole page.
     *
     * @param workspace the workspace entity
     * @param stats     counts and faces for this workspace, never null
     * @param userRole  role of the requesting user, null if not a member
     */
    public static WorkspaceResponse from(
            Workspace workspace,
            WorkspaceCardStats stats,
            WorkspaceRole userRole) {
        return new WorkspaceResponse(
            workspace.getId(),
            workspace.getOwnerId(),
            workspace.getName(),
            workspace.getDescription(),
            workspace.getVisibility(),
            workspace.isCloudAllowed(),
            stats.documentCount(),
            stats.readyDocumentCount(),
            stats.memberCount(),
            stats.recentPostCount(),
            stats.postCount(),
            stats.faces(),
            stats.topics(),
            workspace.hasCoverImage(),
            workspace.getVersion(),
            workspace.getCreatedAt(),
            workspace.getUpdatedAt(),
            userRole
        );
    }
}
