package com.unichat.core.communitychat.service;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.unichat.core.communitychat.api.NotificationDetails;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.Notification;
import com.unichat.core.user.domain.User;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workspace.domain.Workspace;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRepository;

import tools.jackson.databind.ObjectMapper;

/**
 * Says who and what a page of notifications is about.
 *
 * <p>Names, titles and comments are looked up when the list is read rather than stored
 * with the notification, so they are current and, above all, checked against
 * today's access. A notification outlives the membership it was sent under:
 * someone who left a private Workspace must not keep reading its posts and
 * comments in their bell. The rule is the one opening the post applies, so every
 * notification that names a post leads to one that opens.
 */
@Component
public class NotificationDetailsLoader {

    private static final String DELETED = "DELETED";

    private final DiscussionRepository discussionRepository;
    private final DiscussionReplyRepository replyRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final WorkspaceRepository workspaceRepository;
    private final UserRepository userRepository;
    private final ObjectMapper mapper;

    /**
     * @param discussionRepository posts, for titles
     * @param replyRepository      comments, for their opening words
     * @param memberRepository     memberships, for what the reader may open
     * @param workspaceRepository  Workspaces, for names
     * @param userRepository       accounts, for names
     * @param mapper               reads the stored payloads
     */
    public NotificationDetailsLoader(DiscussionRepository discussionRepository,
                                     DiscussionReplyRepository replyRepository,
                                     WorkspaceMemberRepository memberRepository,
                                     WorkspaceRepository workspaceRepository,
                                     UserRepository userRepository,
                                     ObjectMapper mapper) {
        this.discussionRepository = discussionRepository;
        this.replyRepository = replyRepository;
        this.memberRepository = memberRepository;
        this.workspaceRepository = workspaceRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
    }

    /**
     * Loads details for a page of notifications, in at most
     * five queries however many there are.
     *
     * @param userId        owner of the notifications
     * @param notifications their notifications
     * @return details by notification id; one without an entry is unavailable
     */
    public Map<UUID, NotificationDetails> load(UUID userId, List<Notification> notifications) {
        Map<UUID, NotificationPayload> payloads = new HashMap<>();
        notifications.forEach(notification ->
                payloads.put(notification.getId(), NotificationPayload.of(notification, mapper)));
        Map<UUID, Discussion> posts = readablePosts(
                userId, distinct(payloads, NotificationPayload::discussionId));
        payloads.values().removeIf(payload -> !posts.containsKey(payload.discussionId()));
        if (payloads.isEmpty()) {
            return Map.of();
        }

        Map<UUID, String> workspaceNames = workspaceNames(posts.values());
        Map<UUID, String> actorNames = actorNames(payloads);
        Map<UUID, DiscussionReply> replies = replies(payloads);
        Map<UUID, NotificationDetails> details = new HashMap<>();
        payloads.forEach((id, payload) -> {
            Discussion post = posts.get(payload.discussionId());
            details.put(id, new NotificationDetails(actorNames.get(payload.actorId()), post.getId(),
                    payload.replyId(), excerpt(replies.get(payload.replyId()), post),
                    post.getTitle(), workspaceNames.get(post.getWorkspaceId())));
        });
        return details;
    }

    /** Posts that still exist, in live Workspaces the reader is still a member of. */
    private Map<UUID, Discussion> readablePosts(UUID userId, Collection<UUID> postIds) {
        if (postIds.isEmpty()) {
            return Map.of();
        }
        Set<UUID> joined = memberRepository.findByUserIdAndStatus(userId, WorkspaceMemberStatus.ACTIVE)
                .stream().map(WorkspaceMember::getWorkspaceId).collect(Collectors.toSet());
        Map<UUID, Discussion> readable = new HashMap<>();
        discussionRepository.findAllById(postIds).stream()
                .filter(post -> joined.contains(post.getWorkspaceId()))
                .filter(post -> !DELETED.equals(post.getStatus()))
                .forEach(post -> readable.put(post.getId(), post));
        return readable;
    }

    private Map<UUID, DiscussionReply> replies(Map<UUID, NotificationPayload> payloads) {
        Map<UUID, DiscussionReply> replies = new HashMap<>();
        Set<UUID> ids = distinct(payloads, NotificationPayload::replyId);
        if (!ids.isEmpty()) {
            replyRepository.findAllById(ids).forEach(reply -> replies.put(reply.getId(), reply));
        }
        return replies;
    }

    /** A comment is quoted only under the post whose access was checked. */
    private static String excerpt(DiscussionReply reply, Discussion post) {
        if (reply == null || !post.getId().equals(reply.getDiscussionId())) {
            return null;
        }
        return CommentExcerpt.of(reply.getBody());
    }

    private Map<UUID, String> workspaceNames(Collection<Discussion> posts) {
        Set<UUID> ids = posts.stream().map(Discussion::getWorkspaceId).collect(Collectors.toSet());
        return workspaceRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Workspace::getId, Workspace::getName));
    }

    private Map<UUID, String> actorNames(Map<UUID, NotificationPayload> payloads) {
        Map<UUID, String> names = new HashMap<>();
        userRepository.findAllById(distinct(payloads, NotificationPayload::actorId))
                .forEach((User user) -> names.put(user.getId(), user.getDisplayName()));
        return names;
    }

    private static Set<UUID> distinct(Map<UUID, NotificationPayload> payloads,
                                      Function<NotificationPayload, UUID> field) {
        return payloads.values().stream().map(field).filter(Objects::nonNull).collect(Collectors.toSet());
    }
}
