/**
 * How a finished call reads, from the reader's side. Shared by the thread and
 * the conversation list, so one call is not told two ways.
 */
import type { CallHistoryEntryDto } from './call-api';

/** What a call's line says. */
export function describeCall(entry: CallHistoryEntryDto): string {
  if (entry.status === 'ENDED') {
    return entry.outgoing ? 'Cuộc gọi đi' : 'Cuộc gọi đến';
  }
  if (entry.status === 'DECLINED') {
    return entry.outgoing ? 'Cuộc gọi bị từ chối' : 'Bạn đã từ chối';
  }
  if (entry.status === 'FAILED') {
    return 'Cuộc gọi lỗi kết nối';
  }
  // MISSED covers nobody answering, the callee being offline and the callee
  // being busy. From the reader's side only the direction changes the wording.
  return entry.outgoing ? 'Cuộc gọi không trả lời' : 'Cuộc gọi nhỡ';
}
