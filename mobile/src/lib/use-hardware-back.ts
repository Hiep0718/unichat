import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Nút quay lại của Android chạy `onBack` thay vì rời màn ngay.
 *
 * Chỉ nghe khi màn đang hiện: một màn mở chồng lên trên phải tự quay lại được,
 * không để màn bên dưới bắt mất nút.
 */
export function useHardwareBack(onBack: () => void): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  }, [onBack]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        latest.current();
        return true;
      });
      return () => subscription.remove();
    }, []),
  );
}
