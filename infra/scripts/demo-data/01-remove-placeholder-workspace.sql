-- =============================================================================
-- Xoá nhóm thử nghiệm "ainhantao" (mô tả "á ád") khỏi CSDL dùng chung.
--
-- Chạy tay trên Supabase SQL Editor. KHÔNG phải migration Flyway.
-- Không thể hoàn tác: thành viên, tài liệu, hội thoại, bài viết của nhóm sẽ bị
-- xoá theo (ON DELETE CASCADE).
--
-- Bước 1 — chạy riêng khối SELECT dưới đây để chắc chắn đúng nhóm, và ghi lại
-- danh sách storage_key: file trên Supabase Storage và vector trên Chroma
-- KHÔNG tự xoá theo, cần dọn tay nếu muốn.
--
--   SELECT w.id, w.name, w.description, w.owner_id, w.created_at,
--          (SELECT count(*) FROM documents d WHERE d.workspace_id = w.id) AS documents
--   FROM workspaces w
--   WHERE w.name = 'ainhantao';
--
--   SELECT d.id, d.storage_key, d.original_name
--   FROM documents d JOIN workspaces w ON w.id = d.workspace_id
--   WHERE w.name = 'ainhantao';
--
-- Bước 2 — chạy toàn bộ file. Mọi thứ nằm trong một transaction: nếu tên khớp
-- không đúng một nhóm, hoặc còn khoá ngoại nào chặn, không có gì bị thay đổi.
-- =============================================================================

BEGIN;

DO $$
DECLARE
    target  UUID;
    matches INT;
BEGIN
    SELECT count(*) INTO matches
    FROM workspaces
    WHERE name = 'ainhantao' AND visibility = 'PUBLIC';

    IF matches <> 1 THEN
        RAISE EXCEPTION 'Cần đúng 1 nhóm công khai tên "ainhantao", tìm thấy %', matches;
    END IF;

    SELECT id INTO target
    FROM workspaces
    WHERE name = 'ainhantao' AND visibility = 'PUBLIC';

    -- Các bảng dưới đây tham chiếu nhóm (hoặc con của nhóm) mà không có
    -- ON DELETE CASCADE, nên phải gỡ trước khi xoá nhóm.
    DELETE FROM chat_operations WHERE workspace_id = target;
    DELETE FROM notifications   WHERE workspace_id = target;

    UPDATE post_attachments
    SET document_id = NULL
    WHERE document_id IN (SELECT id FROM documents WHERE workspace_id = target);

    UPDATE studio_notes
    SET source_message_id = NULL
    WHERE source_message_id IN (
        SELECT m.id
        FROM messages m
        JOIN conversations c ON c.id = m.conversation_id
        WHERE c.workspace_id = target
    );

    DELETE FROM workspaces WHERE id = target;

    RAISE NOTICE 'Đã xoá nhóm ainhantao (%)', target;
END $$;

COMMIT;
