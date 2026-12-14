package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyIterable;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.unichat.core.communitychat.api.NotificationDetails;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.Notification;
import com.unichat.core.user.domain.SystemRole;
import com.unichat.core.user.domain.User;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.user.domain.UserStatus;
import com.unichat.core.workspace.domain.Workspace;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRepository;
import com.unichat.core.workspace.domain.WorkspaceVisibility;

import tools.jackson.databind.ObjectMapper;

class NotificationDetailsLoaderTest {

    private static final UUID READER = UUID.randomUUID();
    private static final UUID ACTOR = UUID.randomUUID();
    private static final UUID WORKSPACE = UUID.randomUUID();
    private static final UUID POST = UUID.randomUUID();
    private static final UUID REPLY = UUID.randomUUID();
    private static final Instant NOW = Instant.parse("2026-12-01T10:00:00Z");

    private final DiscussionRepository discussions = mock(DiscussionRepository.class);
    private final DiscussionReplyRepository replies = mock(DiscussionReplyRepository.class);
    private final WorkspaceMemberRepository members = mock(WorkspaceMemberRepository.class);
    private final WorkspaceRepository workspaces = mock(WorkspaceRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final NotificationDetailsLoader loader =
            new NotificationDetailsLoader(discussions, replies, members, workspaces, users, new ObjectMapper());

    private Discussion post;

    @BeforeEach
    void readerIsAMemberAndThePostExists() {
        post = new Discussion(POST, WORKSPACE, READER, "Hỏi về B-Tree", "Nội dung", "QUESTION",
                false, "OPEN", NOW);
        WorkspaceMember membership = mock(WorkspaceMember.class);
        when(membership.getWorkspaceId()).thenReturn(WORKSPACE);
        when(members.findByUserIdAndStatus(READER, WorkspaceMemberStatus.ACTIVE)).thenReturn(List.of(membership));
        when(discussions.findAllById(anyIterable())).thenReturn(List.of(post));
        when(replies.findAllById(anyIterable())).thenReturn(List.of(comment(POST)));
        when(workspaces.findAllById(anyIterable())).thenReturn(List.of(
                new Workspace(WORKSPACE, READER, "Cơ sở dữ liệu", "", WorkspaceVisibility.PRIVATE, false, NOW)));
        when(users.findAllById(anyIterable())).thenReturn(List.of(
                new User(ACTOR, "minh.anh@example.test", "hash", SystemRole.USER, UserStatus.ACTIVE, NOW)));
    }

    private static DiscussionReply comment(UUID postId) {
        return new DiscussionReply(REPLY, postId, ACTOR, "**Cảm ơn** bạn", null, false, NOW);
    }

    private static Notification notification(String type, String payload) {
        return new Notification(UUID.randomUUID(), READER, type, WORKSPACE, payload, NOW);
    }

    private static Notification reply() {
        return notification("DISCUSSION_REPLY",
                "{\"discussionId\":\"%s\",\"replyId\":\"%s\",\"replyAuthorId\":\"%s\"}".formatted(POST, REPLY, ACTOR));
    }

    private static Notification mentionInPost() {
        return notification("MENTION",
                "{\"discussionId\":\"%s\",\"replyId\":null,\"mentionedBy\":\"%s\"}".formatted(POST, ACTOR));
    }

    @Test
    void shouldNameTheCommenterTheCommentThePostAndTheWorkspace() {
        Notification reply = reply();

        var details = loader.load(READER, List.of(reply));

        assertEquals(new NotificationDetails("minh.anh", POST, REPLY, "Cảm ơn bạn", "Hỏi về B-Tree",
                        "Cơ sở dữ liệu"),
                details.get(reply.getId()));
    }

    @Test
    void shouldNameTheMentionerAndCarryNoCommentWhenThePostItselfMentions() {
        Notification mention = mentionInPost();

        NotificationDetails details = loader.load(READER, List.of(mention)).get(mention.getId());

        assertEquals("minh.anh", details.actorName());
        assertNull(details.replyId());
        assertNull(details.replyExcerpt());
        verifyNoInteractions(replies);
    }

    @Test
    void shouldStillNameThePostWhenTheCommentIsGone() {
        when(replies.findAllById(anyIterable())).thenReturn(List.of());
        Notification reply = reply();

        NotificationDetails details = loader.load(READER, List.of(reply)).get(reply.getId());

        assertNull(details.replyExcerpt());
        assertEquals("Hỏi về B-Tree", details.discussionTitle());
    }

    @Test
    void shouldNotQuoteACommentFromAnotherPost() {
        // Access was checked for the post in the payload, not for any other.
        when(replies.findAllById(anyIterable())).thenReturn(List.of(comment(UUID.randomUUID())));
        Notification reply = reply();

        assertNull(loader.load(READER, List.of(reply)).get(reply.getId()).replyExcerpt());
    }

    @Test
    void shouldTellNothingAboutAPostInAWorkspaceTheReaderLeft() {
        when(members.findByUserIdAndStatus(READER, WorkspaceMemberStatus.ACTIVE)).thenReturn(List.of());

        assertTrue(loader.load(READER, List.of(reply())).isEmpty());
        verifyNoInteractions(replies, workspaces, users);
    }

    @Test
    void shouldTellNothingAboutADeletedPost() {
        post.markDeleted(NOW);

        assertTrue(loader.load(READER, List.of(reply())).isEmpty());
        verifyNoInteractions(replies);
    }

    @Test
    void shouldLeaveTheActorUnnamedWhenTheirAccountIsGone() {
        when(users.findAllById(anyIterable())).thenReturn(List.of());
        Notification reply = reply();

        NotificationDetails details = loader.load(READER, List.of(reply)).get(reply.getId());

        assertNull(details.actorName());
        assertEquals("Hỏi về B-Tree", details.discussionTitle());
    }

    @Test
    void shouldStillDescribeTheOthersWhenOnePayloadIsUnreadable() {
        Notification broken = notification("MENTION", "{not json");
        Notification badId = notification("MENTION", "{\"discussionId\":\"42\"}");
        Notification empty = notification("DOCUMENT_APPROVED", "{}");
        Notification reply = reply();

        var details = loader.load(READER, List.of(broken, badId, empty, reply));

        assertTrue(details.containsKey(reply.getId()));
        assertFalse(details.containsKey(broken.getId()));
        assertFalse(details.containsKey(badId.getId()));
        assertFalse(details.containsKey(empty.getId()));
    }

    @Test
    void shouldLookEverythingUpOnceForAWholePage() {
        loader.load(READER, List.of(reply(), reply(), mentionInPost()));

        verify(members, times(1)).findByUserIdAndStatus(READER, WorkspaceMemberStatus.ACTIVE);
        verify(discussions, times(1)).findAllById(anyIterable());
        verify(replies, times(1)).findAllById(anyIterable());
        verify(workspaces, times(1)).findAllById(anyIterable());
        verify(users, times(1)).findAllById(anyIterable());
    }

    @Test
    void shouldQueryNothingWhenNoNotificationNamesAPost() {
        assertTrue(loader.load(READER, List.of()).isEmpty());

        verify(members, times(0)).findByUserIdAndStatus(any(), any());
        verifyNoInteractions(discussions, replies, workspaces, users);
    }
}
