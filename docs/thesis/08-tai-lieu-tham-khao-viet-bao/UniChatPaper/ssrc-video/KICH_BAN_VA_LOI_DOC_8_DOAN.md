# Kịch bản & Lời đọc Ngắn gọn 8 đoạn — Video NCKH FIT-IUH (SSRC-II'2026)

- **Đề tài:** *UniChat: A Course-Scoped Learning Discussion Platform with a Citation-Grounded AI Assistant*
- **Nhóm tác giả:** Nguyễn Thanh Hiệp, Hoàng Phi Hùng, Trần Thế Trung — Khoa CNTT, IUH
- **Thời lượng mới (gọn nhẹ, dễ đọc):** **~4 phút 30 giây** (~636 từ; đọc chậm rãi cũng chỉ ~5 phút, an toàn xa dưới mức tối đa 10 phút).
- **Định dạng xuất cuối:** Full HD `1920×1080`, `30 fps`, lọc tiếng quạt & rè nền (`highpass` + `afftdn` + `gate` + `--voice`) về đúng `-14 LUFS` chuẩn YouTube, kèm phụ đề `.srt`.
- **Số liệu đồng bộ:** Chính xác 100% theo bài báo **v5b** (`main.tex` — chỉ giữ những con số cốt lõi dễ đọc, chi tiết đầy đủ đã hiển thị rõ trên slide).

---

## Bảng tổng hợp 8 đoạn (~4 phút 30 giây)

| Tệp thu âm | Nội dung | Độ dài đọc | Thời lượng | Màn hình hiển thị |
| :--- | :--- | :---: | :---: | :--- |
| `seg01` | Mở đầu, bài toán & 3 đóng góp | ~70 từ | `~30 giây` | Slide 01 → Slide 02 |
| `seg02` | Kiến trúc 4 tầng & RBAC | ~78 từ | `~33 giây` | Slide 03 → Slide 04 |
| `seg03` | RAG 6 ý định, Cổng bằng chứng & v2 | ~90 từ | `~38 giây` | Slide 05 → Slide 06 |
| `seg04` | Demo 1: Kho OOP & Chặn ngoài phạm vi | ~78 từ | `~34 giây` | Card 1 → `demo01` → `demo02` |
| `seg05` | Demo 2: Trích dẫn PDF, Diễn đàn & WorkChat | ~95 từ | `~42 giây` | Card 2 → `demo03` → `demo04` |
| `seg06` | Demo 3: Admin AI Studio, Số liệu & Audit | ~52 từ | `~22 giây` | Card 3 → `demo05` |
| `seg07` | Thực nghiệm 2 đợt vs Naive RAG & Tải | ~105 từ | `~45 giây` | Slide 10 → Slide 11 → Slide 12 |
| `seg08` | Hạn chế, Hướng phát triển & Cảm ơn | ~68 từ | `~28 giây` | Slide 13 → Slide 14 |
| **Tổng** | **8 đoạn** | **~636 từ** | **~4 phút 30 giây** | **14 Slide + 5 Video Demo Full HD** |

---

## Lời đọc chi tiết từng đoạn (Câu ngắn, dễ ngắt hơi)

> **Lưu ý khi thu âm cạnh quạt:** Không đọc phần `[Màn hình: ...]`. Hãy xoay quạt chệch khỏi mic, để mic cách miệng ~10–15 cm và **im lặng 1–2 giây đầu** trước khi đọc để bộ lọc khử sạch tiếng quạt.

---

### ĐOẠN 1 (`seg01` — ~30 giây)

`[Màn hình: Slide 01 → Slide 02]`

Kính thưa Quý Thầy Cô và Hội đồng Hội nghị NCKH Sinh viên FIT-IUH.
Nhóm em gồm Nguyễn Thanh Hiệp, Hoàng Phi Hùng và Trần Thế Trung xin trình bày đề tài **UniChat** — nền tảng thảo luận học tập theo không gian môn học, tích hợp trợ lý AI có trích dẫn tài liệu.

Thực tế, trao đổi trên Zalo hay Facebook rất dễ trôi bài, còn nhúng RAG cố định lại dễ suy diễn sai và có nguy cơ lộ tài liệu giữa các lớp.
Thay vì đề xuất mô hình AI mới, bài báo tách rõ ba đóng góp: kiến trúc phần mềm 4 tầng phân quyền RBAC, điều chỉnh RAG cho học liệu tiếng Việt, và thực nghiệm 2 đợt trên 120 câu hỏi.

---

### ĐOẠN 2 (`seg02` — ~33 giây)

`[Màn hình: Slide 03 → Slide 04]`

UniChat gồm bốn tầng qua ba vùng tin cậy: giao diện React qua Caddy 2 TLS 1.3; tầng nghiệp vụ Core API dùng Spring Boot; tầng AI Service viết bằng FastAPI cô lập hoàn toàn trong mạng nội bộ; cùng PostgreSQL, Redis, RabbitMQ và Chroma Cloud.

Nguyên tắc cốt lõi là **Core API giữ độc quyền xác thực JWT và phân quyền RBAC ba vai trò**. AI Service không tự cấp quyền, mà chỉ lọc vector trên đúng danh sách tài liệu được cấp kèm mã băm SHA-256.
Ngoài ra, diễn đàn phân nhánh, WorkChat STOMP dưới 50 mili-giây và thẻ `@UniChat` gắn liền AI vào thảo luận lớp học.

---

### ĐOẠN 3 (`seg03` — ~38 giây)

`[Màn hình: Slide 05 → Slide 06]`

