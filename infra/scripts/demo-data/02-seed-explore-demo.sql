-- =============================================================================
-- Dữ liệu mẫu cho trang Khám phá: 12 người dùng mẫu, 14 nhóm công khai có chủ
-- đề, thành viên và vài bài viết để thẻ nhóm có số liệu thật.
--
-- Chạy tay trên Supabase SQL Editor. KHÔNG phải migration Flyway: nhóm đã gỡ
-- seed mock khỏi migration ở V12 vì nó chạy luôn trên mọi môi trường.
--
-- An toàn khi chạy lại: mọi INSERT đều ON CONFLICT DO NOTHING.
-- Gỡ toàn bộ bằng 03-remove-explore-demo.sql.
--
-- Quy ước id (để gỡ được chính xác, không đụng dữ liệu thật):
--   người dùng  de000000-0000-4000-8000-0000000000NN
--   nhóm        de000000-0000-4000-8001-0000000000NN
--   bài viết    de000000-0000-4000-8002-0000000000NN
--
-- Người dùng mẫu KHÔNG đăng nhập được: password_hash không phải chuỗi BCrypt
-- hợp lệ nên mọi lần so khớp mật khẩu đều trả về sai.
-- Nhóm mẫu không có tài liệu: tài liệu giả sẽ trỏ tới file không tồn tại trên
-- Storage và không có vector trên Chroma, mở ra hoặc hỏi AI đều lỗi.
-- =============================================================================

BEGIN;

-- 1. Người dùng mẫu ------------------------------------------------------------
INSERT INTO users (id, email, password_hash, system_role, status,
                   display_name, avatar_color, created_at, updated_at)
SELECT ('de000000-0000-4000-8000-0000000000' || code)::uuid,
       slug || '@seed.unichat.test',
       '!seed-account-no-login',
       'USER', 'ACTIVE',
       display_name, color,
       NOW() - (days || ' days')::interval,
       NOW() - (days || ' days')::interval
FROM (VALUES
    ('01', 'khoa.nguyen', 'Nguyễn Minh Khoa',  'navy',  120),
    ('02', 'ha.tran',     'Trần Thu Hà',       'teal',  110),
    ('03', 'bao.le',      'Lê Quốc Bảo',       'plum',  105),
    ('04', 'anh.pham',    'Phạm Ngọc Anh',     'moss',   98),
    ('05', 'huy.hoang',   'Hoàng Gia Huy',     'clay',   90),
    ('06', 'tam.vo',      'Võ Thanh Tâm',      'slate',  84),
    ('07', 'linh.dang',   'Đặng Mai Linh',     'navy',   77),
    ('08', 'thinh.bui',   'Bùi Đức Thịnh',     'teal',   70),
    ('09', 'vy.do',       'Đỗ Khánh Vy',       'plum',   61),
    ('10', 'kiet.ngo',    'Ngô Tuấn Kiệt',     'moss',   55),
    ('11', 'ngoc.duong',  'Dương Bích Ngọc',   'clay',   48),
    ('12', 'nam.ly',      'Lý Hoàng Nam',      'slate',  40)
) AS u(code, slug, display_name, color, days)
ON CONFLICT DO NOTHING;

-- 2. Nhóm công khai -------------------------------------------------------------
INSERT INTO workspaces (id, owner_id, name, description, visibility, cloud_allowed,
                        status, join_policy, created_at, updated_at)
SELECT ('de000000-0000-4000-8001-0000000000' || code)::uuid,
       ('de000000-0000-4000-8000-0000000000' || owner)::uuid,
       name, description, 'PUBLIC', FALSE, 'ACTIVE', join_policy,
       NOW() - (created_days || ' days')::interval,
       NOW() - (updated_hours || ' hours')::interval
