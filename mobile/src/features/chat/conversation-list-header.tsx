import { Text, TextInput, TouchableOpacity, View } from 'react-native';

import { UCIcon } from '../../components/uc-icon';
import { UCScreenHeader } from '../../components/uc-screen-header';
import { palette } from '../../design/tokens';
import { conversationListStyles as styles } from './conversation-list-styles';

interface Props {
  readonly name?: string | undefined;
  readonly query: string;
  readonly onQuery: (value: string) => void;
  readonly onBack: () => void;
  readonly onNew: () => void;
}

/** Shows conversation navigation and, under it, a filter limited to the loaded pages. */
export function ConversationListHeader({ name, query, onQuery, onBack, onNew }: Props) {
  const newChat = (
    <TouchableOpacity style={styles.newChatBtn} onPress={onNew} testID="conversations-new-chat-btn">
      <UCIcon name="add" size={17} color={palette.trenAnh} />
      <Text style={styles.newChatBtnText}>Chat mới</Text>
    </TouchableOpacity>
  );
  return (
    <>
      <UCScreenHeader title="Lịch sử hội thoại" subtitle={name} onBack={onBack} backTestID="conversations-back-btn" actions={newChat} />
      <View style={styles.searchBar}>
        <UCIcon name="search" size={17} color={palette.mucMo} />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm trong các trang đã tải…"
          value={query}
          onChangeText={onQuery}
          testID="conversations-search-input"
        />
        {query ? (
          <TouchableOpacity onPress={() => onQuery('')} accessibilityLabel="Xóa tìm kiếm">
            <UCIcon name="close" size={15} color={palette.mucMo} />
          </TouchableOpacity>
        ) : null}
      </View>
    </>
  );
}
