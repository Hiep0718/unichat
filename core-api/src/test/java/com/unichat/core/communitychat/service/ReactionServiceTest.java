package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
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

import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.communitychat.api.ReactionRequest;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.Reaction;
import com.unichat.core.communitychat.domain.ReactionRepository;
import com.unichat.core.communitychat.domain.ReactionType;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRole;

class ReactionServiceTest {

    private final UUID userId = UUID.randomUUID();
    private final UUID workspaceId = UUID.randomUUID();
    private final UUID discussionId = UUID.randomUUID();

    private ReactionRepository reactionRepository;
    private DiscussionRepository discussionRepository;
    private DiscussionReplyRepository replyRepository;
    private WorkspaceMemberRepository memberRepository;
    private ReactionService service;
    private Discussion discussion;

    @BeforeEach
    void setUp() {
        reactionRepository = mock(ReactionRepository.class);
        discussionRepository = mock(DiscussionRepository.class);
        replyRepository = mock(DiscussionReplyRepository.class);
        memberRepository = mock(WorkspaceMemberRepository.class);
        service = new ReactionService(reactionRepository, discussionRepository, replyRepository, memberRepository);

        discussion = mock(Discussion.class);
        when(discussion.getWorkspaceId()).thenReturn(workspaceId);
        when(discussion.getStatus()).thenReturn("OPEN");
        when(discussionRepository.findById(discussionId)).thenReturn(Optional.of(discussion));
        when(reactionRepository.countByTypeForTargets(anyString(), any())).thenReturn(List.of());
        when(reactionRepository.findByUserIdAndTargetTypeAndTargetId(any(), any(), any()))
                .thenReturn(Optional.empty());
    }

    /* ---------- Who may react ---------- */

    @Test
    void shouldLetAMemberReactToAPostInTheirGroup() {
        // Arrange
        givenCallerIsMember();

        // Act
        var summary = service.toggleReaction(userId, onPost("LIKE"));

        // Assert
        assertEquals(ReactionType.LIKE, summary.myReaction());
        verify(reactionRepository).save(any(Reaction.class));
    }

    @Test
    void shouldRefuseSomeoneOutsideTheGroupAsIfThePostDidNotExist() {
        // Arrange: signed in, holding a post id from a private group.
        when(memberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, userId, WorkspaceMemberStatus.ACTIVE)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NotFoundError.class, () -> service.toggleReaction(userId, onPost("LIKE")));
        verify(reactionRepository, never()).save(any());
        verify(reactionRepository, never()).countByTypeForTargets(anyString(), any());
    }

    @Test
    void shouldRefuseAReactionOnADeletedPost() {
        // Arrange
        givenCallerIsMember();
        when(discussion.getStatus()).thenReturn("DELETED");

        // Act and Assert
        assertThrows(NotFoundError.class, () -> service.toggleReaction(userId, onPost("LIKE")));
        verify(reactionRepository, never()).save(any());
    }

    @Test
    void shouldRefuseAReactionOnAnIdThatMatchesNothing() {
        // Arrange: previously this left a stray row against a random id.
        var unknown = UUID.randomUUID();
        when(discussionRepository.findById(unknown)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NotFoundError.class, () -> service.toggleReaction(userId,
                new ReactionRequest("DISCUSSION", unknown, "LIKE")));
        verify(reactionRepository, never()).save(any());
    }

    @Test
    void shouldCheckTheGroupOfThePostACommentBelongsTo() {
        // Arrange
        var replyId = UUID.randomUUID();
        var reply = mock(DiscussionReply.class);
        when(reply.getDiscussionId()).thenReturn(discussionId);
        when(replyRepository.findById(replyId)).thenReturn(Optional.of(reply));
        when(memberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, userId, WorkspaceMemberStatus.ACTIVE)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NotFoundError.class, () -> service.toggleReaction(userId,
                new ReactionRequest("DISCUSSION_REPLY", replyId, "LIKE")));
    }

    /* ---------- Changing and removing ---------- */

    @Test
    void shouldChangeTheKindOfReactionOnTheSameRowInsteadOfReplacingIt() {
        // Arrange: delete-then-insert met the unique key before the delete ran.
        givenCallerIsMember();
        var existing = new Reaction(UUID.randomUUID(), userId, "DISCUSSION", discussionId, "LIKE", Instant.now());
        when(reactionRepository.findByUserIdAndTargetTypeAndTargetId(userId, "DISCUSSION", discussionId))
                .thenReturn(Optional.of(existing));

        // Act
        var summary = service.toggleReaction(userId, onPost("LOVE"));

        // Assert
        assertEquals("LOVE", existing.getReactionType());
        assertEquals(ReactionType.LOVE, summary.myReaction());
        verify(reactionRepository).save(existing);
        verify(reactionRepository, never()).delete(any());
        verify(discussion, never()).adjustVoteScore(org.mockito.ArgumentMatchers.anyInt());
    }

    @Test
    void shouldRemoveTheReactionWhenTheSameKindIsChosenAgain() {
        // Arrange
        givenCallerIsMember();
        var existing = new Reaction(UUID.randomUUID(), userId, "DISCUSSION", discussionId, "LIKE", Instant.now());
        when(reactionRepository.findByUserIdAndTargetTypeAndTargetId(userId, "DISCUSSION", discussionId))
                .thenReturn(Optional.of(existing));

        // Act
        var summary = service.toggleReaction(userId, onPost("LIKE"));

        // Assert
        assertEquals(null, summary.myReaction());
        verify(reactionRepository).delete(existing);
        verify(discussion).adjustVoteScore(-1);
    }

    private void givenCallerIsMember() {
        when(memberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, userId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(new WorkspaceMember(
                        workspaceId, userId, WorkspaceRole.VIEWER, WorkspaceMemberStatus.ACTIVE, null)));
    }

    private ReactionRequest onPost(String type) {
        return new ReactionRequest("DISCUSSION", discussionId, type);
    }
}