FROM (VALUES
    ('01', '01', 'Java Spring Boot thực chiến',
     'Chia sẻ kinh nghiệm xây dựng REST API, Spring Security, JPA và kiểm thử với Testcontainers. Có bộ tài liệu ôn phỏng vấn backend Java.',
     'OPEN', 90, 3),
    ('02', '03', 'PostgreSQL từ cơ bản đến nâng cao',
     'Thiết kế lược đồ, chỉ mục, tối ưu truy vấn, transaction và isolation level. Cùng nhau đọc EXPLAIN ANALYZE mỗi tuần.',
     'OPEN', 85, 7),
    ('03', '02', 'Học máy cho sinh viên năm 3',
     'Lộ trình học máy bám theo học phần: hồi quy, cây quyết định, SVM, mạng nơ-ron. Tổng hợp slide, bài tập và đề thi các năm.',
     'OPEN', 80, 1),
    ('04', '05', 'Ôn thi CCNA và Mạng máy tính',
     'Subnetting, định tuyến tĩnh và động, VLAN, ACL. Lab Packet Tracer kèm lời giải chi tiết cho từng chương.',
     'OPEN', 75, 20),
    ('05', '08', 'An toàn thông tin và CTF',
     'Luyện các mảng web, pwn, crypto, forensics. Viết write-up sau mỗi giải và tổng hợp OWASP Top 10 bằng tiếng Việt.',
     'REQUEST_APPROVAL', 70, 11),
    ('06', '04', 'Phân tích dữ liệu với Python',
     'Pandas, NumPy, Matplotlib và trực quan hoá dữ liệu. Thực hành trên bộ dữ liệu mở của Việt Nam: giá nhà, chất lượng không khí, tuyển sinh.',
     'OPEN', 66, 5),
    ('07', '09', 'Thiết kế UI/UX cho người mới',
     'Nguyên tắc thiết kế giao diện, Figma, design system và kiểm thử khả dụng. Nhận góp ý portfolio hằng tháng.',
     'OPEN', 60, 30),
    ('08', '10', 'Khởi nghiệp sinh viên',
     'Từ ý tưởng đến MVP: nghiên cứu khách hàng, mô hình kinh doanh, gọi vốn hạt giống. Tổng hợp hồ sơ các cuộc thi khởi nghiệp.',
     'OPEN', 55, 48),
    ('09', '06', 'Quản lý dự án Agile và Scrum',
     'Sprint planning, backlog, ước lượng story point và retrospective. Mẫu tài liệu dùng ngay cho đồ án nhóm.',
     'OPEN', 50, 26),
    ('10', '11', 'Luyện thi IELTS 6.5+',
     'Từ vựng học thuật, cấu trúc bài Writing Task 1 và 2, đề Speaking theo quý. Chấm chéo bài viết mỗi cuối tuần.',
     'OPEN', 45, 9),
    ('11', '12', 'Quy chế đào tạo và thủ tục học vụ',
     'Giải đáp quy chế tín chỉ, điều kiện xét tốt nghiệp, học lại, bảo lưu và hồ sơ học bổng. Tài liệu lấy từ văn bản chính thức của trường.',
     'OPEN', 40, 14),
    ('12', '07', 'Đồ án tốt nghiệp CNTT',
     'Chọn đề tài, viết đề cương, cấu trúc báo cáo và chuẩn bị bảo vệ. Lưu trữ báo cáo mẫu đạt điểm cao các khoá trước.',
     'REQUEST_APPROVAL', 35, 2),
    ('13', '02', 'Sức khỏe tinh thần sinh viên',
     'Quản lý căng thẳng mùa thi, cân bằng học tập và làm thêm, kỹ năng ngủ đủ. Không gian an toàn để chia sẻ và tìm hỗ trợ.',
     'OPEN', 28, 40),
    ('14', '12', 'Lịch sử Việt Nam qua tư liệu',
     'Đọc và thảo luận tư liệu gốc các giai đoạn lịch sử, từ Đại Việt sử ký toàn thư đến hồi ký thời kỳ hiện đại.',
     'OPEN', 20, 60)
) AS w(code, owner, name, description, join_policy, created_days, updated_hours)
ON CONFLICT DO NOTHING;

