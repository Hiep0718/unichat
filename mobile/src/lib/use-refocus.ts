import { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * Gọi `onRefocus` khi màn hình hiện lại sau khi bị màn khác che.
 *
 * Lần hiện đầu tiên bị bỏ qua vì màn đã tự tải lúc dựng.
 */
export function useRefocus(onRefocus: () => void): void {
  const latest = useRef(onRefocus);
  const shown = useRef(false);

  useEffect(() => {
    latest.current = onRefocus;
  }, [onRefocus]);

  useFocusEffect(
    useCallback(() => {
      if (shown.current) latest.current();
      shown.current = true;
    }, []),
  );
}
