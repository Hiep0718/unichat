import { describe, expect, it } from 'vitest';

import { hasPageBehind, openPostAt, pageBehind, postLinkState, postPath } from './post-link';

import type { Location } from 'react-router-dom';

const at = (pathname: string, search = '', state: unknown = null): Location =>
  ({ pathname, search, hash: '', state, key: 'k' });
const FILTERED_FEED = at('/feed', '?sort=MINE');

describe('post links', () => {
  it('reads back the address it writes', () => {
    const [pathname = '', search = ''] = postPath('ws 1', 'post/1').split('?');

    expect(openPostAt(at(pathname, `?${search}`))).toEqual({ postId: 'post/1', workspaceId: 'ws 1' });
  });

  it('names no post on other pages', () => {
    expect(openPostAt(FILTERED_FEED)).toBeNull();
    expect(pageBehind(FILTERED_FEED)).toBe(FILTERED_FEED);
  });

  it('keeps the page the post was opened from behind it', () => {
    const open = at('/feed/posts/1', '', postLinkState(FILTERED_FEED));

    expect(pageBehind(open)).toEqual(FILTERED_FEED);
    expect(hasPageBehind(open)).toBe(true);
  });

  it('keeps that same page when one post leads to another', () => {
    const open = at('/feed/posts/1', '', postLinkState(FILTERED_FEED));

    expect(postLinkState(open).background).toEqual(FILTERED_FEED);
  });

  it.each([
    ['nothing', null],
    ['something else', { fromFeed: '/feed' }],
    ['a page that is itself a post', { background: at('/feed/posts/2') }],
  ])('falls back to Bảng tin when the state holds %s', (_name, state) => {
    const open = at('/feed/posts/1', '', state);

    expect(pageBehind(open).pathname).toBe('/feed');
    expect(hasPageBehind(open)).toBe(false);
  });
});
