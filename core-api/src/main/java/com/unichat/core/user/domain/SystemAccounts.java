package com.unichat.core.user.domain;

import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Identifies built-in non-human accounts managed by the platform schema.
 *
 * <p>System accounts exist so automated replies carry a stable author row in
 * {@code users} without borrowing a student's identity (see migration V19).
 * They must never sign in, receive direct messages, or have their status or
 * role mutated through user administration.
 */
public final class SystemAccounts {

    /** Account the community assistant posts as (seeded in migration V19). */
    public static final UUID ASSISTANT_USER_ID =
            UUID.fromString("00000000-0000-0000-0000-0000000000a1");

    /** Reserved domain suffix for non-human platform identities. */
    public static final String SYSTEM_EMAIL_SUFFIX = "@unichat.system";

    private static final Set<UUID> SYSTEM_USER_IDS = Set.of(ASSISTANT_USER_ID);

    private SystemAccounts() {
    }

    /** Returns true when {@code userId} belongs to a built-in system account. */
    public static boolean isSystemAccount(UUID userId) {
        return userId != null && SYSTEM_USER_IDS.contains(userId);
    }

    /** Returns true when {@code user} is a built-in system account by ID or reserved email. */
    public static boolean isSystemAccount(User user) {
        if (user == null) {
            return false;
        }
        if (isSystemAccount(user.getId())) {
            return true;
        }
        String email = user.getEmail();
        return email != null && email.toLowerCase(Locale.ROOT).endsWith(SYSTEM_EMAIL_SUFFIX);
    }
}

