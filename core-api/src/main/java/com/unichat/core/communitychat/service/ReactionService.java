package com.unichat.core.communitychat.service;

import java.time.Instant;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.common.error.ValidationError;
import com.unichat.core.communitychat.api.ReactionRequest;
import com.unichat.core.communitychat.api.ReactionSummary;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.Reaction;
import com.unichat.core.communitychat.domain.ReactionRepository;
import com.unichat.core.communitychat.domain.ReactionType;
import com.unichat.core.shared.util.UuidGenerator;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;

/**
 * Reactions on posts and replies.
 *
 * <p>A member holds at most one reaction per target: choosing a different one
 * replaces it, choosing the same one removes it. The denormalised vote score
 * counts reactions of any kind, since all of them are positive.
 */
@Service
public class ReactionService {

    private static final String DISCUSSION = "DISCUSSION";
    private static final String DISCUSSION_REPLY = "DISCUSSION_REPLY";
    private static final String DELETED = "DELETED";
    private static final String NOT_FOUND = "Bài viết không tồn tại hoặc đã bị xóa";

    private final ReactionRepository reactionRepository;
    private final DiscussionRepository discussionRepository;
    private final DiscussionReplyRepository discussionReplyRepository;
    private final WorkspaceMemberRepository memberRepository;

    public ReactionService(ReactionRepository reactionRepository,
                           DiscussionRepository discussionRepository,
                           DiscussionReplyRepository discussionReplyRepository,
                           WorkspaceMemberRepository memberRepository) {
        this.reactionRepository = reactionRepository;
        this.discussionRepository = discussionRepository;
        this.discussionReplyRepository = discussionReplyRepository;
        this.memberRepository = memberRepository;
    }

    /**
     * Applies a reaction and returns the target's new summary.
     *
     * <p>Only an active member of the group the post belongs to may react.
     * Anyone signed in used to be able to, given a post's id: react to a
     * private group's post and read its counts back, or leave rows against an
     * id that matched nothing.
     *
     * @return counts per type plus the caller's own reaction
     * @throws NotFoundError if the post or comment does not exist, was
     *                       deleted, or belongs to a group the caller is not
     *                       in; one answer for all three, so the response does
     *                       not reveal which posts exist
     */
    @Transactional
    public ReactionSummary toggleReaction(UUID userId, ReactionRequest request) {
        String targetType = requireTargetType(request.targetType());
        ReactionType requested = parseType(request.reactionType());
        requireReachable(userId, targetType, request.targetId());

        Optional<Reaction> existing = reactionRepository
                .findByUserIdAndTargetTypeAndTargetId(userId, targetType, request.targetId());

        ReactionType mine;
        if (existing.isPresent() && requested.name().equals(existing.get().getReactionType())) {
            reactionRepository.delete(existing.get());
            adjustScore(targetType, request.targetId(), -1);
            mine = null;
        } else if (existing.isPresent()) {
            // Swapping one reaction for another leaves the total unchanged.
            existing.get().changeType(requested.name());
            reactionRepository.save(existing.get());
            mine = requested;
        } else {
            reactionRepository.save(newReaction(userId, targetType, request.targetId(), requested));
            adjustScore(targetType, request.targetId(), 1);
            mine = requested;
        }

        return summarise(targetType, request.targetId(), mine);
    }

    /** Reaction summaries for a page of targets, counted in one query. */
    @Transactional(readOnly = true)
    public Map<UUID, ReactionSummary> summariseAll(String targetType, List<UUID> targetIds, UUID userId) {
        if (targetIds.isEmpty()) {
            return Map.of();
        }

        Map<UUID, Map<ReactionType, Long>> countsByTarget = new HashMap<>();
        for (Object[] row : reactionRepository.countByTypeForTargets(targetType, targetIds)) {
            UUID targetId = (UUID) row[0];
            ReactionType type = ReactionType.parse((String) row[1]);
            long count = ((Number) row[2]).longValue();
            countsByTarget.computeIfAbsent(targetId, key -> new EnumMap<>(ReactionType.class))
                    .put(type, count);
        }

        Map<UUID, ReactionType> mine = new HashMap<>();
        reactionRepository.findByUserIdAndTargetTypeAndTargetIdIn(userId, targetType, targetIds)
                .forEach(r -> mine.put(r.getTargetId(), ReactionType.parse(r.getReactionType())));

        Map<UUID, ReactionSummary> summaries = new HashMap<>();
        for (UUID targetId : targetIds) {
            summaries.put(targetId, ReactionSummary.of(
                    countsByTarget.getOrDefault(targetId, Map.of()), mine.get(targetId)));
        }
        return summaries;
    }

    /* ---------- Private helpers ---------- */

    private ReactionSummary summarise(String targetType, UUID targetId, ReactionType mine) {
        Map<ReactionType, Long> counts = new EnumMap<>(ReactionType.class);
        for (Object[] row : reactionRepository.countByTypeForTargets(targetType, List.of(targetId))) {
            counts.put(ReactionType.parse((String) row[1]), ((Number) row[2]).longValue());
        }
        return ReactionSummary.of(counts, mine);
    }

    private Reaction newReaction(UUID userId, String targetType, UUID targetId, ReactionType type) {
        return new Reaction(UuidGenerator.generateV7(), userId, targetType, targetId,
                type.name(), Instant.now());
    }

    private static ReactionType parseType(String raw) {
        try {
            return ReactionType.parse(raw);
        } catch (IllegalArgumentException e) {
            throw new ValidationError(e.getMessage());
        }
    }

    private static String requireTargetType(String raw) {
        if (DISCUSSION.equals(raw) || DISCUSSION_REPLY.equals(raw)) {
            return raw;
        }
        throw new ValidationError("Đối tượng nhận cảm xúc không hợp lệ: " + raw);
    }

    /**
     * Confirms the target is a live post, or a comment on one, in a group the
     * caller belongs to.
     */
    private void requireReachable(UUID userId, String targetType, UUID targetId) {
        UUID discussionId = DISCUSSION.equals(targetType)
                ? targetId
                : discussionReplyRepository.findById(targetId)
                        .orElseThrow(() -> new NotFoundError(NOT_FOUND))
                        .getDiscussionId();
        Discussion discussion = discussionRepository.findById(discussionId)
                .filter(found -> !DELETED.equals(found.getStatus()))
                .orElseThrow(() -> new NotFoundError(NOT_FOUND));
        boolean member = memberRepository.findByWorkspaceIdAndUserIdAndStatus(
                discussion.getWorkspaceId(), userId, WorkspaceMemberStatus.ACTIVE).isPresent();
        if (!member) {
            throw new NotFoundError(NOT_FOUND);
        }
    }

    private void adjustScore(String targetType, UUID targetId, int delta) {
        if (DISCUSSION.equals(targetType)) {
            discussionRepository.findById(targetId).ifPresent(d -> {
                d.adjustVoteScore(delta);
                discussionRepository.save(d);
            });
            return;
        }
        discussionReplyRepository.findById(targetId).ifPresent(r -> {
            r.adjustVoteScore(delta);
            discussionReplyRepository.save(r);
        });
    }
}
