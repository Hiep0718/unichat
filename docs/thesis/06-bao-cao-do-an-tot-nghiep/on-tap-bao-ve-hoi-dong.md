# Tài Liệu Ôn Tập Bảo Vệ Đồ Án Tốt Nghiệp — UniChat (Nhóm N18 · IUH 2026)

> **Đề tài:** *UNICHAT — Nền Tảng Quản Trị Và Tương Tác Tài Liệu Học Tập Ứng Dụng Công Nghệ RAG*  
> **Nhóm thực hiện:** Nguyễn Thanh Hiệp (22641211) · Hoàng Phi Hùng (22639861) | **GVHD:** ThS. Trần Thế Trung | **Demo live:** `https://unichat.id.vn`  
> **Tài liệu đối chiếu:** [Bao-cao KLTN](./bao-cao-do-an-tot-nghiep-unichat.docx) · [Kịch bản 18 Slide](./speaker-notes-vi.md) · [Kho Bằng Chứng (INDEX.html)](./bang-chung-bao-ve/INDEX.html)

---

## 1. Tóm tắt dự án trong 30 giây (Elevator Pitch)

- **3 bài toán thực tế:** (1) Tài liệu một môn học chia lẻ 10–15 tệp PDF, `Ctrl+F` không tra cứu chéo hay nhảy trang được; (2) Hỏi đáp trên nhóm chat bị tách rời khỏi giáo trình, lặp lại câu hỏi, thiếu trích dẫn kiểm chứng; (3) RAG cơ bản dùng `Top-K` cố định dễ sinh suy đoán sai và tiềm ẩn rò rỉ dữ liệu giữa các không gian môn học.
- **3 đóng góp cốt lõi của UniChat:**
  1. **Không gian học liệu hợp nhất đa nền tảng:** Web SPA (`React 19.3`, 17 phân hệ) + Mobile App (`Expo 58`, 16 màn hình / 23 route) tích hợp Knowledge Studio (PDF Viewer `#page=n`), Studio Notes, Diễn đàn hỏi đáp gọi `@AI` và WorkChat WebRTC.
  2. **Pipeline Adaptive RAG 2 vòng kiểm định:** Phân loại 6 nhóm ý định tiếng Việt dưới 15 ms (chặn ngay câu hỏi ngoài phạm vi với 0 lượt gọi LLM), co giãn `Top-K` kết hợp RRF (`k = 60`), chặn sinh trước bằng `Evidence Gate` và hậu kiểm trích dẫn (`docId`, vị trí trang, SHA-256) qua `Citation Validator`.
  3. **Cách ly phân quyền tuyệt đối ở Control Plane:** Core API giữ độc quyền xác thực RBAC và lập danh sách tài liệu hợp lệ `D_allowed`; Private AI Service phi trạng thái nằm trong mạng Docker nội bộ, ChromaDB lọc cứng theo `wsId ∧ docId ∈ D_allowed`.

---

## 2. Kiến trúc hệ thống & Bảo mật (Slides 3, 6, 7, 8, 9)

- **Kiến trúc Container C4 Mức 2 (`Hình 4.1`) & Cô lập mạng (`Hình 4.7`):**
  - **Edge / Gateway:** `unichat-caddy` (`caddy:2-alpine`) tự động cấp chứng chỉ TLS Let's Encrypt tại `unichat.id.vn`, tắt gom đệm (`flush_interval -1`) cho luồng SSE/WSS; container `frontend` (`Nginx 1.27-alpine`, giới hạn 128 MB RAM) phục vụ Web SPA và chặn công khai `/actuator` lẫn `/internal` (trả `HTTP 404`).
  - **Control Plane (`core-api` — Spring Boot 4.1.0, Java 21, 1 GB RAM, 31 Controller):** Cổng `127.0.0.1:8082`. Nắm **độc quyền** xác thực, kiểm tra RBAC 3 vai trò (`OWNER / EDITOR / VIEWER`), quản lý duyệt đóng góp tài liệu (`7` trạng thái `DocumentStatus`), lập tập `D_allowed`, làm STOMP Broker (`/ws/work-chat`) và điều phối Transactional Outbox.
  - **Data Plane (`ai-service` — FastAPI 0.139 / Python 3.13.14, 2 GB RAM, 77 mô-đun nghiệp vụ):** Chỉ mở cổng nội bộ `:8001` trong mạng cầu nối Docker `unichat-app` (không mở ra Internet). Không bao giờ tự truy vấn quyền người dùng trong DB.
  - **Managed Cloud:** Supabase PostgreSQL 15 + Supabase Storage (tệp `<= 20 MB`), CloudAMQP RabbitMQ 3.13 (AMQPS), Chroma Cloud (`v1.5.9`, index HNSW cosine), SMTP STARTTLS (`:587`) và LLM Gateway (Gemini chính/phụ → dự phòng The Hive `deepseek-v4.1-flash-1017`).
