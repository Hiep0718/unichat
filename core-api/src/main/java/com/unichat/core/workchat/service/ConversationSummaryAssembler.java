package com.unichat.core.workchat.service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.unichat.core.user.domain.User;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workchat.api.ConversationSummary;
import com.unichat.core.workchat.api.ParticipantSummary;
import com.unichat.core.workchat.call.api.CallHistoryEntry;
import com.unichat.core.workchat.call.domain.Call;
import com.unichat.core.workchat.call.domain.CallRepository;
import com.unichat.core.workchat.domain.ConversationParticipant;
import com.unichat.core.workchat.domain.ConversationParticipantRepository;
import com.unichat.core.workchat.domain.DirectConversation;
import com.unichat.core.workchat.domain.DirectMessage;
import com.unichat.core.workchat.domain.DirectMessageRepository;

/**
 * Turns conversations into the rows the list shows.
 *
 * <p>A row needs five things that live in five places — the newest message, the
 * newest call, the caller's unread count, who is taking part, and their names —
 * so this gathers each for the whole page in one query rather than per row.
 *
 * <p>Separate from {@link DirectMessageService} because assembling a row is not
 * the same job as sending and reading messages, and keeping both in one class
 * is what pushed that class towards its size limit.
 */
@Service
@Transactional(readOnly = true)
public class ConversationSummaryAssembler {

    private static final int PREVIEW_LENGTH = 120;
    private static final String UNKNOWN_NAME = "Người dùng";

    private final ConversationParticipantRepository participantRepository;
    private final DirectMessageRepository messageRepository;
    private final CallRepository callRepository;
    private final UserRepository userRepository;

    public ConversationSummaryAssembler(ConversationParticipantRepository participantRepository,
                                        DirectMessageRepository messageRepository,
                                        CallRepository callRepository,
                                        UserRepository userRepository) {
        this.participantRepository = participantRepository;
        this.messageRepository = messageRepository;
        this.callRepository = callRepository;
        this.userRepository = userRepository;
    }

    /** A page of conversations, as the caller sees them. */
    public List<ConversationSummary> assemble(List<DirectConversation> conversations,
                                              UUID callerId) {
        if (conversations.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = conversations.stream().map(DirectConversation::getId).toList();
        Map<UUID, List<ConversationParticipant>> members = participantsByConversation(ids);
        PageData data = new PageData(
                members,
                namesOf(members),
                latestByConversation(ids),
                latestCallByConversation(ids),
                unreadByConversation(ids, callerId));

        return conversations.stream()
                .map(conversation -> toSummary(conversation, callerId, data))
                .toList();
    }

    /** One conversation, for the call that just opened or created it. */
    public ConversationSummary assembleOne(DirectConversation conversation, UUID callerId) {
        return assemble(List.of(conversation), callerId).get(0);
    }

    /** Everyone in a conversation, named, with the caller marked. */
    public List<ParticipantSummary> participantSummaries(
            List<ConversationParticipant> participants, UUID callerId) {
        Map<UUID, String> names = namesOfUsers(
                participants.stream().map(ConversationParticipant::getUserId).distinct().toList());
        return participants.stream()
                .map(participant -> toParticipant(participant, callerId, names))
                .toList();
    }

    /* ---------- Private helpers ---------- */

    /** What a page of rows draws on, gathered once, by conversation or by user. */
    private record PageData(
            Map<UUID, List<ConversationParticipant>> members,
            Map<UUID, String> names,
            Map<UUID, DirectMessage> latestMessages,
            Map<UUID, Call> latestCalls,
            Map<UUID, Long> unread) {
    }

    private ConversationSummary toSummary(DirectConversation conversation, UUID callerId, PageData data) {
        UUID id = conversation.getId();
        DirectMessage latest = data.latestMessages().get(id);
        UUID otherUserId = conversation.isGroup() ? null : conversation.otherThan(callerId);
        return new ConversationSummary(
                id,
                conversation.getKind(),
                conversation.isGroup()
                        ? conversation.getTitle()
                        : data.names().getOrDefault(otherUserId, UNKNOWN_NAME),
                otherUserId,
                data.members().getOrDefault(id, List.of()).stream()
                        .map(member -> toParticipant(member, callerId, data.names()))
                        .toList(),
                latest == null ? null : preview(latest.getBody()),
                conversation.getLastMessageAt(),
                callSinceLastMessage(conversation, data.latestCalls().get(id), callerId),
                data.unread().getOrDefault(id, 0L),
                conversation.hasAvatarImage());
    }

    /**
     * The call to show in place of the last message, or null when the message
     * is newer. Compared by when the call started, as the thread orders them.
     */
    private static CallHistoryEntry callSinceLastMessage(DirectConversation conversation,
                                                         Call call, UUID callerId) {
        if (call == null) {
            return null;
        }
        Instant lastMessageAt = conversation.getLastMessageAt();
        boolean messageIsNewer = lastMessageAt != null && !call.getStartedAt().isAfter(lastMessageAt);
        return messageIsNewer ? null : CallHistoryEntry.forReader(call, callerId);
    }

    private static ParticipantSummary toParticipant(ConversationParticipant participant,
                                                    UUID callerId, Map<UUID, String> names) {
        return new ParticipantSummary(
                participant.getUserId(),
                names.getOrDefault(participant.getUserId(), UNKNOWN_NAME),
                participant.getRole(),
                participant.getUserId().equals(callerId));
    }

    private Map<UUID, List<ConversationParticipant>> participantsByConversation(List<UUID> ids) {
        return participantRepository.findByIdConversationIdIn(ids).stream()
                .collect(Collectors.groupingBy(ConversationParticipant::getConversationId));
    }

    private Map<UUID, DirectMessage> latestByConversation(List<UUID> conversationIds) {
        return messageRepository.findLatestPerConversation(conversationIds).stream()
                .collect(Collectors.toMap(
                        DirectMessage::getConversationId,
                        message -> message,
                        // Two messages can share the newest timestamp; either
                        // serves as the preview.
                        (first, second) -> first));
    }

    private Map<UUID, Call> latestCallByConversation(List<UUID> conversationIds) {
        return callRepository.findLatestFinishedPerConversation(conversationIds).stream()
                .collect(Collectors.toMap(
                        Call::getConversationId,
                        call -> call,
                        (first, second) -> first));
    }

    private Map<UUID, Long> unreadByConversation(List<UUID> conversationIds, UUID callerId) {
        return messageRepository.countUnreadByConversation(conversationIds, callerId).stream()
                .collect(Collectors.toMap(
                        row -> (UUID) row[0],
                        row -> ((Number) row[1]).longValue()));
    }

    private Map<UUID, String> namesOf(Map<UUID, List<ConversationParticipant>> members) {
        return namesOfUsers(members.values().stream()
                .flatMap(List::stream)
                .map(ConversationParticipant::getUserId)
                .distinct()
                .toList());
    }

    private Map<UUID, String> namesOfUsers(List<UUID> userIds) {
        return userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, User::getDisplayName));
    }

    /** Enough of the message to recognise the thread, not to read it. */
    private static String preview(String body) {
        if (body == null) {
            return "Đã gửi tệp đính kèm";
        }
        String flattened = body.replaceAll("\\s+", " ").trim();
        return flattened.length() <= PREVIEW_LENGTH
                ? flattened
                : flattened.substring(0, PREVIEW_LENGTH) + "…";
    }
}
