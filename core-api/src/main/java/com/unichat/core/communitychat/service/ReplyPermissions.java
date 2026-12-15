package com.unichat.core.communitychat.service;

import java.util.UUID;

import com.unichat.core.communitychat.api.ReplyActions;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.workspace.domain.WorkspaceRole;

/**
 * Who may edit or remove a comment.
 *
 * <p>The same rules as for a post. Only the author may change the words,
 * because a moderator rewriting someone's comment would put words in their
 * mouth. Removing is wider: the author may take back what they wrote, and an
 * owner or editor may remove anything in their group, or nobody could take
 * down an abusive comment.
 *
 * <p>Kept in one place because two paths ask each rule: the action itself,
 * and the thread listing that tells each reader what they may do, so the
 * buttons a reader sees and the answer the server gives cannot disagree.
 */
public final class ReplyPermissions {

    private ReplyPermissions() {
    }

    /**
     * Whether a role may remove other people's comments.
     *
     * @param role the caller's role in the group
     * @return true for OWNER and EDITOR
     */
    public static boolean canModerate(WorkspaceRole role) {
        return WorkspaceRole.OWNER.equals(role) || WorkspaceRole.EDITOR.equals(role);
    }

    /**
     * Whether a caller may remove one comment.
     *
     * <p>An answer from the assistant has no human author, so only a moderator
     * may remove it on its own. Its asker removes it by removing the comment it
     * answers.
     *
     * @param callerRole the caller's role in the group
     * @param callerId   who is asking
     * @param authorId   who wrote the comment
     * @return true when the caller wrote it or moderates the group
     */
    public static boolean canDelete(WorkspaceRole callerRole, UUID callerId, UUID authorId) {
        return callerId.equals(authorId) || canModerate(callerRole);
    }

    /**
     * Whether a caller may change a comment's text.
     *
     * <p>An answer from the assistant is never editable: its words are what
     * the group's documents supported, and its citations would no longer
     * match.
     *
     * @param callerId  who is asking
     * @param authorId  who wrote the comment
     * @param aiAnswer  whether the assistant wrote it
     * @return true only for the human who wrote it
     */
    public static boolean canEdit(UUID callerId, UUID authorId, boolean aiAnswer) {
        return !aiAnswer && callerId.equals(authorId);
    }

    /**
     * Both rules for one comment, as the thread listing reports them.
     *
     * @param callerRole the caller's role in the group
     * @param callerId   who is reading
     * @param reply      the comment
     * @return what the caller may do to it
     */
    public static ReplyActions actionsFor(WorkspaceRole callerRole, UUID callerId, DiscussionReply reply) {
        return new ReplyActions(
                canEdit(callerId, reply.getAuthorId(), reply.isAiAnswer()),
                canDelete(callerRole, callerId, reply.getAuthorId()));
    }
}
