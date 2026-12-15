package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.support.JpaRepositoryFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.orm.jpa.LocalContainerEntityManagerFactoryBean;
import org.springframework.orm.jpa.SharedEntityManagerCreator;
import org.springframework.orm.jpa.vendor.HibernateJpaVendorAdapter;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.ReactionRepository;
import com.unichat.core.communitychat.api.ReplyResponse;
import com.unichat.core.testing.PostgresFixture;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;

/**
 * Edits and deletes comments against the real schema, whose foreign keys and
 * columns a mock cannot check: a reply points at its parent, a post at its
 * accepted answer, and an edit is stamped in {@code edited_at}.
 */
@Testcontainers
class ReplyPostgresIT {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18.4");

    static LocalContainerEntityManagerFactoryBean factory;
    static JdbcTemplate database;
    static TransactionTemplate transaction;
    static ReplyDeletionService service;
    static ReplyEditService edits;

    UUID owner;
    UUID writer;
    UUID viewer;
    UUID workspace;
    UUID post;
    UUID root;
    UUID child;
    UUID neighbour;

    @BeforeAll
    static void initialize() {
        var source = PostgresFixture.migrate(POSTGRES);
        database = new JdbcTemplate(source);
        factory = new LocalContainerEntityManagerFactoryBean();
        factory.setDataSource(source);
        factory.setJpaVendorAdapter(new HibernateJpaVendorAdapter());
        factory.setPackagesToScan("com.unichat.core.communitychat.domain",
                "com.unichat.core.workspace.domain", "com.unichat.core.user.domain");
        factory.afterPropertiesSet();
        var entityManagers = Objects.requireNonNull(factory.getObject());
        EntityManager manager = SharedEntityManagerCreator.createSharedEntityManager(entityManagers);
        var repositories = new JpaRepositoryFactory(manager);

        transaction = new TransactionTemplate(new JpaTransactionManager(entityManagers));
        DiscussionRepository discussions = repositories.getRepository(DiscussionRepository.class);
        DiscussionReplyRepository replies = repositories.getRepository(DiscussionReplyRepository.class);
        ReactionRepository reactions = repositories.getRepository(ReactionRepository.class);
        UserRepository users = repositories.getRepository(UserRepository.class);
        WorkspaceMemberRepository members = repositories.getRepository(WorkspaceMemberRepository.class);
        ReplyLookup lookup = new ReplyLookup(discussions, replies, members);
        service = new ReplyDeletionService(discussions, replies, reactions, lookup);
        edits = new ReplyEditService(replies, users,
                new ReactionService(reactions, discussions, replies, members),
                new MentionResolver(members, users), event -> { }, lookup, Clock.systemUTC());
    }

    @AfterAll
    static void close() {
        if (factory != null) {
            factory.destroy();
        }
    }

    /** A question, a comment with an accepted reply under it, and a comment beside them. */
    @BeforeEach
    void seedAThread() {
        owner = insertUser("Chủ nhóm");
        writer = insertUser("Minh Anh");
        viewer = insertUser("Lan Nguyễn");
        workspace = UUID.randomUUID();
        post = UUID.randomUUID();
        database.update("""
                INSERT INTO workspaces(id, owner_id, name, description, visibility, cloud_allowed, created_at, updated_at)
                VALUES (?, ?, 'Cơ sở dữ liệu', '', 'SHARED', false, now(), now())
                """, workspace, owner);
        insertMember(owner, "OWNER");
        insertMember(writer, "VIEWER");
        insertMember(viewer, "VIEWER");
        database.update("""
                INSERT INTO discussions(id, workspace_id, author_id, title, body, label, pinned, status,
                                        view_count, reply_count, vote_score, created_at, updated_at)
                VALUES (?, ?, ?, 'Hỏi về B-Tree', 'Nội dung', 'QUESTION', false, 'OPEN', 0, 3, 0, now(), now())
                """, post, workspace, viewer);
        root = insertReply(writer, null);
        child = insertReply(viewer, root);
        neighbour = insertReply(viewer, null);
        database.update("UPDATE discussions SET accepted_reply_id = ? WHERE id = ?", child, post);
        insertReaction(viewer, root);
        insertReaction(writer, neighbour);
    }

