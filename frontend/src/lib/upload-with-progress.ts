/**
 * Multipart uploads that report progress, with the same session handling as
 * every other API call.
 *
 * `fetch` cannot report upload progress, so uploads use XHR, and each of the
 * three that did (post attachments, documents, Work Chat files) wrote its own:
 * the token read once, no refresh on 401, and one of them with `/api/v1`
 * hard-coded past `getApiBaseUrl()`. Access tokens live fifteen minutes, so
 * the first upload after a quiet spell failed. This sends with the current
 * token, refreshes once on 401 and sends again, as `fetchAuthorized` does.
 */
import { ApiError } from './api-error';
import { getApiBaseUrl, refreshAccessToken } from './cookie-session';
import { assertSessionGeneration, getSessionSnapshot } from './session-store';

/** What came back from one send. */
interface XhrResult {
  readonly status: number;
  readonly text: string;
}

/** Options for {@link uploadWithProgress}. */
export interface UploadOptions {
  /** Called with 0–100 while the body is sent. */
  readonly onProgress?: ((percent: number) => void) | undefined;
  /** Shown when the server gives no reason of its own. */
  readonly fallbackMessage: string;
  /** Shown when the request never reached the server. */
  readonly networkMessage: string;
}

/**
 * POSTs a form to an API endpoint and returns the parsed JSON response.
 *
 * @param endpoint path under `/api/v1`, starting with `/`
 * @throws ApiError with the server's own reason when it gives one; status 0
 *         when the request never arrived
 */
export async function uploadWithProgress<T>(
  endpoint: string,
  form: FormData,
  options: UploadOptions,
): Promise<T> {
  const snapshot = getSessionSnapshot();
  let result = await send(endpoint, form, snapshot.token, options);
  assertSessionGeneration(snapshot.generation);
  if (result.status === 401) {
    const token = await refreshAccessToken();
    assertSessionGeneration(snapshot.generation);
    result = await send(endpoint, form, token, options);
    assertSessionGeneration(snapshot.generation);
  }
  return parse<T>(result, options);
}

/** Reads a success body, or turns a failure into the server's own words. */
function parse<T>(result: XhrResult, options: UploadOptions): T {
  if (result.status >= 200 && result.status < 300) {
    try {
      return JSON.parse(result.text) as T;
    } catch {
      throw new ApiError(result.status, 'Phản hồi từ máy chủ không hợp lệ');
    }
  }
  throw new ApiError(result.status, problemDetail(result.text) ?? options.fallbackMessage);
}

/** One XHR send; resolves on any HTTP answer, rejects only when none came. */
function send(
  endpoint: string,
  form: FormData,
  token: string | null,
  options: UploadOptions,
): Promise<XhrResult> {
  return new Promise<XhrResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${getApiBaseUrl()}/api/v1${endpoint}`);
    // Matches fetchAuthorized's credentials: 'include', for the refresh cookie.
    xhr.withCredentials = true;
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    if (xhr.upload && options.onProgress) {
      const report = options.onProgress;
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) report(Math.round((event.loaded / event.total) * 100));
      };
    }
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText });
    xhr.onerror = () => reject(new ApiError(0, options.networkMessage));
    xhr.send(form);
  });
}

/** The `detail` or `title` of an RFC 7807 body, when there is one. */
function problemDetail(text: string): string | null {
  try {
    const problem = JSON.parse(text) as { detail?: string; title?: string };
    return problem.detail || problem.title || null;
  } catch {
    return null;
  }
}
