package com.unichat.core.communitychat.api;

import jakarta.validation.constraints.NotBlank;

/**
 * New text for a comment. Only the text changes: where the comment sits in
 * the thread is fixed when it is written.
 *
 * @param body the comment's new text, with the same rule as when it was written
 */
public record UpdateReplyRequest(
        @NotBlank(message = "Nội dung bình luận là bắt buộc")
        String body
) {}