    private static UUID insertUser(String name) {
        UUID id = UUID.randomUUID();
        database.update("""
                INSERT INTO users(id, email, password_hash, system_role, status, display_name, created_at, updated_at)
                VALUES (?, ?, 'hash', 'USER', 'ACTIVE', ?, now(), now())
                """, id, id + "@example.test", name);
        return id;
    }

    private void insertMember(UUID user, String role) {
        database.update("INSERT INTO workspace_members(workspace_id, user_id, role, status) VALUES (?, ?, ?, 'ACTIVE')",
                workspace, user, role);
    }

    private UUID insertReply(UUID author, UUID parent) {
        UUID id = UUID.randomUUID();
        database.update("INSERT INTO discussion_replies(id, discussion_id, author_id, body, parent_reply_id) "
                + "VALUES (?, ?, ?, 'Bình luận', ?)", id, post, author, parent);
        return id;
    }

    private void insertReaction(UUID user, UUID reply) {
        database.update("INSERT INTO reactions(user_id, target_type, target_id, reaction_type) "
                + "VALUES (?, 'DISCUSSION_REPLY', ?, 'LIKE')", user, reply);
    }

    private List<UUID> remainingReplies() {
        return database.queryForList("SELECT id FROM discussion_replies WHERE discussion_id = ?", UUID.class, post);
    }

    private List<UUID> reactedReplies() {
        return database.queryForList("SELECT target_id FROM reactions WHERE target_type = 'DISCUSSION_REPLY'",
                UUID.class);
    }

    @Test
    void shouldRemoveACommentWithItsRepliesReactionsAndAcceptedMark() {
        // Act: the writer takes back their comment, which holds the accepted reply.
        Integer removed = transaction.execute(status -> service.deleteReply(workspace, post, root, writer));

        // Assert
        assertEquals(2, removed);
        assertEquals(List.of(neighbour), remainingReplies());
        assertEquals(List.of(neighbour), reactedReplies());
        assertNull(database.queryForObject("SELECT accepted_reply_id FROM discussions WHERE id = ?", UUID.class, post));
        assertEquals(1, database.queryForObject("SELECT reply_count FROM discussions WHERE id = ?", Integer.class, post));
    }

    @Test
    void shouldLetTheOwnerRemoveAMembersComment() {
        transaction.executeWithoutResult(status -> service.deleteReply(workspace, post, neighbour, owner));

        assertEquals(Set.of(root, child), Set.copyOf(remainingReplies()));
        assertEquals(child, database.queryForObject(
                "SELECT accepted_reply_id FROM discussions WHERE id = ?", UUID.class, post));
    }

    @Test
    void shouldLeaveEverythingInPlaceWhenAViewerTriesSomeoneElsesComment() {
        assertThrows(AuthorizationError.class, () -> transaction.executeWithoutResult(
                status -> service.deleteReply(workspace, post, root, viewer)));

        assertEquals(3, remainingReplies().size());
        assertEquals(2, reactedReplies().size());
    }

    @Test
    void shouldStoreTheNewTextAndStampTheEdit() {
        // Act
        ReplyResponse edited = transaction.execute(
                status -> edits.editReply(workspace, post, root, writer, "Đã sửa lại cho rõ"));

        // Assert
        assertEquals("Đã sửa lại cho rõ", edited.body());
        assertEquals("Đã sửa lại cho rõ", database.queryForObject(
                "SELECT body FROM discussion_replies WHERE id = ?", String.class, root));
        assertNotNull(database.queryForObject(
                "SELECT edited_at FROM discussion_replies WHERE id = ?", java.sql.Timestamp.class, root));
    }

    @Test
    void shouldRefuseSomeoneEditingAnotherPersonsComment() {
        assertThrows(AuthorizationError.class, () -> transaction.executeWithoutResult(
                status -> edits.editReply(workspace, post, root, owner, "Chủ nhóm sửa hộ")));

        assertEquals("Bình luận", database.queryForObject(
                "SELECT body FROM discussion_replies WHERE id = ?", String.class, root));
        assertNull(database.queryForObject(
                "SELECT edited_at FROM discussion_replies WHERE id = ?", java.sql.Timestamp.class, root));
    }
}
