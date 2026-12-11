# Connected Learning Platform

Ứng dụng web giảng dạy và quản lý lớp học (HTML + CSS + JavaScript thuần, không cần cài server hay Node.js). **Bản demo hiện tại lưu dữ liệu trên trình duyệt** (`localStorage` + `IndexedDB`), nên giáo viên và học sinh phải dùng **chung một máy/trình duyệt** thì mới thấy dữ liệu của nhau. Muốn dùng thật trên nhiều máy cần chuyển sang backend (ví dụ Supabase).

---

## 1. Cách mở và sử dụng

1. **Bấm đúp chuột vào file `index.html`** (Chrome, Edge, Firefox, Safari).
   Xem file Word, đọc chữ từ file .docx và hiển thị PDF trên điện thoại cần có Internet (thư viện tải từ CDN khi cần).
2. Đăng nhập bằng một trong 3 tài khoản demo (sửa trong `js/data.js`, mục `accounts`):

   | Vai trò | Tên đăng nhập | Mật khẩu |
   |---|---|---|
   | Quản lý | `quanly` | `trungnam123` |
   | Giáo viên | `giaovien` | `trungnam123` |
   | Học sinh | `hocsinh` | `trungnam123` |
   | Học sinh 1 (Toán 6A) | `hocsinh1` | `trungnam123` |
   | Học sinh 2 (Toán 6A) | `hocsinh2` | `trungnam123` |
   | Học sinh 3 (Toán 6A) | `hocsinh3` | `trungnam123` |
   | Học sinh 4 (Toán 6B) | `hocsinh4` | `trungnam123` |
   | Học sinh 5 (Toán 6B) | `hocsinh5` | `trungnam123` |

3. Chức năng chính:
   - **Giáo viên → Học liệu**: đăng tệp bài giảng (PDF, Word .docx, Ảnh; chọn được nhiều tệp) cho từng lớp và ngày dạy. Bấm **Mở xem** để trình chiếu toàn màn hình khi giảng, **Tải xuống** để dùng lại, **Dùng lại** để giao cho lớp hoặc năm học khác. Có thống kê số học sinh đã xem lại.
   - **Giáo viên → Bài tập**: tải file đề gốc (PDF, Word, Ảnh; nhiều tệp) và giao cho lớp là xong. Bấm **Mở đề** để trình chiếu hoặc tải xuống. Học sinh nộp ảnh bài làm, giáo viên chấm tay.

     Nếu muốn chấm tự động, mở mục **Thêm phiếu trả lời chấm tự động** (không bắt buộc):
     1. *Phiếu đáp án theo file đề*: dùng **Thêm nhanh** số câu, rồi dán chuỗi đáp án (`ABCD...` hoặc `1A 2B...`).
     2. *Dán văn bản / file Word theo mẫu*: `Câu 1: ... A. ... Đáp án: B`. Câu không có phương án mà có `Đáp án: 13` là câu trả lời ngắn; ghi `Câu 3 (tự luận):` là câu tự luận.

     Có cài đặt hạn nộp, cho xem đáp án, cho làm lại, lời giải chung.
   - **Giáo viên → Kết quả & Nhận xét**:
     1. *Nhận xét bài tập*: danh sách bài chờ chấm, xem ảnh bài làm (xoay ảnh được), chấm điểm tự luận, viết nhận xét, gửi ảnh lời giải, xuất bảng điểm CSV.
     2. *Nhận xét chung*: nhận xét theo kỳ (ưu điểm, cần cải thiện, đề xuất với phụ huynh), kèm số liệu học tập, xuất phiếu `.doc` để trình bày với phụ huynh.
   - **Học sinh → Bài học & Review**: xem lại bài giảng của lớp, ghi chú tự ôn (tự lưu).
   - **Học sinh → Bài tập**: xem file đề và làm bài trong cửa sổ tập trung. Bài chỉ có file đề thì chụp ảnh bài làm để nộp. Nếu có phiếu trả lời, trắc nghiệm và trả lời ngắn chấm ngay; tự luận chụp ảnh nộp (ảnh tự nén). Xem điểm, nhận xét và lời giải của giáo viên, làm lại nếu được phép.
   - **Quản lý**: giữ nguyên các màn hình cũ (tổng quan, lớp, tài khoản, chấm công & lương, phản hồi, thông báo). Vai trò **Phụ huynh** tạm ẩn.
