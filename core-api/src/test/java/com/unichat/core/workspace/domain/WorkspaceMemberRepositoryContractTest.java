package com.unichat.core.workspace.domain;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;

/**
 * The membership lookups every module authorizes with must skip deleted groups.
 *
 * <p>Deleting a workspace only moves it to DELETING and leaves its memberships,
 * so a plain derived query kept treating its members as members: the group's
 * posts stayed in Bảng tin and new ones could still be written (report item
 * W3). The filter lives in these two queries; this fails if either goes back
 * to a derived query without it.
 */
class WorkspaceMemberRepositoryContractTest {

    @Test
    void shouldOnlyFindMembershipsInLiveWorkspacesWhenAuthorizing() throws NoSuchMethodException {
        // Arrange, Act
        Query query = WorkspaceMemberRepository.class
                .getMethod("findByWorkspaceIdAndUserIdAndStatus", UUID.class, UUID.class, WorkspaceMemberStatus.class)
                .getAnnotation(Query.class);

        // Assert
        assertNotNull(query, "must be an explicit query, not a derived one");
        assertTrue(query.value().contains(WorkspaceMemberRepository.LIVE_WORKSPACE));
    }

    @Test
    void shouldOnlyListAUsersMembershipsInLiveWorkspaces() throws NoSuchMethodException {
        // Arrange, Act
        Query query = WorkspaceMemberRepository.class
                .getMethod("findByUserIdAndStatus", UUID.class, WorkspaceMemberStatus.class)
                .getAnnotation(Query.class);

        // Assert
        assertNotNull(query, "must be an explicit query, not a derived one");
        assertTrue(query.value().contains(WorkspaceMemberRepository.LIVE_WORKSPACE));
    }

    @Test
    void shouldTreatOnlyActiveWorkspacesAsLive() {
        // Assert: DELETING and DELETED groups are both excluded.
        assertTrue(WorkspaceMemberRepository.LIVE_WORKSPACE.contains("WorkspaceStatus.ACTIVE"));
    }
}
