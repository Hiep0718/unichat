/**
 * Luật của một bài đang soạn: loại bài nào được chọn, tệp nào được kèm.
 *
 * Các giới hạn chép từ Core API (`DiscussionService`, `PostAttachmentService`)
 * để báo ngay trên máy; máy chủ vẫn là nơi quyết định.
 */
import type { UploadFile } from '../../lib/upload-file';
import type { WorkspaceRole } from '../workspaces/workspace-types';
import type { PostLabel } from './feed-types';

export const MAX_ATTACHMENTS = 10;
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

const TYPE_BY_EXTENSION: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
};

/** Các kiểu tệp máy chủ nhận, để lọc sẵn trong hộp chọn tệp. */
export const ATTACHMENT_TYPES: readonly string[] = [...new Set(Object.values(TYPE_BY_EXTENSION))];

/** Một tệp như hộp chọn tệp của hệ điều hành trả về. */
export interface PickedAsset {
  readonly uri: string;
  readonly name: string;
  readonly size?: number;
  readonly mimeType?: string;
  readonly file?: File;
}

export interface AttachmentSelection {
  readonly files: UploadFile[];
  /** Lý do từng tệp bị bỏ, để nói ra thay vì lặng lẽ thiếu tệp. */
  readonly rejected: string[];
}

/** Các loại bài một vai trò được đăng; người xem không đăng được Thông báo. */
export function labelsFor(role: WorkspaceRole | null | undefined): PostLabel[] {
  const canAnnounce = role === 'OWNER' || role === 'EDITOR';
  return canAnnounce ? ['QUESTION', 'DISCUSSION', 'ANNOUNCEMENT'] : ['QUESTION', 'DISCUSSION'];
}

/**
 * Kiểu tệp máy chủ chấp nhận, hoặc null khi không hỗ trợ.
 *
 * Vài ứng dụng quản lý tệp trên Android báo `application/octet-stream` cho mọi
 * thứ, nên kiểu không nhận ra được suy lại từ phần đuôi.
 */
export function attachmentType(asset: Pick<PickedAsset, 'name' | 'mimeType'>): string | null {
  if (asset.mimeType && ATTACHMENT_TYPES.includes(asset.mimeType)) return asset.mimeType;
  const extension = asset.name.split('.').pop()?.toLowerCase() ?? '';
  return TYPE_BY_EXTENSION[extension] ?? null;
}

function sizeProblem(size: number | undefined): string | null {
  if (size === 0) return 'tệp rỗng';
  return (size ?? 0) > MAX_ATTACHMENT_BYTES ? 'vượt quá 20 MiB' : null;
}

/** Thêm các tệp vừa chọn vào danh sách, bỏ tệp trùng và tệp không hợp lệ. */
export function addAttachments(
  current: readonly UploadFile[],
  picked: readonly PickedAsset[],
): AttachmentSelection {
  const files = [...current];
  const rejected: string[] = [];
  for (const asset of picked) {
    if (files.some((file) => file.uri === asset.uri)) continue;
    const type = attachmentType(asset);
    const problem = sizeProblem(asset.size);
    if (type === null) rejected.push(`${asset.name}: định dạng chưa được hỗ trợ`);
    else if (problem) rejected.push(`${asset.name}: ${problem}`);
    else if (files.length >= MAX_ATTACHMENTS) rejected.push(`${asset.name}: mỗi bài tối đa ${MAX_ATTACHMENTS} tệp`);
    else files.push({ uri: asset.uri, name: asset.name, type, file: asset.file });
  }
  return { files, rejected };
}