Khi đặt câu hỏi, thay vì tốn thêm lượt gọi LLM phân loại, UniChat dùng bộ luật tiếng Việt nhận diện 6 ý định trong **dưới 15 mili-giây** để tự chỉnh 5 tham số truy xuất, kết hợp vector `multilingual-e5-base` với khớp từ khóa qua RRF.

Trước khi sinh đáp án, Cổng bằng chứng đóng vai trò chốt chặn sơ cấp với kết quả rỗng hoặc thiếu nguồn.
Hệ thống phát luồng SSE tạm thời từ 1 đến 3 giây đầu nhưng bắt buộc qua hậu kiểm Citation Validator; nếu sai trích dẫn sẽ thu hồi bằng `SSE reset` và không lưu nháp lỗi.
Đặc biệt, bản v2 tách rạch ròi chế độ **Chỉ tài liệu** và **Mở rộng**, cấm gắn thẻ trích dẫn ở phần kiến thức mở rộng cuối bài.

---

### ĐOẠN 4 (`seg04` — ~34 giây)

`[Màn hình: Card Demo 1 → demo01 (unichat.id.vn) → demo02 (Chặn OOS)]`

Sau đây là phần demo trực tiếp sản phẩm đang chạy tại `unichat.id.vn`.
Từ trang chủ vào danh sách không gian môn học, ta mở môn **Lập trình hướng đối tượng** với kho 33 giáo trình PDF đã nạp sẵn và có thể xem trước từng slide ngay trên trình duyệt.

Chuyển sang Trợ lý AI ở chế độ **Chỉ tài liệu**, khi thử hỏi câu ngoài phạm vi về thời tiết Thành phố Hồ Chí Minh, hệ thống nhận diện ngay nhóm Ngoài phạm vi, ngắt gọi vector lẫn LLM và hiển thị thẻ từ chối trực tiếp.

---

### ĐOẠN 5 (`seg05` — ~42 giây)

`[Màn hình: Card Demo 2 → demo03 (Trích dẫn PDF) → demo04 (Diễn đàn & WorkChat)]`

Tiếp theo, ở chế độ **Mở rộng**, em đặt câu hỏi về **Tính đóng gói** kèm ví dụ Java.
Câu trả lời phát luồng trực tuyến kèm huy hiệu dựa trên tài liệu được cấp quyền, các thẻ trích dẫn `[1]`, `[2]`, `[3]` và tách riêng phần kiến thức mở rộng ở cuối.

Khi nhấp vào thẻ trích dẫn, ngăn đối chiếu bên phải mở ngay đúng slide PDF gốc, đồng thời cho phép xem nguyên văn tại thẻ **Trích đoạn** để tự kiểm chứng.
Bên cạnh đó, UniChat tích hợp **Bảng tin thảo luận** có lời giải được chấp nhận và kênh nhắn tin nhóm **WorkChat** thời gian thực.

---

### ĐOẠN 6 (`seg06` — ~22 giây)

`[Màn hình: Card Demo 3 → demo05 (Admin AI Studio, Metrics & Audit)]`

Về quản trị vận hành, cổng **AI Studio** theo dõi mô hình chính, nhánh dự phòng tự động, tỷ lệ lỗi và lượng token tiêu thụ.
Trang **Số liệu** thống kê người dùng cùng các phiên hội thoại, còn **Nhật ký kiểm toán** lưu vết đầy đủ thao tác đăng nhập, phân quyền và truy vấn AI.

---

### ĐOẠN 7 (`seg07` — ~45 giây)

`[Màn hình: Slide 10 → Slide 11 → Slide 12]`

Về thực nghiệm trên bộ 120 câu hỏi ba môn học, gồm 81 câu holdout độc lập:
Ở **Đợt 1** qua trình duyệt trên Gemini 3.5 Flash bản trước v2, chế độ Mở rộng đạt 90% độ chính xác quyết định, chặn đủ 18 trên 18 câu ngoài phạm vi, nhưng chấm chéo mô hình cho thấy bản cũ còn lẫn trích dẫn ở kiến thức nền.

Sang **Đợt 2** trên DeepSeek V4.1 bản v2, theo bộ lọc quyết định, Chỉ tài liệu đạt 92,5% và Mở rộng đạt 95,8%, vượt xa **Naive RAG 57,5%** (riêng tập holdout đạt 98,8%). Phần tài liệu đạt 94% độ bám nguồn và **không có ca rò rỉ trích dẫn sang phần mở rộng**, dù nhóm ghi nhận Đợt 2 dùng giám khảo cùng mô hình.

Về tải hệ thống, đăng nhập đạt hơn 324 yêu cầu mỗi giây, tầng truy xuất đạt đỉnh 11,83 QPS không lỗi tới 20 luồng, còn luồng SSE bão hòa quanh 10 truy vấn đồng thời do giới hạn 429 từ nhà cung cấp LLM; ngắt sớm ngoài phạm vi tiết kiệm 100% token.

---

### ĐOẠN 8 (`seg08` — ~28 giây)

`[Màn hình: Slide 13 → Slide 14]`

Nhóm nhìn nhận thẳng thắn sáu hạn chế chính như trên màn hình, nổi bật là sự khác biệt môi trường đo giữa hai đợt, giám khảo cùng mô hình ở Đợt 2, ngưỡng 429 khi tải cao và chưa có OCR cho PDF quét.
Thời gian tới, nhóm sẽ kiểm định chéo mô hình cho Đợt 2, tối ưu prompt, bổ sung OCR và đánh giá thực địa tại Khoa.

Xin trân trọng cảm ơn Quý Thầy Cô Khoa CNTT — IUH và kính mời Hội đồng trải nghiệm UniChat qua mã QR tại `unichat.id.vn`!
