import { useEffect, useState } from 'react';

/** Độ trễ chung cho ô nhập của dự án. */
export const INPUT_DEBOUNCE_MS = 300;

/** Giá trị sau khi người dùng ngừng gõ một nhịp. */
export function useDebounced<T>(value: T, delay = INPUT_DEBOUNCE_MS): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
