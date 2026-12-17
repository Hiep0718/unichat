package com.unichat.core.communitychat.api;

import java.util.UUID;

/**
 * What a notification is about, in words a reader recognises.
 *
 * @param actorName       who caused it, or null when that account is gone
 * @param discussionId    post it leads to
 * @param replyId         comment it is about, or null when it is about the post itself
 * @param replyExcerpt    that comment's opening words, or null when there are none to show
 * @param discussionTitle the post's current title
 * @param workspaceName   Workspace the post belongs to
 */
public record NotificationDetails(
        String actorName,
        UUID discussionId,
        UUID replyId,
        String replyExcerpt,
        String discussionTitle,
        String workspaceName
) {
    /** The post is gone or the reader may no longer open it. */
    public static final NotificationDetails UNAVAILABLE =
            new NotificationDetails(null, null, null, null, null, null);
}
