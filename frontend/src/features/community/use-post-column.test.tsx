import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { usePostColumn } from './use-post-column';

/** Draws a page whose column of posts lies at the given place. */
function drawColumn(left: number, width: number) {
  const column = document.createElement('div');
  column.setAttribute('data-post-column', '');
  const rect = { left, width };
  vi.spyOn(column, 'getBoundingClientRect').mockImplementation(() => rect as DOMRect);
  return { column, rect };
}

function drawPage(...children: Element[]): HTMLElement {
  const page = document.createElement('div');
  page.className = 'page-layer';
  page.append(...children);
  document.body.append(page);
  return page;
}

afterEach(() => { cleanup(); document.body.replaceChildren(); });

describe('usePostColumn', () => {
  it('takes the place of the column, and follows it when the window changes', () => {
    const { column, rect } = drawColumn(300, 800);
    drawPage(column);
    const { result } = renderHook(() => usePostColumn());
    expect(result.current).toEqual({ left: 300, width: 800 });

    rect.left = 250;
    act(() => { window.dispatchEvent(new Event('resize')); });

    expect(result.current).toEqual({ left: 250, width: 800 });
  });

  it('leaves the post in the middle of the screen when the column is narrow or missing', () => {
    expect(renderHook(() => usePostColumn()).result.current).toBeNull();

    drawPage(drawColumn(20, 500).column);

    expect(renderHook(() => usePostColumn()).result.current).toBeNull();
  });

  it('finds a column drawn after the post opened, as from a shared link', async () => {
    const page = drawPage();
    const { result } = renderHook(() => usePostColumn());
    expect(result.current).toBeNull();

    page.append(drawColumn(300, 800).column);

    await waitFor(() => expect(result.current).toEqual({ left: 300, width: 800 }));
  });
});
