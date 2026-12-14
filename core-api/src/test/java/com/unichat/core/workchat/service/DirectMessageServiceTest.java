package com.unichat.core.workchat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.user.domain.User;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workchat.api.ConversationSummary;
import com.unichat.core.workchat.api.MessageResponse;
import com.unichat.core.workchat.domain.ConversationParticipant;
import com.unichat.core.workchat.call.domain.CallRepository;
import com.unichat.core.workchat.domain.ConversationParticipantRepository;
import com.unichat.core.workchat.domain.DirectConversation;
import com.unichat.core.workchat.domain.DirectConversationRepository;
import com.unichat.core.workchat.domain.DirectMessage;
import com.unichat.core.workchat.domain.DirectMessageRepository;
import com.unichat.core.workchat.domain.DirectMessageSentEvent;
import com.unichat.core.workchat.domain.ParticipantRole;

/**
 * Messaging is limited to people who share a group, and every read or write
 * checks that the caller actually takes part in the conversation.
 */
class DirectMessageServiceTest {

    private DirectConversationRepository conversationRepository;
    private DirectMessageRepository messageRepository;
    private ConversationParticipantRepository participantRepository;
    private ContactDirectory contactDirectory;
    private ApplicationEventPublisher eventPublisher;
    private DirectMessageService service;

    private final Clock clock = Clock.fixed(Instant.parse("2026-10-09T09:00:00Z"), ZoneOffset.UTC);
    private final UUID alice = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private final UUID bob = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private final UUID stranger = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private final UUID conversationId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        conversationRepository = mock(DirectConversationRepository.class);
        messageRepository = mock(DirectMessageRepository.class);
        participantRepository = mock(ConversationParticipantRepository.class);
        contactDirectory = mock(ContactDirectory.class);
        eventPublisher = mock(ApplicationEventPublisher.class);
        UserRepository userRepository = mock(UserRepository.class);

        // Built before stubbing the repositories: creating a mock inside a
        // when(...) argument leaves the outer stubbing unfinished.
        User bobUser = user(bob, "bob");
        List<User> users = List.of(user(alice, "alice"), bobUser);

