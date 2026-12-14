import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import type { ReactNode } from 'react';
import type { DiscoverableTopic, WorkspaceTopicOption } from '../../src/features/workspaces/workspace-topics';

const topic = (name: string, label: string, icon: string): WorkspaceTopicOption => (
  { name, label, icon, group: 'TECHNICAL', groupLabel: 'Công nghệ' });

/** Vài chủ đề theo đúng thứ tự máy chủ gửi. */
export const TOPICS: readonly WorkspaceTopicOption[] = [
  topic('PROGRAMMING', 'Lập trình', 'code'),
  topic('DATABASE', 'Cơ sở dữ liệu', 'database'),
  topic('NETWORK_SYSTEMS', 'Mạng và hệ thống', 'lan'),
];

/** Các chủ đề tab Khám phá cho lọc. */
export const DISCOVERABLE: readonly DiscoverableTopic[] = TOPICS.slice(0, 2).map((item, index) => (
  { ...item, count: index + 1 }));

/** Bọc màn cần chủ đề: bộ chủ đề đã có sẵn nên không có lời gọi mạng nào. */
export function WithTopics({ children }: { readonly children: ReactNode }) {
  // Giữ một client suốt đời test: tạo mới mỗi lần vẽ lại thì mất dữ liệu đã tải.
  const [client] = useState(seededClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function seededClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity } },
  });
  client.setQueryData(['workspace-topics'], TOPICS);
  client.setQueryData(['workspace-topics', 'discoverable'], DISCOVERABLE);
  return client;
}
