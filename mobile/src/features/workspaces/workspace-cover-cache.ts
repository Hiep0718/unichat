/**
 * Ảnh bìa nhóm đã tải lên, lấy về và giữ trong bộ nhớ.
 *
 * Endpoint cần Authorization. Đi qua `fetchAuthorized` thay vì đưa URL thẳng cho
 * `<Image>` để token hết hạn được làm mới như mọi lời gọi khác; nếu không, mở
 * app sau mười lăm phút là ảnh bìa rơi hết về ảnh mặc định.
 */
import { fetchAuthorized } from '../../lib/api-client';
import { getSessionSnapshot } from '../../lib/session-store';

/** Đủ cho vài màn danh sách; mỗi ảnh đã nén cỡ 100–200 KB. */
const MAX_COVERS = 40;

/** Máy chủ luôn mã hoá lại thành JPEG, bất kể tệp gốc là gì. */
const MEDIA_TYPE = 'image/jpeg';

/** `String.fromCharCode` nhận tham số theo ngăn xếp, nên phải chia khúc. */
const CHUNK = 0x8000;

const covers = new Map<string, Promise<string | null>>();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let start = 0; start < bytes.length; start += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK));
  }
  return btoa(binary);
}

async function fetchCover(workspaceId: string, version: string): Promise<string | null> {
  const query = new URLSearchParams({ v: version });
  const response = await fetchAuthorized(`/workspaces/${encodeURIComponent(workspaceId)}/cover?${query.toString()}`);
  if (!response.ok) return null;
  return `data:${MEDIA_TYPE};base64,${toBase64(new Uint8Array(await response.arrayBuffer()))}`;
}

function remember(key: string, pending: Promise<string | null>): void {
  covers.set(key, pending);
  const oldest = covers.keys().next().value;
  if (covers.size > MAX_COVERS && oldest !== undefined) covers.delete(oldest);
}

/**
 * Ảnh bìa dưới dạng data URI, hoặc null khi nhóm không có hay tải hỏng.
 *
 * Khoá mang số thứ tự phiên, nên người đăng nhập sau không thấy ảnh mà người
 * trước đã tải. Lần tải hỏng không được nhớ: lần vẽ sau sẽ thử lại.
 *
 * @param version đổi khi nhóm đổi, để ảnh vừa thay không hiện bản cũ
 */
export function loadWorkspaceCover(workspaceId: string, version: string): Promise<string | null> {
  const key = `${getSessionSnapshot().generation}:${workspaceId}:${version}`;
  const known = covers.get(key);
  if (known) return known;
  const pending = fetchCover(workspaceId, version)
    .catch(() => null)
    .then((uri) => {
      if (uri === null) covers.delete(key);
      return uri;
    });
  remember(key, pending);
  return pending;
}
