package com.unichat.core.workchat.ws;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PresenceTrackerTest {

    private static final Duration GRACE = Duration.ofSeconds(30);

    private final UUID user = UUID.randomUUID();
    private MutableClock clock;
    private PresenceTracker presence;

    /** A clock the test moves forward by hand. */
    private static final class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-11-23T09:00:00Z");

        void advance(Duration by) { now = now.plus(by); }

        @Override public Instant instant() { return now; }
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
    }

    /** When the call being asked about began; each test starts with it under way. */
    private Instant callStart;

    @BeforeEach
    void setUp() {
        clock = new MutableClock();
        presence = new PresenceTracker(clock);
        callStart = clock.instant();
    }

    @Test
    void shouldNotCountSomeoneConnectedAsGone() {
        // Arrange
        presence.connected(user);
        clock.advance(Duration.ofMinutes(5));

        // Act and Assert
        assertFalse(presence.hasLeftSince(callStart, user, GRACE));
    }

    @Test
    void shouldGiveABriefDisconnectionTheGracePeriod() {
        // Arrange: the signalling socket blinked; the call's audio did not.
        presence.connected(user);
        presence.disconnected(user);
        clock.advance(Duration.ofSeconds(10));

        // Act and Assert
        assertFalse(presence.hasLeftSince(callStart, user, GRACE));
    }

    @Test
    void shouldCountSomeoneGoneOnceOfflineLongerThanTheGracePeriod() {
        // Arrange
        presence.connected(user);
        presence.disconnected(user);
        clock.advance(Duration.ofSeconds(31));

        // Act and Assert
        assertTrue(presence.hasLeftSince(callStart, user, GRACE));
    }

    @Test
    void shouldStillCountSomeoneWithAnotherTabOpenAsConnected() {
        // Arrange
        presence.connected(user);
        presence.connected(user);
        presence.disconnected(user);
        clock.advance(Duration.ofMinutes(5));

        // Act and Assert
        assertFalse(presence.hasLeftSince(callStart, user, GRACE));
    }

    @Test
    void shouldForgetTheOfflineTimeWhenSomeoneReconnects() {
        // Arrange
        presence.connected(user);
        presence.disconnected(user);
        clock.advance(Duration.ofMinutes(5));
        presence.connected(user);

        // Act and Assert
        assertFalse(presence.hasLeftSince(callStart, user, GRACE));
    }

    @Test
    void shouldTreatSomeoneNotSeenSinceARestartAsOfflineSinceStartup() {
        // Arrange: a call left open by the previous process must still be swept.
        clock.advance(Duration.ofSeconds(31));

        // Act and Assert
        assertTrue(presence.hasLeftSince(callStart, user, GRACE));
    }

    @Test
    void shouldNotJudgeSomeoneWhoWasAlreadyGoneWhenTheCallBegan() {
        // Arrange: they left here, then took a call through another instance.
        presence.connected(user);
        presence.disconnected(user);
        clock.advance(Duration.ofMinutes(5));
        Instant elsewhere = clock.instant();
        clock.advance(Duration.ofMinutes(5));

        // Act and Assert
        assertFalse(presence.hasLeftSince(elsewhere, user, GRACE));
    }

    @Test
    void shouldNotJudgeSomeoneNeverSeenHereDuringACallBegunAfterStartup() {
        // Arrange
        clock.advance(Duration.ofMinutes(5));
        Instant elsewhere = clock.instant();
        clock.advance(Duration.ofMinutes(5));

        // Act and Assert
        assertFalse(presence.hasLeftSince(elsewhere, user, GRACE));
    }
}
