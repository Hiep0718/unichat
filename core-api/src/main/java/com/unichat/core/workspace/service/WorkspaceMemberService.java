package com.unichat.core.workspace.service;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.ConflictError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.user.domain.AvatarColor;
import com.unichat.core.user.domain.User;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workspace.api.AddWorkspaceMemberRequest;
import com.unichat.core.workspace.api.UpdateWorkspaceMemberRequest;
import com.unichat.core.workspace.api.WorkspaceMemberDirectoryEntry;
import com.unichat.core.workspace.api.WorkspaceMemberResponse;
import com.unichat.core.workspace.domain.Workspace;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRepository;
import com.unichat.core.workspace.domain.WorkspaceRole;

/**
 * Service orchestrating workspace membership management and role updates.
 */
@Service
public class WorkspaceMemberService {

    /** Role in declaration order (OWNER, EDITOR, VIEWER), then name. */
    private static final Comparator<WorkspaceMemberDirectoryEntry> DIRECTORY_ORDER =
            Comparator.comparing(WorkspaceMemberDirectoryEntry::role)
                    .thenComparing(entry -> entry.displayName() == null ? "" : entry.displayName(),
                            String.CASE_INSENSITIVE_ORDER);

    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final UserRepository userRepository;

    public WorkspaceMemberService(
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            UserRepository userRepository) {
        this.workspaceRepository = workspaceRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.userRepository = userRepository;
    }

