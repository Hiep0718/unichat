package com.unichat.core.workspace.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Gateway to invite-link storage.
 */
@Repository
public interface WorkspaceInviteRepository extends JpaRepository<WorkspaceInvite, UUID> {

    /**
     * Finds an invitation by the hash of the token presented.
     *
     * <p>Looked up by hash rather than by id because the hash is all that is
     * stored; the caller hashes what arrived and asks for the match.
     */
    Optional<WorkspaceInvite> findByTokenHash(String tokenHash);

    /** A workspace's invitations, newest first, for the owner's list. */
    List<WorkspaceInvite> findByWorkspaceIdOrderByCreatedAtDesc(UUID workspaceId);

    /**
     * Revokes every link of a workspace that could still be redeemed.
     *
     * <p>Run when the workspace drops to PRIVATE. Without it, a link issued
     * while the group was SHARED kept admitting people after the owner had
     * made the group theirs alone. Links that are already dead (revoked,
     * expired or spent) are left as they are, so the owner's list still says
     * why each one stopped.
     *
     * <p>One statement rather than a load-and-save loop: a group can hold many
     * links, and none of them is otherwise loaded in the transaction that
     * changes the visibility, so no managed entity goes stale.
     *
     * @param workspaceId the workspace whose links stop working
     * @param now         the revocation time, from the injected clock
     * @return how many links were revoked
     */
    @Modifying(flushAutomatically = true)
    @Query("UPDATE WorkspaceInvite i SET i.revokedAt = :now "
            + "WHERE i.workspaceId = :workspaceId AND i.revokedAt IS NULL "
            + "AND i.expiresAt > :now AND i.usedCount < i.maxUses")
    int revokeRedeemable(@Param("workspaceId") UUID workspaceId, @Param("now") Instant now);
}
