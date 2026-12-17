package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

import com.unichat.core.communitychat.domain.MentionEvent;
import com.unichat.core.communitychat.domain.NewReplyEvent;
import com.unichat.core.communitychat.domain.Notification;
import com.unichat.core.communitychat.domain.NotificationRepository;

/**
 * Every notification type the code writes must be one the database accepts.
 *
 * <p>Written after mention notifications were silently lost for weeks: the
 * listener wrote {@code MENTION}, the CHECK on {@code notifications.type} did
 * not list it, and the failure happened inside an {@code @Async} listener that
 * only logged it. Unit tests mocked the repository, so nothing compared the
 * two. This reads the constraint from the newest migration that defines it and
 * runs the real listener, so a new type added in code without a migration
 * fails here rather than in production.
 */
class NotificationTypeConstraintTest {

    private static final Path MIGRATIONS = Path.of("src/main/resources/db/migration");
    private static final Pattern VERSION = Pattern.compile("^V(\\d+)(?:\\.(\\d+))?__");
    private static final Pattern QUOTED = Pattern.compile("'([A-Z_]+)'");

    @Test
    void shouldOnlyWriteNotificationTypesTheDatabaseAccepts() throws IOException {
        // Arrange
        Set<String> accepted = typesAcceptedByNewestConstraint();
        Set<String> written = typesTheListenerWrites();

        // Act
        Set<String> rejected = new HashSet<>(written);
        rejected.removeAll(accepted);

        // Assert
        assertEquals(Set.of("DISCUSSION_REPLY", "MENTION"), written, "listener types changed; review this test");
        assertTrue(rejected.isEmpty(), "types the notifications CHECK would reject: " + rejected);
    }

    private static Set<String> typesTheListenerWrites() {
        NotificationRepository repository = mock(NotificationRepository.class);
        List<Notification> saved = new ArrayList<>();
        when(repository.save(any(Notification.class))).thenAnswer(call -> {
            saved.add(call.getArgument(0));
            return call.getArgument(0);
        });
        NotificationEventListener listener = new NotificationEventListener(repository);

        UUID workspace = UUID.randomUUID();
        UUID post = UUID.randomUUID();
        listener.handleNewReplyEvent(new NewReplyEvent(
                workspace, post, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID()));
        listener.handleMentionEvent(new MentionEvent(
                workspace, post, null, UUID.randomUUID(), List.of(UUID.randomUUID())));

        Set<String> types = new HashSet<>();
        saved.forEach(notification -> types.add(notification.getType()));
        return types;
    }

    /** The IN-list of the last migration, by version, that defines the constraint. */
    private static Set<String> typesAcceptedByNewestConstraint() throws IOException {
        Path newest;
        try (Stream<Path> files = Files.list(MIGRATIONS)) {
            newest = files
                    .filter(file -> VERSION.matcher(file.getFileName().toString()).find())
                    .filter(file -> read(file).contains("notifications_type_check")
                            || read(file).contains("CREATE TABLE notifications"))
                    .max(Comparator.comparingDouble(NotificationTypeConstraintTest::versionOf))
                    .orElseThrow();
        }
        String sql = read(newest);
        int start = sql.indexOf("CHECK (type IN (");
        String list = sql.substring(start, sql.indexOf("))", start));

        Set<String> types = new HashSet<>();
        Matcher match = QUOTED.matcher(list);
        while (match.find()) {
            types.add(match.group(1));
        }
        return types;
    }

    private static double versionOf(Path file) {
        Matcher match = VERSION.matcher(file.getFileName().toString());
        match.find();
        String minor = match.group(2) == null ? "0" : match.group(2);
        return Double.parseDouble(match.group(1) + "." + minor);
    }

    private static String read(Path file) {
        try {
            return Files.readString(file, StandardCharsets.UTF_8);
        } catch (IOException error) {
            throw new IllegalStateException(error);
        }
    }
}
