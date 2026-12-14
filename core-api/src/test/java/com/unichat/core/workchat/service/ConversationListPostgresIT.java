package com.unichat.core.workchat.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.repository.support.JpaRepositoryFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.orm.jpa.LocalContainerEntityManagerFactoryBean;
import org.springframework.orm.jpa.SharedEntityManagerCreator;
import org.springframework.orm.jpa.vendor.HibernateJpaVendorAdapter;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import com.unichat.core.testing.PostgresFixture;
import com.unichat.core.user.domain.UserRepository;
import com.unichat.core.workchat.api.ConversationSummary;
import com.unichat.core.workchat.call.domain.CallRepository;
import com.unichat.core.workchat.domain.ConversationParticipantRepository;
import com.unichat.core.workchat.domain.DirectConversation;
import com.unichat.core.workchat.domain.DirectConversationRepository;
import com.unichat.core.workchat.domain.DirectMessageRepository;

/**
 * The order of the conversation list and what each row says, from a real
 * PostgreSQL: the ordering is one query over messages and calls, which mocks
 * cannot vouch for.
 */
@Testcontainers
class ConversationListPostgresIT {

    private static final Instant MONDAY = Instant.parse("2026-12-07T09:00:00Z");
    private static final Instant TUESDAY = MONDAY.plusSeconds(86_400);
    private static final Instant WEDNESDAY = TUESDAY.plusSeconds(86_400);

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18.4");

    static LocalContainerEntityManagerFactoryBean factory;
    static JdbcTemplate database;
    static DirectConversationRepository conversations;
    static ConversationSummaryAssembler assembler;

    UUID reader;
    UUID withLan;
    UUID withMinh;
    UUID lan;
    UUID minh;

    @BeforeAll
    static void initialize() {
        var source = PostgresFixture.migrate(POSTGRES);
        database = new JdbcTemplate(source);
        factory = new LocalContainerEntityManagerFactoryBean();
        factory.setDataSource(source);
        factory.setJpaVendorAdapter(new HibernateJpaVendorAdapter());
        factory.setPackagesToScan("com.unichat.core.workchat", "com.unichat.core.user.domain");
        factory.afterPropertiesSet();
        EntityManager manager = SharedEntityManagerCreator.createSharedEntityManager(
                Objects.requireNonNull(factory.getObject()));
        var repositories = new JpaRepositoryFactory(manager);
        conversations = repositories.getRepository(DirectConversationRepository.class);
        assembler = new ConversationSummaryAssembler(
                repositories.getRepository(ConversationParticipantRepository.class),
                repositories.getRepository(DirectMessageRepository.class),
                repositories.getRepository(CallRepository.class),
                repositories.getRepository(UserRepository.class));
    }

    @AfterAll
    static void close() {
        if (factory != null) {
            factory.destroy();
        }
    }

    /** Lan wrote on Monday and Minh on Tuesday, so Minh is on top. */
    @BeforeEach
    void seedTwoConversations() {
        reader = insertUser("Người đọc");
        lan = insertUser("Lan");
        minh = insertUser("Minh");
        withLan = insertConversation(lan, MONDAY);
        withMinh = insertConversation(minh, TUESDAY);
    }

    @Test
    void shouldPutTheNewestMessageFirstWhenNobodyHasCalled() {
        assertEquals(List.of(withMinh, withLan), order());
        assertNull(rowOf(withLan).lastCall());
    }

    @Test
    void shouldBringAConversationToTheTopWhenACallInItEnds() {
        insertCall(withLan, lan, reader, "MISSED", WEDNESDAY);

        assertEquals(List.of(withLan, withMinh), order());
        assertEquals("MISSED", rowOf(withLan).lastCall().status());
        assertEquals(WEDNESDAY, rowOf(withLan).lastCall().startedAt());
        assertEquals(MONDAY, rowOf(withLan).lastMessageAt());
    }

