package com.unichat.core.communitychat.service;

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

import com.unichat.core.chat.service.ChatActor;
import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.communitychat.api.CreateReplyRequest;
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
 * A deleted post is gone for its comments too, not only from the lists.
 *
 * <p>Deleting only marks the row, so a post whose id is still known (from a
 * notification, a bookmark or a shared link) used to keep its thread readable
 * and open to new comments through the API.
 */
class DiscussionDeletedPostTest {

    private DiscussionRepository discussionRepository;
    private DiscussionReplyRepository replyRepository;
    private DiscussionService service;

    private final UUID workspaceId = UUID.randomUUID();
    private final UUID memberId = UUID.randomUUID();
    private final UUID discussionId = UUID.randomUUID();
    private final ChatActor member = new ChatActor(memberId, UUID.randomUUID(), 0L);

    @BeforeEach
    void setUp() {
        discussionRepository = mock(DiscussionRepository.class);
        replyRepository = mock(DiscussionReplyRepository.class);
        WorkspaceMemberRepository memberRepository = mock(WorkspaceMemberRepository.class);

        service = new DiscussionService(discussionRepository, replyRepository, memberRepository,
                mock(UserRepository.class), mock(WorkspaceRepository.class),
                mock(ApplicationEventPublisher.class), mock(PostAttachmentService.class),
                mock(MentionResolver.class), mock(ReactionService.class), mock(BookmarkRepository.class));

        when(memberRepository.findByWorkspaceIdAndUserIdAndStatus(
                workspaceId, memberId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(new WorkspaceMember(workspaceId, memberId,
                        WorkspaceRole.OWNER, WorkspaceMemberStatus.ACTIVE, memberId)));
    }

    private void givenPost(UUID inWorkspace, String status) {
        when(discussionRepository.findById(discussionId)).thenReturn(Optional.of(new Discussion(
                discussionId, inWorkspace, memberId, "Index", "Nội dung", "QUESTION", false, status,
                Instant.now())));
    }

    @Test
    void shouldNotShowTheCommentsOfADeletedPost() {
        // Arrange: an owner, so no role could explain the refusal.
        givenPost(workspaceId, "DELETED");

        // Act and Assert
        assertThrows(NotFoundError.class,
                () -> service.getReplies(workspaceId, discussionId, memberId));
        verify(replyRepository, never()).findByDiscussionIdOrderByCreatedAtAsc(any());
    }

    @Test
    void shouldNotTakeACommentOnADeletedPost() {
        // Arrange
        givenPost(workspaceId, "DELETED");
        var request = new CreateReplyRequest("Còn ai đọc không?", null);

        // Act and Assert
        assertThrows(NotFoundError.class,
                () -> service.addReply(workspaceId, discussionId, member, request));
        verify(replyRepository, never()).save(any(DiscussionReply.class));
    }

    @Test
    void shouldStillRefuseAPostReachedThroughAnotherWorkspace() {
        // Arrange: the caller belongs to the workspace in the path, the post does not.
        givenPost(UUID.randomUUID(), "OPEN");
        var request = new CreateReplyRequest("Bình luận", null);

        // Act and Assert
        assertThrows(AuthorizationError.class,
                () -> service.addReply(workspaceId, discussionId, member, request));
        verify(replyRepository, never()).save(any(DiscussionReply.class));
    }
}
