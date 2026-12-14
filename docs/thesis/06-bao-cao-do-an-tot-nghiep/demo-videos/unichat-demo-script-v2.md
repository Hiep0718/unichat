# Kịch bản Video Demo Sản phẩm UniChat (`unichat-demo-web-v2`)

- **Tệp video MP4 (`1920×1080`, `H.264 / yuv420p`, `25 fps`):** `unichat-demo-web-v2.mp4` (`01:59` / `119.48 giây`, `13.99 MB`)
- **Tệp video WebM:** `unichat-demo-web-v2.webm` (`17.58 MB`)
- **Môi trường ghi hình:** Hệ thống triển khai thực tế tại `https://unichat.id.vn`

## Mốc thời gian và Lời dẫn từng cảnh

| Mốc thời gian | Phân đoạn | Phụ đề / Nội dung trình bày |
|---|---|---|
| `00:00` | `00_intro` | Giới thiệu đề tài |
| `00:03` | `01_ch1` | Chuyển phân đoạn 01 |
| `00:05` | `scene1_landing_login` | Trang chủ UniChat giới thiệu cách hỏi đáp trực tiếp trên giáo trình kèm nhãn trích dẫn. |
| `00:09` | `scene1_landing_login` | Nền tảng gồm không gian theo môn học, truy xuất tài liệu và trao đổi nhóm. |
| `00:14` | `scene1_landing_login` | Đăng nhập bằng tài khoản để vào không gian học tập. |
| `00:22` | `scene1_landing_login` | Hệ thống xác thực thông tin tài khoản và cấp phiên làm việc. |
| `00:23` | `02_ch2` | Chuyển phân đoạn 02 |
| `00:25` | `scene2_workspaces` | Mỗi môn học được tách thành một không gian riêng kèm tài liệu và phân quyền thành viên. |
| `00:29` | `scene2_workspaces` | Không gian Lập trình hướng đối tượng hiện có 33 giáo trình PDF đã nạp sẵn. |
| `00:34` | `scene2_workspaces` | Mở khung hỏi đáp trợ lý AI từ trang không gian môn học. |
| `00:35` | `03_ch3` | Chuyển phân đoạn 03 |
| `00:37` | `scene3a_oos_live` | Ở chế độ Chỉ tài liệu, hệ thống kiểm tra phạm vi câu hỏi trước khi trả lời. |
| `00:41` | `scene3a_oos_live` | Thử gửi câu hỏi thời tiết nằm ngoài nội dung môn Lập trình hướng đối tượng. |
| `00:57` | `scene3a_oos_live` | Hệ thống từ chối trực tiếp câu hỏi ngoài phạm vi thay vì tự suy diễn. |
| `01:00` | `scene3b_rag_answer` | Câu trả lời về Tính đóng gói kèm ví dụ Java và các thẻ trích dẫn [1], [2], [4]. |
| `01:02` | `scene3b_pdf_drawer` | Ngăn đối chiếu bên phải mở trực tiếp tới đúng Trang 22 của slide PDF gốc. |
| `01:06` | `scene3b_pdf_drawer` | Thẻ Trích đoạn hiển thị nguyên văn đoạn văn bản được hệ thống đối chiếu. |
| `01:10` | `scene3b_pdf_drawer` | Người dùng có thể chuyển lại khung PDF để xem toàn bộ trang bài giảng. |
| `01:14` | `scene3b_pdf_drawer` | Ngăn Studio bên cạnh hỗ trợ lưu lại ghi chú và xem lại danh sách nguồn. |
| `01:15` | `04_ch4` | Chuyển phân đoạn 04 |
| `01:17` | `scene4a_docs_list` | Kho tài liệu liệt kê 33 tệp PDF với dung lượng và trạng thái sẵn sàng cho trợ lý AI. |
| `01:21` | `scene4b_docs_modal` | Hộp thoại xem trước cho phép đọc trực tiếp giáo trình PDF ngay trong workspace. |
| `01:25` | `05_ch5` | Chuyển phân đoạn 05 |
| `01:27` | `scene5a_feed` | Bảng tin tổng hợp câu hỏi thảo luận mới nhất từ các không gian môn học đã tham gia. |
| `01:30` | `scene5b_post_detail` | Trong mỗi bài viết có phần bình luận phân nhánh, lời giải được chấp nhận và gọi trợ lý @AI. |
| `01:37` | `scene5c_workchat` | Mục Tin nhắn hỗ trợ trò chuyện riêng và theo nhóm giữa các thành viên cùng môn học. |
| `01:40` | `06_ch6` | Chuyển phân đoạn 06 |
| `01:42` | `scene6a_admin_ai` | Cổng quản trị AI Studio theo dõi lượt gọi mô hình, tỷ lệ lỗi và lượng token sử dụng. |
| `01:48` | `scene6b_admin_metrics` | Thống kê người dùng, lượt đăng nhập và số phiên hội thoại đã xử lý trên hệ thống. |
| `01:53` | `scene6c_admin_audit` | Nhật ký kiểm toán lưu lại lịch sử thao tác quản trị, đăng nhập và xử lý câu hỏi. |
| `01:55` | `07_outro` | Kết thúc |

## Tóm tắt luồng trình diễn 6 phần

1. **Trang giới thiệu & Đăng nhập**: Giao diện `unichat.id.vn`, đăng nhập tài khoản và mở trang danh sách không gian môn học.
2. **Không gian môn học**: Chuyển từ danh sách không gian vào *Lập trình hướng đối tượng* (`33` tệp PDF) và mở trợ lý AI.
3. **Hỏi đáp tài liệu & Đối chiếu nguồn**:
   - Thử câu hỏi thời tiết ngoài phạm vi: hệ thống hiển thị thẻ từ chối trực tiếp, không tự suy diễn.
   - Mở phiên hỏi đáp *Tính đóng gói (Encapsulation)* với ví dụ Java, nhấp thẻ `[1]` mở ngăn đối chiếu tới **Trang 22** của slide `OOP_01_Tong_Quan_LTHDT.pdf`, xem thẻ *Trích đoạn* và bảng *Studio*.
4. **Quản lý học liệu**: Xem danh sách `33` tài liệu PDF và mở hộp thoại xem trước trực tiếp trên trình duyệt.
5. **Diễn đàn & Nhắn tin**: Xem Bảng tin, mở bài thảo luận có `22` bình luận cùng câu trả lời được chấp nhận, sau đó xem nhóm trò chuyện WorkChat.
6. **Cổng quản trị**: Kiểm tra trang *AI Studio* (`gemini-3.5-flash` và nhánh dự phòng), bảng *Số liệu* và *Nhật ký kiểm toán*.
