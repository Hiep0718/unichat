/**
 * Application router configuration (UI Spec §2).
 * Defines routes with lazy-loaded page components and route guards.
 */

import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';

import { AuthGuard, GuestGuard, AdminGuard } from '../features/auth/route-guard';
import { AppShell } from './app-shell';
import { PostLayer } from './post-layer';
import { WorkspaceShell } from './workspace-shell';

import type { Location } from 'react-router-dom';

const LandingPage = lazy(() => import('../features/landing/landing-page'));
const LoginPage = lazy(() => import('../features/auth/login-page'));
const RegisterPage = lazy(() => import('../features/auth/register-page'));
const ForgotPasswordPage = lazy(() => import('../features/auth/forgot-password-page'));

const WorkspaceListPage = lazy(() => import('../features/workspaces/workspace-list-page'));
const WorkChatPage = lazy(() => import('../features/work-chat/work-chat-page'));
const ProfilePage = lazy(() => import('../features/profile/profile-page'));
const GroupPage = lazy(() => import('../features/workspaces/group-page'));
const GroupMembersTab = lazy(() =>
  import('../features/workspaces/components/group-members-tab'),
);
const GroupAboutTab = lazy(() =>
  import('../features/workspaces/components/group-about-tab'),
);
const WorkspaceOverviewPage = lazy(() =>
  import('../features/workspaces/workspace-overview-page').then((m) => ({
    default: m.WorkspaceOverviewPage,
  })),
);

const FeedPage = lazy(() => import('../features/community/feed-page').then((m) => ({ default: m.FeedPage })));

const DocumentPage = lazy(() => import('../features/documents/document-page'));
const ChatPage = lazy(() => import('../features/chat/chat-page'));
const ConversationListPage = lazy(() => import('../features/history/conversation-list-page'));
const ConversationPage = lazy(() => import('../features/history/conversation-page'));
const WorkspaceSettingsPage = lazy(() => import('../features/settings/settings-page'));
const InvitePage = lazy(() => import('../features/workspaces/invite-page'));
const EvaluationPage = lazy(() => import('../features/evaluation/evaluation-page'));
const DiscussionPage = lazy(() => import('../features/community/discussion-page'));

const AccountPage = lazy(() => import('../features/account/settings-page'));
const AdminShell = lazy(() => import('../features/admin/admin-shell'));
const AdminAiStudioPage = lazy(() => import('../features/admin/admin-ai-studio-page'));
const AdminUserPage = lazy(() => import('../features/admin/admin-user-page'));
const AdminWorkspacePage = lazy(() => import('../features/admin/admin-workspace-page'));
const AdminDocumentPage = lazy(() => import('../features/admin/admin-document-page'));
const AdminAuditPage = lazy(() => import('../features/admin/admin-audit-page'));
const AdminMetricPage = lazy(() => import('../features/admin/admin-metric-page'));

const ForbiddenPage = lazy(() =>
  import('../features/errors/forbidden-page').then((m) => ({ default: m.ForbiddenPage })),
);
const NotFoundPage = lazy(() =>
  import('../features/errors/not-found-page').then((m) => ({ default: m.NotFoundPage })),
);

/**
 * Top-level router with lazy-loaded routes and authentication guards.
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        {/* A post's address, /feed/posts/:postId, is not a page of its own:
            PostLayer raises the post over whichever page it was opened from. */}
        <PostLayer renderPage={(page) => <PageRoutes location={page} />} />
      </Suspense>
    </BrowserRouter>
  );
}

