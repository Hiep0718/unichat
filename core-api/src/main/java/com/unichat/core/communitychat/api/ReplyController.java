package com.unichat.core.communitychat.api;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.unichat.core.communitychat.service.ReplyDeletionService;
import com.unichat.core.communitychat.service.ReplyEditService;

import jakarta.validation.Valid;

/**
 * Changing and removing one comment. Listing and writing comments stay with
 * the post in {@link DiscussionController}.
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/discussions/{discussionId}/replies/{replyId}")
public class ReplyController {

    private final ReplyEditService editService;
    private final ReplyDeletionService deletionService;

    /**
     * @param editService     changes a comment's text
     * @param deletionService removes a comment with its replies
     */
    public ReplyController(ReplyEditService editService, ReplyDeletionService deletionService) {
        this.editService = editService;
        this.deletionService = deletionService;
    }

    /** Changes a comment's text. Its author only, and never an assistant answer. */
    @PutMapping
    public ResponseEntity<ReplyResponse> editReply(
            @PathVariable UUID workspaceId,
            @PathVariable UUID discussionId,
            @PathVariable UUID replyId,
            @Valid @RequestBody UpdateReplyRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        return ResponseEntity.ok(editService.editReply(workspaceId, discussionId, replyId, userId, request.body()));
    }

    /** Deletes a comment and the replies under it. Its author, or an owner or editor of the group. */
    @DeleteMapping
    public ResponseEntity<Void> deleteReply(
            @PathVariable UUID workspaceId,
            @PathVariable UUID discussionId,
            @PathVariable UUID replyId,
            @AuthenticationPrincipal Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        deletionService.deleteReply(workspaceId, discussionId, replyId, userId);
        return ResponseEntity.noContent().build();
    }
}
