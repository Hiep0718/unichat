# Kịch bản Thuyết trình Bảo vệ Đồ án Tốt nghiệp — UniChat (Nhóm N18 · 17 Slides · ~13–15 phút)

> **Hướng dẫn trình bày trên Canva Presenter View:** Toàn bộ kịch bản từng trang dưới đây đã được đồng bộ 1-1 vào mục **Presenter Notes** của cả 17 slide trên Canva ([DAHcZ0mIwGw](https://www.canva.com/design/DAHcZ0mIwGw/Q0oS8gX4-eOMYHAhL2ouKA/edit)) theo đúng luồng trình bày **C4 → Use Case → Activity → Sequence → Kiến trúc 4 tầng → ERD → Adaptive RAG → Sản phẩm → Đánh giá**. Tổng thời lượng chuẩn: **~13 phút 30 giây** (còn ~1,5 phút dự phòng cho demo trực tiếp tại `https://unichat.id.vn` và phần phản biện của Hội đồng).

---

## Slide 1 — Trang bìa (Cover · ~30 giây)
Kính thưa Quý Thầy Cô trong Hội đồng bảo vệ đồ án tốt nghiệp Khoa Công nghệ Thông tin, Trường Đại học Công nghiệp TP. Hồ Chí Minh. Chúng em là **Nhóm N18**, gồm **Nguyễn Thanh Hiệp** và **Hoàng Phi Hùng**, dưới sự hướng dẫn của **ThS. Trần Thế Trung**. Hôm nay nhóm xin trình bày đề tài: **UNICHAT - Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG**, hiện đã triển khai vận hành thực tế trên nền tảng Web và di động tại `unichat.id.vn`.

---

## Slide 2 — Lộ trình trình bày (Presentation Outline · ~25 giây)
Bài trình bày của nhóm gồm 5 phần xuyên suốt 17 slide theo đúng trình tự phân tích và thiết kế hệ thống: (1) Đặt vấn đề, sơ đồ ngữ cảnh C4, ca sử dụng tổng thể và luồng hoạt động hỏi đáp RAG; (2) Sơ đồ tuần tự thực thi đầu-cuối, kiến trúc 4 tầng, lược đồ CSDL cốt lõi và cơ chế cách ly quyền truy cập RBAC; (3) Chi tiết đường ống Adaptive RAG hai giai đoạn; (4) Sản phẩm thực tế trên Web, Mobile và triển khai AWS EC2; (5) Kết quả đo kiểm chịu tải, thực nghiệm 120 câu hỏi và hướng phát triển.

---

## Slide 3 — Đặt vấn đề & Sơ đồ ngữ cảnh C4 Mức 1 (Hình 1.1 · ~50 giây)
Xuất phát từ thực tế học tập đại học, nhóm xác định ba bài toán chính ở cột bên trái: (1) tài liệu mỗi môn chia thành 10–15 tệp PDF nên tìm kiếm `Ctrl+F` rời rạc, khó tổng hợp liên chương; (2) trao đổi hỏi đáp của sinh viên tách rời khỏi học liệu chính thức, thiếu trích dẫn kiểm chứng; và (3) RAG thông thường dùng `Top-K` cố định dễ tạo thông tin sai lệch hoặc lộ dữ liệu chéo giữa các nhóm. **Hình 1.1** bên phải là sơ đồ ngữ cảnh C4 Mức 1 xác định ranh giới hệ thống UniChat cùng các tác nhân (**Người dùng**, **Chủ sở hữu/Biên tập viên**, **Quản trị viên**) và các hệ thống ngoài (**LLM**, **Supabase**, **Chroma Cloud**, **CloudAMQP/SMTP**).

---

## Slide 4 — Phạm vi chức năng & Ca sử dụng tổng thể (Hình 3.1 · ~50 giây)
Để phân định rõ phạm vi chức năng trước khi đi vào luồng xử lý chi tiết, **Hình 3.1** bên phải là sơ đồ Use Case tổng thể với 4 nhóm tác nhân (**Khách vãng lai**, **Người dùng**, **Chủ sở hữu/Biên tập viên**, **Quản trị viên**) và 5 phân hệ nghiệp vụ: Tài liệu, Hỏi đáp RAG, Studio Notes, Diễn đàn `@AI` và WorkChat. Toàn hệ thống gồm **17 phân hệ Web** và **16 màn hình Mobile**, hoạt động theo nguyên tắc bắt buộc: mọi câu trả lời AI đều phải gắn trích dẫn tới đúng trang tài liệu gốc hoặc từ chối sạch sẽ khi thiếu bằng chứng.

---

## Slide 5 — Luồng hoạt động hỏi đáp RAG: Sơ đồ Activity (Hình 4.20 · ~50 giây)
Từ phạm vi Use Case vừa nêu, sơ đồ hoạt động **Hình 4.20** trình bày chi tiết luồng xử lý hỏi đáp RAG qua hai làn **Người dùng** và **Hệ thống UniChat**: (1) Core API xác thực JWT RS256 và lập tập tài liệu hợp lệ `D_allowed` theo vai trò không gian; (2) Bộ phân loại **6 nhóm ý định** chạy dưới **15 mili-giây**, ngắt ngay câu hỏi ngoài phạm vi với **0 lượt gọi LLM**; (3) Rẽ nhánh tại Cổng bằng chứng `S_evidence` để quyết định gửi LLM hay trả `CLARIFY/REFUSE`; và (4) Hậu kiểm toàn bộ `docId`, số trang và mã băm SHA-256 trước khi lưu cơ sở dữ liệu.

---

## Slide 6 — Thực thi RAG đầu-cuối: Sơ đồ Tuần tự (Hình 4.21 · ~60 giây)
Tiếp nối sơ đồ hoạt động, **Hình 4.21** trình bày sơ đồ tuần tự thực thi hỏi đáp RAG theo chuẩn UML ECB qua 7 đường đời: **Người dùng**, **Chat UI**, **Core API**, **PostgreSQL**, **AdaptiveRAG**, **ChromaDB** và **LLM Gateway**. Core API thẩm định quyền RBAC, lập `D_allowed` rồi ký **Service JWT 60 giây** kèm mã băm thân yêu cầu và `nonce` truyền sang AI Service. ChromaDB lọc cứng trước khi tìm kiếm RRF; khối `alt` quyết định sinh luồng SSE tạm từ Gemini 3.5 Flash (`TTFT` 1,35–2,45 giây) và hậu kiểm trích dẫn trước khi lưu, hoặc chuyển dự phòng sang **The Hive DeepSeek** khi gặp lỗi.

---

## Slide 7 — Kiến trúc phân tầng 4 lớp & Cách ly mạng Docker (Hình 4.1 · ~55 giây)
Chuyển từ luồng tuần tự sang bức tranh kiến trúc tổng thể 4 tầng triển khai thực tế: **Tầng I** là Web SPA, Mobile Expo và cổng ngược **Caddy 2 / Nginx** tự động hóa HTTPS, tắt đệm luồng SSE và chặn công khai `/actuator` hay `/internal`; **Tầng II** là Core API Spring Boot 4.1 giữ độc quyền xác thực JWT RS256, phân quyền RBAC và Outbox; **Tầng III** là dịch vụ AI FastAPI 77 mô-đun phi trạng thái nằm hoàn toàn trong mạng nội bộ Docker (cổng 8001, không mở ra Internet); **Tầng IV** kết nối Supabase PostgreSQL 15 & Storage, hàng đợi CloudAMQP RabbitMQ, Chroma Cloud và Gemini 3.5 / The Hive DeepSeek.

---

## Slide 8 — Lược đồ CSDL cốt lõi & Cách ly quyền RBAC 4 bước (Hình 4.7 · ~55 giây)
Về thiết kế dữ liệu và kiểm soát truy cập, **Hình 4.7** bên trái hiển thị 10 thực thể cốt lõi đại diện cho lược đồ **46 bảng chuẩn hóa 3NF**, **74 khóa ngoại**, **49 kịch bản di trú Flyway** cùng bảo mật mức dòng RLS. Bên phải là chuỗi cách ly dữ liệu 4 bước: người dùng xác thực JWT RS256 hạn 15 phút; Core API kiểm tra vai trò không gian để lập danh sách `D_allowed`; ký **Service JWT nội bộ 60 giây** gắn mã băm thân yêu cầu và `nonce` chống phát lại; và ChromaDB lọc cứng theo `wsId` cùng `D_allowed` trước khi truy vấn vector.

---

## Slide 9 — Giai đoạn A: Nạp tài liệu bất đồng bộ & Phân đoạn lai 3 cấp v2.0 (Hình 4.17a · ~50 giây)
Đi sâu vào động cơ Adaptive RAG, Giai đoạn A tách biệt hoàn toàn quá trình nạp và lập chỉ mục tài liệu nặng ra khỏi luồng HTTP phản hồi người dùng. Tệp PDF, DOCX, TXT tối đa 20 MB được kiểm tra chữ ký đầu tệp Magic Bytes, khử trùng lặp bằng SHA-256 và đẩy qua hàng đợi **CloudAMQP RabbitMQ** kèm hàng đợi thư chết DLQ và 3 mức thử lại (`10s / 60s / 300s`). AI Worker trích xuất văn bản giữ nguyên số trang, chuẩn hóa Unicode NFC, chạy bộ phân đoạn lai 3 cấp v2.0 trong ngưỡng 3.000 ký tự kèm gối đầu 2 câu, rồi nhúng vector 768 chiều bằng `multilingual-e5-base` lên ChromaDB gắn nhãn `wsId`, `docId`, `version` và mã băm.

---

## Slide 10 — Giai đoạn B: Truy xuất thích ứng 6 ý định & Kiểm định 2 vòng (Bảng 4.1 & Eq. 4.4 · ~55 giây)
Sang Giai đoạn B khi tiếp nhận câu hỏi tiếng Việt, hệ thống phân loại tất định **6 nhóm ý định** trong chưa đầy **15 mili-giây** trước khi chạm tới vector hay LLM. Nhóm ngoài phạm vi bị ngắt mạch ngay lập tức (**0 lượt gọi**); 5 nhóm học thuật còn lại co giãn `Top-K` từ 6 đến 20 trên bảng ma trận bên phải và hợp nhất vector E5 với khớp từ khóa qua **RRF (`k = 60`)**. Phía dưới cột trái thể hiện hai vòng kiểm định: **Giai đoạn 1** tính điểm bằng chứng `S_ev` so với ngưỡng Gate để chặn sinh suy đoán; **Giai đoạn 2** hậu kiểm `docId`, số trang và SHA-256 trên luồng SSE tạm từ Gemini 3.5 Flash, tự động phát `SSE reset` hoặc chuyển dự phòng DeepSeek khi có sự cố.

---

## Slide 11 — Trình diễn sản phẩm Web SPA, Diễn đàn `@AI` & Admin AI Studio (Hình 5.3, 5.4, 5.7 · ~50 giây)
Đây là giao diện Web SPA đang vận hành tại `unichat.id.vn`. Khung lớn bên trái (**Hình 5.4**) là **Knowledge Studio**: khi người dùng bấm vào trích dẫn `[1]` trong câu trả lời, trình xem PDF tự động cuộn thẳng tới **Trang 13** để đối chứng nguyên văn. Hai khung bên phải minh họa **Bảng tin cộng đồng** cho phép gọi trợ lý `@AI` ngay trong bình luận (**Hình 5.3**) và trang **Admin AI Studio** giám sát lỗi `429/503` cùng cổng điều tiết `OPEN / DRAINING` (**Hình 5.7**).

---

## Slide 12 — Ứng dụng Di động Expo, CI/CD & Triển khai AWS EC2 (Hình 5.9, 5.10, 6.1 · ~50 giây)
Bên trái (**Hình 5.9**) là ứng dụng di động **Expo / React Native** gồm 16 màn hình với **406 ca kiểm thử Jest**, lưu token an toàn bằng `expo-secure-store`, hiển thị thẻ trích dẫn trượt ngang và từ chối ngoài phạm vi lịch sự. Bên phải là bằng chứng vận hành sản xuất: đường ống **GitHub Actions CI** vượt qua toàn bộ 4/4 bộ kiểm thử kèm quét bảo mật Trivy (**Hình 6.1**) và **3 container không đặc quyền** ở trạng thái `healthy` sau Caddy 2 HTTPS trên **AWS EC2** (**Hình 5.10**).

---

## Slide 13 — Kiểm thử tự động & Đo kiểm chịu tải thực tế 200 CCU (Hình 6.3 · ~55 giây)
Toàn bộ hệ thống được bảo vệ bởi **2.167 ca kiểm thử tự động** trên 307 tệp. **Hình 6.3** trình bày kết quả đo kiểm chịu tải thực tế: trên API REST có xác thực JWT ở mức **200 kết nối đồng thời**, Core API đạt thông lượng trung bình **176,85 yêu cầu/giây**, đỉnh **254 yêu cầu/giây** và **0% lỗi**; trên kênh **WebSocket STOMP ở 100 kết nối đồng thời**, hệ thống chuyển phát trọn vẹn **1.400/1.400 khung** với độ trễ đầu-cuối trung bình **65,32 mili-giây**; đồng thời bộ giới hạn tốc độ chặn **97/100** lượt đăng nhập dồn dập bằng mã `HTTP 429`.

---

## Slide 14 — Đánh giá thực nghiệm RAG 120 câu hỏi & Đối chứng ghép cặp A/B (Hình 6.4a · ~60 giây)
Để lượng hóa hiệu quả của cơ chế đề xuất, nhóm xây dựng bộ kiểm chuẩn **120 câu hỏi tiếng Việt** trên 3 học phần thật và thực hiện đối chứng ghép cặp trên 110 câu hợp lệ (**Hình 6.4a**). So với chế độ `STRICT`, chế độ `EXPANDED` nâng độ chính xác quyết định từ **73,6% lên 90,9%**, đạt ý nghĩa thống kê rất cao theo kiểm định chính xác McNemar (`p = 2,1 × 10⁻⁵`). Trên toàn tập 120 câu, hệ thống đạt **90,0%** (Holdout 81 câu đạt **90,1%**; đồng thuận bằng chứng **98,8%**), tỷ lệ hiện diện trích dẫn **96,1%** và chặn đứng **18/18** câu hỏi ngoài phạm vi.

---

## Slide 15 — Phân tích theo 6 nhóm ý định & Kiểm toán thủ công 30 câu (Hình 6.4b · ~55 giây)
Biểu đồ **Hình 6.4b** bên trái phân tách hiệu năng trên từng nhóm ý định: Tổng hợp `SUM` và Ngoài phạm vi `OOS` đạt **18/18 (100%)**, So sánh `CMP` đạt **94,4%**, Định nghĩa và Dữ kiện đạt **87,5%**. Điểm nghẽn chính nằm ở nhóm Suy luận `RSN` (**72,2%**) khi diễn đạt tự do đôi lúc rơi về nhánh mặc định, dẫn tới 12 ca từ chối bảo thủ thay vì suy đoán. Song song, kiểm toán thủ công 30 câu trả lời ghi nhận **80,0% (24/30)** bám trực tiếp từng trang slide, **16,7% (5/30)** kèm ngữ cảnh mở rộng có gắn nhãn và chỉ **3,3% (1/30)** bị cắt ngắn.

---

## Slide 16 — Hạn chế hiện tại & Hướng phát triển tiếp theo (Chương 7 · ~45 giây)
Từ kết quả đo kiểm thực tế, nhóm nêu rõ 4 hạn chế hiện tại và hướng nâng cấp tiếp theo: (1) thay luật biểu thức chính quy ở nhóm Suy luận bằng bộ phân loại lai **PhoBERT / E5** kèm hiệu chỉnh xác suất ngưỡng Gate; (2) bổ sung kiểm định suy diễn ngữ nghĩa **RAGAS / NLI** ở mức từng mệnh đề ngoài kiểm tra cấu trúc mã băm; (3) tích hợp **Semantic Caching** cho câu hỏi lặp và **PaddleOCR** cho tài liệu PDF dạng ảnh quét; và (4) mở rộng STOMP qua **Redis / RabbitMQ** đa nút kết hợp khảo sát trải nghiệm **SUS** tại lớp học.

---

## Slide 17 — Tổng kết & Thảo luận cùng Hội đồng (Q&A · ~30 giây)
Tóm lại, đồ án tốt nghiệp của Nhóm N18 với đề tài **UNICHAT - Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG** đã hoàn thành từ thiết kế **46 bảng CSDL**, **2.167 ca kiểm thử tự động**, kiểm tra liêm chính **Turnitin 4%** đến vận hành thực tế tại `unichat.id.vn`, đạt **90,0%** độ chính xác quyết định, chặn **18/18** câu hỏi ngoài phạm vi và **96,1%** trích dẫn hợp lệ. Quý Thầy Cô có thể quét mã QR để trải nghiệm trực tiếp hệ thống và xem mã nguồn GitHub. Nhóm xin trân trọng cảm ơn và kính mong nhận được các câu hỏi góp ý từ Hội đồng!
