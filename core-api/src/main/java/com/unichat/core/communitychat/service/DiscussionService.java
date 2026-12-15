package com.unichat.core.communitychat.service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.unichat.core.chat.service.ChatActor;
import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.common.error.ValidationError;
import com.unichat.core.communitychat.api.CreateDiscussionRequest;
import com.unichat.core.communitychat.api.CreateReplyRequest;
import com.unichat.core.communitychat.api.DiscussionResponse;
import com.unichat.core.communitychat.api.MentionableMember;
import com.unichat.core.communitychat.api.PostAttachmentResponse;
import com.unichat.core.communitychat.api.ReactionSummary;
import com.unichat.core.communitychat.api.ReplyActions;
import com.unichat.core.communitychat.api.UpdateDiscussionRequest;
import com.unichat.core.communitychat.api.ReplyAuthor;
import com.unichat.core.communitychat.api.ReplyResponse;
import com.unichat.core.communitychat.domain.AiMentionEvent;
import com.unichat.core.communitychat.domain.Bookmark;
import com.unichat.core.communitychat.domain.BookmarkRepository;
import com.unichat.core.communitychat.domain.Discussion;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.MentionEvent;
import com.unichat.core.communitychat.domain.NewReplyEvent;
import com.unichat.core.user.domain.User;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workspace.domain.Workspace;
import com.unichat.core.workspace.domain.WorkspaceMember;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberStatus;
import com.unichat.core.workspace.domain.WorkspaceRepository;
import com.unichat.core.workspace.domain.WorkspaceRole;

@Service
@Transactional(readOnly = true)
public class DiscussionService {

    private static final Logger log = LoggerFactory.getLogger(DiscussionService.class);

    /** The one kind of post that asks for a solution, and so can have one accepted. */
    private static final String QUESTION_LABEL = "QUESTION";

    private final DiscussionRepository discussionRepository;
    private final DiscussionReplyRepository replyRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final PostAttachmentService attachmentService;
    private final MentionResolver mentionResolver;
    private final ReactionService reactionService;
    private final BookmarkRepository bookmarkRepository;

    public DiscussionService(DiscussionRepository discussionRepository,
                             DiscussionReplyRepository replyRepository,
                             WorkspaceMemberRepository memberRepository,
                             UserRepository userRepository,
                             WorkspaceRepository workspaceRepository,
                             ApplicationEventPublisher eventPublisher,
                             PostAttachmentService attachmentService,
                             MentionResolver mentionResolver,
                             ReactionService reactionService,
                             BookmarkRepository bookmarkRepository) {
        this.reactionService = reactionService;
        this.mentionResolver = mentionResolver;
        this.attachmentService = attachmentService;
        this.workspaceRepository = workspaceRepository;
        this.discussionRepository = discussionRepository;
        this.replyRepository = replyRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.eventPublisher = eventPublisher;
        this.bookmarkRepository = bookmarkRepository;
    }

    /**
     * Lists posts in one group.
     *
     * @param query optional full-text search across title and body
     */
    public Page<DiscussionResponse> listDiscussions(UUID workspaceId, UUID userId, String label,
                                                    String sort, String query, int page, int size) {
        verifyMembership(workspaceId, userId);

        boolean hasQuery = query != null && !query.isBlank();
        PageRequest pageRequest = PageRequest.of(page, size);

        Page<Discussion> result;

        if (hasQuery) {
            result = discussionRepository.searchByKeyword(List.of(workspaceId), query.trim(), pageRequest);
        } else if (label != null && !label.isBlank()) {
            result = discussionRepository.findByWorkspaceIdAndLabel(workspaceId, label, pageRequest);
        } else if ("HOT".equalsIgnoreCase(sort) || "TOP".equalsIgnoreCase(sort)) {
            result = discussionRepository.findByWorkspaceIdOrderByVoteScoreDescCreatedAtDesc(workspaceId, pageRequest);
        } else {
            result = discussionRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId, pageRequest);
        }

