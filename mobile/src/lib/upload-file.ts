/**
 * Gửi tệp lên Core API từ điện thoại.
 *
 * `fetch` toàn cục của Expo SDK 58 là `expo/fetch`, vốn từ chối phần FormData
 * dạng `{ uri }` ("Unsupported FormDataPart implementation"). XMLHttpRequest
 * của React Native vẫn đọc tệp theo `uri` và truyền thẳng từ đĩa, nên tệp đi
 * đường đó; đăng nhập, làm mới token và đổi phiên vẫn do `fetchAuthorized` lo.
 */

/** Một tệp đã chọn, đủ để gửi đi trên cả máy thật lẫn trình duyệt. */
export interface UploadFile {
  readonly uri: string;
  readonly name: string;
  readonly type: string;
  /** Chỉ có trên trình duyệt, nơi `uri` không gửi được. */
  readonly file?: File;
}

/** Mạng di động chậm với tệp 20 MiB, nên hạn rộng hơn một lời gọi JSON. */
export const UPLOAD_TIMEOUT_MS = 180_000;

interface NativePart {
  readonly headers: Record<string, string>;
}

interface NativeFormData {
  getParts(): NativePart[];
}

/** Mã hoá theo RFC 5987; `encodeURIComponent` còn bỏ sót bốn ký tự. */
function encodeRfc5987(value: string): string {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * Header của phần tệp, mang tên tệp có dấu qua `filename*`.
 *
 * React Native mã hoá phần trăm tên tệp vào `filename`, thứ mà máy chủ không
 * giải mã, nên "Đề cương.pdf" sẽ được lưu thành "%C4%90%E1%BB%81...".
 */
export function fileDisposition(fileName: string): string {
  return `form-data; name="file"; filename="file"; filename*=UTF-8''${encodeRfc5987(fileName)}`;
}

/** Biểu mẫu một tệp, dưới tên trường `file` mà mọi endpoint nhận tệp đang chờ. */
export function fileForm(upload: UploadFile): FormData {
  const form = new FormData();
  if (upload.file) {
    form.append('file', new File([upload.file], upload.name, { type: upload.type }));
    return form;
  }
  form.append('file', { uri: upload.uri, name: upload.name, type: upload.type } as unknown as Blob);
  const native = form as unknown as NativeFormData;
  const readParts = native.getParts.bind(form);
  native.getParts = () => readParts().map((part) => ({
    ...part,
    headers: { ...part.headers, 'content-disposition': fileDisposition(upload.name) },
  }));
  return form;
}

/** Transport cho `fetchAuthorized`, gửi bằng XMLHttpRequest thay cho `expo/fetch`. */
export const uploadTransport: typeof fetch = (input, init = {}) =>
  new Promise<Response>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(init.method ?? 'POST', String(input));
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.withCredentials = init.credentials === 'include';
    new Headers(init.headers).forEach((value, name) => xhr.setRequestHeader(name, value));
    xhr.onload = () => resolve(new Response(xhr.responseText || null, { status: xhr.status }));
    xhr.onerror = () => reject(new Error('Mất kết nối khi gửi tệp'));
    xhr.ontimeout = () => reject(new Error('Gửi tệp quá lâu, hãy thử lại với mạng tốt hơn'));
    xhr.send(init.body as XMLHttpRequestBodyInit);
  });
