package com.unichat.core.communitychat.service;

import java.util.UUID;

import org.springframework.stereotype.Component;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;

/**
 * The checks every action on one comment starts with: the caller belongs to
 * the group, the post is there, and the comment is on that post.
 *
 * <p>A post or comment that is missing, deleted or somewhere else all read as
 * missing, so an id from another group says nothing about what exists there.
 */
@Component
public class ReplyLookup {

    private final DiscussionRepository discussionRepository;
    private final DiscussionReplyRepository replyRepository;
    private final WorkspaceMemberRepository memberRepository;

    /**
     * @param discussionRepository posts
     * @param replyRepository      comments
     * @param memberRepository     memberships
     */
    public ReplyLookup(DiscussionRepository discussionRepository,
                       DiscussionReplyRepository replyRepository,
                       WorkspaceMemberRepository memberRepository) {
        this.discussionRepository = discussionRepository;
        this.replyRepository = replyRepository;
        this.memberRepository = memberRepository;
    }

    /**
     * The caller's active membership.
     *
     * @throws AuthorizationError when the caller is not an active member
     */
    public WorkspaceMember requireMember(UUID workspaceId, UUID userId) {
        return memberRepository
                .findByWorkspaceIdAndUserIdAndStatus(workspaceId, userId, WorkspaceMemberStatus.ACTIVE)
                .orElseThrow(() -> new AuthorizationError("Bạn không phải thành viên của Workspace này"));
    }

    /**
     * A post in this group that has not been deleted.
     *
     * @throws NotFoundError otherwise
     */
    public Discussion requireLivePost(UUID workspaceId, UUID discussionId) {
        return discussionRepository.findById(discussionId)
                .filter(found -> found.getWorkspaceId().equals(workspaceId))
                .filter(found -> !"DELETED".equals(found.getStatus()))
                .orElseThrow(() -> new NotFoundError("Bài viết không tồn tại"));
    }

    /**
     * A comment on this post.
     *
     * @throws NotFoundError when it does not exist or is on another post
     */
    public DiscussionReply requireReply(UUID discussionId, UUID replyId) {
        return replyRepository.findById(replyId)
                .filter(found -> found.getDiscussionId().equals(discussionId))
                .orElseThrow(() -> new NotFoundError("Bình luận không tồn tại"));
    }
}
