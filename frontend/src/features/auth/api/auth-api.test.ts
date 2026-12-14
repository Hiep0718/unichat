import { afterEach, describe, expect, it, vi } from 'vitest';

import { authApi } from './auth-api';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('authApi CSRF protection', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('should fetch CSRF token and attach X-XSRF-TOKEN on register in production', async () => {
    // Arrange
    vi.stubEnv('PROD', true);
    const createdUser = {
      id: 'user-1',
      email: 'student@unichat.vn',
      displayName: 'Sinh viên',
      hasAvatar: false,
      avatarColor: null,
      systemRole: 'USER',
      status: 'ACTIVE',
      createdAt: '2026-12-14T14:00:00Z',
      updatedAt: '2026-12-14T14:00:00Z',
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ token: 'xsrf-token-123', headerName: 'X-XSRF-TOKEN' }))
      .mockResolvedValueOnce(jsonResponse(createdUser, 201));
    vi.stubGlobal('fetch', fetchMock);

    // Act
    const result = await authApi.register({
      email: 'student@unichat.vn',
      password: 'ValidPassword123!',
    });

    // Assert
    expect(result).toEqual(createdUser);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/auth/csrf');
    expect(fetchMock.mock.calls[0]?.[1]).toEqual({ credentials: 'include' });

    const [registerUrl, registerInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(registerUrl).toBe('/api/v1/auth/register');
    expect(registerInit.method).toBe('POST');
    expect(registerInit.credentials).toBe('include');
    const headers = new Headers(registerInit.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('X-XSRF-TOKEN')).toBe('xsrf-token-123');
    expect(registerInit.body).toBe(
      JSON.stringify({ email: 'student@unichat.vn', password: 'ValidPassword123!' }),
    );
  });

  it('should omit X-XSRF-TOKEN on register when backend returns null CSRF token', async () => {
    // Arrange
    vi.stubEnv('PROD', true);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ token: null, headerName: 'X-XSRF-TOKEN' }))
      .mockResolvedValueOnce(jsonResponse({ id: 'user-1' }, 201));
    vi.stubGlobal('fetch', fetchMock);

    // Act
    await authApi.register({ email: 'student@unichat.vn', password: 'ValidPassword123!' });

    // Assert
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, registerInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    const headers = new Headers(registerInit.headers);
    expect(headers.has('X-XSRF-TOKEN')).toBe(false);
  });

  it('should attach X-XSRF-TOKEN on forgotPassword and resetPassword in production', async () => {
    // Arrange
    vi.stubEnv('PROD', true);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ token: 'xsrf-forgot', headerName: 'X-XSRF-TOKEN' }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(jsonResponse({ token: 'xsrf-reset', headerName: 'X-XSRF-TOKEN' }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    // Act
    await authApi.forgotPassword({ email: 'student@unichat.vn' });
    await authApi.resetPassword({
      email: 'student@unichat.vn',
      otp: '123456',
      newPassword: 'NewValidPassword123!',
    });

    // Assert
    expect(fetchMock.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      '/api/v1/auth/csrf',
      '/api/v1/auth/forgot-password',
      '/api/v1/auth/csrf',
      '/api/v1/auth/reset-password',
    ]);
    const forgotHeaders = new Headers((fetchMock.mock.calls[1]?.[1] as RequestInit).headers);
    const resetHeaders = new Headers((fetchMock.mock.calls[3]?.[1] as RequestInit).headers);
    expect(forgotHeaders.get('X-XSRF-TOKEN')).toBe('xsrf-forgot');
    expect(resetHeaders.get('X-XSRF-TOKEN')).toBe('xsrf-reset');
  });
});

