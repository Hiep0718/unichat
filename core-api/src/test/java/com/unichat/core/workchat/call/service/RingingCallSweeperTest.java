package com.unichat.core.workchat.call.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import com.unichat.core.workchat.call.domain.Call;
import com.unichat.core.workchat.call.domain.CallMedia;
import com.unichat.core.workchat.call.domain.CallRepository;
import com.unichat.core.workchat.call.domain.CallStatus;
import com.unichat.core.workchat.domain.ConversationListChangedEvent;

class RingingCallSweeperTest {

    private final CallRepository calls = mock(CallRepository.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final RingingCallSweeper sweeper = new RingingCallSweeper(calls, events, 45);

    @Test
    void shouldMarkAnUnansweredCallMissedAndTellBothSides() {
        UUID conversation = UUID.randomUUID();
        UUID caller = UUID.randomUUID();
        UUID callee = UUID.randomUUID();
        Call call = Call.ring(conversation, caller, callee, CallMedia.AUDIO, Instant.now().minusSeconds(60));
        when(calls.findRingingSince(any())).thenReturn(List.of(call));

        sweeper.sweep();

        assertEquals(CallStatus.MISSED, call.getStatus());
        verify(events).publishEvent(new CallChangedEvent(caller, call));
        verify(events).publishEvent(new CallChangedEvent(callee, call));
        verify(events).publishEvent(new ConversationListChangedEvent(Set.of(caller, callee), conversation));
    }

    @Test
    void shouldStaySilentWhenNothingHasRungOut() {
        when(calls.findRingingSince(any())).thenReturn(List.of());

        sweeper.sweep();

        verify(events, never()).publishEvent(any());
    }
}
