package com.unichat.core.communitychat.api;

/**
 * What the reader of a thread may do to one comment.
 *
 * <p>Sent so a client shows only the controls that will work. The server
 * checks again when the action arrives.
 *
 * @param canEdit   whether the reader may change its text
 * @param canDelete whether the reader may delete it with its replies
 */
public record ReplyActions(boolean canEdit, boolean canDelete) {

    /** What the writer of a comment may do to it: both. */
    public static final ReplyActions AUTHOR = new ReplyActions(true, true);
}