4. Nút **Sao lưu / Dữ liệu** (giáo viên và quản lý): xuất file sao lưu `.json` kèm toàn bộ tệp, khôi phục từ file, hoặc xóa toàn bộ dữ liệu.

---

## 2. Cách đưa lên Vercel để lấy link gửi thầy hiệu trưởng

### Cách A: Qua Vercel CLI hoặc GitHub (khuyên dùng)
1. Đưa toàn bộ thư mục dự án lên một repository GitHub.
2. Vào [vercel.com](https://vercel.com), đăng nhập và bấm **Add New... → Project**.
3. Chọn repository vừa tạo rồi bấm **Deploy** (giữ nguyên cấu hình mặc định vì đây là trang web tĩnh không cần build).
4. Sau khoảng 30 giây, Vercel sẽ cấp một đường link `https://ten-du-an.vercel.app` để bạn gửi xem trên cả máy tính và điện thoại.

### Cách B: Kéo thả nhanh lên Netlify Drop (không cần GitHub)
1. Vào [app.netlify.com/drop](https://app.netlify.com/drop).
2. Kéo thả toàn bộ thư mục chứa `index.html` vào trang đó để nhận link xem ngay.

---

## 3. Cách sửa dữ liệu khởi tạo (không cần đụng code giao diện)

Mở file `js/data.js` bằng Notepad, VS Code hoặc trình soạn thảo bất kỳ:
- **Đổi tên trung tâm & mức lương/giờ**: sửa `center.name` và `center.hourlyRate` (mặc định `80000`).
- **Thêm/sửa chi nhánh & quản lý**: sửa trong danh sách `branches` (`CN_01`, `CN_02`, `CN_03`...).
- **Sửa tên giáo viên / lớp / học sinh / phụ huynh**: sửa trong các danh sách `teachers`, `classes`, `students`, `parents` (gắn `branchId` đúng chi nhánh).
- **Tài khoản demo**: sửa danh sách `accounts` (`role` là `admin` / `teacher` / `student`, `refId` là mã cơ sở / giáo viên / học sinh tương ứng).
- Học liệu, bài tập, bài nộp và nhận xét được tạo ngay trên giao diện, không cần sửa file.

---

## 4. Cách đổi màu chủ đạo và font chữ

Mở file `css/style.css` và sửa các biến ngay ở đầu file trong khối `:root { ... }`:
- `--color-primary`: màu chủ đạo (mặc định là `#1e3a8a` – xanh dương đậm).
- `--color-primary-hover`: màu khi di chuột vào nút.
- `--color-bg`: màu nền trang xám nhạt.
- `--font-family`: phông chữ hiển thị.

---

## 5. Cách thêm một màn hình mới

Ví dụ muốn thêm màn hình mới cho vai trò **Giáo viên**:
1. Mở `js/app.js`, tìm mục `MENU_CONFIG.teacher.items` và thêm một dòng khai báo `{ id: "ten-man-hinh", label: "Tên hiển thị", shortLabel: "Tên ngắn", icon: "grid" }`.
2. Mở `js/views/teacher.js` (Học liệu, Bài tập, Kết quả nằm trong `js/views/teacher-learning.js`), thêm nhánh `case "ten-man-hinh": return this.renderTenManHinh(CLP);` vào hàm `render(...)`, rồi viết hàm `renderTenManHinh(CLP)` trả về chuỗi HTML.
