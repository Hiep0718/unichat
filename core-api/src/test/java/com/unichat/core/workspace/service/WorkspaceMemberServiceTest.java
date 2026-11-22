package com.unichat.core.workspace.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.ConflictError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.common.error.ValidationError;
import com.unichat.core.user.domain.SystemRole;
import com.unichat.core.user.domain.User;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.user.domain.UserStatus;
import com.unichat.core.workspace.api.AddWorkspaceMemberRequest;
import com.unichat.core.workspace.api.WorkspaceMemberDirectoryEntry;
import com.unichat.core.workspace.domain.Workspace;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRepository;
import com.unichat.core.workspace.domain.WorkspaceRole;
import com.unichat.core.workspace.domain.WorkspaceVisibility;

class WorkspaceMemberServiceTest {

    private WorkspaceRepository workspaceRepository;
    private WorkspaceMemberRepository workspaceMemberRepository;
    private UserRepository userRepository;
    private WorkspaceMemberService workspaceMemberService;

    @BeforeEach
    void setUp() {
        workspaceRepository = mock(WorkspaceRepository.class);
        workspaceMemberRepository = mock(WorkspaceMemberRepository.class);
        userRepository = mock(UserRepository.class);
        workspaceMemberService = new WorkspaceMemberService(workspaceRepository, workspaceMemberRepository, userRepository);
    }