/** Every page of the app, drawn for the given location. */
function PageRoutes({ location }: { readonly location: Location }) {
  return (
    <Routes location={location}>
      {/* Public & Guest Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<GuestGuard><LoginPage /></GuestGuard>} />
      <Route path="/register" element={<GuestGuard><RegisterPage /></GuestGuard>} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      {/* Outside AuthGuard on purpose: whoever was sent this link may have
          no account yet, and a login screen would not tell them what they
          were invited to. Joining still requires a session. */}
      <Route path="/invite/:token" element={<InvitePage />} />

      {/* Global Authenticated Shell Routes */}
      <Route element={<AuthGuard><AppShell /></AuthGuard>}>
        <Route path="/feed" element={<FeedPage />} />
        <Route path="/chat" element={<ChatRedirect />} />
        <Route path="/workspaces" element={<WorkspaceListPage />} />
        <Route path="/work-chat" element={<WorkChatPage />} />
        <Route path="/messages" element={<Navigate to="/work-chat" replace />} />
        <Route path="/users/:userId" element={<ProfilePage />} />
        <Route path="/account" element={<AccountPage />} />
      </Route>

      {/* Workspace Scoped Shell Routes */}
      <Route element={<AuthGuard><WorkspaceShell /></AuthGuard>}>
        {/* The group page owns the tabs that belong to a group. */}
        <Route path="/workspaces/:workspaceId" element={<GroupPage />}>
          {/* Opening a group lands on Giới thiệu: what the group is for,
              and who is in it, before its stream of posts. */}
          <Route index element={<Navigate to="about" replace />} />
          <Route path="discussions" element={<DiscussionPage />} />
          <Route path="documents" element={<DocumentPage />} />
          <Route path="members" element={<GroupMembersTab />} />
          <Route path="about" element={<GroupAboutTab />} />
        </Route>

        {/* Full-page destinations reached from the group header menu. */}
        <Route path="/workspaces/:workspaceId/overview" element={<WorkspaceOverviewPage />} />
        <Route path="/workspaces/:workspaceId/chat" element={<ChatPage />} />
        <Route path="/workspaces/:workspaceId/conversations" element={<ConversationListPage />} />
        <Route path="/workspaces/:workspaceId/conversations/:conversationId" element={<ConversationPage />} />
        <Route path="/workspaces/:workspaceId/settings" element={<WorkspaceSettingsPage />} />
        <Route path="/workspaces/:workspaceId/evaluation" element={<EvaluationPage />} />
      </Route>

      {/* Admin Routes */}
      <Route element={<AuthGuard><AdminGuard><AdminShell /></AdminGuard></AuthGuard>}>
        <Route path="/admin" element={<Navigate to="/admin/ai-studio" replace />} />
        <Route path="/admin/ai-studio" element={<AdminAiStudioPage />} />
        <Route path="/admin/users" element={<AdminUserPage />} />
        <Route path="/admin/workspaces" element={<AdminWorkspacePage />} />
        <Route path="/admin/documents" element={<AdminDocumentPage />} />
        <Route path="/admin/audit-logs" element={<AdminAuditPage />} />
        <Route path="/admin/metrics" element={<AdminMetricPage />} />
      </Route>

      {/* Error & Catch-all Routes */}
      <Route path="/forbidden" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

import { LoadingScreen } from '../components/loading-screen';
import { pickChatWorkspace } from '../features/workspaces/pick-chat-workspace';
import { useWorkspaces } from '../features/workspaces/workspace-hooks';

/** Simple centered loading indicator. */
function PageLoader() {
  return <LoadingScreen message="Đang kết nối giao diện..." />;
}

/**
 * Intelligent redirect for global /chat route.
 * Directs to an AI-enabled workspace with ready documents, or workspaces list.
 */
function ChatRedirect() {
  const { data: groupPage, isLoading } = useWorkspaces(0);
  if (isLoading) {
    return <LoadingScreen message="Đang kết nối Trợ lý AI..." />;
  }

  const groups = groupPage?.content ?? [];
  let lastId: string | null = null;

  try {
    lastId = localStorage.getItem('unichat_active_workspace_id');
  } catch {
    // Ignore localStorage access failures
  }

  const targetId = pickChatWorkspace(groups, lastId);

  if (targetId) {
    return <Navigate to={`/workspaces/${targetId}/chat`} replace />;
  }
  return <Navigate to="/workspaces" replace />;
}

