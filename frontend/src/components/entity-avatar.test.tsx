import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetAvatar } from './avatar-image-cache';
import { EntityAvatar } from './entity-avatar';

const fetchBlob = vi.hoisted(() => vi.fn());
vi.mock('../lib/api-client', () => ({ fetchBlob }));

// Vitest `globals` is disabled project-wide, so RTL auto-cleanup is not installed.
afterEach(cleanup);

/** jsdom has no blob URLs; each picture gets a distinct one so a refetch is visible. */
let served = 0;
beforeEach(() => {
  served = 0;
  fetchBlob.mockReset();
  fetchBlob.mockImplementation(async () => new Blob([`picture-${served}`]));
  URL.createObjectURL = vi.fn(() => `blob:picture-${(served += 1)}`);
  URL.revokeObjectURL = vi.fn();
});

const picture = (container: HTMLElement) => container.querySelector('img')?.getAttribute('src') ?? null;

describe('EntityAvatar', () => {
  it('should show the letter, and ask for nothing, for someone without a picture', () => {
    const { container } = render(<EntityAvatar name="Hiệp" userId="u-letter" hasAvatar={false} shape="circle" />);

    expect(container.textContent).toBe('H');
    expect(fetchBlob).not.toHaveBeenCalled();
  });

  it('should replace a picture already on screen once its owner changes it', async () => {
    // Arrange: two faces of the same person, like the side menu and a comment.
    const { container } = render(
      <>
        <EntityAvatar name="Hiệp" userId="u-change" hasAvatar shape="circle" />
        <EntityAvatar name="Hiệp" userId="u-change" hasAvatar shape="circle" />
      </>,
    );
    await waitFor(() => expect(picture(container)).toBe('blob:picture-1'));

    // Act: the settings page saves a new picture.
    act(() => forgetAvatar('u-change'));

    // Assert: both faces show the new one, fetched once.
    await waitFor(() => {
      const sources = [...container.querySelectorAll('img')].map((image) => image.getAttribute('src'));
      expect(sources).toEqual(['blob:picture-2', 'blob:picture-2']);
    });
    expect(fetchBlob).toHaveBeenCalledTimes(2);
  });

  it('should go back to the letter once the picture is removed', async () => {
    // Arrange
    const { container, rerender } = render(<EntityAvatar name="Hiệp" userId="u-remove" hasAvatar shape="circle" />);
    await waitFor(() => expect(picture(container)).not.toBeNull());

    // Act
    rerender(<EntityAvatar name="Hiệp" userId="u-remove" hasAvatar={false} shape="circle" />);

    // Assert
    expect(picture(container)).toBeNull();
    expect(container.textContent).toBe('H');
  });
});
