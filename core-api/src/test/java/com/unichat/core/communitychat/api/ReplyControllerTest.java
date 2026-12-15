package com.unichat.core.communitychat.api;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.GlobalErrorHandler;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.common.error.ProblemDetailFactory;
import com.unichat.core.common.error.ConflictError;
import com.unichat.core.communitychat.domain.DiscussionReply;
import com.unichat.core.communitychat.service.ReplyDeletionService;
import com.unichat.core.communitychat.service.ReplyEditService;

/** {@code PUT} and {@code DELETE /discussions/{id}/replies/{replyId}} as the web calls them. */
class ReplyControllerTest {

    private static final UUID CALLER = UUID.fromString("019f83b4-71a3-7253-afbe-8979c3762e97");
    private static final UUID WORKSPACE = UUID.fromString("01a13000-0000-7000-8000-000000000001");
    private static final UUID POST = UUID.fromString("01a13000-0000-7000-8000-000000000002");
    private static final UUID REPLY = UUID.fromString("01a13000-0000-7000-8000-000000000003");
    private static final String ROUTE = "/api/v1/workspaces/{workspaceId}/discussions/{discussionId}/replies/{replyId}";

    private final ReplyDeletionService deletions = mock(ReplyDeletionService.class);
    private final ReplyEditService edits = mock(ReplyEditService.class);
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
        ReplyController controller = new ReplyController(edits, deletions);
        mockMvc = standaloneSetup(controller)
                .setCustomArgumentResolvers(new StubJwtResolver())
                .setControllerAdvice(new GlobalErrorHandler(new ProblemDetailFactory(Clock.systemUTC())))
                .build();
    }

    @Test
    void shouldAnswerNoContentOnceTheCommentIsGone() throws Exception {
        mockMvc.perform(delete(ROUTE, WORKSPACE, POST, REPLY))
                .andExpect(status().isNoContent());

        verify(deletions).deleteReply(WORKSPACE, POST, REPLY, CALLER);
    }

    @Test
    void shouldAnswerForbiddenWithAProblemDetailWhenTheCallerMayNotDelete() throws Exception {
        doThrow(new AuthorizationError("Bạn không có quyền xoá bình luận này"))
                .when(deletions).deleteReply(WORKSPACE, POST, REPLY, CALLER);

        mockMvc.perform(delete(ROUTE, WORKSPACE, POST, REPLY))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Bạn không có quyền xoá bình luận này"));
    }

    @Test
    void shouldAnswerNotFoundForACommentThatIsNotThere() throws Exception {
        doThrow(new NotFoundError("Bình luận không tồn tại"))
                .when(deletions).deleteReply(WORKSPACE, POST, REPLY, CALLER);

        mockMvc.perform(delete(ROUTE, WORKSPACE, POST, REPLY))
                .andExpect(status().isNotFound());
    }

    @Test
    void shouldRefuseAnIdThatIsNotAUuid() throws Exception {
        mockMvc.perform(delete(ROUTE, WORKSPACE, POST, "not-a-uuid"))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void shouldAnswerWithTheEditedComment() throws Exception {
        // Arrange
        DiscussionReply edited = new DiscussionReply(REPLY, POST, CALLER, "Bản cũ", null, false, Instant.now());
        edited.applyEdit("Bản mới", Instant.parse("2026-12-15T09:00:00Z"));
        when(edits.editReply(WORKSPACE, POST, REPLY, CALLER, "Bản mới"))
                .thenReturn(ReplyResponse.from(edited, ReplyAuthor.UNKNOWN, null, ReplyActions.AUTHOR));

        // Act, Assert
        mockMvc.perform(put(ROUTE, WORKSPACE, POST, REPLY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Bản mới\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.body").value("Bản mới"))
                .andExpect(jsonPath("$.editedAt").exists())
                .andExpect(jsonPath("$.canEdit").value(true));
    }

    @Test
    void shouldRefuseABlankEditBeforeReachingTheService() throws Exception {
        mockMvc.perform(put(ROUTE, WORKSPACE, POST, REPLY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"   \"}"))
                .andExpect(status().isUnprocessableEntity());

        verify(edits, never()).editReply(any(), any(), any(), any(), any());
    }

    @Test
    void shouldAnswerForbiddenWhenSomeoneElseTriesToEdit() throws Exception {
        when(edits.editReply(WORKSPACE, POST, REPLY, CALLER, "Sửa hộ"))
                .thenThrow(new AuthorizationError("Chỉ người viết mới sửa được bình luận này"));

        mockMvc.perform(put(ROUTE, WORKSPACE, POST, REPLY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Sửa hộ\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void shouldAnswerConflictWhenThePostIsClosed() throws Exception {
        when(edits.editReply(WORKSPACE, POST, REPLY, CALLER, "Bản mới"))
                .thenThrow(new ConflictError("Bài viết đã đóng, không sửa bình luận được"));

        mockMvc.perform(put(ROUTE, WORKSPACE, POST, REPLY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Bản mới\"}"))
                .andExpect(status().isConflict());
    }
}
