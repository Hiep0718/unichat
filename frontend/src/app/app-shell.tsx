/**
 * Responsive application shell with sidebar and main content area (UI Spec §3).
 */

import { Outlet } from 'react-router-dom';

import { MobileNavBar } from '../components/mobile-nav-bar';
import { SideNavBar } from '../components/side-nav-bar';
import { WorkspaceCovers } from './workspace-covers';
import './app-shell.css';

/**
 * Layout wrapper for authenticated pages.
 * Renders sidebar navigation and delegates content to nested routes.
 */
export function AppShell() {
  return (
    <WorkspaceCovers>
      <div className="app-shell">
        <SideNavBar />
        <main className="app-shell__main">
          <Outlet />
        </main>
        <MobileNavBar />
      </div>
    </WorkspaceCovers>
  );
}
