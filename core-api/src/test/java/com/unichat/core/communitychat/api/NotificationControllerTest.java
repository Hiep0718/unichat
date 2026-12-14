package com.unichat.core.communitychat.api;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.core.MethodParameter;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import com.unichat.core.common.error.GlobalErrorHandler;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.common.error.ProblemDetailFactory;
import com.unichat.core.communitychat.domain.Notification;
import com.unichat.core.communitychat.service.NotificationService;

/** The notification endpoints as the web and the mobile app call them. */
class NotificationControllerTest {

    private static final UUID CALLER = UUID.fromString("019f83b4-71a3-7253-afbe-8979c3762e97");
    private static final UUID ID = UUID.fromString("01a13000-0000-7000-8000-000000000001");
    private static final UUID POST_ID = UUID.fromString("01a13000-0000-7000-8000-000000000002");

    private final NotificationService service = mock(NotificationService.class);
    private MockMvc mockMvc;

    /** Supplies the {@code @AuthenticationPrincipal Jwt} that standalone setup cannot. */
    private static final class StubJwtResolver implements HandlerMethodArgumentResolver {
        @Override
        public boolean supportsParameter(MethodParameter parameter) {
            return Jwt.class.equals(parameter.getParameterType());
        }

        @Override
        public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mav,
                                      NativeWebRequest request, WebDataBinderFactory binder) {
            return Jwt.withTokenValue("stub").header("alg", "none").subject(CALLER.toString()).build();
        }
    }

    @BeforeEach
    void setUp() {
        mockMvc = standaloneSetup(new NotificationController(service))
                .setCustomArgumentResolvers(new StubJwtResolver())
                .setControllerAdvice(new GlobalErrorHandler(new ProblemDetailFactory(Clock.systemUTC())))
                .build();
    }

    private static NotificationResponse response(NotificationDetails details) {
        return NotificationResponse.from(new Notification(ID, CALLER, "DISCUSSION_REPLY", UUID.randomUUID(),
                "{}", Instant.parse("2026-12-01T10:00:00Z")), details);
    }

    @Test
    void shouldSayWhoAndWhatANotificationIsAbout() throws Exception {
        when(service.getRecentNotifications(CALLER, 20)).thenReturn(List.of(response(
                new NotificationDetails("Minh Anh", POST_ID, UUID.randomUUID(), "Cảm ơn bạn", "Hỏi về B-Tree", "Cơ sở dữ liệu"))));

        mockMvc.perform(get("/api/v1/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].isRead").value(false))
                .andExpect(jsonPath("$[0].actorName").value("Minh Anh"))
                .andExpect(jsonPath("$[0].discussionId").value(POST_ID.toString()))
                .andExpect(jsonPath("$[0].replyExcerpt").value("Cảm ơn bạn"))
                .andExpect(jsonPath("$[0].discussionTitle").value("Hỏi về B-Tree"))
                .andExpect(jsonPath("$[0].workspaceName").value("Cơ sở dữ liệu"));
    }

    @Test
    void shouldSendAnExplicitNullWhenThePostCannotBeOpened() throws Exception {
        // The clients tell "not available" (null) from "older server" (absent).
        when(service.getRecentNotifications(CALLER, 20))
                .thenReturn(List.of(response(NotificationDetails.UNAVAILABLE)));

        mockMvc.perform(get("/api/v1/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0]").value(org.hamcrest.Matchers.hasEntry("discussionId", null)));
    }

    @ParameterizedTest
    @CsvSource({"-5,1", "0,1", "7,7", "5000,50"})
    void shouldHoldTheLimitBetweenOneAndFifty(int asked, int used) throws Exception {
        mockMvc.perform(get("/api/v1/notifications").param("limit", String.valueOf(asked)))
                .andExpect(status().isOk());

        verify(service).getRecentNotifications(CALLER, used);
    }

    @Test
    void shouldCountTheUnread() throws Exception {
        when(service.getUnreadCount(CALLER)).thenReturn(3L);

        mockMvc.perform(get("/api/v1/notifications/unread-count"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(3));
    }

    @Test
    void shouldMarkOneReadForTheCaller() throws Exception {
        mockMvc.perform(post("/api/v1/notifications/{id}/read", ID)).andExpect(status().isOk());

        verify(service).markAsRead(ID, CALLER);
    }

    @Test
    void shouldAnswerNotFoundForAnUnknownNotification() throws Exception {
        doThrow(new NotFoundError("Thông báo không tồn tại")).when(service).markAsRead(any(), any());

        mockMvc.perform(post("/api/v1/notifications/{id}/read", ID)).andExpect(status().isNotFound());
    }

    @Test
    void shouldMarkAllReadForTheCaller() throws Exception {
        mockMvc.perform(post("/api/v1/notifications/read-all")).andExpect(status().isOk());

        verify(service).markAllAsRead(CALLER);
    }
}
