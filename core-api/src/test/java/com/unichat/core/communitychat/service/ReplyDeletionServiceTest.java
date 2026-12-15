package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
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

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.ReactionRepository;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRole;

/** Who may remove a comment, and what goes with it. */
class ReplyDeletionServiceTest {

    private final UUID workspaceId = UUID.randomUUID();
    private final UUID postId = UUID.randomUUID();
    private final UUID authorId = UUID.randomUUID();
    private final UUID otherId = UUID.randomUUID();

    private DiscussionRepository discussionRepository;
    private DiscussionReplyRepository replyRepository;
    private ReactionRepository reactionRepository;
    private WorkspaceMemberRepository memberRepository;
    private ReplyDeletionService service;
    private Discussion post;

    @BeforeEach
    void setUp() {
        discussionRepository = mock(DiscussionRepository.class);
        replyRepository = mock(DiscussionReplyRepository.class);
        reactionRepository = mock(ReactionRepository.class);
        memberRepository = mock(WorkspaceMemberRepository.class);
        service = new ReplyDeletionService(discussionRepository, replyRepository, reactionRepository,
                new ReplyLookup(discussionRepository, replyRepository, memberRepository));

        post = new Discussion(postId, workspaceId, authorId, "Index", "Nội dung", "QUESTION",
                false, "OPEN", Instant.now());
        when(discussionRepository.findById(postId)).thenReturn(Optional.of(post));
    }

    private void memberAs(UUID userId, WorkspaceRole role) {
        when(memberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, userId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(new WorkspaceMember(workspaceId, userId, role,
                        WorkspaceMemberStatus.ACTIVE, userId)));
    }

    private DiscussionReply reply(UUID writer, UUID parentId) {
        return new DiscussionReply(UUID.randomUUID(), postId, writer, "Bình luận", parentId, false, Instant.now());
    }

    /** Stores the thread so both the lookup and the branch walk see it. */
    private void thread(DiscussionReply... replies) {
        for (DiscussionReply each : replies) {
            when(replyRepository.findById(each.getId())).thenReturn(Optional.of(each));
            post.incrementReplyCount();
        }
        when(replyRepository.findByDiscussionIdOrderByCreatedAtAsc(postId)).thenReturn(List.of(replies));
    }

    @Test
    void shouldLetTheAuthorRemoveTheirOwnComment() {
        // Arrange
        memberAs(authorId, WorkspaceRole.VIEWER);
        DiscussionReply own = reply(authorId, null);
        thread(own);

        // Act
        int removed = service.deleteReply(workspaceId, postId, own.getId(), authorId);

        // Assert
        assertEquals(1, removed);
        verify(replyRepository).deleteAllByIdInBatch(List.of(own.getId()));
        verify(reactionRepository).deleteByTargetTypeAndTargetIdIn("DISCUSSION_REPLY", List.of(own.getId()));
        assertEquals(0, post.getReplyCount());
    }

    @Test
    void shouldLetAnEditorRemoveSomeoneElsesComment() {
        memberAs(otherId, WorkspaceRole.EDITOR);
        DiscussionReply theirs = reply(authorId, null);
        thread(theirs);

        service.deleteReply(workspaceId, postId, theirs.getId(), otherId);

        verify(replyRepository).deleteAllByIdInBatch(List.of(theirs.getId()));
    }

    @Test
    void shouldLetTheOwnerRemoveAnAssistantAnswer() {
        memberAs(otherId, WorkspaceRole.OWNER);
        DiscussionReply answer = reply(UUID.randomUUID(), null);
        thread(answer);

        service.deleteReply(workspaceId, postId, answer.getId(), otherId);

        verify(replyRepository).deleteAllByIdInBatch(List.of(answer.getId()));
    }

    @Test
    void shouldRefuseAViewerRemovingSomeoneElsesCommentAndRemoveNothing() {
        // Arrange
        memberAs(otherId, WorkspaceRole.VIEWER);
        DiscussionReply theirs = reply(authorId, null);
        thread(theirs);

        // Act, Assert
        assertThrows(AuthorizationError.class,
                () -> service.deleteReply(workspaceId, postId, theirs.getId(), otherId));
        verify(replyRepository, never()).deleteAllByIdInBatch(any());
        verify(reactionRepository, never()).deleteByTargetTypeAndTargetIdIn(anyString(), anyList());
    }

