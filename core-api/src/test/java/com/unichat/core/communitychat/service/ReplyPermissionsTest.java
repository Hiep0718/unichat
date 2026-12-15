package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.UUID;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.unichat.core.workspace.domain.WorkspaceRole;

/** The rules shared by each action and the buttons each reader is shown. */
class ReplyPermissionsTest {

    private static final UUID CALLER = UUID.randomUUID();
    private static final UUID SOMEONE_ELSE = UUID.randomUUID();

    @ParameterizedTest(name = "{0} deleting own={1} → {2}")
    @CsvSource({
            "OWNER,  true,  true",
            "OWNER,  false, true",
            "EDITOR, true,  true",
            "EDITOR, false, true",
            "VIEWER, true,  true",
            "VIEWER, false, false",
    })
    void shouldAllowTheAuthorAndModeratorsOnly(WorkspaceRole role, boolean ownComment, boolean expected) {
        // Arrange
        UUID author = ownComment ? CALLER : SOMEONE_ELSE;

        // Act
        boolean allowed = ReplyPermissions.canDelete(role, CALLER, author);

        // Assert
        assertEquals(expected, allowed);
    }

    @ParameterizedTest(name = "own={0}, assistant={1} → {2}")
    @CsvSource({
            "true,  false, true",
            "false, false, false",
            "true,  true,  false",
    })
    void shouldLetOnlyTheHumanWriterEdit(boolean ownComment, boolean aiAnswer, boolean expected) {
        UUID author = ownComment ? CALLER : SOMEONE_ELSE;

        assertEquals(expected, ReplyPermissions.canEdit(CALLER, author, aiAnswer));
    }
}
