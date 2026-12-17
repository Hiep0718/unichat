import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { uploadWithProgress } from './upload-with-progress';

const refreshAccessToken = vi.fn<() => Promise<string>>();
vi.mock('./cookie-session', () => ({
  getApiBaseUrl: () => 'https://api.example.test',
  refreshAccessToken: () => refreshAccessToken(),
}));
vi.mock('./session-store', () => ({
  getSessionSnapshot: () => ({ token: 'stale-token', generation: 1, revision: 1 }),
  assertSessionGeneration: () => undefined,
}));

/** One planned server answer: an HTTP status and body, or a network failure. */
type Answer = { status: number; body: string } | 'network-error';

/** Records each request and answers from a script, in order. */
class FakeXhr {
  static answers: Answer[] = [];
  static sent: { url: string; authorization: string | null; withCredentials: boolean }[] = [];

  status = 0;
  responseText = '';
  withCredentials = false;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private url = '';
  private authorization: string | null = null;

  open(_method: string, url: string) { this.url = url; }

  setRequestHeader(name: string, value: string) {
    if (name === 'Authorization') this.authorization = value;
  }

  send() {
    FakeXhr.sent.push({ url: this.url, authorization: this.authorization, withCredentials: this.withCredentials });
    this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 } as ProgressEvent);
    const answer = FakeXhr.answers.shift();
    queueMicrotask(() => {
      if (!answer || answer === 'network-error') { this.onerror?.(); return; }
      this.status = answer.status;
      this.responseText = answer.body;
      this.onload?.();
    });
  }
}

const options = { fallbackMessage: 'Tải lên thất bại', networkMessage: 'Mất kết nối' };

beforeEach(() => {
  FakeXhr.answers = [];
  FakeXhr.sent = [];
  refreshAccessToken.mockReset();
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
});
afterEach(() => vi.unstubAllGlobals());

describe('uploadWithProgress', () => {
  it('should send to the configured API base with the current token and return the body', async () => {
    // Arrange
    FakeXhr.answers = [{ status: 201, body: '{"id":"a1"}' }];

    // Act
    const result = await uploadWithProgress<{ id: string }>('/things', new FormData(), options);

    // Assert
    expect(result).toEqual({ id: 'a1' });
    expect(FakeXhr.sent).toEqual([{
      url: 'https://api.example.test/api/v1/things',
      authorization: 'Bearer stale-token',
      withCredentials: true,
    }]);
  });

  it('should refresh an expired token once and send again', async () => {
    // Arrange: the access token ran out during a quiet spell.
    FakeXhr.answers = [{ status: 401, body: '' }, { status: 201, body: '{"id":"a1"}' }];
    refreshAccessToken.mockResolvedValue('fresh-token');

    // Act
    const result = await uploadWithProgress<{ id: string }>('/things', new FormData(), options);

    // Assert
    expect(result).toEqual({ id: 'a1' });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(FakeXhr.sent.map((request) => request.authorization))
      .toEqual(['Bearer stale-token', 'Bearer fresh-token']);
  });

  it('should pass on the server’s own reason when it refuses the upload', async () => {
    // Arrange
    FakeXhr.answers = [{ status: 400, body: '{"detail":"Tệp đính kèm vượt quá 20 MiB"}' }];

    // Act and Assert
    await expect(uploadWithProgress('/things', new FormData(), options))
      .rejects.toMatchObject({ status: 400, message: 'Tệp đính kèm vượt quá 20 MiB' });
  });

  it('should fall back to its own message when the server gives none', async () => {
    // Arrange
    FakeXhr.answers = [{ status: 500, body: 'oops' }];

    // Act and Assert
    await expect(uploadWithProgress('/things', new FormData(), options))
      .rejects.toMatchObject({ status: 500, message: 'Tải lên thất bại' });
  });

  it('should report a request that never reached the server', async () => {
    // Arrange
    FakeXhr.answers = ['network-error'];

    // Act and Assert
    await expect(uploadWithProgress('/things', new FormData(), options))
      .rejects.toMatchObject({ status: 0, message: 'Mất kết nối' });
  });

  it('should report progress while the body is sent', async () => {
    // Arrange
    FakeXhr.answers = [{ status: 201, body: '{}' }];
    const onProgress = vi.fn();

    // Act
    await uploadWithProgress('/things', new FormData(), { ...options, onProgress });

    // Assert
    expect(onProgress).toHaveBeenCalledWith(50);
  });
});