- **Chuỗi cách ly dữ liệu 4 bước (Zero Cross-Workspace Leak):**
  1. Người dùng gửi Access Token **JWT RS256** (hạn 15 phút; Refresh Token opaque mã hóa SHA-256 xoay vòng, phát hiện dùng lại thu hồi toàn chuỗi; mật khẩu băm **Argon2id** mặc định + tương thích `BCrypt` qua `DelegatingPasswordEncoder`; CSRF + `RateLimitService` 5 lượt/phút/IP ở `/login`).
  2. Core API kiểm tra vai trò thành viên Workspace trong PostgreSQL và tạo tập `D_allowed`.
  3. Core API ký **Service JWT nội bộ (RS256, hạn 60 giây)** gắn kèm mã băm SHA-256 thân request và `nonce` chống phát lại (lưu vết phát lại trong DB) rồi gọi sang `ai-service`.
  4. ChromaDB thực thi pre-filter bắt buộc `(wsId = W) ∧ (docId ∈ D_allowed)` trước khi tìm vector; trước khi ghi tin nhắn vào DB, Core API **tái kiểm tra quyền thành viên** thêm một lần nữa (ngừa trường hợp user bị thu hồi quyền ngay khi AI đang stream).

---

## 3. Cơ sở dữ liệu & Xử lý bất đồng bộ (Slides 8, 9, 10, 14, 17)

- **CSDL quan hệ PostgreSQL 15:** **46 bảng** chuẩn hóa 3NF chia 5 miền nghiệp vụ, **74 khóa ngoại**, **49 kịch bản di trú Flyway**, áp dụng Row-Level Security (RLS). Xem sơ đồ tổng quan 10 bảng cốt lõi tại `Hình 4.8`.
- **Nạp học liệu bất đồng bộ qua CloudAMQP RabbitMQ:** Upload PDF/DOCX/TXT (`<= 20 MB`) được kiểm tra chữ ký đầu tệp (*Magic Bytes*), chống trùng lặp bằng SHA-256, đẩy vào hàng đợi `unichat.ingestion.queue` (kèm `result.queue` và hàng đợi lỗi `dlq`).
- **Tóm tắt đa tài liệu toàn Workspace (Transactional Outbox Saga):** Core API ghi bảng outbox cùng giao dịch DB; worker đẩy job qua RabbitMQ với **3 mức thử lại trễ (`10s / 60s / 300s`)** trước khi vào DLQ, đảm bảo không mất thông điệp khi dịch vụ AI tạm gián đoạn.
- **WorkChat & WebRTC (`STOMP 1.2`):** WebSocket thuần tại `/ws/work-chat` hỗ trợ chat 1–1 / nhóm, phát sóng `@AI` theo thời gian thực và truyền tín hiệu SDP/ICE cho gọi thoại/video WebRTC. Đánh đổi kiến trúc đã nêu rõ ở Chương 7: bản hiện tại dùng in-memory STOMP broker (đơn nút), nâng cấp ngang sẽ gắn RabbitMQ STOMP Relay hoặc Redis Pub/Sub.

---

## 4. Pipeline Adaptive RAG 2 giai đoạn — Ma trận & Công thức cần thuộc (Slides 5, 6, 10, 11)

### Giai đoạn A — Nạp & Phân đoạn lai 3 cấp v2.0 (`Hình 4.10a`)
1. Trích xuất văn bản giữ nguyên số trang/vị trí bằng `pypdf 6.14.2`, `python-docx 1.2.0` + `defusedxml 0.7.1`, chuẩn hóa tiếng Việt **Unicode NFC**.
2. Bộ phân đoạn lai 3 cấp (`chunker.py`): tách theo **Đề mục → Đoạn văn → Câu**, ngưỡng tối đa **3.000 ký tự**, gộp đoạn quá ngắn **< 200 ký tự**, gối đầu **2 câu** giữa các chunk để không đứt ngữ cảnh.
3. Nhúng vector **768 chiều** chuẩn hóa L2 bằng `intfloat/multilingual-e5-base` vào collection `unichat_chunks_v2` kèm metadata `wsId`, `docId`, `version`, `locator` và `SHA-256`.

