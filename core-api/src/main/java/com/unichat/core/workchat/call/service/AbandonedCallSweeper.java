package com.unichat.core.workchat.call.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.unichat.core.workchat.call.domain.Call;
import com.unichat.core.workchat.call.domain.CallEndReason;
import com.unichat.core.workchat.call.domain.CallRepository;
import com.unichat.core.workchat.domain.ConversationListChangedEvent;
import com.unichat.core.workchat.ws.PresenceTracker;

/**
 * Ends answered calls that one side walked away from.
 *
 * <p>The counterpart of {@link RingingCallSweeper} for calls already answered.
 * A call only ended when a browser said so, so if both people closed their
 * tabs, or one lost the network and the other closed theirs first, the row
 * stayed {@code ACTIVE} for good. A live call blocks any other, so both were
 * told "Bạn đang có một cuộc gọi khác" and everyone calling them got
 * {@code BUSY}, until someone edited the database (report item K1).
 *
 * <p>A participant counts as gone once they have had no connection for the
 * grace period, not the moment their socket drops: the signalling connection
 * can blink while the audio, which flows directly between the two browsers,
 * carries on.
 *
 * <p>Relies on {@link PresenceTracker}, which sees only this instance's
 * connections. Two instances can share a database, such as a developer's
 * machine and the deployed server, and one must not end the other's calls: so
 * only someone who was connected here during the call, and left, counts as
 * gone. The exception is a call already open when this process started, which
 * is taken to be left over from the previous one.
 */
@Service
public class AbandonedCallSweeper {

    private static final Logger log = LoggerFactory.getLogger(AbandonedCallSweeper.class);

    private final CallRepository callRepository;
    private final PresenceTracker presence;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final Duration grace;

    public AbandonedCallSweeper(CallRepository callRepository,
                                PresenceTracker presence,
                                ApplicationEventPublisher events,
                                Clock clock,
                                @Value("${unichat.calls.offline-grace-seconds:30}") long graceSeconds) {
        this.callRepository = callRepository;
        this.presence = presence;
        this.events = events;
        this.clock = clock;
        this.grace = Duration.ofSeconds(graceSeconds);
    }

    /**
     * Fails each active call that has a participant gone for longer than the
     * grace period, and tells both sides.
     */
    @Scheduled(fixedDelayString = "${unichat.calls.sweep-interval-ms:10000}")
    @Transactional
    public void sweep() {
        List<Call> abandoned = callRepository.findActive().stream()
                .filter(call -> call.participants().stream()
                        .anyMatch(person -> presence.hasLeftSince(call.getStartedAt(), person, grace)))
                .toList();
        if (abandoned.isEmpty()) return;

        Instant now = Instant.now(clock);
        abandoned.forEach(call -> {
            // "Dropped and did not recover" is what happened, so the history
            // line reads as a failed call rather than a normal hang-up.
            call.finish(CallEndReason.CONNECTION_FAILED, now);
            events.publishEvent(new CallChangedEvent(call.getCallerId(), call));
            events.publishEvent(new CallChangedEvent(call.getCalleeId(), call));
            events.publishEvent(new ConversationListChangedEvent(call.participants(), call.getConversationId()));
        });

        log.info("Ended {} call(s) a participant had left", abandoned.size());
    }
}
