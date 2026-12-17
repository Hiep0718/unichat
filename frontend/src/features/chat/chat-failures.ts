import { ApiError } from '../../lib/api-error';

const MESSAGES: Readonly<Record<string, string>> = {
  AI_MAINTENANCE: 'Dịch vụ AI đang bảo trì. Vui lòng thử lại sau ít phút.',
  PROVIDER_TIMEOUT: 'Dịch vụ AI phản hồi quá chậm. Vui lòng thử lại.',
  PROVIDER_NETWORK_ERROR: 'Kết nối tới nhà cung cấp AI bị gián đoạn. Vui lòng thử lại.',
  PROVIDER_TRUNCATED_RESPONSE: 'Câu trả lời bị cắt ngắn do vượt giới hạn độ dài của mô hình AI. Vui lòng thử lại hoặc chia nhỏ câu hỏi.',
  PROVIDER_EMPTY_RESPONSE: 'Mô hình AI chưa tạo được nội dung phản hồi. Vui lòng thử lại.',
  OUTPUT_LIMIT_EXCEEDED: 'Câu trả lời vượt quá giới hạn kích thước cho phép. Vui lòng thu gọn phạm vi câu hỏi.',
  PROVIDER_HTTP_400: 'Yêu cầu gửi tới nhà cung cấp AI không tương thích. Vui lòng kiểm tra cấu hình model.',
  PROVIDER_HTTP_408: 'Dịch vụ AI phản hồi quá chậm. Vui lòng thử lại.',
  PROVIDER_HTTP_429: 'Dịch vụ AI đang quá tải. Vui lòng thử lại sau ít phút.',
  PROVIDER_HTTP_401: 'Kết nối nhà cung cấp AI cần được quản trị viên kiểm tra.',
  PROVIDER_HTTP_403: 'Kết nối nhà cung cấp AI cần được quản trị viên kiểm tra.',
  PROVIDER_HTTP_405: 'Tài khoản Hive không đủ credit hoặc đang tạm dừng. Vui lòng kiểm tra Organization Credit.',
  PROVIDER_UNCONFIGURED: 'Nhà cung cấp AI chưa được cấu hình. Vui lòng liên hệ quản trị viên.',
  PROVIDER_KEY_UNKNOWN: 'Khóa nhà cung cấp AI không còn khả dụng. Vui lòng tải lại.',
  CHAT_OPERATION_CANCELLED: 'Yêu cầu AI đã được hủy.',
  WORKSPACE_SUMMARY_DISABLED: 'Tính năng tóm tắt toàn bộ tài liệu hiện chưa được bật.',
  SUMMARY_SCOPE_NOT_AUTHORIZED: 'Bạn cần quyền đọc tất cả tài liệu trong Workspace để tóm tắt.',
  SUMMARY_MANIFEST_MISSING: 'Một số tài liệu cần đồng bộ Vector DB trước khi tóm tắt.',
  SUMMARY_SOURCES_NOT_READY: 'Có tài liệu chưa xử lý xong. Vui lòng thử lại sau.',
  SUMMARY_WORKSPACE_EMPTY: 'Workspace chưa có tài liệu để tóm tắt.',
  SUMMARY_SOURCE_SNAPSHOT_CHANGED: 'Tài liệu hoặc quyền truy cập đã thay đổi. Vui lòng tạo bản tóm tắt mới.',
  SUMMARY_INCOMPLETE: 'Không thể xác minh đầy đủ nội dung tài liệu. Vui lòng đồng bộ Vector DB.',
  SUMMARY_PROCESSING_FAILED: 'Tóm tắt chưa hoàn tất. Vui lòng thử lại sau.',
  RETRIEVAL_UNAVAILABLE: 'Kho dữ liệu tạm thời không khả dụng. Vui lòng thử lại.',
};

/** Friendly failure retaining the machine code and request identity for recovery. */
export class ChatFailureError extends Error {
  constructor(public readonly code: string, public readonly requestId?: string, fallbackMessage?: string) {
    super(MESSAGES[code] ?? fallbackMessage ?? 'Không thể hoàn tất yêu cầu AI. Vui lòng thử lại hoặc kiểm tra lịch sử hội thoại.');
    this.name = 'ChatFailureError';
  }
}

/** Reads safe machine codes only; provider response text is never rendered. */
export function friendlyChatError(failure: unknown): ChatFailureError {
  if (failure instanceof ChatFailureError) return failure;
  const data = failure instanceof ApiError ? failure.data : failure;
  const record = data && typeof data === 'object' ? data as Record<string, unknown> : {};
  const candidate = record.errorCode ?? record.code;
  const code = typeof candidate === 'string' ? candidate
    : failure instanceof ApiError && failure.status === 429 ? 'PROVIDER_HTTP_429' : 'AI_REQUEST_FAILED';
  const fallback = !candidate && failure instanceof ApiError && failure.status < 500 && failure.status !== 429
    ? failure.message : undefined;
  return new ChatFailureError(code, typeof record.requestId === 'string' ? record.requestId : undefined, fallback);
}

/** Distinguishes an explicit failed operation from an interrupted subscription. */
export function isTerminalChatFailure(failure: unknown): boolean {
  if (failure instanceof ChatFailureError) return true;
  if (!(failure instanceof ApiError)) return false;
  const { code } = friendlyChatError(failure);
  return failure.status < 500 || code === 'AI_MAINTENANCE'
    || code.startsWith('PROVIDER_') || code.startsWith('CHAT_OPERATION_');
}