### Giai đoạn B — Truy xuất thích ứng & Kiểm định 2 vòng (`Bảng 4.1` · `strategy_selector.py`)
1. **Bộ phân loại 6 ý định tiếng Việt (`< 15 ms`):** Chuẩn hóa câu hỏi và đối chiếu luật cú pháp. Nếu rơi vào `OUT_OF_SCOPE` (thời tiết, bóng đá, ẩm thực…) → trả lời từ chối ngay với **0 lượt tìm vector, 0 lượt gọi LLM**.
2. **Ma trận 5 tham số v2 theo ý định (`Bảng 4.1` — cần nhớ chính xác 3 cột giữa):**

| Nhóm ý định | Dấu hiệu tiếng Việt | `Top-K` | `Floor` | `Gate` | Max chunks |
|---|---|---:|---:|---:|---:|
| `DEFINITION` (Định nghĩa) | *là gì, định nghĩa, khái niệm* | **6** | **0,72** | **0,74** | 5 |
| `FACT` (Dữ kiện) | *ai, khi nào, bao nhiêu, cú pháp* | **8** | **0,70** | **0,72** | 6 |
| `COMPARISON` (So sánh) | *so sánh, khác nhau, giống nhau* | **14** | **0,64** | **0,68** | 10 |
| `SUMMARY` (Tóm tắt) | *tóm tắt, tổng quan, ý chính* | **20** | **0,58** | **0,64** | 14 |
| `REASONING` (Suy luận) | *tại sao, vì sao, nguyên nhân, tác động* | **14** | **0,62** | **0,68** | 10 |
| `OUT_OF_SCOPE` | Ngoài phạm vi học thuật | **0** | — | **Bypass** | 0 |

*(Với `COMPARISON`, hệ thống tách khía cạnh "A vs B" truy xuất song song rồi hợp nhất.)*

3. **Truy xuất lai & Hợp nhất RRF (`k = 60`):** Kết hợp điểm tương đồng vector E5 và khớp từ khóa (lexical overlap).
4. **Vòng 1 — Cổng bằng chứng (`Evidence Gate`, Eq. 4.4):**
   $$S_{\text{evidence}} = 0{,}50 \cdot s_{\text{top}} + 0{,}30 \cdot s_{\text{mean3}} + 0{,}20 \cdot s_{\text{cov}}$$
   Nếu $S_{\text{evidence}} < \text{Gate}$ → rẽ nhánh trả `CLARIFY` hoặc `REFUSE`, **ngắt không gọi LLM** để tránh đoán bừa.
5. **Vòng 2 — Stream SSE tạm & `Citation Validator`:** Model sinh JSON có cấu trúc; bộ kiểm tra hậu kiểm từng trích dẫn (`docId ∈ D_allowed`, định dạng `locator` hợp lệ, khớp `SHA-256` đoạn trích). Nếu trích dẫn lỗi → phát **`SSE reset`** và thử lại; nếu chế độ Mở rộng (`EXPANDED`) có phần kiến thức ngoài giáo trình → gắn nhãn bắt buộc *"Kiến thức mở rộng, chưa được tài liệu kiểm chứng"*; nếu LLM chính lỗi `429/503/504` → chuyển dự phòng tự động.

---

## 5. Bảng "Số liệu vàng" cần nhớ (Khớp 100% Báo cáo – Slide – Kho Bằng Chứng)