    @Test
    void shouldShowTheNewestOfSeveralCalls() {
        insertCall(withLan, lan, reader, "MISSED", TUESDAY.plusSeconds(60));
        insertCall(withLan, reader, lan, "DECLINED", WEDNESDAY);

        assertEquals("DECLINED", rowOf(withLan).lastCall().status());
    }

    @Test
    void shouldIgnoreACallOlderThanTheLastMessage() {
        insertCall(withMinh, minh, reader, "MISSED", MONDAY);

        assertEquals(List.of(withMinh, withLan), order());
        assertNull(rowOf(withMinh).lastCall());
    }

    @Test
    void shouldNotCountACallThatIsStillRinging() {
        insertCall(withLan, lan, reader, "RINGING", WEDNESDAY);

        assertEquals(List.of(withMinh, withLan), order());
        assertNull(rowOf(withLan).lastCall());
    }

    @Test
    void shouldOrderAConversationThatHasOnlyCalls() {
        UUID onlyCalls = insertConversation(insertUser("Thu"), null);
        insertCall(onlyCalls, reader, lan, "MISSED", WEDNESDAY.plusSeconds(60));

        assertEquals(List.of(onlyCalls, withMinh, withLan), order());
    }

    @Test
    void shouldKeepTheOrderAndTheTotalAcrossPages() {
        insertCall(withLan, lan, reader, "MISSED", WEDNESDAY);

        Page<DirectConversation> second = conversations.findForParticipant(reader, PageRequest.of(1, 1));

        assertEquals(2, second.getTotalElements());
        assertEquals(withMinh, second.getContent().get(0).getId());
    }

    private List<ConversationSummary> rows() {
        return assembler.assemble(
                conversations.findForParticipant(reader, PageRequest.of(0, 20)).getContent(), reader);
    }

    private List<UUID> order() {
        return rows().stream().map(ConversationSummary::id).toList();
    }

    private ConversationSummary rowOf(UUID conversation) {
        return rows().stream().filter(row -> row.id().equals(conversation)).findFirst().orElseThrow();
    }

    private static UUID insertUser(String name) {
        UUID id = UUID.randomUUID();
        database.update("""
                INSERT INTO users(id, email, password_hash, system_role, status, display_name, created_at, updated_at)
                VALUES (?, ?, 'hash', 'USER', 'ACTIVE', ?, now(), now())
                """, id, id + "@example.test", name);
        return id;
    }

    private UUID insertConversation(UUID other, Instant lastMessageAt) {
        UUID id = UUID.randomUUID();
        boolean readerIsLow = reader.toString().compareTo(other.toString()) < 0;
        database.update("""
                INSERT INTO direct_conversations(id, kind, participant_low, participant_high, created_by,
                                                 created_at, last_message_at)
                VALUES (?, 'DIRECT', ?, ?, ?, ?, ?)
                """, id, readerIsLow ? reader : other, readerIsLow ? other : reader, reader,
                Timestamp.from(MONDAY.minusSeconds(60)), lastMessageAt == null ? null : Timestamp.from(lastMessageAt));
        for (UUID member : List.of(reader, other)) {
            database.update("INSERT INTO conversation_participants(conversation_id, user_id, role, joined_at) "
                    + "VALUES (?, ?, 'MEMBER', now())", id, member);
        }
        return id;
    }

    private static void insertCall(UUID conversation, UUID caller, UUID callee, String status, Instant startedAt) {
        boolean over = !"RINGING".equals(status);
        database.update("""
                INSERT INTO calls(id, conversation_id, caller_id, callee_id, media, status, started_at, ended_at, end_reason)
                VALUES (?, ?, ?, ?, 'AUDIO', ?, ?, ?, ?)
                """, UUID.randomUUID(), conversation, caller, callee, status, Timestamp.from(startedAt),
                over ? Timestamp.from(startedAt.plusSeconds(45)) : null, over ? "NO_ANSWER" : null);
    }
}
