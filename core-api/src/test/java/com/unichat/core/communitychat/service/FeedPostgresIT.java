package com.unichat.core.communitychat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.support.JpaRepositoryFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.orm.jpa.LocalContainerEntityManagerFactoryBean;
import org.springframework.orm.jpa.SharedEntityManagerCreator;
import org.springframework.orm.jpa.vendor.HibernateJpaVendorAdapter;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import com.unichat.core.communitychat.domain.BookmarkRepository;
import com.unichat.core.communitychat.domain.DiscussionRepository;
import com.unichat.core.communitychat.domain.ReactionRepository;
import com.unichat.core.testing.PostgresFixture;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workspace.domain.WorkspaceMemberRepository;
import com.unichat.core.workspace.domain.WorkspaceRepository;

/**
 * Exercises {@link FeedService} against real PostgreSQL SQL so native queries
 * ({@code findBookmarked}, {@code searchByKeyword}, {@code findTopSince},
 * {@code findUnanswered}) cannot silently break on appended JPA {@code Sort}.
 */
@Testcontainers
class FeedPostgresIT {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18.4");

    static LocalContainerEntityManagerFactoryBean factory;
    static JdbcTemplate database;
    static FeedService feedService;

    UUID userId;
    UUID workspaceId;
    UUID postOne;
    UUID postTwo;

    @BeforeAll
    static void initialize() {
        var source = PostgresFixture.migrate(POSTGRES);
        database = new JdbcTemplate(source);
        factory = new LocalContainerEntityManagerFactoryBean();
        factory.setDataSource(source);
        factory.setJpaVendorAdapter(new HibernateJpaVendorAdapter());
        factory.setPackagesToScan(
                "com.unichat.core.communitychat.domain",
                "com.unichat.core.workspace.domain",
                "com.unichat.core.user.domain");
        factory.afterPropertiesSet();
        EntityManager manager = SharedEntityManagerCreator.createSharedEntityManager(
                Objects.requireNonNull(factory.getObject()));
        var repos = new JpaRepositoryFactory(manager);

        PostAttachmentService attachments = mock(PostAttachmentService.class);
        when(attachments.listForAll(org.mockito.ArgumentMatchers.anyList())).thenReturn(Map.of());
        ReactionService reactions = mock(ReactionService.class);
        when(reactions.summariseAll(
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyList(),
                org.mockito.ArgumentMatchers.any())).thenReturn(Map.of());

        feedService = new FeedService(
                repos.getRepository(DiscussionRepository.class),
                repos.getRepository(WorkspaceMemberRepository.class),
                repos.getRepository(WorkspaceRepository.class),
                repos.getRepository(UserRepository.class),
                repos.getRepository(ReactionRepository.class),
                repos.getRepository(BookmarkRepository.class),
                attachments,
                reactions);
    }

    @AfterAll
    static void close() {
        if (factory != null) {
            factory.destroy();
        }
    }

    @BeforeEach
    void seedWorkspacePostsAndBookmark() {
        userId = UUID.randomUUID();
        workspaceId = UUID.randomUUID();
        postOne = UUID.randomUUID();
        postTwo = UUID.randomUUID();
        Instant base = Instant.parse("2026-11-28T10:00:00Z");

        database.update("""
                INSERT INTO users(id, email, password_hash, system_role, status, display_name, created_at, updated_at)
                VALUES (?, ?, 'hash', 'USER', 'ACTIVE', 'Sinh viên', now(), now())
                """, userId, userId + "@example.com");
        database.update("""
                INSERT INTO workspaces(id, owner_id, name, description, visibility, cloud_allowed, created_at, updated_at)
                VALUES (?, ?, 'Lập trình hướng đối tượng', 'Mô tả', 'PUBLIC', true, now(), now())
                """, workspaceId, userId);
        database.update("""
                INSERT INTO workspace_members(workspace_id, user_id, role, status)
                VALUES (?, ?, 'OWNER', 'ACTIVE')
                """, workspaceId, userId);
        database.update("""
                INSERT INTO discussions(id, workspace_id, author_id, title, body, label, pinned, status,
                                        view_count, reply_count, vote_score, created_at, updated_at)
                VALUES (?, ?, ?, 'Câu hỏi về index trong Postgres', 'Chi tiết index B-Tree', 'QUESTION',
                        false, 'OPEN', 0, 0, 5, ?, ?)
                """, postOne, workspaceId, userId, java.sql.Timestamp.from(base), java.sql.Timestamp.from(base));
        database.update("""
                INSERT INTO discussions(id, workspace_id, author_id, title, body, label, pinned, status,
                                        view_count, reply_count, vote_score, created_at, updated_at)
                VALUES (?, ?, ?, 'Bài thảo luận kế thừa Java', 'Nội dung đa hình', 'DISCUSSION',
                        false, 'OPEN', 0, 1, 2, ?, ?)
                """, postTwo, workspaceId, userId,
                java.sql.Timestamp.from(base.plusSeconds(60)),
                java.sql.Timestamp.from(base.plusSeconds(60)));
        database.update("""
                INSERT INTO bookmarks(id, user_id, discussion_id, created_at)
                VALUES (?, ?, ?, ?)
                """, UUID.randomUUID(), userId, postOne, java.sql.Timestamp.from(base.plusSeconds(120)));
        database.update("""
                INSERT INTO bookmarks(id, user_id, discussion_id, created_at)
                VALUES (?, ?, ?, ?)
                """, UUID.randomUUID(), userId, postTwo, java.sql.Timestamp.from(base.plusSeconds(180)));
    }

    @Test
    void shouldExecuteEverySortAndScopeMatrixWithoutSqlErrors() {
        for (String sort : List.of("NEW", "HOT", "TOP", "UNANSWERED", "MINE")) {
            var saved = feedService.getFeed(userId, sort, "SAVED", null, "ALL", 0, 20);
            assertEquals(2, saved.getTotalElements(), "SAVED must succeed for sort=" + sort);
            // Bookmarks are ordered newest-bookmark-first (postTwo bookmarked after postOne)
            assertEquals(postTwo, saved.getContent().get(0).id());

            var joined = feedService.getFeed(userId, sort, "JOINED", null, "ALL", 0, 20);
            int expected = "UNANSWERED".equals(sort) ? 1 : 2;
            assertEquals(expected, joined.getTotalElements(), "JOINED must succeed for sort=" + sort);
        }

        var searched = feedService.getFeed(userId, "NEW", "JOINED", "index", null, 0, 20);
        assertEquals(1, searched.getTotalElements());
        assertEquals(postOne, searched.getContent().get(0).id());
    }
}

