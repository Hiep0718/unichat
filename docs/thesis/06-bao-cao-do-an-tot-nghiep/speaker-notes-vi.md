# Kịch bản Thuyết trình Bảo vệ Đồ án Tốt nghiệp — UniChat (Nhóm N18 · 18 Slides · ~13–14 phút)

> **Hướng dẫn trình bày trên Canva Presenter View:** Toàn bộ kịch bản từng trang dưới đây đã được đồng bộ 1-1 vào mục **Presenter Notes** của cả 18 slide trên Canva ([DAHcZ0mIwGw](https://www.canva.com/design/DAHcZ0mIwGw/Q0oS8gX4-eOMYHAhL2ouKA/edit) · [Link chia sẻ](https://canva.link/ddlx2bnlj6ne2y7)) theo đúng luồng trình bày **Giới thiệu & Thành viên → Lý do chọn đề tài (C4) → Phạm vi (Use Case) → Activity → Sequence → C4 Container → AWS EC2 Deployment → ERD & RBAC → Adaptive RAG → Mockup Google Stitch → Sản phẩm Web & Mobile → Kiểm thử & Đánh giá → Hạn chế & Q&A**. Tổng thời lượng chuẩn: **~13 phút** (còn ~2 phút chuyển tiếp và thực hiện demo trực tiếp 3 bước trên Web + Mobile share screen tại `https://unichat.id.vn`).

---

## Slide 1 — Trang bìa (~20 giây)
Kính thưa Quý Thầy Cô trong Hội đồng bảo vệ đồ án tốt nghiệp Khoa Công nghệ Thông tin, Trường Đại học Công nghiệp TP. Hồ Chí Minh. Chúng em là Nhóm N18, gồm Nguyễn Thanh Hiệp và Hoàng Phi Hùng, dưới sự hướng dẫn của ThS. Trần Thế Trung. Hôm nay nhóm xin trình bày đề tài: UNICHAT - Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG, hiện đã triển khai vận hành thực tế trên nền tảng Web và di động tại `unichat.id.vn`.

---

## Slide 2 — Thành viên nhóm & Phân công khối lượng (Bảng 1.2 · ~35 giây)
Nhóm N18 gồm hai thành viên chia đều 50%–50% khối lượng triển khai và kiểm thử chéo toàn hệ thống theo **Bảng 1.2** dưới sự hướng dẫn của ThS. Trần Thế Trung: **Nguyễn Thanh Hiệp** (Nhóm trưởng) phụ trách thiết kế kiến trúc C4, lược đồ PostgreSQL 46 bảng, phân quyền RBAC, dịch vụ Core API Spring Boot, đường ống Adaptive RAG và triển khai CI/CD trên AWS EC2; **Hoàng Phi Hùng** phụ trách UI/UX và hiện thực Web SPA 17 phân hệ và mạng xã hội học tập, ứng dụng di động Expo 16 màn hình, kiểm thử tự động Vitest/Playwright E2E cùng đồng biên soạn và chấm kiểm chứng bộ chuẩn 120 câu hỏi.

---

## Slide 3 — Lý do chọn đề tài & Sơ đồ ngữ cảnh C4 Mức 1 (Hình 1.1 · ~50 giây)
Xuất phát từ thực tế học tập đại học, nhóm xác định ba lý do chọn đề tài ở cột bên trái: (1) tài liệu mỗi môn chia thành 10–15 tệp PDF nên tìm kiếm `Ctrl+F` rời rạc, khó tổng hợp liên chương; (2) trao đổi hỏi đáp của sinh viên tách rời khỏi học liệu chính thức, thiếu trích dẫn kiểm chứng; và (3) RAG thông thường dùng `Top-K` cố định dễ tạo thông tin sai lệch hoặc lộ dữ liệu chéo giữa các không gian. **Hình 1.1** bên phải là sơ đồ ngữ cảnh C4 Mức 1 đồng bộ với sơ đồ Use Case tổng thể, xác định ranh giới hệ thống UniChat (vận hành nội bộ Web/Mobile, Core API, AI Service cùng PostgreSQL, Storage, ChromaDB & RabbitMQ) phục vụ **5 tác nhân người dùng** (**Khách**, **Người dùng**, **Biên tập viên**, **Chủ sở hữu**, **Quản trị viên hệ thống**) và kết nối tới **3 hệ thống ngoài** (**Dịch vụ Email SMTP**, **Nhà cung cấp LLM**, **Máy chủ WebRTC STUN/ICE**).

---

## Slide 4 — Phạm vi chức năng & Sơ đồ Use Case tổng thể (Hình 3.1 · ~50 giây)
Để phân định rõ phạm vi chức năng trước khi đi vào luồng xử lý chi tiết, **Hình 3.1** bên phải là sơ đồ Use Case tổng thể đồng bộ 1-1 với C4 Mức 1 và Mức 2, gồm 5 nhóm tác nhân người dùng (**Khách**, **Người dùng**, **Biên tập viên**, **Chủ sở hữu**, **Quản trị viên**), 3 hệ thống tích hợp ngoài (**Dịch vụ Email SMTP**, **Nhà cung cấp LLM**, **Máy chủ WebRTC STUN/ICE**) và 5 phân hệ nghiệp vụ: Tài liệu, Hỏi đáp RAG, Studio Notes, Diễn đàn `@AI` và WorkChat. Toàn hệ thống gồm **17 phân hệ Web** và **16 màn hình Mobile**, giới hạn phạm vi ở tài liệu `PDF/DOCX/TXT ≤ 20 MB` (chưa tích hợp OCR ảnh quét), hoạt động theo nguyên tắc bắt buộc: mọi câu trả lời AI đều phải gắn trích dẫn tới đúng trang tài liệu gốc hoặc từ chối sạch sẽ khi thiếu bằng chứng.

---

## Slide 5 — Luồng hoạt động hỏi đáp RAG: Sơ đồ Activity (Hình 4.13 · ~50 giây)
Từ phạm vi Use Case vừa nêu, sơ đồ hoạt động **Hình 4.13** trình bày chi tiết luồng xử lý hỏi đáp RAG qua hai làn **Người dùng** và **Hệ thống UniChat**: (1) Core API xác thực JWT RS256 và lập tập tài liệu hợp lệ `D_allowed` theo vai trò không gian; (2) Bộ phân loại **6 nhóm ý định** chạy dưới **15 mili-giây**, ngắt ngay câu hỏi ngoài phạm vi với **0 lượt gọi LLM**; (3) Rẽ nhánh tại Cổng bằng chứng `S_evidence` để quyết định gửi LLM hay trả `CLARIFY/REFUSE`; và (4) Hậu kiểm toàn bộ `docId`, số trang và mã băm SHA-256 trước khi lưu cơ sở dữ liệu.

---

## Slide 6 — Thực thi RAG đầu-cuối: Sơ đồ Tuần tự (Hình 4.14 · ~55 giây)
Tiếp nối sơ đồ hoạt động, **Hình 4.14** trình bày sơ đồ tuần tự thực thi hỏi đáp RAG theo chuẩn UML ECB qua 7 đường đời: **Người dùng**, **Chat UI**, **Core API**, **PostgreSQL**, **AdaptiveRAG**, **ChromaDB** và **LLM Gateway**. Core API thẩm định quyền RBAC, lập `D_allowed` rồi ký **Service JWT 60 giây** kèm mã băm thân yêu cầu và `nonce` truyền sang AI Service. ChromaDB lọc cứng trước khi tìm kiếm RRF; khối `alt` quyết định sinh luồng SSE tạm từ Gemini 3.5 Flash (`TTFT` 1,35–2,45 giây) và hậu kiểm trích dẫn trước khi lưu, hoặc chuyển dự phòng sang **The Hive DeepSeek** khi gặp lỗi.

---

## Slide 7 — Kiến trúc Container (C4 Mức 2) & Cách ly mạng Docker (Hình 4.1 · ~50 giây)
Chuyển từ luồng tuần tự sang bức tranh kiến trúc tổng thể theo chuẩn **C4 Mức 2 (Hình 4.1)**: ở lớp biên, Web SPA và Mobile Expo truy cập qua cổng ngược **Caddy 2** chấm dứt TLS tự động tại `unichat.id.vn`, tắt đệm cho luồng SSE/WSS và chặn truy cập công khai `/actuator` hay `/internal`. Bên trong mạng Docker nội bộ `unichat-app`, Core API (**Spring Boot 4.1**) đóng vai trò Control Plane giữ độc quyền xác thực JWT RS256, phân quyền RBAC và lập danh sách `D_allowed`; Private AI Service (**FastAPI 77 mô-đun**, cổng `8001` không mở ra Internet) đóng vai trò Data Plane xử lý Adaptive RAG và kết nối tới Supabase PostgreSQL 15 & Storage, CloudAMQP RabbitMQ, Chroma Cloud cùng nhà cung cấp LLM Gemini / The Hive DeepSeek. Chi tiết triển khai thực tế trên máy chủ AWS EC2 sẽ được trình bày ở slide kế tiếp (**Hình 4.7**).

---

## Slide 8 — Kiến trúc triển khai AWS EC2 & Cô lập mạng Docker (Hình 4.7, 5.10 · ~45 giây)
**Hình 4.7** bên trái trình bày sơ đồ kiến trúc triển khai thực tế trên máy chủ **AWS EC2 Amazon Linux 2023**. Ở lớp biên, Caddy 2 mở duy nhất cổng `80/443` cấp TLS tự động và tắt gom đệm cho luồng SSE và WebSocket. Bên trong mạng cầu nối Docker nội bộ `unichat-app`, cả 3 container gồm `frontend` Nginx, Core API và AI Service đều chạy bằng tài khoản không đặc quyền `uid 10001`; AI Service chỉ mở cổng nội bộ `8001` kết nối ra Supabase PostgreSQL 15, CloudAMQP, Chroma Cloud và LLM API. Hệ thống tự động cập nhật và quay lui qua `systemd timer`, được kiểm chứng trực tiếp bằng kết quả `docker ps` 3 container `healthy` ở **Hình 5.10** góc phải dưới.

---

## Slide 9 — Lược đồ CSDL cốt lõi & Chuỗi cách ly RBAC 4 bước (Hình 4.8 · ~45 giây)
Về thiết kế dữ liệu và kiểm soát truy cập, **Hình 4.8** bên trái hiển thị 10 thực thể cốt lõi đại diện cho lược đồ **46 bảng chuẩn hóa 3NF**, **74 khóa ngoại**, **49 kịch bản di trú Flyway** cùng bảo mật mức dòng **RLS**. Bên phải là chuỗi cách ly dữ liệu 4 bước: người dùng xác thực **JWT RS256 hạn 15 phút**; Core API kiểm tra vai trò không gian để lập danh sách `D_allowed`; ký **Service JWT nội bộ 60 giây** gắn mã băm thân yêu cầu và `nonce` chống phát lại; và ChromaDB lọc cứng theo `wsId` cùng `D_allowed` trước khi truy vấn vector.

---

## Slide 10 — Quy trình xử lý tài liệu chạy nền (~45 giây)
Ở **Slide 10**, nhóm trình bày ngắn gọn cách hệ thống xử lý khi người dùng tải một tệp tài liệu lên. Thay vì bắt người dùng chờ đợi hoặc làm chậm giao diện, hệ thống kiểm tra định dạng hợp lệ (`PDF`, `DOCX`, `TXT` tối đa `20 MB`), bỏ qua tệp trùng lặp rồi đẩy công việc sang hàng đợi chạy nền **RabbitMQ**. Worker phía sau sẽ đọc văn bản kèm số trang, cắt thành các đoạn vừa đọc có gối đầu nhẹ trong `chunker.py` để không bị đứt ý, rồi lưu vào **ChromaDB** gắn sẵn mã Workspace và mã tài liệu. Nhờ vậy người dùng thao tác mượt ngay sau khi tải lên, và khi hỏi đáp AI vẫn trỏ lại được đúng số trang gốc.

---

## Slide 11 — Luồng hỏi đáp thông minh & kiểm tra trích dẫn (~50 giây)
Sang **Slide 11** là cách hệ thống xử lý khi người dùng đặt câu hỏi. Đầu tiên, bộ phân loại dựa trên luật trong `intent_detector.py` nhận diện dạng câu hỏi ngay trước khi gọi AI: nếu câu hỏi ngoài phạm vi tài liệu thì trả lời từ chối lịch sự luôn để tiết kiệm chi phí. Với các câu hỏi học tập, hệ thống chọn số đoạn cần đọc theo cấu hình trong `strategy_selector.py` — câu hỏi định nghĩa chỉ cần đọc hẹp 6–8 đoạn, còn tóm tắt đọc rộng tới 20 đoạn — đây là các thông số thực nghiệm nhóm tinh chỉnh trong lúc test. Sau khi tìm kiếm kết hợp ngữ nghĩa và từ khóa, nếu bằng chứng chưa đủ rõ thì hệ thống từ chối thay vì đoán; còn khi AI trả lời xong, `citation_validator.py` kiểm tra lại mã tài liệu và số trang trước khi lưu, đồng thời có cơ chế dự phòng sang **DeepSeek** nếu Gemini gặp lỗi.

---

## Slide 12 — Thiết kế UI/UX Mockup & Tiến hóa Design System (Google Stitch · DESIGN.md · ~45 giây)
Trước khi lập trình giao diện Web và Mobile, nhóm thiết kế trước bộ khung giao diện và hệ thống Design System (`DESIGN.md`) trên **Google Stitch** để thống nhất bố cục thanh điều hướng `68px`, lưới `8px`, bảng màu *Academic Precision* và luồng đối chiếu trích dẫn Knowledge Studio. Từ bản phác thảo đó, nhóm tự tay tinh chỉnh sang hệ **CSS semantic token** hỗ trợ Dark Mode, dùng phông `IBM Plex Sans`, nút bo viên thuốc, đồng bộ thuật ngữ *Workspace* và khóa đồng bộ bảng màu giữa Web với Mobile bằng bài kiểm thử tự động `palette-sync.test.ts`. Quý Thầy Cô có thể quét mã QR hoặc bấm liên kết để xem trực tiếp bản thiết kế trên Google Stitch.

---

## Slide 13 — Trình diễn sản phẩm Web SPA, Diễn đàn `@AI` & Admin AI Studio (Hình 5.3, 5.4, 5.7 · ~50 giây)
Đây là giao diện Web SPA đang vận hành tại `unichat.id.vn`, hiện thực từ bảng thiết kế ở Slide 12. Khung lớn bên trái (**Hình 5.4**) là **Knowledge Studio**: khi người dùng bấm vào trích dẫn `[1]` trong câu trả lời, trình xem PDF tự động cuộn thẳng tới **Trang 13** để đối chứng nguyên văn. Hai khung bên phải minh họa **Bảng tin cộng đồng** mới đồng bộ thuật ngữ *Workspace* và gọi trợ lý `@AI` ngay trong bình luận (**Hình 5.3**), cùng trang **Admin AI Studio** giám sát lỗi `429/503` của nhà cung cấp và cổng điều tiết `OPEN / DRAINING` (**Hình 5.7**).

---

## Slide 14 — Ứng dụng Di động Expo, CI/CD & Kịch bản Demo 3 bước (Hình 5.9, 6.1 · ~50 giây)
Bên trái (**Hình 5.9**) là ứng dụng di động **Expo / React Native** gồm 16 màn hình với **406 test case Jest**, lưu token an toàn bằng `expo-secure-store`, hiển thị thẻ trích dẫn trượt ngang và từ chối ngoài phạm vi lịch sự. Bên phải trên (**Hình 6.1**) là đường ống **GitHub Actions CI** với 4/4 bộ kiểm thử mã nguồn đạt **2.167 test case** và 1 cổng kiểm toán CVE phụ thuộc đang được theo dõi. Phía dưới là kịch bản kiểm thử và demo trực tiếp Web kết hợp share screen Mobile theo đúng 3 bước: **(1)** Quản trị dữ liệu danh mục Master Data, Workspace, RBAC và duyệt tài liệu; **(2)** Demo luồng chính hỏi đáp RAG bấm nhảy trang PDF, từ chối ngoài phạm vi và tương tác Mobile trực tiếp; **(3)** Xem kết quả báo cáo trên Admin AI Studio và Audit Logs.

---

## Slide 15 — Kiểm thử tự động & Ghi nhận chịu tải lúc kiểm thử (Hình 6.3 · ~45 giây)
Về kiểm thử hệ thống, hiện mã nguồn có **2.167 bài test tự động** trải trên **307 tệp** để kiểm tra chức năng sau mỗi lần sửa đổi. **Hình 6.3** ghi nhận kết quả đo thử chịu tải trên môi trường kiểm thử của nhóm tại thời điểm chạy test: ở mức **200 kết nối đồng thời** trên API REST có xác thực JWT, Core API đạt trung bình **176,85 yêu cầu/giây**, đỉnh **254 yêu cầu/giây** và chưa ghi nhận lỗi trong lượt chạy; trên kênh **WebSocket STOMP** với **100 kết nối đồng thời**, toàn bộ **1.400 khung tin nhắn** được chuyển phát với độ trễ trung bình **65,32 mili-giây**; cơ chế giới hạn tốc độ cũng chặn **97/100** lượt đăng nhập gửi dồn bằng mã `HTTP 429`.

---

## Slide 16 — Kiểm thử nội bộ chất lượng hỏi đáp trên 120 câu mẫu (Hình 6.4a, 6.4b · ~60 giây)
Để tự kiểm tra chất lượng hỏi đáp trước khi bảo vệ, nhóm tạo **bộ test nội bộ gồm 120 câu hỏi tiếng Việt** trên **3 môn học mẫu** và kiểm tra thủ công thêm **30 câu**. Đây là số liệu ghi nhận tại thời điểm chạy kiểm thử của nhóm: ở **Hình 6.4a** trên 110 mẫu hợp lệ, chế độ mở rộng `EXPANDED` cho tỷ lệ xử lý đúng cao hơn chế độ `STRICT` (**90,9%** so với **73,6%**); trên toàn bộ 120 câu đạt **90,0%**, có trích dẫn ở **96,1%** câu trả lời và từ chối đúng **18/18** câu ngoài phạm vi. Ở **Hình 6.4b**, nhóm Tóm tắt và Ngoài phạm vi đạt **18/18**, còn nhóm Suy luận diễn đạt tự do (**72,2%**) hay từ chối cẩn trọng khi thiếu từ khóa trùng khớp; kiểm tra tay 30 câu không ghi nhận trường hợp bịa nguồn. Những điểm còn hạn chế này được nhóm tổng hợp ở Slide 17.

---

## Slide 17 — Hạn chế hiện tại & Hướng phát triển tiếp theo (Chương 7 · ~45 giây)
Từ kết quả đo kiểm thực tế, nhóm nêu rõ **4 hạn chế hiện tại** và hướng nâng cấp tiếp theo: (1) thay luật biểu thức chính quy ở nhóm Suy luận bằng **bộ phân loại lai PhoBERT / E5** kèm hiệu chỉnh xác suất ngưỡng `Gate`; (2) bổ sung kiểm định suy diễn ngữ nghĩa **RAGAS / NLI** ở mức từng mệnh đề ngoài kiểm tra cấu trúc mã băm; (3) tích hợp **Semantic Caching** cho câu hỏi lặp và **PaddleOCR** cho tài liệu PDF dạng ảnh quét; và (4) mở rộng **STOMP qua Redis / RabbitMQ đa nút** kết hợp khảo sát trải nghiệm **SUS** tại lớp học.

---

## Slide 18 — Tổng kết & Thảo luận cùng Hội đồng (Q&A · ~30 giây)
Tóm lại, đồ án tốt nghiệp của Nhóm N18 với đề tài **UNICHAT - Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG** đã hoàn thành từ thiết kế **46 bảng CSDL**, **2.167 test case tự động**, kiểm tra liêm chính **Turnitin 3%** đến vận hành thực tế tại `unichat.id.vn`, đạt **90,0%** độ chính xác quyết định, chặn **18/18** câu hỏi ngoài phạm vi và **96,1%** trích dẫn hợp lệ. Quý Thầy Cô có thể quét mã QR để trải nghiệm trực tiếp hệ thống và xem mã nguồn GitHub. Nhóm xin trân trọng cảm ơn và kính mong nhận được các câu hỏi góp ý từ Hội đồng!
