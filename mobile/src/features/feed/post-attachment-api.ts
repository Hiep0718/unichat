import { z } from 'zod';

import { fetchAuthorized } from '../../lib/api-client';
import { readApiResponse } from '../../lib/api-error';
import { fileForm, uploadTransport } from '../../lib/upload-file';

import type { UploadFile } from '../../lib/upload-file';
import type { PostAttachment } from './feed-types';

const idSchema = z.string().uuid('Mã không hợp lệ');

/**
 * Gắn một tệp vào bài viết. Chỉ tác giả làm được.
 *
 * Ảnh chỉ hiện trong bài; tài liệu còn vào kho của nhóm theo luật đóng góp sẵn
 * có, tức là tệp của người xem phải chờ duyệt.
 */
export async function uploadPostAttachment(
  workspaceId: string,
  discussionId: string,
  file: UploadFile,
): Promise<PostAttachment> {
  const path = `/workspaces/${idSchema.parse(workspaceId)}/discussions/${idSchema.parse(discussionId)}/attachments`;
  const response = await fetchAuthorized(path, { method: 'POST', body: fileForm(file) }, uploadTransport);
  return readApiResponse<PostAttachment>(response);
}
