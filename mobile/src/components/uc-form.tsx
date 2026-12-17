/**
 * Khung biểu mẫu dùng chung cho màn tạo bài viết và tạo Workspace.
 *
 * Cùng hình với hộp thoại của web: nhãn trên ô nhập có viền, đếm ký tự ở dưới
 * bên phải, và chân ghim ở đáy mang "Huỷ" với hành động chính.
 */
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { button, palette, radii, spacing, workplace } from '../design/tokens';
import { fonts } from '../design/typography';
import { UCIcon } from './uc-icon';

import type { IconName } from './uc-icon';

interface FormFieldProps {
  readonly label: string;
  readonly icon?: IconName;
  readonly required?: boolean;
  /** Dòng nhỏ dưới ô nhập, như "12/100 ký tự". */
  readonly hint?: string;
  readonly children: React.ReactNode;
}

/** Một ô của biểu mẫu: nhãn, nội dung, dòng phụ. */
export function FormField({ label, icon, required = false, hint, children }: FormFieldProps) {
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        {icon && <UCIcon name={icon} size={17} color={workplace.ink} />}
        <Text style={styles.label}>
          {label}
          {required && <Text style={styles.required}> *</Text>}
        </Text>
      </View>
      {children}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/** Lỗi của cả biểu mẫu, ghim ngay trên chân để cuộn tới đâu cũng thấy. */
export function FormError({ message }: { readonly message: string | null }) {
  if (message === null) return null;
  return (
    <View style={styles.error} accessibilityRole="alert">
      <UCIcon name="error-outline" size={18} color={palette.pillHongMuc} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

interface FormFooterProps {
  readonly onCancel: () => void;
  readonly submitLabel: string;
  readonly onSubmit: () => void;
  readonly disabled: boolean;
  readonly busy: boolean;
  readonly cancelDisabled?: boolean;
  /** Việc đang chạy, như "Đang gửi tệp 1/3...". */
  readonly status?: string | null;
  readonly submitTestID?: string;
}

/** Chân ghim ở đáy: bản nháp dài không đẩy nút gửi ra khỏi màn hình. */
export function FormFooter(props: FormFooterProps) {
  const { onCancel, submitLabel, onSubmit, disabled, busy, cancelDisabled = false, status, submitTestID } = props;
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Text style={styles.status} numberOfLines={1} accessibilityLiveRegion="polite">{status ?? ''}</Text>
      <Pressable
        style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.cancelPressed, cancelDisabled && styles.faded]}
        onPress={onCancel}
        disabled={cancelDisabled}
        accessibilityRole="button"
      >
        <Text style={styles.cancelText}>Hủy</Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.button, styles.submit, pressed && styles.submitPressed, disabled && styles.faded]}
        onPress={onSubmit}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled, busy }}
        testID={submitTestID}
      >
        {busy && <ActivityIndicator size="small" color={button.primaryInk} />}
        <Text style={styles.submitText}>{submitLabel}</Text>
      </Pressable>
    </View>
  );
}

/** Ô nhập có viền; `multiline` thêm chiều cao cho ô nhiều dòng. */
export const formInput = StyleSheet.create({
  box: {
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: palette.vien,
    borderRadius: radii.lg,
    backgroundColor: palette.beMat,
    color: workplace.ink,
    fontSize: 15,
    fontFamily: fonts.regular,
  },
  multiline: { textAlignVertical: 'top', lineHeight: 21 },
});

const styles = StyleSheet.create({
  field: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { color: workplace.ink, fontSize: 14, lineHeight: 20, fontFamily: fonts.medium },
  required: { color: palette.hong },
  hint: { alignSelf: 'flex-end', color: workplace.inkMuted, fontSize: 12, lineHeight: 16, fontFamily: fonts.regular },
  error: { flexDirection: 'row', gap: 8, marginHorizontal: spacing.md, marginBottom: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radii.lg, backgroundColor: palette.pillHongNen },
  errorText: { flex: 1, color: palette.pillHongMuc, fontSize: 14, lineHeight: 20, fontFamily: fonts.medium },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.vien,
    backgroundColor: workplace.card,
  },
  status: { flex: 1, minWidth: 0, color: workplace.accent, fontSize: 13, fontFamily: fonts.medium },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: button.radius },
  cancel: { paddingHorizontal: 20, borderWidth: 1, borderColor: button.secondaryBorder, backgroundColor: button.secondaryBg },
  cancelPressed: { backgroundColor: button.secondaryBgPressed },
  cancelText: { color: button.secondaryInk, fontSize: 14, fontFamily: fonts.medium },
  submit: { paddingHorizontal: 24, backgroundColor: button.primaryBg },
  submitPressed: { backgroundColor: button.primaryBgPressed },
  submitText: { color: button.primaryInk, fontSize: 14, fontFamily: fonts.medium },
  faded: { opacity: 0.5 },
});
