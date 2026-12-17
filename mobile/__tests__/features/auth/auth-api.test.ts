import { Platform } from 'react-native';

import { authApi } from '../../../src/features/auth/auth-api';

jest.mock('../../../src/lib/api-origin', () => ({
  getApiBaseUrl: () => 'https://unichat.id.vn',
}));
jest.mock('../../../src/lib/idempotency', () => ({
  generateIdempotencyKey: () => '11111111-1111-4111-8111-111111111111',
}));

const originalPlatformOsDescriptor = Object.getOwnPropertyDescriptor(Platform, 'OS');
const devGlobal = globalThis as { __DEV__?: boolean };
const originalDev = devGlobal.__DEV__;
const originalFetch = global.fetch;

function setPlatformOs(os: typeof Platform.OS): void {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
}

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as Response;
}

describe('mobile authApi CSRF and client transport', () => {
  afterEach(() => {
    if (originalPlatformOsDescriptor) {
      Object.defineProperty(Platform, 'OS', originalPlatformOsDescriptor);
    }
    devGlobal.__DEV__ = originalDev;
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  it('should register on native with X-Client-Type mobile and Idempotency-Key without CSRF call', async () => {
    setPlatformOs('android');
    const createdUser = { id: 'user-1', email: 'student@unichat.vn' };
    const fetchMock = jest.fn().mockResolvedValueOnce(jsonResponse(createdUser, 201));
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await authApi.register({
      email: 'student@unichat.vn',
      password: 'ValidPassword123!',
    });

    expect(result).toEqual(createdUser);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://unichat.id.vn/api/v1/auth/register');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('omit');
    const headers = new Headers(init.headers);
    expect(headers.get('X-Client-Type')).toBe('mobile');
    expect(headers.get('Idempotency-Key')).toBe('11111111-1111-4111-8111-111111111111');
    expect(headers.has('X-XSRF-TOKEN')).toBe(false);
  });

  it('should fetch CSRF token and strip X-Client-Type on Expo Web production register', async () => {
    setPlatformOs('web');
    devGlobal.__DEV__ = false;
    const createdUser = { id: 'user-1', email: 'student@unichat.vn' };
    const fetchMock = jest.fn()
      .mockResolvedValueOnce(jsonResponse({ token: 'csrf-token-1', headerName: 'X-XSRF-TOKEN' }))
      .mockResolvedValueOnce(jsonResponse(createdUser, 201));
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await authApi.register({
      email: 'student@unichat.vn',
      password: 'ValidPassword123!',
    });

    expect(result).toEqual(createdUser);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://unichat.id.vn/api/v1/auth/csrf');
    expect(fetchMock.mock.calls[0]?.[1]).toEqual({ credentials: 'include' });

    const [registerUrl, registerInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(registerUrl).toBe('https://unichat.id.vn/api/v1/auth/register');
    expect(registerInit.credentials).toBe('include');
    const headers = new Headers(registerInit.headers);
    expect(headers.get('X-XSRF-TOKEN')).toBe('csrf-token-1');
    expect(headers.get('Idempotency-Key')).toBe('11111111-1111-4111-8111-111111111111');
    expect(headers.has('X-Client-Type')).toBe(false);
  });

  it('should omit X-XSRF-TOKEN on Expo Web production when backend returns null token', async () => {
    setPlatformOs('web');
    devGlobal.__DEV__ = false;
    const fetchMock = jest.fn()
      .mockResolvedValueOnce(jsonResponse({ token: null, headerName: 'X-XSRF-TOKEN' }))
      .mockResolvedValueOnce(jsonResponse({ id: 'user-1' }, 201));
    global.fetch = fetchMock as unknown as typeof fetch;

    await authApi.register({ email: 'student@unichat.vn', password: 'ValidPassword123!' });

    const [, registerInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    const headers = new Headers(registerInit.headers);
    expect(headers.has('X-XSRF-TOKEN')).toBe(false);
  });

  it('should attach X-XSRF-TOKEN on Expo Web production forgotPassword and resetPassword', async () => {
    setPlatformOs('web');
    devGlobal.__DEV__ = false;
    const fetchMock = jest.fn()
      .mockResolvedValueOnce(jsonResponse({ token: 'csrf-forgot', headerName: 'X-XSRF-TOKEN' }))
      .mockResolvedValueOnce(jsonResponse({}, 200))
      .mockResolvedValueOnce(jsonResponse({ token: 'csrf-reset', headerName: 'X-XSRF-TOKEN' }))
      .mockResolvedValueOnce(jsonResponse({}, 200));
    global.fetch = fetchMock as unknown as typeof fetch;

    await authApi.forgotPassword({ email: 'student@unichat.vn' });
    await authApi.resetPassword({
      email: 'student@unichat.vn',
      otp: '123456',
      newPassword: 'NewValidPassword123!',
    });

    expect(fetchMock.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      'https://unichat.id.vn/api/v1/auth/csrf',
      'https://unichat.id.vn/api/v1/auth/forgot-password',
      'https://unichat.id.vn/api/v1/auth/csrf',
      'https://unichat.id.vn/api/v1/auth/reset-password',
    ]);
    const forgotHeaders = new Headers((fetchMock.mock.calls[1]?.[1] as RequestInit).headers);
    const resetHeaders = new Headers((fetchMock.mock.calls[3]?.[1] as RequestInit).headers);
    expect(forgotHeaders.get('X-XSRF-TOKEN')).toBe('csrf-forgot');
    expect(resetHeaders.get('X-XSRF-TOKEN')).toBe('csrf-reset');
  });
});