        List<UUID> discussionIds = result.getContent().stream().map(Discussion::getId).toList();

        // Batch the author, attachment, reaction and bookmark lookups rather than
        // querying per post.
        Map<UUID, String> authorNames = userRepository
                .findAllById(result.getContent().stream().map(Discussion::getAuthorId).distinct().toList())
                .stream()
                .collect(Collectors.toMap(User::getId, User::getDisplayName));
        Map<UUID, List<PostAttachmentResponse>> attachments = attachmentService.listForAll(discussionIds);
        Map<UUID, ReactionSummary> reactions =
                reactionService.summariseAll("DISCUSSION", discussionIds, userId);
        // One query for the page. Asking per card would be a query per row, and
        // this marker is drawn on every card.
        Set<UUID> answeredByAssistant = discussionIds.isEmpty()
                ? Set.of()
                : Set.copyOf(replyRepository.findIdsWithAiAnswer(discussionIds));
        Set<UUID> bookmarkedIds = discussionIds.isEmpty()
                ? Set.of()
                : bookmarkRepository.findByUserIdAndDiscussionIdIn(userId, discussionIds)
                        .stream()
                        .map(Bookmark::getDiscussionId)
                        .collect(Collectors.toSet());

        return result.map(d -> DiscussionResponse.from(
                d,
                null,
                authorNames.getOrDefault(d.getAuthorId(), "Unknown"),
                null,
                attachments.getOrDefault(d.getId(), List.of()),
                reactions.getOrDefault(d.getId(), ReactionSummary.empty()),
                answeredByAssistant.contains(d.getId()),
                bookmarkedIds.contains(d.getId())));
    }

    @Transactional
    public DiscussionResponse getDiscussion(UUID workspaceId, UUID discussionId, UUID userId) {
        verifyMembership(workspaceId, userId);

        Discussion discussion = requirePost(workspaceId, discussionId);

        discussion.incrementViewCount();
        discussionRepository.save(discussion);

        return toResponse(workspaceId, discussion, userId);
    }

    @Transactional
    public DiscussionResponse createDiscussion(UUID workspaceId, UUID userId, CreateDiscussionRequest request) {
        WorkspaceMember member = verifyMembership(workspaceId, userId);

        String label = (request.label() != null && !request.label().isBlank()) ? request.label().toUpperCase() : "DISCUSSION";
        
        if ("ANNOUNCEMENT".equals(label) && member.getRole() == WorkspaceRole.VIEWER) {
            throw new AuthorizationError("Chỉ chủ sở hữu và người biên tập mới được đăng Thông báo");
        }

        Discussion discussion = new Discussion(
                UUID.randomUUID(),
                workspaceId,
                userId,
                request.title(),
                request.body(),
                label,
                false,
                "OPEN",
                Instant.now()
        );
        discussion.setBackgroundKey(
                PostBackground.validate(request.backgroundKey(), request.body()));
        discussionRepository.save(discussion);
        publishMentions(workspaceId, discussion.getId(), null, userId, request.body());

        String authorName = userRepository.findById(userId).map(User::getDisplayName).orElse("Người dùng");
        // A post that was created a statement ago has no replies or bookmarks,
        // so no query is needed to know neither flag is set.
        return DiscussionResponse.from(discussion, authorName, null, false, false);
    }

    /**
     * Pins or unpins a post so it sorts to the top of its group. Restricted to
     * owners and editors: pinning claims the group's attention.
     */
    @Transactional
    public DiscussionResponse setPinned(UUID workspaceId, UUID discussionId, UUID userId, boolean pinned) {
        WorkspaceMember member = verifyMembership(workspaceId, userId);
        if (!WorkspaceRole.OWNER.equals(member.getRole())
                && !WorkspaceRole.EDITOR.equals(member.getRole())) {
            throw new AuthorizationError("Chỉ chủ sở hữu và người biên tập mới được ghim bài viết");
        }

        Discussion discussion = requirePost(workspaceId, discussionId);
        discussion.setPinned(pinned);
        discussion.setUpdatedAt(Instant.now());
        discussionRepository.save(discussion);

        return toResponse(workspaceId, discussion, userId);
    }

    /**
     * Members the composer may suggest for a mention. Membership is verified
     * first, so the roster never leaks to someone outside the group.
     */
    public List<MentionableMember> listMentionableMembers(UUID workspaceId, UUID userId) {
        verifyMembership(workspaceId, userId);
        return mentionResolver.listMentionable(workspaceId);
    }

    /**
     * Notifies anyone the text names. Resolution is scoped to active workspace
     * members, so a mention never reaches someone who cannot open the post.
     */
    private void publishMentions(UUID workspaceId, UUID discussionId, UUID replyId,
                                 UUID authorId, String text) {
        List<UUID> mentioned = mentionResolver.resolve(workspaceId, text, authorId);
        if (mentioned.isEmpty()) {
            return;
        }
        eventPublisher.publishEvent(
                new MentionEvent(workspaceId, discussionId, replyId, authorId, mentioned));
    }

    public List<ReplyResponse> getReplies(UUID workspaceId, UUID discussionId, UUID userId) {
        WorkspaceRole role = verifyMembership(workspaceId, userId).getRole();
        
        Discussion discussion = discussionRepository.findById(discussionId)
                .orElseThrow(() -> new NotFoundError("Bài viết không tồn tại"));
        if (!discussion.getWorkspaceId().equals(workspaceId)) {
            throw new AuthorizationError("Bài viết không thuộc Workspace này");
        }

        List<DiscussionReply> replies = replyRepository.findByDiscussionIdOrderByCreatedAtAsc(discussionId);
        List<UUID> replyIds = replies.stream().map(DiscussionReply::getId).toList();
        
        Map<UUID, ReactionSummary> reactions =
                reactionService.summariseAll("DISCUSSION_REPLY", replyIds, userId);
        // One lookup for every author on the page, carrying what the client
        // needs to draw each face: name, whether a picture exists, chosen colour.
        Map<UUID, ReplyAuthor> authors = userRepository
                .findAllById(replies.stream().map(DiscussionReply::getAuthorId).distinct().toList())
                .stream()
                .collect(Collectors.toMap(User::getId, ReplyAuthor::of));

        return replies.stream()
                .map(r -> ReplyResponse.from(
                        r,
                        authors.getOrDefault(r.getAuthorId(), ReplyAuthor.UNKNOWN),
                        reactions.getOrDefault(r.getId(), ReactionSummary.empty()),
                        ReplyPermissions.actionsFor(role, userId, r)))
                .collect(Collectors.toList());
    }

    /**
     * Adds a comment to a post and, when it names {@code @AI}, asks the assistant.
     *
     * @param workspaceId group the post belongs to
     * @param discussionId post being commented on
     * @param asker        the commenter with their current session, which also
     *                     authorizes the assistant's answer
     * @param request      the comment
     * @return the stored comment
     */
    @Transactional
    public ReplyResponse addReply(UUID workspaceId, UUID discussionId, ChatActor asker, CreateReplyRequest request) {
        UUID userId = asker.userId();
        verifyMembership(workspaceId, userId);

        Discussion discussion = discussionRepository.findById(discussionId)
                .orElseThrow(() -> new NotFoundError("Bài viết không tồn tại"));
        if (!discussion.getWorkspaceId().equals(workspaceId)) {
            throw new AuthorizationError("Bài viết không thuộc Workspace này");
        }
        if ("CLOSED".equals(discussion.getStatus()) || "ARCHIVED".equals(discussion.getStatus())) {
            throw new AuthorizationError("Bài viết đã đóng, không bình luận thêm được");
        }

        DiscussionReply reply = new DiscussionReply(
                UUID.randomUUID(),
                discussionId,
                userId,
                request.body(),
                request.parentReplyId(),
                false,
                Instant.now()
        );
        replyRepository.save(reply);

        discussion.incrementReplyCount();
        discussion.setUpdatedAt(Instant.now());
        discussionRepository.save(discussion);
        
        eventPublisher.publishEvent(new NewReplyEvent(
                workspaceId, discussionId, userId, discussion.getAuthorId(), reply.getId()
        ));
        publishMentions(workspaceId, discussionId, reply.getId(), userId, request.body());

        if (AiMentions.mentions(request.body())) {
            // Answered after this transaction commits: the assistant's reply hangs
            // off this one, so its row has to exist first.
            eventPublisher.publishEvent(new AiMentionEvent(
                    workspaceId, discussionId, reply.getId(),
                    discussion.getTitle(), request.body(), asker));
        }

        ReplyAuthor author = userRepository.findById(userId).map(ReplyAuthor::of).orElse(ReplyAuthor.UNKNOWN);
        // The caller just wrote it, so they may always take it back.
        return ReplyResponse.from(reply, author, ReactionSummary.empty(), ReplyActions.AUTHOR);
    }

    /**
     * Accepts a reply as the best answer (StackOverflow-style).
     *
     * <p>Only the author of a question may accept. A discussion or an
     * announcement asks nobody for a solution, so it has no answer to settle,
     * and the feed shows no resolution state for it either. The post is looked
     * up the same way as every other write: in this workspace and not deleted.
     *
     * @throws AuthorizationError when the caller is not an active member, is not
     *                            the author, or names a post or reply from elsewhere
     * @throws ValidationError    when the post is not a question
     * @throws NotFoundError      when the post or reply does not exist or is deleted
     */
    @Transactional
    public DiscussionResponse acceptReply(UUID workspaceId, UUID discussionId,
                                           UUID replyId, UUID userId) {
        verifyMembership(workspaceId, userId);

        Discussion discussion = requirePost(workspaceId, discussionId);
        if (!discussion.getAuthorId().equals(userId)) {
            throw new AuthorizationError("Chỉ tác giả bài viết mới chấp nhận được lời giải");
        }
        if (!QUESTION_LABEL.equals(discussion.getLabel())) {
            throw new ValidationError("Chỉ bài Câu hỏi mới chấp nhận được lời giải");
        }

        DiscussionReply reply = replyRepository.findById(replyId)
                .orElseThrow(() -> new NotFoundError("Bình luận không tồn tại"));

        // Without this check any reply id can be accepted, including one from
        // another discussion or another workspace entirely.
        if (!reply.getDiscussionId().equals(discussionId)) {
            throw new AuthorizationError("Bình luận không thuộc bài viết này");
        }

        discussion.setAcceptedReplyId(replyId);
        discussion.setUpdatedAt(Instant.now());
        discussionRepository.save(discussion);

        return toResponse(workspaceId, discussion, userId);
    }

    /**
     * Takes back the accepted answer, returning the question to the unanswered
     * set.
     *
     * <p>Accepting used to be one-way: there was no path back, so a misclick
     * was permanent and a better answer arriving later could not take over.
     * A collaborative product should not have an action that cannot be undone.
     *
     * <p>Only the author, for the same reason they alone may accept: only the
     * person who asked knows whether their problem is actually settled.
     */
    @Transactional
    public DiscussionResponse clearAcceptedReply(UUID workspaceId, UUID discussionId, UUID userId) {
        verifyMembership(workspaceId, userId);

        Discussion discussion = requirePost(workspaceId, discussionId);
        if (!discussion.getAuthorId().equals(userId)) {
            throw new AuthorizationError("Chỉ tác giả mới gỡ được lời giải đã chấp nhận");
        }

        discussion.setAcceptedReplyId(null);
        discussion.setUpdatedAt(Instant.now());
        discussionRepository.save(discussion);

        return toResponse(workspaceId, discussion, userId);
    }

    /**
     * Requires an active membership. Filtering on status matters: a member whose
     * access was revoked still satisfies a plain workspace-and-user lookup.
     */
    private WorkspaceMember verifyMembership(UUID workspaceId, UUID userId) {
        return memberRepository
                .findByWorkspaceIdAndUserIdAndStatus(workspaceId, userId, WorkspaceMemberStatus.ACTIVE)
                .orElseThrow(() -> new AuthorizationError("Bạn không phải thành viên của Workspace này"));
    }

    /**
     * Edits a post. Only its author may edit, and only the text changes; the
     * label is fixed at creation so the announcement role check cannot be
     * bypassed afterwards.
     */
    @Transactional
    public DiscussionResponse updateDiscussion(UUID workspaceId, UUID discussionId, UUID userId,
                                               UpdateDiscussionRequest request) {
        verifyMembership(workspaceId, userId);
        Discussion discussion = requirePost(workspaceId, discussionId);

        if (!discussion.getAuthorId().equals(userId)) {
            throw new AuthorizationError("Chỉ tác giả mới có thể chỉnh sửa bài viết");
        }

        discussion.applyEdit(request.title(), request.body(), Instant.now());
        discussion.setBackgroundKey(
                PostBackground.validate(request.backgroundKey(), request.body()));
        discussionRepository.save(discussion);
        publishMentions(workspaceId, discussionId, null, userId, request.body());

        return toResponse(workspaceId, discussion, userId);
    }

    /**
     * Removes a post. The author may remove their own; an owner or editor may
     * remove any post in their group. The row is kept so replies and bookmarks
     * stay referentially valid, but every listing drops it.
     */
    @Transactional
    public void deleteDiscussion(UUID workspaceId, UUID discussionId, UUID userId) {
        WorkspaceMember member = verifyMembership(workspaceId, userId);
        Discussion discussion = requirePost(workspaceId, discussionId);

        boolean isAuthor = discussion.getAuthorId().equals(userId);
        boolean canModerate = WorkspaceRole.OWNER.equals(member.getRole())
                || WorkspaceRole.EDITOR.equals(member.getRole());

        if (!isAuthor && !canModerate) {
            throw new AuthorizationError("Bạn không có quyền xoá bài viết này");
        }

        discussion.markDeleted(Instant.now());
        discussionRepository.save(discussion);
        log.info("Soft-deleted discussion {} in workspace {}", discussionId, workspaceId);
    }

    private Discussion requirePost(UUID workspaceId, UUID discussionId) {
        Discussion discussion = discussionRepository.findById(discussionId)
                .orElseThrow(() -> new NotFoundError("Bài viết không tồn tại"));
        if (!discussion.getWorkspaceId().equals(workspaceId)) {
            throw new AuthorizationError("Bài viết không thuộc Workspace này");
        }
        if ("DELETED".equals(discussion.getStatus())) {
            throw new NotFoundError("Bài viết không tồn tại");
        }
        return discussion;
    }

    /** Builds the full response for one post: author, attachments, reactions. */
    private DiscussionResponse toResponse(UUID workspaceId, Discussion discussion, UUID userId) {
        String authorName = userRepository.findById(discussion.getAuthorId())
                .map(User::getDisplayName).orElse("Người dùng");
        String workspaceName = workspaceRepository.findById(workspaceId)
                .map(Workspace::getName).orElse(null);
        ReactionSummary reactions = reactionService
                .summariseAll("DISCUSSION", List.of(discussion.getId()), userId)
                .getOrDefault(discussion.getId(), ReactionSummary.empty());

        boolean bookmarked = bookmarkRepository
                .findByUserIdAndDiscussionId(userId, discussion.getId())
                .isPresent();

        return DiscussionResponse.from(discussion, workspaceName, authorName, null,
                attachmentService.listFor(discussion.getId()), reactions,
                replyRepository.hasAiAnswer(discussion.getId()), bookmarked);
    }

}
