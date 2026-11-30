package com.unichat.core.workspace.api;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup;

import java.time.Clock;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import com.unichat.core.common.error.AuthorizationError;
import com.unichat.core.common.error.ConflictError;
import com.unichat.core.common.error.GlobalErrorHandler;
import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.common.error.ProblemDetailFactory;
import com.unichat.core.workspace.domain.WorkspaceRole;
import com.unichat.core.workspace.service.WorkspaceMemberService;

/**
 * The member endpoints as a client reaches them over HTTP.
 *
 * <p>Covers the directory added so editors and viewers can read the Thành viên
 * tab, beside the owner-only list it must not be confused with.
 */
class WorkspaceMemberControllerTest {

    private static final UUID CALLER = UUID.fromString("019f83b4-71a3-7253-afbe-8979c3762e97");
    private static final UUID WORKSPACE = UUID.fromString("01a0c512-d8a5-75f7-87fe-df243846c25d");

    private MockMvc mockMvc;
    private WorkspaceMemberService memberService;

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
        memberService = mock(WorkspaceMemberService.class);
        mockMvc = standaloneSetup(new WorkspaceMemberController(memberService))
                .setCustomArgumentResolvers(new StubJwtResolver())
                .setControllerAdvice(new GlobalErrorHandler(new ProblemDetailFactory(Clock.systemUTC())))
                .build();
    }

    @Test
    void shouldServeTheDirectoryToAMemberWithoutAnyEmailField() throws Exception {
        // Arrange
        var member = new WorkspaceMemberDirectoryEntry(
                UUID.randomUUID(), "Trần Thu Hà", true, "teal", WorkspaceRole.VIEWER);
        when(memberService.getDirectory(CALLER, WORKSPACE)).thenReturn(List.of(member));

        // Act and Assert
        mockMvc.perform(get("/api/v1/workspaces/{id}/members/directory", WORKSPACE))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].displayName").value("Trần Thu Hà"))
                .andExpect(jsonPath("$[0].hasAvatar").value(true))
                .andExpect(jsonPath("$[0].avatarColor").value("teal"))
                .andExpect(jsonPath("$[0].role").value("VIEWER"))
                .andExpect(jsonPath("$[0].email").doesNotExist())
                .andExpect(jsonPath("$[0].invitedById").doesNotExist());
    }

    @Test
    void shouldAnswerAnOutsiderWithNotFound() throws Exception {
        // Arrange
        when(memberService.getDirectory(eq(CALLER), any()))
                .thenThrow(new NotFoundError("Workspace không tồn tại"));

        // Act and Assert
        mockMvc.perform(get("/api/v1/workspaces/{id}/members/directory", WORKSPACE))
                .andExpect(status().isNotFound());
    }

    @Test
    void shouldKeepTheManagementListForOwnersOnly() throws Exception {
        // Arrange
        when(memberService.getMembers(CALLER, WORKSPACE))
                .thenThrow(new AuthorizationError("Chỉ chủ sở hữu mới có quyền quản lý thành viên"));

        // Act and Assert
        mockMvc.perform(get("/api/v1/workspaces/{id}/members", WORKSPACE))
                .andExpect(status().isForbidden());
    }

    @Test
    void shouldLeaveTheGroupWhenAMemberRemovesThemselves() throws Exception {
        // Act and Assert: "/me" must not be read as a user id for the owner-only removal.
        mockMvc.perform(delete("/api/v1/workspaces/{id}/members/me", WORKSPACE))
                .andExpect(status().isNoContent());
        verify(memberService).leave(CALLER, WORKSPACE);
        verify(memberService, never()).removeMember(any(), any(), any());
    }

    @Test
    void shouldRefuseTheOwnerLeavingWithConflict() throws Exception {
        // Arrange
        doThrow(new ConflictError("Chủ sở hữu không thể rời Workspace."))
                .when(memberService).leave(CALLER, WORKSPACE);

        // Act and Assert
        mockMvc.perform(delete("/api/v1/workspaces/{id}/members/me", WORKSPACE))
                .andExpect(status().isConflict());
    }
}