| Hạng mục | Chỉ số chính xác | Nơi chứng minh (`bang-chung-bao-ve/`) |
|---|---|---|
| **Quy mô mã nguồn & DB** | `46` bảng, `74` FK, `49` Flyway · `31` Controller · `77` mô-đun AI · `17` phân hệ Web · `16` màn hình Mobile (`23` route) | Báo cáo Chương 4–5 + [INDEX.html](./bang-chung-bao-ve/INDEX.html) |
| **Kiểm thử tự động & CI** | **2.132 unit/API + 35 PostgresITs = 2.167 test case / 307 tệp** (`100` Core·`612`, `47` AI·`441` / `80,36%`, `97` Web·`673`, `63` Mobile·`406`) + `9+9` Playwright E2E · 5 job CI | [Hình 6.1](./bang-chung-bao-ve/01-automation-tests-va-ci/hinh-6.1-ci-github-actions-va-4-bo-test.png) · [Playwright HTML](./bang-chung-bao-ve/01-automation-tests-va-ci/playwright-html-report.html) |
| **Load Test Core API & STOMP** | `GET /workspaces` **200 CCU**: `2.771/2.771` OK (**0% lỗi**), TB **176,85 req/s** (đỉnh **254 req/s**), P50 `934,55 ms` · STOMP **100 CCU**: **1.400/1.400** sự kiện (`0%` mất), TB **65,32 ms** · Login burst: chặn **97/100** `HTTP 429` | [Hình 6.3](./bang-chung-bao-ve/02-load-test-va-stress-test/hinh-6.3-load-test-200ccu-stomp-100ccu.png) · [JSON gốc](./bang-chung-bao-ve/02-load-test-va-stress-test/loadtest-results-raw.json) |
| **RAG Concurrency (Stress Test)** | Retrieval+Gate `C=1..20`: **0% lỗi** (đỉnh `11,83 QPS` @ `C=10`) · E2E SSE: **0% lỗi** ở `C=1..5`, đỉnh `49,25 q/phút` (10% `429`) @ `C=10`, 60% `429` @ `C=20` | [Biểu đồ & JSON Exp3](./bang-chung-bao-ve/02-load-test-va-stress-test/exp3-rag-concurrency-summary.json) |
| **Benchmark RAG 120 câu (27/09)** | `120` câu / 3 môn (`OOP 87,5%`, `MongoDB 95,0%`, `QLDA 87,5%`; `39` Dev / `81` Holdout; đồng thuận gán nhãn **κ = 0,84**) · **Acc_dec 90,0%** (Holdout **90,1%**, đồng thuận bằng chứng **98,8%**), **CPR 96,1%**, **OOS 18/18**, TB batch `34,47 s` (`TTFT 1,35–2,45 s`) | [Benchmark HTML](./bang-chung-bao-ve/03-rag-benchmark-120-cau/benchmark-report.html) · [120 câu gốc](./bang-chung-bao-ve/03-rag-benchmark-120-cau/golden-dataset-120-cau.json) |
| **Đối chứng Paired A/B & Audit** | Paired (`n=110`): `STRICT` **73,6%** → `EXPANDED` **90,9%** (`+17,3` đpt, McNemar **p = 2,1×10⁻⁵**) · 6 ý định: `SUM/OOS` `18/18`, `CMP` `94,4%`, `DEF/FACT` `87,5%`, `RSN` **72,2%** (12 trường hợp từ chối bảo thủ) · Audit 30 câu: **80,0%** (24/30) trực tiếp, **16,7%** (5/30) mở rộng có nhãn, **3,3%** (1/30) cắt ngắn (**0** bịa nguồn) · **Turnitin 3%** | [Hình 6.4a](./bang-chung-bao-ve/03-rag-benchmark-120-cau/hinh-6.4a-paired-ab-mcnemar.png) · [Audit N=30](./bang-chung-bao-ve/03-rag-benchmark-120-cau/slide15-audit-30-cau-donut.png) · [Turnitin Receipt](./bang-chung-bao-ve/05-liem-chinh-hoc-thuat-turnitin/turnitin-receipt-nhom-18.pdf) |

---

## 6. 12 câu hỏi phản biện "tủ" của Hội đồng & Cách trả lời gọn 20–30 giây

1. **UniChat khác gì so với việc sinh viên gửi thẳng file PDF vào ChatGPT hoặc dùng RAG cơ bản?**  
   *Trả lời:* Có 3 khác biệt kỹ thuật rõ ràng: (1) ChatGPT/Naive RAG dùng `Top-K` cố định dễ sót ngữ cảnh hoặc suy diễn; UniChat phân loại 6 ý định dưới 15 ms để co giãn `Top-K` 0–20 và chặn sớm câu ngoài phạm vi; (2) Mọi câu trả lời phải qua 2 vòng (`Evidence Gate` trước khi sinh và `Citation Validator` kiểm `docId`/trang/SHA-256 sau khi sinh), hỗ trợ bấm `[1]` nhảy đúng trang PDF; (3) Có quản trị Workspace đa người dùng, RBAC 3 vai trò và diễn đàn `@AI` gắn trực tiếp học liệu môn học.
