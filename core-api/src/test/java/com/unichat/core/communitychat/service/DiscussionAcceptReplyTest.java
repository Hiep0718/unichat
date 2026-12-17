package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.common.error.ValidationError;
import com.unichat.core.communitychat.domain.BookmarkRepository;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRepository;
import com.unichat.core.workspace.domain.WorkspaceRole;

/**
 * Accepting an answer settles a question, so only a live question in this
 * workspace can have one: the feed shows no resolution state for any other
 * kind of post, and an answer accepted there would mean nothing to a reader.
 */
class DiscussionAcceptReplyTest {

    private DiscussionRepository discussionRepository;
    private DiscussionReplyRepository replyRepository;
    private DiscussionService service;

    private final UUID workspaceId = UUID.randomUUID();
    private final UUID authorId = UUID.randomUUID();
    private final UUID discussionId = UUID.randomUUID();
    private final UUID replyId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        discussionRepository = mock(DiscussionRepository.class);
        replyRepository = mock(DiscussionReplyRepository.class);
        WorkspaceMemberRepository memberRepository = mock(WorkspaceMemberRepository.class);

        service = new DiscussionService(
                discussionRepository,
                replyRepository,
                memberRepository,
                mock(UserRepository.class),
                mock(WorkspaceRepository.class),
                mock(ApplicationEventPublisher.class),
                mock(PostAttachmentService.class),
                mock(MentionResolver.class),
                mock(ReactionService.class),
                mock(BookmarkRepository.class));

        when(memberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, authorId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(new WorkspaceMember(workspaceId, authorId,
                        WorkspaceRole.VIEWER, WorkspaceMemberStatus.ACTIVE, authorId)));
        when(replyRepository.findById(replyId)).thenReturn(Optional.of(new DiscussionReply(
                replyId, discussionId, UUID.randomUUID(), "Thử tạo index ít lại", null, false, Instant.now())));
    }

    private Discussion givenPost(UUID inWorkspace, String label, String status) {
        Discussion post = new Discussion(discussionId, inWorkspace, authorId, "Vì sao?",
                "body", label, false, status, Instant.now());
        when(discussionRepository.findById(discussionId)).thenReturn(Optional.of(post));
        return post;
    }

    @Test
    void shouldLetTheAskerAcceptAnAnswerToTheirQuestion() {
        // Arrange
        Discussion question = givenPost(workspaceId, "QUESTION", "OPEN");

        // Act
        service.acceptReply(workspaceId, discussionId, replyId, authorId);

        // Assert
        assertEquals(replyId, question.getAcceptedReplyId());
        verify(discussionRepository).save(question);
    }

    @Test
    void shouldRefuseToAcceptAnAnswerOnADiscussion() {
        // Arrange: a discussion asks nobody for a solution.
        Discussion discussion = givenPost(workspaceId, "DISCUSSION", "OPEN");

        // Act and Assert
        assertThrows(ValidationError.class,
                () -> service.acceptReply(workspaceId, discussionId, replyId, authorId));
        assertNull(discussion.getAcceptedReplyId());
        verify(discussionRepository, never()).save(any(Discussion.class));
    }

    @Test
    void shouldRefuseToAcceptAnAnswerOnAnAnnouncement() {
        // Arrange
        Discussion announcement = givenPost(workspaceId, "ANNOUNCEMENT", "OPEN");

        // Act and Assert
        assertThrows(ValidationError.class,
                () -> service.acceptReply(workspaceId, discussionId, replyId, authorId));
        assertNull(announcement.getAcceptedReplyId());
    }

    @Test
    void shouldTreatADeletedQuestionAsGone() {
        // Arrange: the post was taken down, so nothing on it can change.
        Discussion deleted = givenPost(workspaceId, "QUESTION", "DELETED");

        // Act and Assert
        assertThrows(NotFoundError.class,
                () -> service.acceptReply(workspaceId, discussionId, replyId, authorId));
        assertNull(deleted.getAcceptedReplyId());
    }

    @Test
    void shouldRefuseAQuestionReachedThroughAnotherWorkspace() {
        // Arrange: the caller is a member of the workspace in the path, but the
        // question lives in another one.
        Discussion elsewhere = givenPost(UUID.randomUUID(), "QUESTION", "OPEN");

        // Act and Assert
        assertThrows(AuthorizationError.class,
                () -> service.acceptReply(workspaceId, discussionId, replyId, authorId));
        assertNull(elsewhere.getAcceptedReplyId());
    }
}
