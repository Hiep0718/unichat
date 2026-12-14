package com.unichat.core.workchat.ws;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

/**
 * Who is currently connected.
 *
 * <p>Held in this process's memory. That is a deliberate limit rather than an
 * oversight: presence is disposable — a stale "online" dot costs a moment of
 * confusion, not data — and persisting it would buy little at this scale.
 *
 * <p>The consequence to state plainly: with more than one instance running,
 * each would report only the clients connected to itself.
 *
 * <p>Sessions are counted rather than flagged, because one person with the app
 * open in two tabs must not appear offline when they close one.
 */
@Component
public class PresenceTracker {

    private final Map<UUID, Integer> sessionsPerUser = new ConcurrentHashMap<>();

    /**
     * When each person lost their last connection. Read by the sweep that ends
     * calls whose participant vanished without hanging up.
     */
    private final Map<UUID, Instant> offlineSince = new ConcurrentHashMap<>();

    private final Clock clock;

    /**
     * Stands in for "offline since" for anyone this process has not seen
     * disconnect: after a restart nobody is connected, and a call left open by
     * the previous process must still be swept eventually.
     */
    private final Instant startedAt;

    public PresenceTracker(Clock clock) {
        this.clock = clock;
        this.startedAt = Instant.now(clock);
    }

    @EventListener
    public void onConnected(SessionConnectedEvent event) {
        userOf(event.getMessage()).ifPresent(this::connected);
    }

    @EventListener
    public void onDisconnected(SessionDisconnectEvent event) {
        userOf(event.getMessage()).ifPresent(this::disconnected);
    }

    /** Counts one more live connection for this person. */
    void connected(UUID userId) {
        sessionsPerUser.merge(userId, 1, Integer::sum);
        offlineSince.remove(userId);
    }

    /** Counts one connection gone; the last one marks them offline from now. */
    void disconnected(UUID userId) {
        Integer left = sessionsPerUser.computeIfPresent(userId,
                (key, count) -> count <= 1 ? null : count - 1);
        if (left == null) {
            offlineSince.put(userId, Instant.now(clock));
        }
    }

    /**
     * Whether this person was connected here after {@code moment}, left, and
     * has been away for at least {@code grace}.
     *
     * <p>Someone already absent at that moment is not judged: whatever they
     * have been doing since, they do it through another instance, and this one
     * has nothing to say about it. Anyone this
     * process has never seen counts as having left when it started, so a call
     * open across a restart is still judged.
     *
     * <p>A grace period rather than "offline right now": the signalling socket
     * can drop for a few seconds while a call's audio, which flows directly
     * between the two browsers, carries on.
     */
    public boolean hasLeftSince(Instant moment, UUID userId, Duration grace) {
        if (isOnline(userId)) {
            return false;
        }
        Instant since = offlineSince.getOrDefault(userId, startedAt);
        return !since.isBefore(moment) && !since.plus(grace).isAfter(Instant.now(clock));
    }

    /** Whether this person has at least one live connection. */
    public boolean isOnline(UUID userId) {
        return sessionsPerUser.containsKey(userId);
    }

    /** Everyone currently connected, as a snapshot. */
    public Set<UUID> onlineUsers() {
        return Set.copyOf(sessionsPerUser.keySet());
    }

    private java.util.Optional<UUID> userOf(org.springframework.messaging.Message<?> message) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(message);
        return accessor.getUser() instanceof StompAuthChannelInterceptor.StompPrincipal principal
                ? java.util.Optional.of(principal.userId())
                : java.util.Optional.empty();
    }
}
