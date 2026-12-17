import { readFileSync } from 'fs';
import { join } from 'path';

import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { MAX_BACKGROUND_BODY, POST_BACKGROUNDS, POST_BACKGROUND_KEYS } from '../../src/features/feed/post-background';
import { MAX_POST_TITLE } from '../../src/features/feed/feed-api';
import { INITIAL_LABEL } from '../../src/features/feed/use-post-composer';
import { LABEL_TEXT } from '../../src/features/feed/post-presentation';
import { MAX_WORKSPACE_DESCRIPTION, MAX_WORKSPACE_NAME, MIN_WORKSPACE_NAME } from '../../src/features/workspaces/use-create-workspace';
import { MAX_TOPICS_PER_WORKSPACE, topicIcon } from '../../src/features/workspaces/workspace-topics';
import { VISIBILITY_OPTIONS } from '../../src/features/workspaces/workspace-visibility';

/**
 * Hai biểu mẫu tạo bài viết và tạo Workspace phải giống web. Test đọc chính mã
 * web và Core API, nên một bên đổi mà bên kia quên thì test đỏ.
 */
const ROOT = join(__dirname, '..', '..', '..');
const read = (...path: string[]): string => readFileSync(join(ROOT, ...path), 'utf8').replace(/\r\n/g, '\n');
const web = (path: string): string => read('frontend', 'src', 'features', path);
const core = (path: string): string => read('core-api', 'src', 'main', 'java', 'com', 'unichat', 'core', path);

/** Chữ hiện ra trong mã nguồn, gộp khoảng trắng do JSX xuống dòng. */
const flat = (text: string): string => text.replace(/\s+/g, ' ');

describe('visibility levels', () => {
  it('match the web in order, wording and icon', () => {
    const source = web('workspaces/workspace-visibility.ts');
    const rows = [...source.matchAll(/value: '(\w+)',\s+icon: '(\w+)',\s+label: '([^']+)',\s+description: '([^']+)',\s+groupLabel: '([^']+)'/g)];

    expect(rows).toHaveLength(3);
    expect(VISIBILITY_OPTIONS.map((o) => [o.value, o.icon.replace(/-/g, '_'), o.label, o.description, o.groupLabel]))
      .toEqual(rows.map((row) => row.slice(1)));
  });
});