        when(contactDirectory.canMessage(alice, bob)).thenReturn(true);
        when(conversationRepository.save(any(DirectConversation.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(userRepository.findById(any())).thenReturn(Optional.of(bobUser));
        when(userRepository.findAllById(anyList())).thenReturn(users);

        // Real collaborators over mocked repositories: participation and row
        // assembly are the rules under test in several of these cases, so
        // stubbing them away would make them pass without checking anything.
        service = new DirectMessageService(
                conversationRepository,
                messageRepository,
                participantRepository,
                contactDirectory,
                new ConversationAccess(conversationRepository, participantRepository),
                new ConversationSummaryAssembler(
                        participantRepository, messageRepository,
                        mock(CallRepository.class), userRepository),
                mock(ChatAttachmentService.class),
                userRepository,
                eventPublisher,
                clock);
    }

    @Test
    void shouldRefuseToMessageSomeoneWhoSharesNoGroup() {
        // Arrange
        when(contactDirectory.canMessage(alice, stranger)).thenReturn(false);

        // Act and Assert
        assertThrows(AuthorizationError.class, () -> service.openWith(alice, stranger));
        verify(conversationRepository, never()).save(any());
    }

    @Test
    void shouldRefuseAConversationWithOneself() {
        // Act and Assert
        assertThrows(AuthorizationError.class, () -> service.openWith(alice, alice));
    }

    @Test
    void shouldGiveBothPeopleTheSameConversationWhicheverOpensIt() {
        // Arrange: the pair is stored in a fixed order, so the lookup Bob makes
        // must be the lookup Alice makes.
        when(contactDirectory.canMessage(bob, alice)).thenReturn(true);
        when(conversationRepository.findByParticipantLowAndParticipantHigh(alice, bob))
                .thenReturn(Optional.empty());

        // Act
        service.openWith(alice, bob);
        service.openWith(bob, alice);

        // Assert
        verify(conversationRepository, times(2))
                .findByParticipantLowAndParticipantHigh(alice, bob);
    }

    @Test
    void shouldReuseAnExistingConversationRatherThanOpeningASecond() {
        // Arrange
        when(conversationRepository.findByParticipantLowAndParticipantHigh(alice, bob))
                .thenReturn(Optional.of(conversation()));

        // Act
        ConversationSummary summary = service.openWith(alice, bob);

        // Assert
        assertEquals(conversationId, summary.id());
        verify(conversationRepository, never()).save(any());
    }

    @Test
    void shouldGiveAOneToOneConversationParticipantRowsLikeAGroup() {
        // Arrange: both kinds carry participant rows, so access, listing and
        // read state have one implementation rather than two.
        when(conversationRepository.findByParticipantLowAndParticipantHigh(alice, bob))
                .thenReturn(Optional.empty());

        // Act
        service.openWith(alice, bob);

        // Assert
        ArgumentCaptor<ConversationParticipant> rows =
                ArgumentCaptor.forClass(ConversationParticipant.class);
        verify(participantRepository, times(2)).save(rows.capture());
        assertEquals(List.of(alice, bob),
                rows.getAllValues().stream().map(ConversationParticipant::getUserId).toList());
    }

    @Test
    void shouldHideAConversationTheCallerIsNotPartOf() {
        // Arrange: a stranger holding a valid id must not learn it exists.
        when(conversationRepository.findById(conversationId))
                .thenReturn(Optional.of(conversation()));

        // Act and Assert
        assertThrows(NotFoundError.class,
                () -> service.listMessages(stranger, conversationId, 0, 20));
    }

    @Test
    void shouldRefuseToSendIntoAConversationTheCallerIsNotPartOf() {
        // Arrange
        when(conversationRepository.findById(conversationId))
                .thenReturn(Optional.of(conversation()));

        // Act and Assert
        assertThrows(NotFoundError.class,
                () -> service.send(stranger, conversationId, "xin chào"));
        verify(messageRepository, never()).save(any());
    }

    @Test
    void shouldMoveTheConversationToTheTopWhenAMessageIsSent() {
        // Arrange
        DirectConversation conversation = conversation();
        when(conversationRepository.findById(conversationId)).thenReturn(Optional.of(conversation));
        aliceTakesPart();

        // Act
        MessageResponse sent = service.send(alice, conversationId, "  xin chào  ");

        // Assert
        assertEquals(Instant.parse("2026-10-09T09:00:00Z"), conversation.getLastMessageAt());
        assertEquals("xin chào", sent.body());
        assertTrue(sent.mine());
    }

    @Test
    void shouldStoreTheSenderAsTheCallerNotTheRecipient() {
        // Arrange
        when(conversationRepository.findById(conversationId))
                .thenReturn(Optional.of(conversation()));
        aliceTakesPart();

        // Act
        service.send(alice, conversationId, "xin chào");

        // Assert
        ArgumentCaptor<DirectMessage> captor = ArgumentCaptor.forClass(DirectMessage.class);
        verify(messageRepository).save(captor.capture());
        assertEquals(alice, captor.getValue().getSenderId());
    }

    @Test
    void shouldAnnounceDeliveryToEveryoneButTheSender() {
        // Arrange: three people, so this covers a group as well as a pair.
        when(conversationRepository.findById(conversationId))
                .thenReturn(Optional.of(conversation()));
        aliceTakesPart();
        when(participantRepository.findByIdConversationIdOrderByJoinedAtAsc(conversationId))
                .thenReturn(List.of(participant(alice), participant(bob), participant(stranger)));

        // Act
        service.send(alice, conversationId, "xin chào");

        // Assert: the event names its recipients, so the broadcaster never has
        // to decide who is entitled to see a message.
        ArgumentCaptor<DirectMessageSentEvent> event =
                ArgumentCaptor.forClass(DirectMessageSentEvent.class);
        verify(eventPublisher).publishEvent(event.capture());
        assertEquals(Set.of(bob, stranger), event.getValue().recipientIds());
    }

    @Test
    void shouldMarkEverythingReadUpToNow() {
        // Arrange
        ConversationParticipant participant = participant(alice);
        when(conversationRepository.findById(conversationId))
                .thenReturn(Optional.of(conversation()));
        when(participantRepository.findByIdConversationIdAndIdUserId(conversationId, alice))
                .thenReturn(Optional.of(participant));

        // Act
        service.markRead(alice, conversationId);

        // Assert
        assertEquals(Instant.parse("2026-10-09T09:00:00Z"), participant.getLastReadAt());
        verify(participantRepository).save(participant);
    }

    @Test
    void shouldNotMoveTheReadWatermarkBackwards() {
        // Arrange: reopening older history must not unread what came after it.
        ConversationParticipant participant = participant(alice);
        participant.readUpTo(Instant.parse("2026-10-09T12:00:00Z"));

        // Act
        participant.readUpTo(Instant.parse("2026-10-09T09:00:00Z"));

        // Assert
        assertEquals(Instant.parse("2026-10-09T12:00:00Z"), participant.getLastReadAt());
    }

    private void aliceTakesPart() {
        when(participantRepository.findByIdConversationIdAndIdUserId(conversationId, alice))
                .thenReturn(Optional.of(participant(alice)));
    }

    private ConversationParticipant participant(UUID userId) {
        return new ConversationParticipant(
                conversationId, userId, ParticipantRole.MEMBER, Instant.now(clock));
    }

    private DirectConversation conversation() {
        return DirectConversation.between(conversationId, alice, bob, Instant.now(clock));
    }

    private User user(UUID id, String displayName) {
        User user = mock(User.class);
        when(user.getId()).thenReturn(id);
        when(user.getDisplayName()).thenReturn(displayName);
        return user;
    }
}
