package com.unichat.core.communitychat.service;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.unichat.core.communitychat.domain.Notification;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * The ids {@link NotificationEventListener} records with a notification.
 *
 * @param discussionId post, or null when the payload names none
 * @param replyId      comment, or null
 * @param actorId      who caused it, or null
 */
record NotificationPayload(UUID discussionId, UUID replyId, UUID actorId) {

    private static final Logger log = LoggerFactory.getLogger(NotificationPayload.class);
    private static final NotificationPayload EMPTY = new NotificationPayload(null, null, null);

    /**
     * Reads a stored payload. One unreadable row must not hide every other
     * notification, so it becomes a payload that names nothing.
     */
    static NotificationPayload of(Notification notification, ObjectMapper mapper) {
        try {
            JsonNode json = mapper.readTree(notification.getPayload());
            UUID author = id(json, "replyAuthorId");
            return new NotificationPayload(
                    id(json, "discussionId"),
                    id(json, "replyId"),
                    author != null ? author : id(json, "mentionedBy"));
        } catch (JacksonException | IllegalArgumentException error) {
            log.warn("Unreadable payload on notification {}: {}",
                    notification.getId(), error.getClass().getSimpleName());
            return EMPTY;
        }
    }

    private static UUID id(JsonNode json, String field) {
        JsonNode value = json.get(field);
        return value == null || value.isNull() ? null : UUID.fromString(value.asString());
    }
}
