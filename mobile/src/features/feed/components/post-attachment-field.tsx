import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';

import { UCIcon } from '../../../components/uc-icon';
import { button, palette, radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { ATTACHMENT_TYPES, MAX_ATTACHMENTS } from '../post-draft';

import type { UploadFile } from '../../../lib/upload-file';
import type { WorkspaceRole } from '../../workspaces/workspace-types';
import type { PickedAsset } from '../post-draft';

interface PostAttachmentFieldProps {
  readonly files: readonly UploadFile[];
  readonly role: WorkspaceRole | null | undefined;
  readonly canAdd: boolean;
  readonly canRemove: boolean;
  readonly onAdd: (assets: readonly PickedAsset[]) => void;
  readonly onRemove: (uri: string) => void;
  readonly onError: (message: string) => void;
  /** Nằm giữa nút đính kèm và danh sách tệp, như hàng chọn nền của web. */
  readonly children?: React.ReactNode;
}

/** Nói trước tệp đi đâu: tài liệu vào kho của nhóm, ảnh thì không. */
function hintFor(role: WorkspaceRole | null | undefined): string {
  const library = role === 'VIEWER'
    ? 'Tài liệu PDF, DOCX, TXT sẽ chờ duyệt trước khi vào thư viện của Workspace.'
    : 'Tài liệu PDF, DOCX, TXT sẽ vào thư viện của Workspace để trợ lý AI đọc được.';
  return `${library} Ảnh chỉ hiển thị trong bài viết. Tối đa ${MAX_ATTACHMENTS} tệp, mỗi tệp 20 MiB.`;
}

/** Chọn tệp kèm bài và danh sách những tệp đã chọn. */
export function PostAttachmentField(props: PostAttachmentFieldProps) {
  const { files, role, canAdd, canRemove, onAdd, onRemove, onError, children } = props;

  const pick = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: [...ATTACHMENT_TYPES],
        multiple: true,
        copyToCacheDirectory: true,
        base64: false,
      });
      if (!picked.canceled) onAdd(picked.assets);
    } catch {
      onError('Không mở được hộp chọn tệp. Vui lòng thử lại.');
    }
  };

  return (
    <View style={styles.field}>
      {canAdd && files.length < MAX_ATTACHMENTS && (
        <Pressable
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
          onPress={() => void pick()}
          accessibilityRole="button"
          testID="post-attach"
        >
          <UCIcon name="attach-file" size={18} color={workplace.inkSoft} />
          <Text style={styles.addText}>Đính kèm ảnh hoặc tài liệu</Text>
        </Pressable>
      )}
      {children}
      {files.map((file) => (
        <FileRow key={file.uri} file={file} canRemove={canRemove} onRemove={onRemove} />
      ))}
      <Text style={styles.hint}>{hintFor(role)}</Text>
    </View>
  );
}

interface FileRowProps {
  readonly file: UploadFile;
  readonly canRemove: boolean;
  readonly onRemove: (uri: string) => void;
}

function FileRow({ file, canRemove, onRemove }: FileRowProps) {
  return (
    <View style={styles.file}>
      <UCIcon name={file.type.startsWith('image/') ? 'image' : 'description'} size={18} color={workplace.inkMuted} />
      <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
      {canRemove && (
        <Pressable
          onPress={() => onRemove(file.uri)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Bỏ ${file.name}`}
        >
          <UCIcon name="close" size={18} color={workplace.inkMuted} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 10 },
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: palette.vien,
    borderRadius: radii.lg,
    backgroundColor: palette.beMat,
  },
  fileName: { flex: 1, minWidth: 0, color: workplace.ink, fontSize: 14, fontFamily: fonts.medium },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: button.radius,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: palette.vien,
  },
  addText: { color: workplace.inkSoft, fontSize: 14, fontFamily: fonts.semibold },
  pressed: { backgroundColor: button.secondaryBgPressed },
  hint: { color: workplace.inkMuted, fontSize: 12.5, lineHeight: 18, fontFamily: fonts.regular },
});