    @Test
    void shouldAddMemberSuccessfullyWhenOwner() {
        var ownerId = UUID.randomUUID();
        var workspaceId = UUID.randomUUID();
        var targetUserId = UUID.randomUUID();
        var email = "student@unichat.edu.vn";

        var workspace = new Workspace(workspaceId, ownerId, "Class Workspace", "", WorkspaceVisibility.SHARED, false, Instant.now());
        var ownerMember = new WorkspaceMember(workspaceId, ownerId, WorkspaceRole.OWNER, WorkspaceMemberStatus.ACTIVE, ownerId);
        var targetUser = new User(targetUserId, email, "hashed_pass", SystemRole.USER, UserStatus.ACTIVE, Instant.now());

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, ownerId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(ownerMember));
        when(userRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(targetUser));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, targetUserId)).thenReturn(Optional.empty());

        var request = new AddWorkspaceMemberRequest(email, WorkspaceRole.EDITOR);

        var response = workspaceMemberService.addMember(ownerId, workspaceId, request);

        assertNotNull(response);
        assertEquals(email, response.email());
        assertEquals(WorkspaceRole.EDITOR, response.role());
        verify(workspaceMemberRepository).save(any(WorkspaceMember.class));
    }

    @Test
    void shouldRefuseAddingAMemberToAPrivateWorkspace() {
        var ownerId = UUID.randomUUID();
        var workspaceId = UUID.randomUUID();

        var workspace = new Workspace(workspaceId, ownerId, "Sổ tay cá nhân", "", WorkspaceVisibility.PRIVATE, false, Instant.now());
        var ownerMember = new WorkspaceMember(workspaceId, ownerId, WorkspaceRole.OWNER, WorkspaceMemberStatus.ACTIVE, ownerId);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, ownerId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(ownerMember));

        var request = new AddWorkspaceMemberRequest("colleague@unichat.edu.vn", WorkspaceRole.VIEWER);

        assertThrows(ValidationError.class,
                () -> workspaceMemberService.addMember(ownerId, workspaceId, request));
        // Refused before the account is even looked up, so a private workspace
        // cannot be used to probe which email addresses are registered.
        verify(userRepository, never()).findByEmailIgnoreCase(any());
        verify(workspaceMemberRepository, never()).save(any(WorkspaceMember.class));
    }

    @Test
    void shouldThrowAuthorizationErrorWhenNonOwnerAddsMember() {
        var editorId = UUID.randomUUID();
        var workspaceId = UUID.randomUUID();
        var workspace = new Workspace(workspaceId, UUID.randomUUID(), "Class Workspace", "", WorkspaceVisibility.PRIVATE, false, Instant.now());
        var editorMember = new WorkspaceMember(workspaceId, editorId, WorkspaceRole.EDITOR, WorkspaceMemberStatus.ACTIVE, editorId);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, editorId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(editorMember));

        var request = new AddWorkspaceMemberRequest("member@unichat.edu.vn", WorkspaceRole.VIEWER);

        assertThrows(AuthorizationError.class, () -> workspaceMemberService.addMember(editorId, workspaceId, request));
    }

    @Test
    void shouldThrowConflictErrorWhenUserIsAlreadyActiveMember() {
        var ownerId = UUID.randomUUID();
        var workspaceId = UUID.randomUUID();
        var existingUserId = UUID.randomUUID();
        var email = "existing@unichat.edu.vn";

        var workspace = new Workspace(workspaceId, ownerId, "Class Workspace", "", WorkspaceVisibility.SHARED, false, Instant.now());
        var ownerMember = new WorkspaceMember(workspaceId, ownerId, WorkspaceRole.OWNER, WorkspaceMemberStatus.ACTIVE, ownerId);
        var existingUser = new User(existingUserId, email, "hashed_pass", SystemRole.USER, UserStatus.ACTIVE, Instant.now());
        var activeMember = new WorkspaceMember(workspaceId, existingUserId, WorkspaceRole.VIEWER, WorkspaceMemberStatus.ACTIVE, ownerId);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, ownerId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(ownerMember));
        when(userRepository.findByEmailIgnoreCase(email)).thenReturn(Optional.of(existingUser));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, existingUserId)).thenReturn(Optional.of(activeMember));

        var request = new AddWorkspaceMemberRequest(email, WorkspaceRole.EDITOR);

        assertThrows(ConflictError.class, () -> workspaceMemberService.addMember(ownerId, workspaceId, request));
    }

    @Test
    void shouldRemoveMemberSuccessfully() {
        var ownerId = UUID.randomUUID();
        var workspaceId = UUID.randomUUID();
        var targetUserId = UUID.randomUUID();

        var workspace = new Workspace(workspaceId, ownerId, "Class Workspace", "", WorkspaceVisibility.PRIVATE, false, Instant.now());
        var ownerMember = new WorkspaceMember(workspaceId, ownerId, WorkspaceRole.OWNER, WorkspaceMemberStatus.ACTIVE, ownerId);
        var targetMember = new WorkspaceMember(workspaceId, targetUserId, WorkspaceRole.VIEWER, WorkspaceMemberStatus.ACTIVE, ownerId);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, ownerId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(ownerMember));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, targetUserId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(targetMember));

        workspaceMemberService.removeMember(ownerId, workspaceId, targetUserId);

        assertEquals(WorkspaceMemberStatus.REVOKED, targetMember.getStatus());
        verify(workspaceMemberRepository).save(targetMember);
    }

    /* ---------- Directory: what every member sees ---------- */

    @Test
    void shouldShowAViewerWhoIsInTheGroupWithoutRevealingAnyAddress() {
        // Arrange: a viewer is refused the owner's list, but not this one.
        var workspaceId = UUID.randomUUID();
        var owner = user("chu.nhom@unichat.edu.vn", "Chủ nhóm");
        var viewer = user("nguoi.xem@unichat.edu.vn", "Người xem");
        givenActiveMembers(workspaceId,
                member(workspaceId, owner, WorkspaceRole.OWNER),
                member(workspaceId, viewer, WorkspaceRole.VIEWER));
        when(userRepository.findAllById(any())).thenReturn(List.of(owner, viewer));

        // Act
        List<WorkspaceMemberDirectoryEntry> directory =
                workspaceMemberService.getDirectory(viewer.getId(), workspaceId);

        // Assert
        assertEquals(2, directory.size());
        assertEquals("Chủ nhóm", directory.get(0).displayName());
        // The record has no email component at all; nothing to leak by mistake.
        assertEquals(5, WorkspaceMemberDirectoryEntry.class.getRecordComponents().length);
    }

    @Test
    void shouldListOwnersThenEditorsThenViewersAlphabeticallyWithinEach() {
        // Arrange
        var workspaceId = UUID.randomUUID();
        var viewerB = user("b@unichat.edu.vn", "Bình");
        var owner = user("o@unichat.edu.vn", "Zoe");
        var viewerA = user("a@unichat.edu.vn", "an");
        var editor = user("e@unichat.edu.vn", "Yến");
        givenActiveMembers(workspaceId,
                member(workspaceId, viewerB, WorkspaceRole.VIEWER),
                member(workspaceId, owner, WorkspaceRole.OWNER),
                member(workspaceId, viewerA, WorkspaceRole.VIEWER),
                member(workspaceId, editor, WorkspaceRole.EDITOR));
        when(userRepository.findAllById(any())).thenReturn(List.of(viewerB, owner, viewerA, editor));

        // Act
        var names = workspaceMemberService.getDirectory(viewerA.getId(), workspaceId).stream()
                .map(WorkspaceMemberDirectoryEntry::displayName)
                .toList();

        // Assert
        assertEquals(List.of("Zoe", "Yến", "an", "Bình"), names);
    }

    @Test
    void shouldAnswerSomeoneOutsideTheGroupAsIfItDidNotExist() {
        // Arrange
        var workspaceId = UUID.randomUUID();
        var outsiderId = UUID.randomUUID();
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, outsiderId, WorkspaceMemberStatus.ACTIVE)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NotFoundError.class,
                () -> workspaceMemberService.getDirectory(outsiderId, workspaceId));
        verify(workspaceMemberRepository, never()).findByWorkspaceIdAndStatus(any(), any());
    }

    @Test
    void shouldStillListAMemberWhoseAccountCouldNotBeRead() {
        // Arrange
        var workspaceId = UUID.randomUUID();
        var viewer = user("v@unichat.edu.vn", "Vân");
        var ghostId = UUID.randomUUID();
        var ghost = new WorkspaceMember(workspaceId, ghostId, WorkspaceRole.EDITOR,
                WorkspaceMemberStatus.ACTIVE, null);
        givenActiveMembers(workspaceId, member(workspaceId, viewer, WorkspaceRole.VIEWER), ghost);
        when(userRepository.findAllById(any())).thenReturn(List.of(viewer));

        // Act
        var directory = workspaceMemberService.getDirectory(viewer.getId(), workspaceId);

        // Assert
        assertEquals(2, directory.size());
        assertEquals(ghostId, directory.get(0).userId());
        assertEquals(null, directory.get(0).displayName());
    }

    private static User user(String email, String name) {
        var user = new User(UUID.randomUUID(), email, "hash", SystemRole.USER, UserStatus.ACTIVE, Instant.now());
        user.rename(name);
        return user;
    }

    private static WorkspaceMember member(UUID workspaceId, User user, WorkspaceRole role) {
        return new WorkspaceMember(workspaceId, user.getId(), role, WorkspaceMemberStatus.ACTIVE, null);
    }

    /** Every listed member is active; each can see the directory. */
    private void givenActiveMembers(UUID workspaceId, WorkspaceMember... members) {
        var list = List.of(members);
        when(workspaceMemberRepository.findByWorkspaceIdAndStatus(workspaceId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(list);
        for (var member : list) {
            when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(
                    workspaceId, member.getUserId(), WorkspaceMemberStatus.ACTIVE))
                    .thenReturn(Optional.of(member));
        }
    }

    /* ---------- Leaving ---------- */

    @Test
    void shouldLetAMemberLeaveAGroupTheyJoined() {
        // Arrange
        var ownerId = UUID.randomUUID();
        var workspaceId = UUID.randomUUID();
        var viewer = user("v@unichat.edu.vn", "Vân");
        var workspace = new Workspace(workspaceId, ownerId, "Nhóm", "", WorkspaceVisibility.PUBLIC, false, Instant.now());
        var membership = member(workspaceId, viewer, WorkspaceRole.VIEWER);
        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, viewer.getId(), WorkspaceMemberStatus.ACTIVE)).thenReturn(Optional.of(membership));

        // Act
        workspaceMemberService.leave(viewer.getId(), workspaceId);

        // Assert
        assertEquals(WorkspaceMemberStatus.REVOKED, membership.getStatus());
        assertEquals(1L, workspace.getPermissionVersion());
        verify(workspaceMemberRepository).save(membership);
    }

    @Test
    void shouldNotLetTheOwnerLeaveTheirOwnGroup() {
        // Arrange: a group with no owner is one nobody can administer.
        var owner = user("o@unichat.edu.vn", "Chủ nhóm");
        var workspaceId = UUID.randomUUID();
        var workspace = new Workspace(workspaceId, owner.getId(), "Nhóm", "", WorkspaceVisibility.SHARED, false, Instant.now());
        var membership = member(workspaceId, owner, WorkspaceRole.OWNER);
        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, owner.getId(), WorkspaceMemberStatus.ACTIVE)).thenReturn(Optional.of(membership));

        // Act and Assert
        assertThrows(ConflictError.class, () -> workspaceMemberService.leave(owner.getId(), workspaceId));
        assertEquals(WorkspaceMemberStatus.ACTIVE, membership.getStatus());
        verify(workspaceMemberRepository, never()).save(any());
    }

    @Test
    void shouldAnswerSomeoneWhoIsNotInTheGroupAsIfItDidNotExist() {
        // Arrange
        var workspaceId = UUID.randomUUID();
        var outsiderId = UUID.randomUUID();
        var workspace = new Workspace(workspaceId, UUID.randomUUID(), "Nhóm", "", WorkspaceVisibility.PUBLIC, false, Instant.now());
        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, outsiderId, WorkspaceMemberStatus.ACTIVE)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NotFoundError.class, () -> workspaceMemberService.leave(outsiderId, workspaceId));
        verify(workspaceRepository, never()).save(any());
    }
}
