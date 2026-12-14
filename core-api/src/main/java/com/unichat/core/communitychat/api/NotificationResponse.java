package com.unichat.core.communitychat.api;

import java.time.Instant;
import java.util.UUID;

import com.unichat.core.communitychat.domain.Notification;

/**
 * One notification as its owner reads it.
 *
 * <p>The fields after {@code createdAt} are all null when the post is gone or
 * the owner may no longer open it: there is then nothing to show or lead to.
 *
 * @param id              notification
 * @param type            what happened, such as {@code DISCUSSION_REPLY}
 * @param workspaceId     Workspace it happened in
 * @param payload         ids recorded when it happened, as JSON
 * @param isRead          whether its owner has read it
 * @param createdAt       when it happened
 * @param actorName       who caused it
 * @param discussionId    post to open
 * @param replyId         comment it is about, or null when it is about the post
 * @param replyExcerpt    that comment's opening words as plain text, or null when there are none to show
 * @param discussionTitle that post's current title
 * @param workspaceName   that Workspace's current name
 */
public record NotificationResponse(
        UUID id,
        String type,
        UUID workspaceId,
        String payload,
        boolean isRead,
        Instant createdAt,
        String actorName,
        UUID discussionId,
        UUID replyId,
        String replyExcerpt,
        String discussionTitle,
        String workspaceName
) {
    /**
     * Combines a stored notification with what its owner may know about it.
     *
     * @param notification stored notification
     * @param details      who and what it is about
     * @return the notification as its owner reads it
     */
    public static NotificationResponse from(Notification notification, NotificationDetails details) {
        return new NotificationResponse(
                notification.getId(),
                notification.getType(),
                notification.getWorkspaceId(),
                notification.getPayload(),
                notification.isRead(),
                notification.getCreatedAt(),
                details.actorName(),
                details.discussionId(),
                details.replyId(),
                details.replyExcerpt(),
                details.discussionTitle(),
                details.workspaceName()
        );
    }
}
