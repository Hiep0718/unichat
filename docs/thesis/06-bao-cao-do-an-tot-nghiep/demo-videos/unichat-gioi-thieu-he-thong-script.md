# Kịch bản Video Giới thiệu Hệ thống — UNICHAT - Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG

- **Tệp video MP4 (`1920×1080`, `H.264 / yuv420p`, `30 fps`, im lặng 0 luồng audio):** `unichat-gioi-thieu-he-thong-full.mp4`
- **Tệp phụ đề rời SRT (UTF-8):** `unichat-gioi-thieu-he-thong-full.vi.srt`
- **Thời lượng hoàn chỉnh:** `06:24.60` (`384.60 giây`)
- **Môi trường trình diễn trực tiếp:** Hệ thống thực tế tại `https://unichat.id.vn` cùng ứng dụng di động Expo / React Native

## Mục lục phân đoạn chính

| Mốc bắt đầu | Mã cảnh | Nội dung trình bày |
|---|---|---|
| `00:00.00` | `01_intro` | Mở đầu — UNICHAT - Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG |
| `00:12.00` | `02_problem_vision` | Bài toán thực tiễn & Triết lý thiết kế |
| `00:34.00` | `03_bumper_ch1` | Phần 1 — Trang giới thiệu & Xác thực JWT RS256 |
| `01:05.60` | `05_bumper_ch2` | Phần 2 — Không gian môn học & Phân quyền RBAC |
| `01:34.70` | `07_bumper_ch3` | Phần 3 — Kho học liệu số & Trình xem PDF trực tiếp |
| `01:60.00` | `09_bumper_ch4` | Nổi bật 1 — Chế độ STRICT chặn câu hỏi ngoài phạm vi |
| `02:25.80` | `11_bumper_ch5` | Nổi bật 2 — Knowledge Studio & Đối chiếu PDF đúng trang |
| `03:16.60` | `13_bumper_ch6` | Phần 4 — Diễn đàn học thuật @AI & Nhắn tin WorkChat |
| `03:45.70` | `15_bumper_ch7` | Nổi bật 3 — Cổng Quản trị AI Studio, Số liệu & Kiểm toán |
| `04:17.10` | `17_mobile_showcase` | Ứng dụng Di động đa nền tảng (Expo / React Native) |
| `04:51.60` | `18_arch_zerotrust` | Kiến trúc Container C4 & Bảo mật Zero-Trust |
| `05:16.60` | `19_rag_pipeline` | Đường ống Adaptive RAG hai giai đoạn & Hai cổng kiểm soát |
| `05:43.60` | `20_benchmarks` | Kết quả Thực nghiệm 120 câu hỏi & Kiểm thử chịu tải |
| `06:10.60` | `21_outro` | Tổng kết & Thông tin truy cập |

## Toàn văn phụ đề đồng bộ từng phân đoạn