describe('post backgrounds', () => {
  it('match the web preset for preset', () => {
    const source = web('community/post-background.ts');
    const rows = [...source.matchAll(/key: '(\w+)', label: '([^']+)', background: 'linear-gradient\(140deg, (#\w+) 0%, (#\w+) 100%\)'/g)];

    expect(rows).toHaveLength(8);
    expect(POST_BACKGROUNDS.map((p) => [p.key, p.label, ...p.colors])).toEqual(rows.map((row) => row.slice(1)));
  });

  it('offer exactly the keys and length the server accepts', () => {
    const source = core('communitychat/service/PostBackground.java');
    const keys = /KEYS = List\.of\(([^)]+)\)/.exec(source)?.[1].match(/\w+/g);

    expect([...POST_BACKGROUND_KEYS]).toEqual(keys);
    expect(MAX_BACKGROUND_BODY).toBe(Number(/MAX_BODY_LENGTH = (\d+)/.exec(source)?.[1]));
  });
});

describe('limits', () => {
  it('are the ones the server enforces', () => {
    const workspace = core('workspace/api/CreateWorkspaceRequest.java');
    const post = core('communitychat/api/CreateDiscussionRequest.java');

    expect(workspace).toContain(`@Size(min = ${MIN_WORKSPACE_NAME}, max = ${MAX_WORKSPACE_NAME}`);
    expect(workspace).toContain(`@Size(max = ${MAX_WORKSPACE_DESCRIPTION}`);
    expect(workspace).toContain(`@Size(max = ${MAX_TOPICS_PER_WORKSPACE},`);
    expect(post).toContain(`@Size(max = ${MAX_POST_TITLE}`);
  });
});

describe('topic icons', () => {
  it('exist in the mobile icon set for every topic the server offers', () => {
    const source = core('workspace/domain/WorkspaceTopic.java');
    const icons = [...source.matchAll(/^ {4}[A-Z_]+\("[^"]+", "(\w+)", WorkspaceTopicGroup/gm)].map((row) => row[1]);
    // jest.setup thay bộ icon bằng bản rỗng; ở đây cần bộ thật.
    const real = jest.requireActual('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialIcons.json');
    Object.assign(MaterialIcons.glyphMap, real);

    expect(icons).toHaveLength(20);
    expect(icons.filter((icon) => topicIcon(icon) === 'label')).toEqual([]);
    expect(topicIcon('khong_co_that')).toBe('label');
  });
});

describe('login', () => {
  it('asks for the email in the same words as the web', () => {
    const placeholder = 'placeholder="Nhập địa chỉ email"';

    expect(web('auth/components/login-form.tsx')).toContain(placeholder);
    expect(read('mobile', 'app', '(auth)', 'login.tsx')).toContain(placeholder);
  });
});

describe('wording', () => {
  const workspaceForm = flat(web('workspaces/components/workspace-form.tsx'));
  const topicPicker = flat(web('workspaces/components/topic-picker.tsx'));
  const postModal = flat(web('community/components/create-post-modal.tsx'));
  const suggestions = flat(web('community/components/compose-suggestions.tsx'));
  const mobile = flat([
    read('mobile', 'app', 'workspace', 'new.tsx'),
    read('mobile', 'app', 'post', 'new.tsx'),
    ...['topic-picker'].map((f) => read('mobile', 'src', 'features', 'workspaces', 'components', `${f}.tsx`)),
    ...['post-composer-form', 'compose-suggestions', 'background-picker', 'post-attachment-field'].map((f) => read('mobile', 'src', 'features', 'feed', 'components', `${f}.tsx`)),
    read('mobile', 'src', 'components', 'uc-form.tsx'),
  ].join('\n'));

  it.each([
    ['Tạo Workspace mới', workspaceForm], ['Tên Workspace', workspaceForm], ['Ví dụ: Tài liệu môn Trí tuệ nhân tạo', workspaceForm],
    ['Mô tả ngắn gọn về Workspace này...', workspaceForm], ['Chế độ hiển thị', workspaceForm], ['Chủ đề', workspaceForm],
    ['Đang tạo...', workspaceForm], ['Hủy', workspaceForm], ['ký tự', workspaceForm],
    ['chủ đề để Workspace xuất hiện đúng chỗ ở trang Khám phá. Có thể bỏ trống.', topicPicker],
    ['Đang tải chủ đề…', topicPicker], ['Không tải được danh sách chủ đề.', topicPicker],
    ['Tạo bài viết mới', postModal], ['Chọn Workspace', postModal], ['Bài viết sẽ đăng vào:', postModal], ['Loại bài viết', postModal],
    ['Tiêu đề', postModal], ['Nhập tiêu đề bài viết...', postModal], ['Nội dung', postModal],
    ['Viết nội dung... (@tên để nhắc thành viên; hỏi trợ lý bằng @AI trong bình luận)', postModal],
    ['Đính kèm ảnh hoặc tài liệu', postModal], ['Đăng bài', postModal], ['Đang đăng...', postModal],
    ['Bạn chưa tham gia Workspace nào. Hãy tham gia một Workspace trước.', postModal],
    ['Ảnh chỉ hiển thị trong bài viết.', postModal],
    ['Nền bài viết', flat(web('community/components/background-picker.tsx'))], ['Không dùng nền', flat(web('community/components/background-picker.tsx'))],
    ['bài tương tự trong Workspace', suggestions], ['Đã có lời giải', suggestions],
    ['Workspace chưa có tài liệu nào được duyệt, nên trợ lý AI chưa trả lời được.', suggestions],
  ])('says "%s" on both sides', (text, webSource) => {
    expect(webSource).toContain(text);
    expect(mobile).toContain(text);
  });

  it('opens the post form on the same label', () => {
    expect(web('community/feed-page.tsx')).toContain(`initialLabel="${INITIAL_LABEL}"`);
  });

  it('names the post labels the same', () => {
    const source = web('community/post-labels.ts');
    for (const [label, text] of Object.entries(LABEL_TEXT)) expect(source).toContain(`${label}: { text: '${text}'`);
  });
});
