package com.unichat.core.communitychat.service;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.ReactionRepository;
import com.unichat.core.workspace.domain.WorkspaceMember;

/**
 * Removes a comment, together with the replies written under it.
 *
 * <p>The comment is deleted, not hidden. A post is only marked deleted because
 * bookmarks and notifications point at it; a comment is pointed at by its
 * replies, by the post's accepted answer, by reactions and by notifications,
 * and each of those already copes with a comment that is gone. Hiding it
 * instead would have meant filtering it out of every listing, count, search
 * and excerpt, where a single missed filter shows a removed comment again.
 *
 * <p>Replies go with their comment, as they do on the social sites people
 * know: an answer to a removed question reads as nonsense, and an assistant
 * answer to it would still quote the group's documents to nobody.
 */
@Service
@Transactional(readOnly = true)
public class ReplyDeletionService {

    private static final Logger log = LoggerFactory.getLogger(ReplyDeletionService.class);
    private static final String REPLY_TARGET = "DISCUSSION_REPLY";

    private final DiscussionRepository discussionRepository;
    private final DiscussionReplyRepository replyRepository;
    private final ReactionRepository reactionRepository;
    private final ReplyLookup lookup;

    /**
     * @param discussionRepository posts, to fix the thread's counters
     * @param replyRepository      comments, to find and remove the thread branch
     * @param reactionRepository   reactions, removed with the comments they were on
     * @param lookup               the caller, post and comment checks
     */
    public ReplyDeletionService(DiscussionRepository discussionRepository,
                                DiscussionReplyRepository replyRepository,
                                ReactionRepository reactionRepository,
                                ReplyLookup lookup) {
        this.discussionRepository = discussionRepository;
        this.replyRepository = replyRepository;
        this.reactionRepository = reactionRepository;
        this.lookup = lookup;
    }

    /**
     * Deletes a comment and every reply beneath it.
     *
     * @param workspaceId  group the post belongs to
     * @param discussionId post the comment is on
     * @param replyId      comment to remove
     * @param userId       caller
     * @return how many comments were removed, the comment itself included
     * @throws AuthorizationError when the caller is not an active member, or is
     *                            neither the author nor an owner or editor
     * @throws NotFoundError      when the post or comment does not exist, is
     *                            deleted, or belongs elsewhere
     */
    @Transactional
    public int deleteReply(UUID workspaceId, UUID discussionId, UUID replyId, UUID userId) {
        WorkspaceMember member = lookup.requireMember(workspaceId, userId);
        Discussion post = lookup.requireLivePost(workspaceId, discussionId);
        DiscussionReply reply = lookup.requireReply(discussionId, replyId);

        if (!ReplyPermissions.canDelete(member.getRole(), userId, reply.getAuthorId())) {
            throw new AuthorizationError("Bạn không có quyền xoá bình luận này");
        }

        List<UUID> removed = branchOf(replyId,
                replyRepository.findByDiscussionIdOrderByCreatedAtAsc(discussionId));
        // Null-checked first: an immutable list refuses contains(null).
        if (post.getAcceptedReplyId() != null && removed.contains(post.getAcceptedReplyId())) {
            post.setAcceptedReplyId(null);
        }
        post.decrementReplyCount(removed.size());
        // Flushed before the delete: the accepted answer is a foreign key, and
        // the bulk delete below does not wait for the persistence context.
        discussionRepository.saveAndFlush(post);

        reactionRepository.deleteByTargetTypeAndTargetIdIn(REPLY_TARGET, removed);
        // One statement, so PostgreSQL checks the replies' own parent links
        // after every row in the branch is gone rather than row by row.
        replyRepository.deleteAllByIdInBatch(removed);

        log.info("Deleted reply {} with {} replies beneath it from discussion {} in workspace {}",
                replyId, removed.size() - 1, discussionId, workspaceId);
        return removed.size();
    }

    /**
     * A comment and every reply under it, at any depth.
     *
     * @param rootId the comment being removed
     * @param thread every comment on the post
     * @return the comment's id first, then its replies, without repeats
     */
    static List<UUID> branchOf(UUID rootId, List<DiscussionReply> thread) {
        Map<UUID, List<UUID>> children = new HashMap<>();
        for (DiscussionReply reply : thread) {
            if (reply.getParentReplyId() != null) {
                children.computeIfAbsent(reply.getParentReplyId(), key -> new ArrayList<>()).add(reply.getId());
            }
        }
        Set<UUID> branch = new LinkedHashSet<>();
        Deque<UUID> pending = new ArrayDeque<>(List.of(rootId));
        while (!pending.isEmpty()) {
            UUID next = pending.poll();
            if (branch.add(next)) {
                pending.addAll(children.getOrDefault(next, List.of()));
            }
        }
        return List.copyOf(branch);
    }
}
