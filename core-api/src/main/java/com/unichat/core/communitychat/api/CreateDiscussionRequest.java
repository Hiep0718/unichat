package com.unichat.core.communitychat.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request DTO for creating a new discussion post.
 */
public record CreateDiscussionRequest(
        @NotBlank(message = "Tiêu đề là bắt buộc")
        @Size(max = 200, message = "Tiêu đề không được vượt quá 200 ký tự")
        String title,

        @NotBlank(message = "Nội dung là bắt buộc")
        String body,

        @Size(max = 20)
        String label,

        /** Colour preset behind a short post; null for an ordinary one. */
        @Size(max = 24)
        String backgroundKey
) {}

