package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import com.unichat.core.chat.service.ChatActor;
import com.unichat.core.communitychat.api.CreateReplyRequest;
import com.unichat.core.communitychat.api.ReplyResponse;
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

/** Each reader is told which comments they may delete, by the same rule the delete applies. */
class DiscussionReplyPermissionTest {

    private final UUID workspaceId = UUID.randomUUID();
    private final UUID readerId = UUID.randomUUID();
    private final UUID writerId = UUID.randomUUID();
    private final UUID discussionId = UUID.randomUUID();

    private DiscussionReplyRepository replyRepository;
    private WorkspaceMemberRepository memberRepository;
    private DiscussionService service;

    @BeforeEach
    void setUp() {
        DiscussionRepository discussionRepository = mock(DiscussionRepository.class);
        ReactionService reactionService = mock(ReactionService.class);
        UserRepository userRepository = mock(UserRepository.class);
        replyRepository = mock(DiscussionReplyRepository.class);
        memberRepository = mock(WorkspaceMemberRepository.class);

        service = new DiscussionService(discussionRepository, replyRepository, memberRepository,
                userRepository, mock(WorkspaceRepository.class), mock(ApplicationEventPublisher.class),
                mock(PostAttachmentService.class), mock(MentionResolver.class), reactionService,
                mock(BookmarkRepository.class));

        when(discussionRepository.findById(discussionId)).thenReturn(Optional.of(new Discussion(
                discussionId, workspaceId, writerId, "Index", "Nội dung", "QUESTION", false, "OPEN", Instant.now())));
        when(reactionService.summariseAll(anyString(), anyList(), any())).thenReturn(Map.of());
        when(userRepository.findAllById(anyList())).thenReturn(List.of());
        when(userRepository.findById(any())).thenReturn(Optional.empty());
    }

    private void readerIs(WorkspaceRole role) {
        when(memberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, readerId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(new WorkspaceMember(workspaceId, readerId, role,
                        WorkspaceMemberStatus.ACTIVE, readerId)));
    }

    private DiscussionReply replyBy(UUID author) {
        return new DiscussionReply(UUID.randomUUID(), discussionId, author, "Bình luận", null, false, Instant.now());
    }

    @Test
    void shouldOfferAViewerOnlyTheirOwnComments() {
        // Arrange
        readerIs(WorkspaceRole.VIEWER);
        when(replyRepository.findByDiscussionIdOrderByCreatedAtAsc(discussionId))
                .thenReturn(List.of(replyBy(readerId), replyBy(writerId)));

        // Act
        List<ReplyResponse> replies = service.getReplies(workspaceId, discussionId, readerId);

        // Assert
        assertTrue(replies.get(0).canDelete());
        assertTrue(replies.get(0).canEdit());
        assertFalse(replies.get(1).canDelete());
        assertFalse(replies.get(1).canEdit());
    }

    @Test
    void shouldOfferAnEditorEveryComment() {
        readerIs(WorkspaceRole.EDITOR);
        when(replyRepository.findByDiscussionIdOrderByCreatedAtAsc(discussionId))
                .thenReturn(List.of(replyBy(writerId), replyBy(UUID.randomUUID())));

        List<ReplyResponse> replies = service.getReplies(workspaceId, discussionId, readerId);

        assertEquals(List.of(true, true), replies.stream().map(ReplyResponse::canDelete).toList());
        // Removing is moderation; rewriting someone's words is not.
        assertEquals(List.of(false, false), replies.stream().map(ReplyResponse::canEdit).toList());
    }

    @Test
    void shouldLetTheWriterDeleteTheCommentTheyJustSent() {
        // Arrange
        readerIs(WorkspaceRole.VIEWER);
        ChatActor reader = new ChatActor(readerId, UUID.randomUUID(), 0L);

        // Act
        ReplyResponse sent = service.addReply(workspaceId, discussionId, reader,
                new CreateReplyRequest("Mình cũng gặp", null));

        // Assert
        assertTrue(sent.canDelete());
        assertTrue(sent.canEdit());
    }
}
