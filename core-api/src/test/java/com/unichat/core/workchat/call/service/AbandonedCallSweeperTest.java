package com.unichat.core.workchat.call.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import com.unichat.core.workchat.call.domain.Call;
import com.unichat.core.workchat.call.domain.CallEndReason;
import com.unichat.core.workchat.call.domain.CallMedia;
import com.unichat.core.workchat.call.domain.CallRepository;
import com.unichat.core.workchat.call.domain.CallStatus;
import com.unichat.core.workchat.domain.ConversationListChangedEvent;
import com.unichat.core.workchat.ws.PresenceTracker;

class AbandonedCallSweeperTest {

    private static final Instant NOW = Instant.parse("2026-11-23T09:00:00Z");
    private static final Duration GRACE = Duration.ofSeconds(30);

    private final UUID caller = UUID.randomUUID();
    private final UUID callee = UUID.randomUUID();

    private CallRepository callRepository;
    private PresenceTracker presence;
    private ApplicationEventPublisher events;
    private AbandonedCallSweeper sweeper;
    private Call call;

    @BeforeEach
    void setUp() {
        callRepository = mock(CallRepository.class);
        presence = mock(PresenceTracker.class);
        events = mock(ApplicationEventPublisher.class);
        sweeper = new AbandonedCallSweeper(callRepository, presence, events,
                Clock.fixed(NOW, ZoneOffset.UTC), GRACE.toSeconds());

        call = Call.ring(UUID.randomUUID(), caller, callee, CallMedia.AUDIO, NOW.minusSeconds(600));
        call.answer(NOW.minusSeconds(590));
        when(callRepository.findActive()).thenReturn(List.of(call));
    }

    @Test
    void shouldEndACallBothPeopleWalkedAwayFrom() {
        // Arrange: both closed their tabs during the call.
        when(presence.hasLeftSince(call.getStartedAt(), caller, GRACE)).thenReturn(true);
        when(presence.hasLeftSince(call.getStartedAt(), callee, GRACE)).thenReturn(true);

        // Act
        sweeper.sweep();

        // Assert: neither is held "busy" any longer.
        assertEquals(CallStatus.FAILED, call.getStatus());
        assertEquals(CallEndReason.CONNECTION_FAILED, call.getEndReason());
    }

    @Test
    void shouldEndACallOneSideLeftAndTellTheOther() {
        // Arrange
        when(presence.hasLeftSince(call.getStartedAt(), caller, GRACE)).thenReturn(true);
        when(presence.hasLeftSince(call.getStartedAt(), callee, GRACE)).thenReturn(false);

        // Act
        sweeper.sweep();

        // Assert
        assertEquals(CallStatus.FAILED, call.getStatus());
        verify(events).publishEvent(new CallChangedEvent(callee, call));
        verify(events).publishEvent(new CallChangedEvent(caller, call));
        verify(events).publishEvent(new ConversationListChangedEvent(
                Set.of(caller, callee), call.getConversationId()));
    }

    @Test
    void shouldLeaveACallAloneWhileBothAreStillConnected() {
        // Arrange
        when(presence.hasLeftSince(any(), any(), eq(GRACE))).thenReturn(false);

        // Act
        sweeper.sweep();

        // Assert
        assertEquals(CallStatus.ACTIVE, call.getStatus());
        verify(events, never()).publishEvent(any());
    }
}
