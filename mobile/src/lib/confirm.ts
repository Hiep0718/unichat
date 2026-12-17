import { Alert, Platform } from 'react-native';

export interface ConfirmOptions {
  readonly title: string;
  readonly message: string;
  readonly confirmText: string;
  readonly onConfirm: () => void;
}

/**
 * Hỏi lại trước một việc không lấy lại được.
 *
 * `Alert` trên react-native-web là hàm rỗng, nên trình duyệt dùng hộp hỏi của
 * chính nó; nếu không, nút gọi hàm này bấm vào sẽ không xảy ra gì.
 */
export function confirmDestructive({ title, message, confirmText, onConfirm }: ConfirmOptions): void {
  if (Platform.OS === 'web') {
    if (globalThis.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Ở lại', style: 'cancel' },
    { text: confirmText, style: 'destructive', onPress: onConfirm },
  ]);
}