    /**
     * Lists active members of a workspace.
     */
    @Transactional(readOnly = true)
    public List<WorkspaceMemberResponse> getMembers(UUID currentUserId, UUID workspaceId) {
        Workspace workspace = validateOwnerAccess(currentUserId, workspaceId);

        List<WorkspaceMember> members = workspaceMemberRepository
                .findByWorkspaceIdAndStatus(workspace.getId(), WorkspaceMemberStatus.ACTIVE);

        List<UUID> userIds = members.stream().map(WorkspaceMember::getUserId).toList();
        // The whole user, not just the address: the list draws each member's
        // avatar, and these are already loaded, so it costs no further query.
        Map<UUID, User> userMap = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, user -> user));

        return members.stream()
                .map(m -> toResponse(m, userMap.get(m.getUserId())))
                .toList();
    }

    /**
     * Lists who is in a workspace, for any of its members.
     *
     * <p>The Thành viên tab is shown to everyone in a group, but
     * {@link #getMembers} is the owner's management view and refused everyone
     * else, so an editor or viewer opened the tab to an error and an empty
     * list beside a member count. This answers what the tab shows and nothing
     * the owner's view adds: no email addresses, no inviter.
     *
     * <p>Owners first, then editors, then viewers, alphabetical within each,
     * so the people to ask about the group head the list.
     *
     * @throws NotFoundError if the caller is not an active member, the same
     *                       answer as for a workspace that does not exist
     */
    @Transactional(readOnly = true)
    public List<WorkspaceMemberDirectoryEntry> getDirectory(UUID currentUserId, UUID workspaceId) {
        workspaceMemberRepository
                .findByWorkspaceIdAndUserIdAndStatus(workspaceId, currentUserId, WorkspaceMemberStatus.ACTIVE)
                .orElseThrow(() -> new NotFoundError("Workspace không tồn tại"));

        List<WorkspaceMember> members = workspaceMemberRepository
                .findByWorkspaceIdAndStatus(workspaceId, WorkspaceMemberStatus.ACTIVE);
        Map<UUID, User> users = userRepository
                .findAllById(members.stream().map(WorkspaceMember::getUserId).toList()).stream()
                .collect(Collectors.toMap(User::getId, user -> user));

        return members.stream()
                .map(member -> toDirectoryEntry(member, users.get(member.getUserId())))
                .sorted(DIRECTORY_ORDER)
                .toList();
    }

    /**
     * Adds a new member to a workspace by email.
     *
     * @throws com.unichat.core.common.error.ValidationError when the workspace
     *         is PRIVATE, which by definition holds nobody but its owner
     */
    @Transactional
    public WorkspaceMemberResponse addMember(UUID currentUserId, UUID workspaceId, AddWorkspaceMemberRequest request) {
        Workspace workspace = validateOwnerAccess(currentUserId, workspaceId);
        WorkspaceVisibilityPolicy.requireCanAddMember(workspace.getVisibility());

        User targetUser = userRepository.findByEmailIgnoreCase(request.email())
                .orElseThrow(() -> new NotFoundError("Không tìm thấy người dùng với email này"));

        workspaceMemberRepository.findByWorkspaceIdAndUserId(workspaceId, targetUser.getId())
                .ifPresent(existing -> {
                    if (WorkspaceMemberStatus.ACTIVE.equals(existing.getStatus())) {
                        throw new ConflictError("Người dùng đã là thành viên của workspace");
                    }
                });

        WorkspaceMember member = new WorkspaceMember(
                workspaceId,
                targetUser.getId(),
                request.role(),
                WorkspaceMemberStatus.ACTIVE,
                currentUserId
        );

        workspaceMemberRepository.save(member);
        workspace.incrementPermissionVersion();
        workspaceRepository.save(workspace);

        return toResponse(member, targetUser);
    }

    /**
     * Updates a member's role in a workspace.
     */
    @Transactional
    public WorkspaceMemberResponse updateMemberRole(
            UUID currentUserId, UUID workspaceId, UUID targetUserId, UpdateWorkspaceMemberRequest request) {
        Workspace workspace = validateOwnerAccess(currentUserId, workspaceId);

        if (workspace.getOwnerId().equals(targetUserId) && !WorkspaceRole.OWNER.equals(request.role())) {
            throw new AuthorizationError("Không thể thay đổi vai trò của Chủ sở hữu chính");
        }

        WorkspaceMember member = workspaceMemberRepository
                .findByWorkspaceIdAndUserIdAndStatus(workspaceId, targetUserId, WorkspaceMemberStatus.ACTIVE)
                .orElseThrow(() -> new NotFoundError("Thành viên không tồn tại trong workspace"));

        member.setRole(request.role());
        workspaceMemberRepository.save(member);

        workspace.incrementPermissionVersion();
        workspaceRepository.save(workspace);

        User targetUser = userRepository.findById(targetUserId).orElse(null);
        return toResponse(member, targetUser);
    }

    /**
     * Removes a member from a workspace.
     */
    @Transactional
    public void removeMember(UUID currentUserId, UUID workspaceId, UUID targetUserId) {
        Workspace workspace = validateOwnerAccess(currentUserId, workspaceId);

        if (workspace.getOwnerId().equals(targetUserId)) {
            throw new AuthorizationError("Không thể xóa Chủ sở hữu khỏi workspace");
        }

        WorkspaceMember member = workspaceMemberRepository
                .findByWorkspaceIdAndUserIdAndStatus(workspaceId, targetUserId, WorkspaceMemberStatus.ACTIVE)
                .orElseThrow(() -> new NotFoundError("Thành viên không tồn tại trong workspace"));

        member.setStatus(WorkspaceMemberStatus.REVOKED);
        workspaceMemberRepository.save(member);

        workspace.incrementPermissionVersion();
        workspaceRepository.save(workspace);
    }

    /**
     * Takes the caller out of a workspace they belong to.
     *
     * <p>Removing a member used to be the owner's alone, so someone who had
     * joined a public group could only leave by asking its owner. The owner of
     * record cannot leave: a group with no owner is one nobody can administer,
     * and handing it over is a separate act that does not exist yet.
     *
     * @throws NotFoundError if the caller is not an active member, the same
     *                       answer as for a workspace that does not exist
     * @throws ConflictError if the caller is the workspace's owner
     */
    @Transactional
    public void leave(UUID currentUserId, UUID workspaceId) {
        Workspace workspace = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new NotFoundError("Workspace không tồn tại"));
        WorkspaceMember member = workspaceMemberRepository
                .findByWorkspaceIdAndUserIdAndStatus(workspaceId, currentUserId, WorkspaceMemberStatus.ACTIVE)
                .orElseThrow(() -> new NotFoundError("Workspace không tồn tại"));

        if (workspace.getOwnerId().equals(currentUserId)) {
            throw new ConflictError("Chủ sở hữu không thể rời Workspace. Hãy xóa Workspace nếu không còn dùng.");
        }

        member.setStatus(WorkspaceMemberStatus.REVOKED);
        workspaceMemberRepository.save(member);
        workspace.incrementPermissionVersion();
        workspaceRepository.save(workspace);
    }

    private Workspace validateOwnerAccess(UUID currentUserId, UUID workspaceId) {
        Workspace workspace = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new NotFoundError("Workspace không tồn tại"));

        WorkspaceMember currentMember = workspaceMemberRepository
                .findByWorkspaceIdAndUserIdAndStatus(workspaceId, currentUserId, WorkspaceMemberStatus.ACTIVE)
                .orElseThrow(() -> new NotFoundError("Workspace không tồn tại"));

        if (!WorkspaceRole.OWNER.equals(currentMember.getRole())) {
            throw new AuthorizationError("Chỉ chủ sở hữu mới có quyền quản lý thành viên");
        }

        return workspace;
    }

    /** One membership as other members see it; no address, no inviter. */
    private static WorkspaceMemberDirectoryEntry toDirectoryEntry(WorkspaceMember member, User user) {
        if (user == null) {
            return new WorkspaceMemberDirectoryEntry(member.getUserId(), null, false, null, member.getRole());
        }
        AvatarColor colour = user.getAvatarColor();
        return new WorkspaceMemberDirectoryEntry(
                member.getUserId(),
                user.getDisplayName(),
                user.hasAvatarImage(),
                colour == null ? null : colour.key(),
                member.getRole());
    }

    /**
     * Maps one membership with the identity shown beside it.
     *
     * <p>A member whose user row could not be read still appears, because a
     * membership that exists is a fact the owner should see; it simply carries
     * no name or picture.
     *
     * @param user the member's user row, null when it could not be read
     */
    private WorkspaceMemberResponse toResponse(WorkspaceMember member, User user) {
        if (user == null) {
            return WorkspaceMemberResponse.from(member, "", null, false, null);
        }
        AvatarColor colour = user.getAvatarColor();
        return WorkspaceMemberResponse.from(
                member,
                user.getEmail(),
                user.getDisplayName(),
                user.hasAvatarImage(),
                colour == null ? null : colour.key());
    }
}