| STT | Mốc thời gian | Phân đoạn | Nội dung phụ đề hiển thị |
|---:|---|---|---|
| 1 | `00:00.30 → 00:06.08` | `01_intro` | Chào mừng đến với đề tài UNICHAT - Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG. |
| 2 | `00:06.22 → 00:11.70` | `01_intro` | Hệ thống kết hợp quản lý học liệu, cộng đồng học thuật và trợ lý Adaptive RAG có kiểm chứng nguồn. |
| 3 | `00:12.30 → 00:18.15` | `02_problem_vision` | Thực tiễn học tập gặp 3 hạn chế: giáo trình PDF phân mảnh, kênh thảo luận tách rời tài liệu và AI tổng quát dễ ảo giác. |
| 4 | `00:18.29 → 00:23.34` | `02_problem_vision` | UniChat đặt độ trung thực học thuật lên hàng đầu: mọi câu trả lời phải gắn trích dẫn mở đúng trang gốc. |
| 5 | `00:23.48 → 00:28.68` | `02_problem_vision` | Nếu thiếu bằng chứng trong tài liệu được cấp quyền, hệ thống chủ động từ chối sạch sẽ thay vì tự suy diễn. |
| 6 | `00:28.82 → 00:33.70` | `02_problem_vision` | Nền tảng đã hoàn thiện 17 phân hệ Web SPA, 16 màn hình Mobile và 46 bảng cơ sở dữ liệu chuẩn 3NF. |
| 7 | `00:34.20 → 00:37.60` | `03_bumper_ch1` | Phần 1: Khám phá trang giới thiệu và đăng nhập bảo mật trên hệ thống thực tế tại unichat.id.vn. |
| 8 | `00:38.10 → 00:43.59` | `04_clip01_landing_login` | Trang chủ UniChat giới thiệu trực quan cách hỏi đáp trên giáo trình với nhãn trích dẫn đối chiếu ngay bên cạnh. |
| 9 | `00:43.73 → 00:48.57` | `04_clip01_landing_login` | Hệ sinh thái hợp nhất 4 trụ cột: Không gian môn học, Trợ lý AI, Kho tài liệu số và Thảo luận nhóm. |
| 10 | `00:48.71 → 00:53.79` | `04_clip01_landing_login` | Quy trình sử dụng tinh gọn 3 bước: Tải học liệu, đặt câu hỏi tiếng Việt và kiểm chứng nguồn từng trang. |
| 11 | `00:53.93 → 00:59.83` | `04_clip01_landing_login` | Người dùng đăng nhập qua cơ chế JWT RS256 hạn 15 phút kèm Refresh Token xoay vòng và thu hồi khi phát hiện tái sử dụng. |
| 12 | `00:59.97 → 01:05.30` | `04_clip01_landing_login` | Sau khi xác thực thành công, hệ thống điều hướng về trang tổng quan các Không gian môn học của tài khoản. |
| 13 | `01:05.80 → 01:09.20` | `05_bumper_ch2` | Phần 2: Tổ chức tri thức theo Không gian môn học và kiểm soát phân quyền 3 vai trò RBAC. |
| 14 | `01:09.70 → 01:15.73` | `06_clip02_workspaces_rbac` | Mỗi học phần được tách thành một Course Workspace riêng, giúp cô lập hoàn toàn học liệu và ngữ cảnh truy vấn AI. |
| 15 | `01:15.87 → 01:21.85` | `06_clip02_workspaces_rbac` | Giao diện hiển thị nhanh số lượng không gian, học liệu, thành viên tham gia cùng các nhóm môn truy cập gần đây. |
| 16 | `01:21.99 → 01:28.08` | `06_clip02_workspaces_rbac` | Khi mở môn Lập trình hướng đối tượng, người dùng xem thông tin mô tả, chế độ kiểm duyệt và lối tắt vào Trợ lý AI. |
| 17 | `01:28.22 → 01:34.40` | `06_clip02_workspaces_rbac` | Thẻ Thành viên quản lý phân quyền 3 vai trò OWNER, EDITOR, VIEWER làm căn cứ xác định danh sách tài liệu hợp lệ. |
| 18 | `01:34.90 → 01:38.30` | `07_bumper_ch3` | Phần 3: Quản lý kho học liệu số bất đồng bộ RabbitMQ và trình xem PDF trực tiếp trên trình duyệt. |
| 19 | `01:38.80 → 01:45.39` | `08_clip03_documents_pdf` | Kho tài liệu liệt kê 33 giáo trình PDF của môn học kèm dung lượng và trạng thái Sẵn sàng cho Trợ lý AI. |
| 20 | `01:45.53 → 01:52.77` | `08_clip03_documents_pdf` | Khi tải lên, tệp được kiểm tra Magic Bytes, băm SHA-256 và đưa qua hàng đợi RabbitMQ để phân đoạn lai 3 cấp v2.0. |
| 21 | `01:52.91 → 01:59.70` | `08_clip03_documents_pdf` | Người dùng có thể mở xem trước trực tiếp nội dung slide giáo trình PDF ngay trong hộp thoại trình duyệt. |
| 22 | `02:00.20 → 02:03.80` | `09_bumper_ch4` | Chức năng nổi bật 1: Chế độ Chỉ tài liệu (STRICT) ngắt mạch câu hỏi ngoài phạm vi với 0 lượt gọi LLM. |
| 23 | `02:04.30 → 02:11.29` | `10_clip04_strict_oos` | Tại khung Knowledge Studio, người dùng chọn phạm vi Chỉ tài liệu (STRICT) để ràng buộc chặt chẽ theo giáo trình. |
| 24 | `02:11.43 → 02:17.98` | `10_clip04_strict_oos` | Thử gửi câu hỏi về thời tiết TP.HCM hôm nay — nội dung hoàn toàn nằm ngoài môn Lập trình hướng đối tượng. |
| 25 | `02:18.12 → 02:25.50` | `10_clip04_strict_oos` | Bộ phân loại 6 ý định dưới 15 ms và Cổng bằng chứng từ chối trực tiếp, bảo đảm 18/18 ca ngoài phạm vi không bịa đặt. |
| 26 | `02:26.00 → 02:29.60` | `11_bumper_ch5` | Chức năng nổi bật 2: Knowledge Studio — Adaptive RAG, đối chiếu PDF đúng trang gốc, Trích đoạn và Ghi chú. |
| 27 | `02:30.10 → 02:36.12` | `12_clip05_rag_citation_studio` | Chuyển sang chế độ Mở rộng (EXPANDED) để hỏi về Tính đóng gói (Encapsulation) kèm ví dụ mã nguồn Java. |
| 28 | `02:36.26 → 02:42.76` | `12_clip05_rag_citation_studio` | Hệ thống truy xuất thích ứng trên 33 giáo trình, kết hợp tương đồng ngữ nghĩa E5 và từ khóa qua công thức RRF. |
| 29 | `02:42.90 → 02:49.89` | `12_clip05_rag_citation_studio` | Câu trả lời trình bày cấu trúc rõ ràng, gắn nhãn tài liệu được cấp quyền và các thẻ trích dẫn tương tác [1], [2], [3]. |
| 30 | `02:50.03 → 02:56.53` | `12_clip05_rag_citation_studio` | Khi nhấp thẻ trích dẫn, ngăn đối chiếu bên phải mở thẳng đến đúng Trang 1 của giáo trình OOP_03 để kiểm chứng. |
| 31 | `02:56.67 → 03:03.18` | `12_clip05_rag_citation_studio` | Thẻ Trích đoạn hiển thị nguyên văn đoạn văn bản nguồn được hệ thống sử dụng, đảm bảo tính minh bạch học thuật. |
| 32 | `03:03.32 → 03:10.00` | `12_clip05_rag_citation_studio` | Người dùng dễ dàng chuyển lại khung PDF gốc hoặc sang tab Studio với 6 công cụ: Flashcards, Quiz, Mindmap, Slide. |
| 33 | `03:10.14 → 03:16.30` | `12_clip05_rag_citation_studio` | Cửa sổ Lịch sử trò chuyện cho phép tìm kiếm, mở lại các phiên hỏi đáp cũ theo từng Không gian môn học. |
| 34 | `03:16.80 → 03:20.20` | `13_bumper_ch6` | Phần 4: Kết nối Diễn đàn thảo luận gắn thẻ @AI và nhắn tin nhóm thời gian thực WorkChat. |
| 35 | `03:20.70 → 03:28.41` | `14_clip06_community_workchat` | Bảng tin học thuật tổng hợp các câu hỏi thảo luận, trạng thái đã giải đáp và bộ lọc theo môn học đã tham gia. |
| 36 | `03:28.55 → 03:36.69` | `14_clip06_community_workchat` | Mỗi bài viết hỗ trợ bình luận phân nhánh, đánh dấu lời giải được chấp nhận và gọi trực tiếp trợ lý @AI trong luồng. |
| 37 | `03:36.83 → 03:45.40` | `14_clip06_community_workchat` | Chuyển sang WorkChat để trao đổi nhóm qua WebSocket STOMP, quản lý thành viên và thực hiện cuộc gọi thoại/video WebRTC. |
| 38 | `03:45.90 → 03:49.50` | `15_bumper_ch7` | Chức năng nổi bật 3: Cổng Quản trị AI Studio, thống kê vận hành và nhật ký kiểm toán bảo mật. |
| 39 | `03:50.00 → 03:56.53` | `16_clip07_admin_studio` | Trang AI Studio giám sát theo thời gian thực lưu lượng API, tỷ lệ thành công, token và nhánh dự phòng LLM. |
| 40 | `03:56.67 → 04:02.82` | `16_clip07_admin_studio` | Quản trị viên có thể chuyển đổi trạng thái tiếp nhận OPEN / DRAINING để bảo trì hệ thống AI an toàn. |
| 41 | `04:02.96 → 04:09.24` | `16_clip07_admin_studio` | Mục Số liệu thống kê tổng người dùng, lượt đăng nhập, số phiên hỏi đáp hoàn tất và độ trễ TTFT / TPOT. |
| 42 | `04:09.38 → 04:16.80` | `16_clip07_admin_studio` | Trang Quản trị Người dùng quản lý vai trò và khóa/mở tài khoản; Nhật ký Kiểm toán ghi nhận đầy đủ mọi sự kiện bảo mật. |
| 43 | `04:17.40 → 04:25.58` | `17_mobile_showcase` | Song hành cùng Web SPA là ứng dụng Di động phát triển bằng Expo / React Native gồm 16 màn hình đồng bộ dữ liệu. |
| 44 | `04:25.72 → 04:33.98` | `17_mobile_showcase` | Sinh viên tra cứu nhanh các Không gian môn học và theo dõi danh sách 33 giáo trình PDF đã nạp sẵn cho trợ lý AI. |
| 45 | `04:34.12 → 04:43.21` | `17_mobile_showcase` | Ngay trên điện thoại, người dùng nhận câu trả lời Adaptive RAG kèm thẻ trích dẫn và khung đối chiếu nguyên văn trang slide. |
| 46 | `04:43.35 → 04:51.30` | `17_mobile_showcase` | Toàn bộ khóa phiên được bảo vệ qua expo-secure-store và ứng dụng đã vượt qua 406 ca kiểm thử tự động Jest. |
| 47 | `04:51.90 → 04:57.97` | `18_arch_zerotrust` | Hệ thống vận hành trên kiến trúc tách bạch Control Plane (Spring Boot Core API) và Private Data Plane (FastAPI AI). |
| 48 | `04:58.11 → 05:04.23` | `18_arch_zerotrust` | Caddy 2 đảm nhận HTTPS tự động và tắt gom đệm cho SSE/WSS; AI Service nằm cô lập hoàn toàn trong mạng nội bộ Docker. |
| 49 | `05:04.37 → 05:10.17` | `18_arch_zerotrust` | Chuỗi ủy quyền Zero-Trust 4 bước ký Service JWT 60 giây kèm danh sách D_allowed, mã băm thân yêu cầu và nonce. |
| 50 | `05:10.31 → 05:16.30` | `18_arch_zerotrust` | Chroma Cloud bắt buộc lọc cứng theo wsId và D_allowed, khóa chặt nguy cơ lộ lọt tài liệu chéo giữa các môn học. |
| 51 | `05:16.90 → 05:22.95` | `19_rag_pipeline` | Giai đoạn A nạp tệp bất đồng bộ qua RabbitMQ và chạy bộ phân đoạn lai 3 cấp v2.0 ưu tiên Đề mục, Đoạn rồi đến Câu. |
| 52 | `05:23.09 → 05:29.36` | `19_rag_pipeline` | Dữ liệu được chuẩn hóa Unicode NFC, bảo toàn số trang gốc và nhúng vector 768 chiều bằng mô hình multilingual-e5-base. |
| 53 | `05:29.50 → 05:36.10` | `19_rag_pipeline` | Giai đoạn B phân loại 6 ý định dưới 15 ms, co giãn Top-K từ 6 đến 20 và hợp nhất điểm ngữ nghĩa với từ khóa theo RRF (k=60). |
| 54 | `05:36.24 → 05:43.30` | `19_rag_pipeline` | Hai cổng nối tiếp — Evidence Gate tiền sinh và Citation Validator hậu kiểm — tự động SSE reset hoặc chuyển mạch The Hive DeepSeek. |
| 55 | `05:43.90 → 05:49.84` | `20_benchmarks` | Trên bộ chuẩn 120 câu hỏi tiếng Việt qua 3 học phần thật, hệ thống đạt 90,0% độ chính xác quyết định tổng thể. |
| 56 | `05:49.98 → 05:56.57` | `20_benchmarks` | Đối chứng ghép cặp (n=110) chứng minh chế độ EXPANDED nâng chất lượng từ 73,6% lên 90,9% (kiểm định McNemar p = 2,1×10⁻⁵). |
| 57 | `05:56.71 → 06:03.48` | `20_benchmarks` | Hệ thống đạt 96,1% trích dẫn xác thực đúng trang, chặn 18/18 câu hỏi ngoài phạm vi và đạt 2.167 ca kiểm thử tự động (4/4 CI). |
| 58 | `06:03.62 → 06:10.30` | `20_benchmarks` | Kiểm thử tải thực tế ở 200 CCU đạt 176,85 req/s (0% lỗi) và kênh WebSocket STOMP 100 CCU truyền trọn 1.400/1.400 sự kiện. |
| 59 | `06:10.90 → 06:17.09` | `21_outro` | UNICHAT - Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG đảm bảo minh bạch và kiểm chứng nguồn. |
| 60 | `06:17.23 → 06:24.30` | `21_outro` | Trân trọng cảm ơn Quý Thầy Cô và người xem — kính mời trải nghiệm hệ thống trực tiếp tại unichat.id.vn hoặc quét mã QR trên màn hình. |
