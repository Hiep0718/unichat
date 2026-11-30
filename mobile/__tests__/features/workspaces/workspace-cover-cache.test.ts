import { loadWorkspaceCover } from '../../../src/features/workspaces/workspace-cover-cache';
import { fetchAuthorized } from '../../../src/lib/api-client';
import { invalidateSession } from '../../../src/lib/session-store';

jest.mock('../../../src/lib/api-client', () => ({ fetchAuthorized: jest.fn() }));

const request = jest.mocked(fetchAuthorized);

function picture(bytes: number[]) {
  return { ok: true, arrayBuffer: async () => new Uint8Array(bytes).buffer } as never;
}

describe('loadWorkspaceCover', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Phiên mới nên bộ nhớ của ca trước không lẫn sang.
    invalidateSession();
  });

  it('reads the cover through the authorised client and returns it inline', async () => {
    request.mockResolvedValue(picture([1, 2, 255]));

    const uri = await loadWorkspaceCover('ws-1', '2026-11-30T01:00:00Z');

    expect(uri).toBe('data:image/jpeg;base64,AQL/');
    expect(request).toHaveBeenCalledWith('/workspaces/ws-1/cover?v=2026-11-30T01%3A00%3A00Z');
  });

  it('encodes a picture larger than one chunk without losing a byte', async () => {
    const bytes = Array.from({ length: 70_000 }, (_, index) => index % 256);
    request.mockResolvedValue(picture(bytes));

    const uri = await loadWorkspaceCover('ws-1', 'v');

    expect(Buffer.from(uri?.split(',')[1] ?? '', 'base64').equals(Buffer.from(bytes))).toBe(true);
  });

  it('asks once for several cards of the same group', async () => {
    request.mockResolvedValue(picture([1]));

    await Promise.all([loadWorkspaceCover('ws-1', 'v'), loadWorkspaceCover('ws-1', 'v')]);

    expect(request).toHaveBeenCalledTimes(1);
  });

  it('asks again once the group changed', async () => {
    request.mockResolvedValue(picture([1]));

    await loadWorkspaceCover('ws-1', 'v1');
    await loadWorkspaceCover('ws-1', 'v2');

    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does not show one account what another account loaded', async () => {
    request.mockResolvedValueOnce(picture([1])).mockResolvedValueOnce({ ok: false } as never);

    expect(await loadWorkspaceCover('ws-1', 'v')).not.toBeNull();
    invalidateSession();

    expect(await loadWorkspaceCover('ws-1', 'v')).toBeNull();
  });

  it('answers null on a refusal or a lost connection, and tries again next time', async () => {
    request.mockResolvedValueOnce({ ok: false } as never)
      .mockRejectedValueOnce(new Error('mất mạng'))
      .mockResolvedValueOnce(picture([1]));

    expect(await loadWorkspaceCover('ws-1', 'v')).toBeNull();
    expect(await loadWorkspaceCover('ws-1', 'v')).toBeNull();
    expect(await loadWorkspaceCover('ws-1', 'v')).toBe('data:image/jpeg;base64,AQ==');
  });

  it('drops the oldest pictures instead of growing without end', async () => {
    request.mockImplementation(async () => picture([1]));
    for (let index = 0; index <= 40; index += 1) await loadWorkspaceCover(`ws-${index}`, 'v');
    request.mockClear();

    await loadWorkspaceCover('ws-40', 'v');
    expect(request).not.toHaveBeenCalled();
    await loadWorkspaceCover('ws-0', 'v');
    expect(request).toHaveBeenCalledTimes(1);
  });
});
