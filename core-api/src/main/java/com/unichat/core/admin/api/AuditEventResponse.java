package com.unichat.core.admin.api;

import java.time.Instant;
import java.util.UUID;
import com.unichat.core.admin.domain.AuditEvent;
import com.unichat.core.user.domain.User;

/** Public metadata projection; no entity or raw sensitive data is serialized. */
public record AuditEventResponse(UUID id, Instant occurredAt, String requestId, UUID actorId,
        String actorEmail, String actorDisplayName,
        String action, String targetType, UUID targetId, String outcome) {
    /** Projects one append-only event without actor profile resolution. */
    public static AuditEventResponse from(AuditEvent event) {
        return from(event, null);
    }
    /** Projects one append-only event with optional resolved actor identity. */
    public static AuditEventResponse from(AuditEvent event, User actor) {
        return new AuditEventResponse(event.getId(), event.getOccurredAt(), event.getRequestId(), event.getActorId(),
                actor == null ? null : actor.getEmail(),
                actor == null ? null : actor.getDisplayName(),
                event.getAction(), event.getTargetType(), event.getTargetId(), event.getOutcome());
    }
}