2. **Làm sao đảm bảo sinh viên nhóm A không hỏi nhầm hoặc lộ đoạn trích tài liệu của nhóm B trong cùng ChromaDB?**  
   *Trả lời:* Nhờ cô lập 4 lớp: `ai-service` không kết nối trực tiếp DB người dùng và không mở port công khai (`8001` chỉ nội bộ Docker). Mọi request phải qua `core-api` kiểm tra quyền trên PostgreSQL để lập danh sách `D_allowed`, ký vào **Service JWT hạn 60 giây** (có body hash + `nonce`), và ChromaDB lọc cứng điều kiện `where: (wsId = W) ∧ (docId ∈ D_allowed)` trước khi tìm vector.
3. **Nếu người dùng đang giữa lúc stream câu trả lời mà bị Admin hoặc Owner xóa khỏi Workspace thì sao?**  
   *Trả lời:* Core API kiểm tra quyền **hai lần**: lần đầu trước khi gọi `ai-service` để lập `D_allowed`, và lần hai ngay sau khi `ai-service` trả kết quả, **trước khi lưu tin nhắn xuống PostgreSQL và trả về client**. Nếu quyền đã bị thu hồi, phiên lưu bị từ chối bằng `HTTP 403`.
4. **Tại sao không dùng LLM hay PhoBERT để phân loại 6 nhóm ý định mà dùng luật cú pháp (`regex`)?**  
   *Trả lời:* Đó là đánh đổi chủ đích về độ trễ và kiểm soát nhánh OOS: bộ luật cú pháp chạy tất định dưới **15 ms** và không tốn thêm lượt gọi LLM (đã chặn `18/18` câu OOS với 0 lượt gọi). Tuy nhiên nhược điểm thể hiện rõ ở nhóm Suy luận `REASONING` (`72,2%`) khi người dùng hỏi tự do không có từ khóa (*tại sao, nguyên nhân…*) — đây chính là hạng mục nâng cấp số 1 ở Slide 17 bằng mô hình lai **PhoBERT / E5**.
5. **Tại sao chế độ `EXPANDED` lên tới `90,9%` so với `73,6%` của `STRICT` — có phải do mở rộng rồi để AI tự bịa thêm kiến thức không?**  
   *Trả lời:* Không. `STRICT` bị tụt điểm chủ yếu vì từ chối quá mức trên câu hỏi đòi hỏi tổng hợp vượt ngoài vài đoạn ngắn trên slide, trong khi `EXPANDED` vẫn phải vượt qua `Evidence Gate` và vẫn kiểm tra trích dẫn tài liệu gốc — điểm **tỉ lệ hiện diện trích dẫn CPR còn tăng từ `84,7%` lên `95,9%`**. Phần kiến thức bổ sung (5/30 mẫu khi audit) luôn được `Citation Validator` tách riêng kèm nhãn cảnh báo không dùng tài liệu làm bình phong.
6. **Vì sao trong Slide 11 ghi TTFT `1,35–2,45 giây`, nhưng Slide 17 lại ghi độ trễ batch trung bình `34,47 giây`?**  
   *Trả lời:* Hai số đo hai khái niệm khác nhau: **TTFT (`1,35–2,45 s`)** là thời gian chờ tới token đầu tiên hiển thị cho người dùng khi stream SSE từng câu đơn lẻ; còn **`34,47 s`** là độ trễ hoàn tất toàn bộ câu trả lời dài qua kịch bản Playwright E2E đo cả thời gian render DOM/PDF và chu trình batch 240 lượt ngày 27/09/2026 (khi tắt `reasoning_effort=none` qua API ở Đợt 2 chỉ còn `5,02–10,08 s`). *Mở [benchmark-metrics-hybrid-expanded.json](./bang-chung-bao-ve/03-rag-benchmark-120-cau/benchmark-metrics-hybrid-expanded.json) nếu cần đối chứng.*
7. **Nhìn trên ảnh GitHub Actions CI (`Hình 6.1`, Slide 14) thấy job thứ 5 `dependency-audit-policy` bị dấu `X` đỏ, hệ thống có lỗi không?**  
   *Trả lời:* Cả **4/4 bộ kiểm thử mã nguồn** (`mobile`, `frontend`, `core-api` gồm `35` PostgresIT trên PostgreSQL 18, `ai-service`) đều xanh **100%** (`2.167` test case). Job thứ 5 `dependency-audit-policy` báo đỏ là do chủ động siết chính sách kiểm toán phát hiện CVE ở một gói phụ thuộc bắc cầu phục vụ khâu đóng gói thượng nguồn, không tác động luồng chạy runtime và đã được đưa vào tệp ngoại lệ/theo dõi trong repo. *Mở ảnh lớn ở [INDEX.html](./bang-chung-bao-ve/INDEX.html) → nhóm `01`.*