    @Test
    void shouldRefuseSomeoneOutsideTheGroup() {
        DiscussionReply theirs = reply(authorId, null);
        thread(theirs);

        assertThrows(AuthorizationError.class,
                () -> service.deleteReply(workspaceId, postId, theirs.getId(), otherId));
        verify(replyRepository, never()).deleteAllByIdInBatch(any());
    }

    @Test
    void shouldTreatACommentFromAnotherPostAsMissing() {
        // Arrange: the id is real, but it is on another post.
        memberAs(authorId, WorkspaceRole.OWNER);
        DiscussionReply elsewhere = new DiscussionReply(UUID.randomUUID(), UUID.randomUUID(), authorId,
                "Bình luận", null, false, Instant.now());
        when(replyRepository.findById(elsewhere.getId())).thenReturn(Optional.of(elsewhere));

        // Act, Assert
        assertThrows(NotFoundError.class,
                () -> service.deleteReply(workspaceId, postId, elsewhere.getId(), authorId));
    }

    @Test
    void shouldTreatACommentOnADeletedPostAsMissing() {
        memberAs(authorId, WorkspaceRole.OWNER);
        DiscussionReply own = reply(authorId, null);
        thread(own);
        post.markDeleted(Instant.now());

        assertThrows(NotFoundError.class,
                () -> service.deleteReply(workspaceId, postId, own.getId(), authorId));
    }

    @Test
    void shouldTreatAPostFromAnotherGroupAsMissing() {
        // Arrange: a member of this group naming a post that lives in another.
        memberAs(authorId, WorkspaceRole.OWNER);
        UUID foreignPost = UUID.randomUUID();
        when(discussionRepository.findById(foreignPost)).thenReturn(Optional.of(new Discussion(
                foreignPost, UUID.randomUUID(), authorId, "Khác", "", "QUESTION", false, "OPEN", Instant.now())));

        // Act, Assert
        assertThrows(NotFoundError.class,
                () -> service.deleteReply(workspaceId, foreignPost, UUID.randomUUID(), authorId));
    }

    @Test
    void shouldRemoveTheRepliesBeneathACommentAndLeaveItsNeighbours() {
        // Arrange: root → child → grandchild, and an unrelated comment beside it.
        memberAs(authorId, WorkspaceRole.VIEWER);
        DiscussionReply root = reply(authorId, null);
        DiscussionReply child = reply(otherId, root.getId());
        DiscussionReply grandchild = reply(otherId, child.getId());
        DiscussionReply neighbour = reply(otherId, null);
        thread(root, child, neighbour, grandchild);

        // Act
        int removed = service.deleteReply(workspaceId, postId, root.getId(), authorId);

        // Assert
        assertEquals(3, removed);
        verify(replyRepository).deleteAllByIdInBatch(List.of(root.getId(), child.getId(), grandchild.getId()));
        assertEquals(1, post.getReplyCount());
    }

    @Test
    void shouldReopenTheQuestionWhenItsAcceptedAnswerIsRemoved() {
        // Arrange: the accepted answer is a reply beneath the comment removed.
        memberAs(authorId, WorkspaceRole.VIEWER);
        DiscussionReply root = reply(authorId, null);
        DiscussionReply accepted = reply(otherId, root.getId());
        thread(root, accepted);
        post.setAcceptedReplyId(accepted.getId());

        // Act
        service.deleteReply(workspaceId, postId, root.getId(), authorId);

        // Assert
        assertNull(post.getAcceptedReplyId());
        verify(discussionRepository).saveAndFlush(post);
    }

    @Test
    void shouldKeepTheAcceptedAnswerWhenAnotherCommentIsRemoved() {
        memberAs(authorId, WorkspaceRole.VIEWER);
        DiscussionReply own = reply(authorId, null);
        DiscussionReply accepted = reply(otherId, null);
        thread(own, accepted);
        post.setAcceptedReplyId(accepted.getId());

        service.deleteReply(workspaceId, postId, own.getId(), authorId);

        assertEquals(accepted.getId(), post.getAcceptedReplyId());
    }

    @Test
    void shouldWalkABranchOnlyOnceEvenIfTheDataLoopsBackOnItself() {
        // Arrange: a parent link pointing back up, which the schema does not
        // forbid outright.
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        DiscussionReply a = new DiscussionReply(first, postId, authorId, "a", second, false, Instant.now());
        DiscussionReply b = new DiscussionReply(second, postId, authorId, "b", first, false, Instant.now());

        // Act
        List<UUID> branch = ReplyDeletionService.branchOf(first, List.of(a, b));

        // Assert
        assertEquals(List.of(first, second), branch);
    }
}
