package com.unichat.core.communitychat.api;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;

public record CreateReplyRequest(
        @NotBlank(message = "Nội dung bình luận là bắt buộc")
        String body,

        UUID parentReplyId
) {}
