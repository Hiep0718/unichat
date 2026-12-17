package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.ConflictError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.communitychat.api.ReplyResponse;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.MentionEvent;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRole;

/** Only the writer changes a comment's words, and readers can tell it changed. */
class ReplyEditServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-15T09:00:00Z");

    private final UUID workspaceId = UUID.randomUUID();
    private final UUID postId = UUID.randomUUID();
    private final UUID writerId = UUID.randomUUID();
    private final UUID otherId = UUID.randomUUID();

    private DiscussionReplyRepository replyRepository;
    private WorkspaceMemberRepository memberRepository;
    private MentionResolver mentionResolver;
    private ApplicationEventPublisher eventPublisher;
    private ReplyEditService service;
    private Discussion post;

    @BeforeEach
    void setUp() {
        DiscussionRepository discussionRepository = mock(DiscussionRepository.class);
        UserRepository userRepository = mock(UserRepository.class);
        ReactionService reactionService = mock(ReactionService.class);
        replyRepository = mock(DiscussionReplyRepository.class);
        memberRepository = mock(WorkspaceMemberRepository.class);
        mentionResolver = mock(MentionResolver.class);
        eventPublisher = mock(ApplicationEventPublisher.class);
        service = new ReplyEditService(replyRepository, userRepository, reactionService, mentionResolver,
                eventPublisher, new ReplyLookup(discussionRepository, replyRepository, memberRepository),
                Clock.fixed(NOW, ZoneOffset.UTC));

        post = new Discussion(postId, workspaceId, otherId, "Index", "Nội dung", "QUESTION",
                false, "OPEN", Instant.now());
        when(discussionRepository.findById(postId)).thenReturn(Optional.of(post));
        when(userRepository.findById(any())).thenReturn(Optional.empty());
        when(reactionService.summariseAll(anyString(), anyList(), any())).thenReturn(Map.of());
        when(mentionResolver.resolve(any(), anyString(), any())).thenReturn(List.of());
    }

    private void memberAs(UUID userId, WorkspaceRole role) {
        when(memberRepository.findByWorkspaceIdAndUserIdAndStatus(workspaceId, userId, WorkspaceMemberStatus.ACTIVE))
                .thenReturn(Optional.of(new WorkspaceMember(workspaceId, userId, role,
                        WorkspaceMemberStatus.ACTIVE, userId)));
    }

    private DiscussionReply stored(UUID author, String body, boolean aiAnswer) {
        DiscussionReply reply = new DiscussionReply(UUID.randomUUID(), postId, author, body, null, aiAnswer,
                Instant.now());
        when(replyRepository.findById(reply.getId())).thenReturn(Optional.of(reply));
        return reply;
    }

    @Test
    void shouldReplaceTheTextAndMarkTheCommentEdited() {
        // Arrange
        memberAs(writerId, WorkspaceRole.VIEWER);
        DiscussionReply reply = stored(writerId, "Bản cũ", false);

        // Act
        ReplyResponse edited = service.editReply(workspaceId, postId, reply.getId(), writerId, "Bản mới");

        // Assert
        assertEquals("Bản mới", edited.body());
        assertEquals(NOW, edited.editedAt());
        assertTrue(edited.canEdit());
        assertTrue(edited.canDelete());
        verify(replyRepository).save(reply);
    }

    @Test
    void shouldChangeNothingWhenTheTextIsTheSame() {
        memberAs(writerId, WorkspaceRole.VIEWER);
        DiscussionReply reply = stored(writerId, "Giữ nguyên", false);

        ReplyResponse edited = service.editReply(workspaceId, postId, reply.getId(), writerId, "Giữ nguyên");

        assertNull(edited.editedAt());
        verify(replyRepository, never()).save(any());
    }

    @Test
    void shouldRefuseAnOwnerRewritingSomeoneElsesComment() {
        // Arrange: moderators may remove a comment, never put words in it.
        memberAs(otherId, WorkspaceRole.OWNER);
        DiscussionReply reply = stored(writerId, "Bản cũ", false);

        // Act, Assert
        assertThrows(AuthorizationError.class,
                () -> service.editReply(workspaceId, postId, reply.getId(), otherId, "Sửa hộ"));
        assertEquals("Bản cũ", reply.getBody());
        verify(replyRepository, never()).save(any());
    }

    @Test
    void shouldRefuseEditingAnAssistantAnswer() {
        memberAs(writerId, WorkspaceRole.OWNER);
        DiscussionReply answer = stored(writerId, "Theo tài liệu…", true);

        assertThrows(AuthorizationError.class,
                () -> service.editReply(workspaceId, postId, answer.getId(), writerId, "Khác đi"));
    }

    @Test
    void shouldRefuseSomeoneWhoLeftTheGroup() {
        DiscussionReply reply = stored(writerId, "Bản cũ", false);

        assertThrows(AuthorizationError.class,
                () -> service.editReply(workspaceId, postId, reply.getId(), writerId, "Bản mới"));
    }

    @Test
    void shouldRefuseEditingOnAClosedPost() {
        memberAs(writerId, WorkspaceRole.VIEWER);
        DiscussionReply reply = stored(writerId, "Bản cũ", false);
        post.setStatus("CLOSED");

        assertThrows(ConflictError.class,
                () -> service.editReply(workspaceId, postId, reply.getId(), writerId, "Bản mới"));
    }

    @Test
    void shouldTreatACommentOnADeletedPostAsMissing() {
        memberAs(writerId, WorkspaceRole.VIEWER);
        DiscussionReply reply = stored(writerId, "Bản cũ", false);
        post.markDeleted(Instant.now());

        assertThrows(NotFoundError.class,
                () -> service.editReply(workspaceId, postId, reply.getId(), writerId, "Bản mới"));
    }

    @Test
    void shouldNotifyOnlyThePeopleTheEditNewlyNames() {
        // Arrange: Lan was named before the edit and was told then; Minh is new.
        memberAs(writerId, WorkspaceRole.VIEWER);
        DiscussionReply reply = stored(writerId, "@lan xem giúp", false);
        UUID lan = UUID.randomUUID();
        UUID minh = UUID.randomUUID();
        when(mentionResolver.resolve(workspaceId, "@lan xem giúp", writerId)).thenReturn(List.of(lan));
        when(mentionResolver.resolve(workspaceId, "@lan @minh xem giúp", writerId)).thenReturn(List.of(lan, minh));

        // Act
        service.editReply(workspaceId, postId, reply.getId(), writerId, "@lan @minh xem giúp");

        // Assert
        ArgumentCaptor<MentionEvent> event = ArgumentCaptor.forClass(MentionEvent.class);
        verify(eventPublisher).publishEvent(event.capture());
        assertEquals(List.of(minh), event.getValue().mentionedUserIds());
        assertEquals(reply.getId(), event.getValue().replyId());
    }

    @Test
    void shouldNotAskTheAssistantWhenAnEditNamesIt() {
        memberAs(writerId, WorkspaceRole.VIEWER);
        DiscussionReply reply = stored(writerId, "Ai biết không", false);

        service.editReply(workspaceId, postId, reply.getId(), writerId, "@AI ai biết không");

        // No AiMentionEvent, and no MentionEvent either: nobody was newly named.
        verify(eventPublisher, never()).publishEvent(any(Object.class));
    }
}
