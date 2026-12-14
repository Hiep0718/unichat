package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;
import java.util.Objects;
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

import com.unichat.core.communitychat.api.NotificationResponse;
import com.unichat.core.communitychat.domain.DiscussionReplyRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.MentionEvent;
import com.unichat.core.communitychat.domain.NewReplyEvent;
import com.unichat.core.communitychat.domain.NotificationRepository;
import com.unichat.core.testing.PostgresFixture;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceRepository;

import tools.jackson.databind.ObjectMapper;

/**
 * Stores notifications with the real listener and reads them back with the
 * real service, so the payload one writes is the payload the other parses,
 * after PostgreSQL has rewritten it as JSONB.
 */
@Testcontainers
class NotificationPostgresIT {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18.4");

    static LocalContainerEntityManagerFactoryBean factory;
    static JdbcTemplate database;
    static TransactionTemplate transaction;
    static NotificationEventListener listener;
    static NotificationService service;

    UUID author;
    UUID commenter;
    UUID workspace;
    UUID post;
    UUID reply;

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
        NotificationRepository notifications = repositories.getRepository(NotificationRepository.class);

        transaction = new TransactionTemplate(new JpaTransactionManager(entityManagers));
        listener = new NotificationEventListener(notifications);
        service = new NotificationService(notifications, new NotificationDetailsLoader(
                repositories.getRepository(DiscussionRepository.class),
                repositories.getRepository(DiscussionReplyRepository.class),
                repositories.getRepository(WorkspaceMemberRepository.class),
                repositories.getRepository(WorkspaceRepository.class),
                repositories.getRepository(UserRepository.class),
                new ObjectMapper()));
    }

    @AfterAll
    static void close() {
        if (factory != null) {
            factory.destroy();
        }
    }

    @BeforeEach
    void seedAPostAndItsCommenter() {
        author = insertUser("Lan Nguyễn");
        commenter = insertUser("Minh Anh");
        workspace = UUID.randomUUID();
        post = UUID.randomUUID();
        reply = UUID.randomUUID();
        database.update("""
                INSERT INTO workspaces(id, owner_id, name, description, visibility, cloud_allowed, created_at, updated_at)
                VALUES (?, ?, 'Cơ sở dữ liệu', '', 'PRIVATE', false, now(), now())
                """, workspace, commenter);
        database.update("INSERT INTO workspace_members(workspace_id, user_id, role, status) "
                + "VALUES (?, ?, 'VIEWER', 'ACTIVE')", workspace, author);
        database.update("""
                INSERT INTO discussions(id, workspace_id, author_id, title, body, label, pinned, status,
                                        view_count, reply_count, vote_score, created_at, updated_at)
                VALUES (?, ?, ?, 'Hỏi về B-Tree', 'Nội dung', 'QUESTION', false, 'OPEN', 0, 0, 0, now(), now())
                """, post, workspace, author);
        database.update("INSERT INTO discussion_replies(id, discussion_id, author_id, body) "
                + "VALUES (?, ?, ?, 'Cảm ơn **bạn**')", reply, post, commenter);
    }

    private static UUID insertUser(String name) {
        UUID id = UUID.randomUUID();
        database.update("""
                INSERT INTO users(id, email, password_hash, system_role, status, display_name, created_at, updated_at)
                VALUES (?, ?, 'hash', 'USER', 'ACTIVE', ?, now(), now())
                """, id, id + "@example.test", name);
        return id;
    }

    private void notifyReply() {
        transaction.executeWithoutResult(status -> listener.handleNewReplyEvent(
                new NewReplyEvent(workspace, post, commenter, author, reply)));
    }

    private NotificationResponse only() {
        List<NotificationResponse> recent = service.getRecentNotifications(author, 20);
        assertEquals(1, recent.size());
        return recent.get(0);
    }

    @Test
    void shouldDescribeAStoredCommentNotification() {
        notifyReply();

        NotificationResponse read = only();

        assertEquals("Minh Anh", read.actorName());
        assertEquals(post, read.discussionId());
        assertEquals(reply, read.replyId());
        assertEquals("Cảm ơn bạn", read.replyExcerpt());
        assertEquals("Hỏi về B-Tree", read.discussionTitle());
        assertEquals("Cơ sở dữ liệu", read.workspaceName());
    }

    @Test
    void shouldDescribeAStoredPostMention() {
        transaction.executeWithoutResult(status -> listener.handleMentionEvent(
                new MentionEvent(workspace, post, null, commenter, List.of(author))));

        NotificationResponse read = only();

        assertEquals("MENTION", read.type());
        assertEquals("Minh Anh", read.actorName());
        assertNull(read.replyId());
    }

    @Test
    void shouldStopNamingThePostOnceTheReaderHasLeft() {
        notifyReply();
        database.update("DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?", workspace, author);

        NotificationResponse read = only();

        assertNull(read.discussionId());
        assertNull(read.discussionTitle());
        assertNull(read.replyExcerpt());
        assertNull(read.workspaceName());
        assertNull(read.actorName());
    }

    @Test
    void shouldStopNamingThePostOnceTheWorkspaceIsBeingDeleted() {
        notifyReply();
        database.update("UPDATE workspaces SET status = 'DELETING' WHERE id = ?", workspace);

        assertNull(only().discussionTitle());
    }

    @Test
    void shouldCountAndMarkReadOnlyForTheOwner() {
        notifyReply();
        UUID id = only().id();

        transaction.executeWithoutResult(status -> service.markAsRead(id, commenter));
        assertEquals(1, service.getUnreadCount(author));

        transaction.executeWithoutResult(status -> service.markAsRead(id, author));
        assertEquals(0, service.getUnreadCount(author));
    }

    @Test
    void shouldMarkEverythingRead() {
        notifyReply();
        notifyReply();

        transaction.executeWithoutResult(status -> service.markAllAsRead(author));

        assertEquals(0, service.getUnreadCount(author));
    }
}
