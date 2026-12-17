package com.unichat.core.workspace.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Persistence layer for workspace membership connections.
 */
public interface WorkspaceMemberRepository extends JpaRepository<WorkspaceMember, WorkspaceMemberId> {

    /** Restricts a membership query to workspaces that have not been deleted. */
    String LIVE_WORKSPACE = "AND EXISTS (SELECT 1 FROM Workspace w WHERE w.id = m.workspaceId "
            + "AND w.status = com.unichat.core.workspace.domain.WorkspaceStatus.ACTIVE)";

    /**
     * Finds active members of a workspace.
     *
     * @param workspaceId workspace ID
     * @param status membership status
     * @return list of matching members
     */
    List<WorkspaceMember> findByWorkspaceIdAndStatus(UUID workspaceId, WorkspaceMemberStatus status);

    /**
     * A user's memberships with the given status, in workspaces that are still
     * ACTIVE.
     *
     * <p>Deleting a workspace only moves it to DELETING; its memberships stay.
     * Without the workspace filter a deleted group kept feeding its posts into
     * Bảng tin and search, kept its members in each other's Work Chat
     * contacts, and kept counting as a shared group on profiles. Every caller
     * wants live groups only, so the filter lives here rather than in each.
     */
    @Query("SELECT m FROM WorkspaceMember m WHERE m.userId = :userId AND m.status = :status "
            + LIVE_WORKSPACE)
    List<WorkspaceMember> findByUserIdAndStatus(@Param("userId") UUID userId,
                                                @Param("status") WorkspaceMemberStatus status);

    /**
     * Finds membership by workspace and user ID.
     */
    Optional<WorkspaceMember> findByWorkspaceIdAndUserId(UUID workspaceId, UUID userId);

    /**
     * Finds a membership for authorization checks, in a workspace that is
     * still ACTIVE.
     *
     * <p>The name is kept from the derived query this replaced, because some
     * fifteen services call it. What changed is the workspace filter: a member
     * of a deleted (DELETING) group is no longer treated as a member, so the
     * group can no longer be opened, posted to, commented on, reacted to or
     * uploaded into. Report item W3.
     */
    @Query("SELECT m FROM WorkspaceMember m WHERE m.workspaceId = :workspaceId "
            + "AND m.userId = :userId AND m.status = :status " + LIVE_WORKSPACE)
    Optional<WorkspaceMember> findByWorkspaceIdAndUserIdAndStatus(@Param("workspaceId") UUID workspaceId,
                                                                  @Param("userId") UUID userId,
                                                                  @Param("status") WorkspaceMemberStatus status);

    /**
     * Counts members per workspace for a page of workspaces.
     *
     * @return rows of {workspaceId, count}; a workspace with none is absent
     */
    @Query("SELECT m.workspaceId, COUNT(m) FROM WorkspaceMember m "
            + "WHERE m.workspaceId IN :workspaceIds AND m.status = :status "
            + "GROUP BY m.workspaceId")
    List<Object[]> countGroupedByWorkspaceIds(@Param("workspaceIds") List<UUID> workspaceIds,
                                             @Param("status") WorkspaceMemberStatus status);

    /**
     * Picks a few members of each workspace to show as faces on its card.
     *
     * <p>Ranked inside the query so the limit applies per workspace: fetching
     * every member of every listed group and trimming in Java would read the
     * whole membership table for a page of large groups.
     *
     * @return rows of {workspaceId, userId, displayName, hasAvatar, avatarColor},
     *         owners first, then by name
     */
    @Query(value = "SELECT workspace_id, user_id, display_name, has_avatar, avatar_color FROM ("
            + "  SELECT m.workspace_id, u.id AS user_id, u.display_name,"
            + "         (u.avatar_storage_key IS NOT NULL) AS has_avatar, u.avatar_color,"
            + "         ROW_NUMBER() OVER ("
            + "             PARTITION BY m.workspace_id"
            + "             ORDER BY CASE m.role WHEN 'OWNER' THEN 0 WHEN 'EDITOR' THEN 1 ELSE 2 END,"
            + "                      u.display_name"
            + "         ) AS rn"
            + "  FROM workspace_members m JOIN users u ON u.id = m.user_id"
            + "  WHERE m.workspace_id IN :workspaceIds AND m.status = 'ACTIVE'"
            + ") ranked WHERE rn <= :perWorkspace",
            nativeQuery = true)
    List<Object[]> findFacesForWorkspaces(@Param("workspaceIds") List<UUID> workspaceIds,
                                          @Param("perWorkspace") int perWorkspace);

    /**
     * Counts members of a workspace by status.
     *
     * @param workspaceId workspace ID
     * @param status membership status to filter
     * @return count of matching members
     */
    long countByWorkspaceIdAndStatus(UUID workspaceId, WorkspaceMemberStatus status);
}
