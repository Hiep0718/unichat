/**
 * What a failed step in a call means, for the code and for the person.
 */
import { ApiError } from '../../lib/api-client';

/**
 * Shown when the page cannot reach a microphone at all.
 *
 * Almost always the secure-context rule rather than a missing device:
 * `getUserMedia` is absent on plain HTTP except on localhost, which is
 * exactly what happens when this is opened over a LAN address for testing.
 */
export const NO_MICROPHONE = 'Trình duyệt chặn micro vì trang không chạy trên HTTPS.';

/** Shown when the other side may not have been told the call is over. */
export const NOT_REPORTED = 'Chưa báo được cho người kia rằng cuộc gọi đã kết thúc.';

/** Whether this page may open a microphone at all. */
export function microphoneAvailable(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

/**
 * Whether the server refused because the call had already finished.
 *
 * Two people can hang up in the same second, and the server ends a call on
 * its own when one side disappears. The call is over either way, which is all
 * that ending it asked for.
 */
export function isAlreadyOver(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}

/**
 * What to say when a call could not be set up, or null when the reason the
 * panel already shows ("Không kết nối được") is all there is to tell.
 */
export function setupErrorText(error: unknown): string | null {
  // By name: a DOMException is not an Error everywhere.
  const name = (error as { readonly name?: unknown } | null | undefined)?.name;
  if (name === 'NotAllowedError') return 'Bạn chưa cho phép trang này dùng micro.';
  if (name === 'NotFoundError') return 'Không tìm thấy micro trên máy này.';
  return null;
}