-- 3. Chủ đề (tối đa 3 mỗi nhóm, khớp enum WorkspaceTopic) ----------------------
INSERT INTO workspace_topics (workspace_id, topic)
SELECT ('de000000-0000-4000-8001-0000000000' || code)::uuid, topic
FROM (VALUES
    ('01', 'PROGRAMMING'),
    ('02', 'DATABASE'),               ('02', 'PROGRAMMING'),
    ('03', 'ARTIFICIAL_INTELLIGENCE'), ('03', 'DATA_SCIENCE'),
    ('04', 'NETWORK_SYSTEMS'),
    ('05', 'INFORMATION_SECURITY'),   ('05', 'NETWORK_SYSTEMS'),
    ('06', 'DATA_SCIENCE'),           ('06', 'PROGRAMMING'),
    ('07', 'DESIGN'),
    ('08', 'ENTREPRENEURSHIP'),       ('08', 'BUSINESS'),
    ('09', 'PROJECT_MANAGEMENT'),     ('09', 'LEADERSHIP'),
    ('10', 'LANGUAGES'),
    ('11', 'REGULATIONS'),
    ('12', 'RESEARCH'),               ('12', 'PROGRAMMING'), ('12', 'PROJECT_MANAGEMENT'),
    ('13', 'PSYCHOLOGY'),             ('13', 'HEALTH'),
    ('14', 'HISTORY_SOCIETY'),        ('14', 'ARTS_CULTURE')
) AS t(code, topic)
ON CONFLICT DO NOTHING;

-- 4. Thành viên: chủ nhóm, biên tập viên, người xem -----------------------------
WITH membership(code, owner, editors, viewers) AS (VALUES
    ('01', '01', ARRAY['04'],       ARRAY['02','03','05','08','10','12']),
    ('02', '03', ARRAY['01'],       ARRAY['06','08','12']),
    ('03', '02', ARRAY['04','10'],  ARRAY['01','03','05','07','09','11','12']),
    ('04', '05', ARRAY[]::text[],   ARRAY['08','12','06']),
    ('05', '08', ARRAY['05'],       ARRAY['01','03','10']),
    ('06', '04', ARRAY['02'],       ARRAY['03','06','09','11']),
    ('07', '09', ARRAY[]::text[],   ARRAY['07','11']),
    ('08', '10', ARRAY['06'],       ARRAY['01','09','11','12']),
    ('09', '06', ARRAY[]::text[],   ARRAY['07','10','12']),
    ('10', '11', ARRAY['09'],       ARRAY['02','04','05','07','08']),
    ('11', '12', ARRAY['07'],       ARRAY['01','02','03','04','05','06','08','09','10']),
    ('12', '07', ARRAY['01'],       ARRAY['03','04','12']),
    ('13', '02', ARRAY[]::text[],   ARRAY['09','11']),
    ('14', '12', ARRAY[]::text[],   ARRAY['06'])
), member_rows(code, member, role) AS (
    SELECT code, owner, 'OWNER' FROM membership
    UNION ALL
    SELECT code, unnest(editors), 'EDITOR' FROM membership
    UNION ALL
    SELECT code, unnest(viewers), 'VIEWER' FROM membership
)
INSERT INTO workspace_members (workspace_id, user_id, role, status)
SELECT ('de000000-0000-4000-8001-0000000000' || r.code)::uuid,
       u.id, r.role, 'ACTIVE'
FROM member_rows r
-- JOIN bỏ qua mã người dùng chưa được seed thay vì làm hỏng cả lô.
JOIN users u ON u.id = ('de000000-0000-4000-8000-0000000000' || r.member)::uuid
ON CONFLICT DO NOTHING;

-- 5. Bài viết, để thẻ nhóm có hoạt động gần đây ---------------------------------
INSERT INTO discussions (id, workspace_id, author_id, title, body, label,
                         vote_score, view_count, created_at, updated_at)
SELECT ('de000000-0000-4000-8002-0000000000' || code)::uuid,
       ('de000000-0000-4000-8001-0000000000' || ws)::uuid,
       ('de000000-0000-4000-8000-0000000000' || author)::uuid,
       title, body, label, votes, views,
       NOW() - (hours || ' hours')::interval,
       NOW() - (hours || ' hours')::interval
