package com.unichat.core.communitychat.api;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ReactionRequest(
        @NotBlank(message = "Thiếu loại đối tượng nhận cảm xúc")
        String targetType,

        @NotNull(message = "Thiếu đối tượng nhận cảm xúc")
        UUID targetId,

        @NotBlank(message = "Thiếu loại cảm xúc")
        String reactionType
) {}
