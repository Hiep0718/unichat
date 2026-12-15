package com.unichat.core.communitychat.service;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.ConflictError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.communitychat.api.ReactionSummary;
import com.unichat.core.communitychat.api.ReplyActions;
import com.unichat.core.communitychat.api.ReplyAuthor;
import com.unichat.core.communitychat.api.ReplyResponse;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.MentionEvent;
import com.unichat.core.user.domain.UserRepository;

/**
 * Lets the writer of a comment change its text.
 *
 * <p>Only the text changes, and the comment is marked as edited so people who
 * replied to it or accepted it know the words are not the ones they read.
 *
 * <p>An edit notifies only people it newly names. Everyone named before was
 * told when the comment was written; telling them again on every typo fix
 * would teach them to ignore mentions. Naming the assistant in an edit does
 * not ask it anything: the question was asked, or not, when the comment was
 * sent, and an edit is not a new question.
 */
@Service
@Transactional(readOnly = true)
public class ReplyEditService {

    private static final String REPLY_TARGET = "DISCUSSION_REPLY";

    private final DiscussionReplyRepository replyRepository;
    private final UserRepository userRepository;
    private final ReactionService reactionService;
    private final MentionResolver mentionResolver;
    private final ApplicationEventPublisher eventPublisher;
    private final ReplyLookup lookup;
    private final Clock clock;

    /**
     * @param replyRepository comments, to store the new text
     * @param userRepository  people, to draw the writer's face in the response
     * @param reactionService reactions, for the response's counts
     * @param mentionResolver mentions, to find who the edit newly names
     * @param eventPublisher  publishes the mention notifications
     * @param lookup          the caller, post and comment checks
     * @param clock           time source for the edit mark
     */
    public ReplyEditService(DiscussionReplyRepository replyRepository,
                            UserRepository userRepository,
                            ReactionService reactionService,
                            MentionResolver mentionResolver,
                            ApplicationEventPublisher eventPublisher,
                            ReplyLookup lookup,
                            Clock clock) {
        this.replyRepository = replyRepository;
        this.userRepository = userRepository;
        this.reactionService = reactionService;
        this.mentionResolver = mentionResolver;
        this.eventPublisher = eventPublisher;
        this.lookup = lookup;
        this.clock = clock;
    }

    /**
     * Replaces a comment's text. Sending the same text again changes nothing,
     * so it does not mark the comment as edited.
     *
     * @param workspaceId  group the post belongs to
     * @param discussionId post the comment is on
     * @param replyId      comment to change
     * @param userId       caller
     * @param newBody      the new text, already validated as not blank
     * @return the comment as it now stands
     * @throws AuthorizationError when the caller is not an active member, did
     *                            not write it, or it is the assistant's
     * @throws NotFoundError      when the post or comment is missing, deleted
     *                            or belongs elsewhere
     * @throws ConflictError      when the post is closed to comments
     */
    @Transactional
    public ReplyResponse editReply(UUID workspaceId, UUID discussionId, UUID replyId,
                                   UUID userId, String newBody) {
        lookup.requireMember(workspaceId, userId);
        requireOpen(lookup.requireLivePost(workspaceId, discussionId));
        DiscussionReply reply = lookup.requireReply(discussionId, replyId);
        if (!ReplyPermissions.canEdit(userId, reply.getAuthorId(), reply.isAiAnswer())) {
            throw new AuthorizationError("Chỉ người viết mới sửa được bình luận này");
        }

        if (!newBody.equals(reply.getBody())) {
            List<UUID> namedBefore = mentionResolver.resolve(workspaceId, reply.getBody(), userId);
            reply.applyEdit(newBody, Instant.now(clock));
            replyRepository.save(reply);
            notifyNewlyNamed(workspaceId, discussionId, reply, namedBefore);
        }
        return toResponse(reply, userId);
    }

    /** A closed thread takes no new words, edited ones included. */
    private static void requireOpen(Discussion post) {
        if ("CLOSED".equals(post.getStatus()) || "ARCHIVED".equals(post.getStatus())) {
            throw new ConflictError("Bài viết đã đóng, không sửa bình luận được");
        }
    }

    private void notifyNewlyNamed(UUID workspaceId, UUID discussionId, DiscussionReply reply,
                                  List<UUID> namedBefore) {
        List<UUID> newlyNamed = mentionResolver.resolve(workspaceId, reply.getBody(), reply.getAuthorId())
                .stream()
                .filter(id -> !namedBefore.contains(id))
                .toList();
        if (!newlyNamed.isEmpty()) {
            eventPublisher.publishEvent(new MentionEvent(
                    workspaceId, discussionId, reply.getId(), reply.getAuthorId(), newlyNamed));
        }
    }

    private ReplyResponse toResponse(DiscussionReply reply, UUID userId) {
        ReplyAuthor author = userRepository.findById(userId).map(ReplyAuthor::of).orElse(ReplyAuthor.UNKNOWN);
        ReactionSummary reactions = reactionService
                .summariseAll(REPLY_TARGET, List.of(reply.getId()), userId)
                .getOrDefault(reply.getId(), ReactionSummary.empty());
        return ReplyResponse.from(reply, author, reactions, ReplyActions.AUTHOR);
    }
}
