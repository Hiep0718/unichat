# Kho Bằng Chứng Bảo Vệ Đồ Án Tốt Nghiệp — UniChat (Nhóm N18)

Thư mục này gom toàn bộ bản sao bằng chứng kiểm thử tự động, đo kiểm chịu tải (load/stress test), đánh giá RAG 120 câu, vận hành AWS EC2 và liêm chính học thuật Turnitin phục vụ trình chiếu nhanh khi Hội đồng hỏi đáp.

> **Cách mở nhanh nhất khi bảo vệ:** Nhấp đúp [INDEX.html](./INDEX.html) để mở bảng điều khiển offline trên Chrome/Edge (bấm vào từng ảnh để phóng to toàn màn hình hoặc bấm nút mở thẳng báo cáo HTML / JSON / PDF / log).

## Bảng tra cứu nhanh theo câu hỏi Hội đồng

| Chủ đề / Slide | Số liệu trên slide | Đường dẫn mở nhanh |
|---|---|---|
| **CI/CD & 4 bộ Test (Slide 14–15)** | 2.132 unit/API + 35 PostgresITs = 2.167 ca đạt / 307 tệp (100 Core · 612, 47 AI · 441, 97 Web · 673, 63 Mobile · 406) + 9+9 Playwright E2E; cổng `dependency-audit-policy` cảnh báo CVE gói đóng gói thượng nguồn (không ảnh hưởng runtime) | [hinh-6.1-ci-github-actions-va-4-bo-test.png](./01-automation-tests-va-ci/hinh-6.1-ci-github-actions-va-4-bo-test.png) |
| **Playwright E2E Report (Slide 15)** | Báo cáo HTML tương tác kèm log Playwright & Accessibility | [playwright-html-report.html](./01-automation-tests-va-ci/playwright-html-report.html) |
| **Log chi tiết từng bộ test** | Raw output của JUnit/Maven, pytest, Vitest, Jest | [01-automation-tests-va-ci/logs/](./01-automation-tests-va-ci/logs/) |
| **Load Test 200 CCU & STOMP (Slide 15)** | REST 200 CCU: 176,85 req/s (đỉnh 254, 0% lỗi); STOMP 100 CCU: 1.400/1.400 (65,32 ms); 97/100 login 429 | [hinh-6.3-load-test-200ccu-stomp-100ccu.png](./02-load-test-va-stress-test/hinh-6.3-load-test-200ccu-stomp-100ccu.png) · [loadtest-results-raw.json](./02-load-test-va-stress-test/loadtest-results-raw.json) |
| **Stress Test RAG Concurrency** | Retrieval+Gate C=1..20 (0% lỗi, đỉnh 11,83 QPS); E2E SSE C=1..20 | [rag-concurrency-va-naive-comparison.png](./02-load-test-va-stress-test/rag-concurrency-va-naive-comparison.png) · [exp3-rag-concurrency-summary.json](./02-load-test-va-stress-test/exp3-rag-concurrency-summary.json) |
| **Ma trận Bảng 4.1 v2 (Slide 11)** | Top-K / Floor / Gate: DEF 6/0,72/0,74 · FACT 8/0,70/0,72 · CMP 14/0,64/0,68 · SUM 20/0,58/0,64 · RSN 14/0,62/0,68 · OOS 0 | [strategy-selector-v2.py](./03-rag-benchmark-120-cau/strategy-selector-v2.py) |
| **RAG Benchmark 120 câu (Slide 16)** | 90,0% (N=120), Holdout 90,1% (n=81), Đồng thuận 98,8%, Paired 73,6% → 90,9% (p=2,1×10⁻⁵), 96,1% CPR, 18/18 OOS, TB 34,47 s, κ = 0,84 | [benchmark-report.html](./03-rag-benchmark-120-cau/benchmark-report.html) · [hinh-6.4a-paired-ab-mcnemar.png](./03-rag-benchmark-120-cau/hinh-6.4a-paired-ab-mcnemar.png) · [hinh-6.4b-6-intent-breakdown.png](./03-rag-benchmark-120-cau/hinh-6.4b-6-intent-breakdown.png) |
| **Kiểm toán thủ công 30 câu (Slide 16)** | 80,0% (24/30) trực tiếp, 16,7% (5/30) mở rộng có nhãn, 3,3% (1/30) cắt ngắn · 12 ca từ chối bảo thủ (RSN 72,2%, CMP 94,4%) | [slide15-audit-30-cau-donut.png](./03-rag-benchmark-120-cau/slide15-audit-30-cau-donut.png) · [doi-chieu-so-lieu-va-phan-bien.md](./03-rag-benchmark-120-cau/doi-chieu-so-lieu-va-phan-bien.md) |
| **Kiến trúc & AWS EC2 (Slide 4, 7–8, 13–14)** | 46 bảng · 74 FK · 49 Flyway · 31 Controller · 77 mô-đun AI · 17 phân hệ Web · 16 màn hình Mobile · 3 container `healthy` + Caddy 2 HTTPS tại `unichat.id.vn` | [hinh-5.10-aws-ec2-containers-healthy.png](./04-trien-khai-aws-ec2-va-san-pham/hinh-5.10-aws-ec2-containers-healthy.png) · [ec2-docker-ps-raw.txt](./04-trien-khai-aws-ec2-va-san-pham/ec2-docker-ps-raw.txt) |
| **Liêm chính Turnitin (Slide 18)** | 3% Overall Similarity | [turnitin-receipt-nhom-18.pdf](./05-liem-chinh-hoc-thuat-turnitin/turnitin-receipt-nhom-18.pdf) · [bao-cao-turnitin-3-phan-tram.pdf](./05-liem-chinh-hoc-thuat-turnitin/bao-cao-turnitin-3-phan-tram.pdf) |

## Cấu trúc 5 thư mục con
1. [01-automation-tests-va-ci/](./01-automation-tests-va-ci/) — GitHub Actions CI, Playwright HTML/JSON/MD, và 4 log gốc (`core-api-junit.txt`, `ai-service-pytest.txt`, `frontend-vitest.txt`, `mobile-jest.txt`).
2. [02-load-test-va-stress-test/](./02-load-test-va-stress-test/) — Biểu đồ, JSON thô và script đo kiểm 200 CCU HTTP, 100 CCU STOMP, Burst Login HTTP 429, và RAG Concurrency C=1..20.
3. [03-rag-benchmark-120-cau/](./03-rag-benchmark-120-cau/) — Báo cáo HTML benchmark kèm ảnh chụp, mã nguồn `strategy-selector-v2.py` (Bảng 4.1 v2), 120 câu hỏi gốc, metrics STRICT/EXPANDED, Exp1 Semantic Audit, Exp2 Naive vs UniChat, và tài liệu đối chiếu phản biện.
4. [04-trien-khai-aws-ec2-va-san-pham/](./04-trien-khai-aws-ec2-va-san-pham/) — Bằng chứng container AWS EC2 `docker ps`, Knowledge Studio, Admin AI Studio và Expo Mobile.
5. [05-liem-chinh-hoc-thuat-turnitin/](./05-liem-chinh-hoc-thuat-turnitin/) — Biên nhận kỹ thuật số và PDF báo cáo Turnitin 3%.