8. **Nếu nhiều người hỏi AI cùng lúc thì điểm nghẽn nằm ở đâu (`Stress Test`)?**  
   *Trả lời:* Nhóm đã tách riêng bài đo Stress Test (`Exp3` trong kho bằng chứng): riêng tầng **Retrieval + Evidence Gate chịu tải tốt tới `C = 20` với `0%` lỗi** (đỉnh `11,83 QPS` ở `C=10`), nhưng **toàn trình SSE E2E** chỉ ổn định `0%` lỗi tới `C = 5`, lên `C = 10` bắt đầu dính `10%` `HTTP 429` và `C = 20` dính `60%` `429` do giới hạn tốc độ (rate-limit) của nhà cung cấp LLM bên ngoài — đó là lý do kiến trúc có nhiều API key, cơ chế `OPEN / DRAINING` ở Admin AI Studio và nhánh dự phòng sang The Hive DeepSeek.
9. **Trên Slide ghi `Gemini 3.5 Flash`, nhưng khi demo live trên `unichat.id.vn` badge hiện model khác (`gemini-3.6-flash` / `deepseek-v4.1-flash-1017`) thì giải thích sao?**  
   *Trả lời:* `Gemini 3.5 Flash` là cấu hình tại thời điểm chạy thực nghiệm benchmark 27/09/2026 để giữ cố định số liệu trong báo cáo. Nhờ LLM Gateway tách biệt cấu hình qua biến môi trường (`GEMINI_MODEL`, `GEMINI_SECONDARY_MODEL`, fallback sang `HIVE_MODEL`), môi trường production hiện tại linh hoạt dùng model mới hơn và tự chuyển dự phòng khi Google Free tier quá tải (`503/504`) mà không sửa đổi kiến trúc RAG.
10. **Tại sao WorkChat dùng in-memory STOMP broker mà không dùng Redis Pub/Sub ngay từ đầu?**  
    *Trả lời:* Theo mục tiêu triển khai 1 máy chủ AWS EC2 (`docker-compose`), dùng Spring In-Memory STOMP Broker đáp ứng mượt `100 CCU` đạt `1.400/1.400` sự kiện với độ trễ trung bình `65,32 ms` mà không phải gánh thêm container Redis gây áp lực RAM trên instance EC2. Khi mở rộng đa nút ngang chỉ cần bật `StompBrokerRelay` trỏ vào CloudAMQP RabbitMQ đang có sẵn hoặc Redis.
11. **Nếu sinh viên tải lên file PDF là ảnh chụp/scan không có text layer thì hệ thống xử lý thế nào?**  
    *Trả lời:* Giai đoạn trích xuất (`pypdf`) sẽ phát hiện lượng ký tự hợp lệ dưới ngưỡng và báo trạng thái xử lý phù hợp thay vì lập chỉ mục văn bản rác; hiện tại chưa tích hợp OCR ảnh quét nên nhóm đã ghi nhận thẳng vào Slide 17 hướng phát triển là tích hợp **PaddleOCR**.
12. **Nếu lúc lên bục demo live mạng hội trường mất hoặc API Gemini bị nghẽn `503` thì xử lý thế nào?**  
    *Trả lời:* Phương án 1: LLM Gateway tự chuyển sang model dự phòng (`gemini-2.5-flash` hoặc `deepseek-v4.1-flash-1017`). Phương án 2: Mở sẵn video demo thực tế (`demo-videos/`) và bộ báo cáo tương tác offline [INDEX.html](./bang-chung-bao-ve/INDEX.html) + [benchmark-report.html](./bang-chung-bao-ve/03-rag-benchmark-120-cau/benchmark-report.html) không phụ thuộc Internet.
