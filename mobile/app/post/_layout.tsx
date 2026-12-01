import { Stack } from 'expo-router';

import { workplace } from '../../src/design/tokens';

/**
 * Ngăn xếp của màn chi tiết và màn soạn bài; màn tự vẽ dải đầu.
 *
 * Màn soạn tắt cử chỉ vuốt để quay lại: vuốt nhầm sẽ mất bản nháp mà không qua
 * câu hỏi lại của nút đóng.
 */
export default function PostLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: workplace.canvas } }}>
      <Stack.Screen name="new" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