FROM (VALUES
    ('01', '01', '01', 'Chào mừng thành viên mới',
     'Nhóm tập trung vào Spring Boot 3 và Java 21. Đọc bài ghim trước khi hỏi, và kèm stack trace khi báo lỗi nhé.',
     'ANNOUNCEMENT', 24, 310, 200),
    ('02', '01', '05', 'Nên dùng @Transactional ở tầng service hay repository?',
     'Mình thấy nhiều dự án đặt ở cả hai tầng. Mọi người thường đặt ở đâu và vì sao?',
     'QUESTION', 11, 142, 5),
    ('03', '02', '03', 'Index B-tree không được dùng khi lọc bằng LOWER()',
     'Ghi chú nhanh: muốn tìm kiếm không phân biệt hoa thường thì tạo expression index trên lower(email), đừng chỉ index cột gốc.',
     'DISCUSSION', 17, 98, 9),
    ('04', '03', '02', 'Tổng hợp đề thi cuối kỳ Học máy 3 năm gần nhất',
     'Mình đã gom đề và gợi ý lời giải theo từng chương. Ai có đề năm khác thì bổ sung vào thư viện giúp nhóm.',
     'ANNOUNCEMENT', 36, 520, 30),
    ('05', '03', '07', 'Vì sao phải chuẩn hoá dữ liệu trước khi chạy KNN?',
     'Mô hình của mình cho kết quả rất tệ khi chưa scale đặc trưng. Có ai giải thích trực quan giúp không?',
     'QUESTION', 8, 76, 2),
    ('06', '04', '05', 'Mẹo chia subnet nhanh trong phòng thi',
     'Nhớ bảng 128-192-224-240-248-252-254-255 và đếm block size, khỏi cần đổi ra nhị phân từng octet.',
     'DISCUSSION', 21, 233, 26),
    ('07', '05', '08', 'Write-up giải CTF sinh viên tháng này',
     'Đã cập nhật lời giải các bài web và crypto. Bài pwn cuối vẫn chưa ai giải, mời mọi người thử sức.',
     'ANNOUNCEMENT', 19, 187, 14),
    ('08', '06', '04', 'Bộ dữ liệu chất lượng không khí Hà Nội để luyện tập',
     'Dữ liệu theo giờ trong 2 năm, rất hợp để luyện xử lý giá trị thiếu và vẽ chuỗi thời gian.',
     'DISCUSSION', 14, 121, 6),
    ('09', '07', '09', 'Góp ý portfolio tháng này',
     'Gửi link Figma hoặc Behance dưới bài này, cuối tuần mình sẽ góp ý từng bài về bố cục và cách kể câu chuyện.',
     'ANNOUNCEMENT', 9, 64, 34),
    ('10', '08', '10', 'Kinh nghiệm phỏng vấn khách hàng trước khi làm MVP',
     'Đừng hỏi "bạn có dùng không", hãy hỏi lần gần nhất họ gặp vấn đề đó là khi nào và đã xử lý ra sao.',
     'DISCUSSION', 12, 90, 50),
    ('11', '09', '06', 'Mẫu sprint backlog cho đồ án nhóm 4 người',
     'Mẫu đã chia sẵn epic, story và tiêu chí hoàn thành. Ai cần bản chỉnh cho nhóm 5 người thì để lại bình luận.',
     'DISCUSSION', 15, 140, 28),
    ('12', '10', '11', 'Chấm chéo Writing Task 2 cuối tuần này',
     'Đề: Some people think universities should focus on job skills. Nộp bài trước tối thứ Bảy để được chấm.',
     'ANNOUNCEMENT', 10, 105, 10),
    ('13', '11', '12', 'Điều kiện xét tốt nghiệp sớm một học kỳ',
     'Cần đủ tín chỉ tích luỹ, điểm trung bình đạt yêu cầu và không còn nợ học phần bắt buộc. Chi tiết xem quy chế trong thư viện nhóm.',
     'QUESTION', 27, 410, 16),
    ('14', '12', '07', 'Cấu trúc báo cáo đồ án được hội đồng đánh giá cao',
     'Đặt vấn đề rõ, có phần so sánh giải pháp, đánh giá bằng số liệu và nêu hạn chế một cách trung thực.',
     'DISCUSSION', 31, 365, 3),
    ('15', '13', '02', 'Ngủ đủ giấc trong mùa thi có thật sự khả thi?',
     'Chia sẻ cách bạn sắp xếp lịch ôn để không phải thức trắng đêm trước ngày thi.',
     'DISCUSSION', 13, 88, 42),
    ('16', '14', '12', 'Đọc chung: Đại Việt sử ký toàn thư, quyển 1',
     'Tuần này đọc phần Ngoại kỷ. Ghi lại những đoạn bạn thấy khác với sách giáo khoa để cùng bàn.',
     'DISCUSSION', 6, 41, 62)
) AS d(code, ws, author, title, body, label, votes, views, hours)
ON CONFLICT DO NOTHING;

COMMIT;