13. **Nhóm sử dụng Google Stitch cho mockup ở Slide 12 — có phải dùng AI làm toàn bộ giao diện thay cho sinh viên tự code không?**  
    *Trả lời:* Không. Google Stitch chỉ được dùng ở giai đoạn phác thảo khung bố cục (`wireframe`, thanh điều hướng `68px`, lưới `8px`) và định hướng bảng màu khởi đầu trong `DESIGN.md`. Toàn bộ giao diện thực tế (`17` phân hệ Web React 19 và `16` màn hình Mobile Expo) được nhóm tự tái cấu trúc thủ công sang hệ **CSS semantic tokens**, bổ sung Dark Mode, phông `IBM Plex Sans`, nút bo viên thuốc, đồng bộ thuật ngữ *Workspace*, tự tay kết nối API/SSE/STOMP và viết bài kiểm thử `palette-sync.test.ts` để khóa đồng bộ màu giữa Web và Mobile.

---

## 7. Checklist 5 phút trước khi bước lên bảo vệ

1. **Mở sẵn 4 tab & thiết bị kết nối:**
   - **Tab 1:** Canva **Presenter View** ([DAHcZ0mIwGw](https://www.canva.com/design/DAHcZ0mIwGw/Q0oS8gX4-eOMYHAhL2ouKA/edit) · [Link chia sẻ](https://canva.link/ddlx2bnlj6ne2y7)).
   - **Tab 2:** `https://unichat.id.vn` — đăng nhập sẵn tài khoản test vào Workspace *Lập trình hướng đối tượng* hoặc *MongoDB Basic*.
   - **Tab 3:** [bang-chung-bao-ve/INDEX.html](./bang-chung-bao-ve/INDEX.html) + tab dự án Google Stitch ([Stitch Project](https://stitch.google.com/projects/13367738979289425854), nhớ bật chế độ xem công khai *Anyone with the link can view*).
   - **Mobile Share Screen:** Chuẩn bị điện thoại thật mở sẵn app UniChat Expo (đã đăng nhập cùng tài khoản hoặc tài khoản sinh viên) và kết nối chiếu màn hình (scrcpy / AirPlay / cáp USB) để demo song song với Web.
2. **Kịch bản Test & Demo 3 bước (Web + Mobile Share Screen):**
   - **Bước 1 — Quản trị dữ liệu danh mục (Master Data):** Giới thiệu nhanh danh sách Workspace, phân quyền 3 vai trò RBAC (`Owner / Editor / Member`), phê duyệt/quản lý tài liệu PDF/DOCX và quản trị người dùng Admin.
   - **Bước 2 — Demo luồng chính (Web + Mobile Share Screen):** Hỏi 1 câu định nghĩa/so sánh trên Web Knowledge Studio và bấm trích dẫn `[1]` để PDF tự cuộn đúng trang; hỏi `"Thời tiết hôm nay thế nào?"` để hiện từ chối OOS trong tích tắc; hỏi `@AI` trên Community Feed; sau đó **thao tác trực tiếp trên màn hình Mobile đang share screen** để chứng minh dữ liệu đồng bộ và câu trả lời có thẻ trích dẫn trượt ngang.
   - **Bước 3 — Kết quả & Báo cáo:** Mở trang **Admin AI Studio** xem chỉ số `429/503` và trạng thái cổng `OPEN / DRAINING`, xem **Audit Logs** và đối chiếu nhanh số liệu bộ chuẩn `120` câu hỏi trong `INDEX.html`.
3. **Phân vai Nhóm N18 (~13 phút trình bày + ~2 phút demo):**
   - **Người 1 (Slides 1–9 · ~6 phút):** Trang bìa & Thành viên (`50/50`) → Lý do chọn đề tài & C4 Context → Phạm vi & Use Case → Activity → Sequence → C4 Container → Triển khai AWS EC2 (`Hình 4.7`) → ERD & RBAC 4 bước.
   - **Người 2 (Slides 10–18 · ~7 phút + Demo 3 bước):** Giai đoạn A & B → Mockup Google Stitch & `DESIGN.md` → Sản phẩm Web, Mobile & Kịch bản Demo 3 bước → Automation & Load Test → Đánh giá RAG 120 câu, 6 ý định & Audit 30 câu → Hạn chế & Tổng kết Q&A.
4. **Nhắc miệng lúc nói:** Tránh đọc nguyên văn từng dấu phẩy; **không đọc chữ "ca"** ("ca kiểm thử", "ca sử dụng") — hãy đọc **"test case"**, **"Use Case"**, **"trường hợp"**, **"mẫu lỗi"**, **"thành phần (lifeline)"** cho tự nhiên như đang trao đổi kỹ thuật.

