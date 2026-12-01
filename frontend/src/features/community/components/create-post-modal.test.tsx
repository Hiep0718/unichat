import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CreatePostModal } from './create-post-modal';

// Vitest `globals` is disabled project-wide, so RTL auto-cleanup is not installed.
afterEach(cleanup);

// The composer loads the caller's groups and asks for suggestions as they type;
// neither matters to what the body field invites, so both answer emptily.
vi.mock('../../workspaces/workspace-api', () => ({
  getWorkspaces: () => Promise.resolve({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0 }),
}));
vi.mock('./compose-suggestions', () => ({ ComposeSuggestions: () => null }));

describe('CreatePostModal', () => {
  it('should not invite @AI in a post, where the assistant does not answer', () => {
    // Arrange, Act
    render(
      <CreatePostModal onClose={() => {}} onCreated={() => {}} onOpenExisting={() => {}} />,
    );

    // Assert: only comments call the assistant, so the post body points there.
    const body = screen.getByPlaceholderText(/Viết nội dung/);
    expect(body.getAttribute('placeholder')).not.toContain('@AI để hỏi trợ lý');
    expect(body.getAttribute('placeholder')).toContain('trong bình luận');
  });
});
