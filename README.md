# Connected Learning Platform

Ứng dụng web giảng dạy và quản lý lớp học (HTML + CSS + JavaScript thuần, không cần cài server hay Node.js, lưu dữ liệu tự động trên trình duyệt qua `localStorage` & `IndexedDB`) hỗ trợ 4 vai trò: **Quản trị trung tâm**, **Giáo viên**, **Học sinh**, **Phụ huynh**.

---

## 1. Cách mở và sử dụng ngay trên máy tính

1. Mở thư mục dự án.
2. **Bấm đúp chuột vào file `index.html`** (mở bằng Chrome, Edge, Firefox hoặc Safari đều chạy được ngay).
3. Ở thanh trên cùng, bấm chọn từng vai trò để sử dụng:
   - **Giáo viên**: Chọn/chuyển đổi giáo viên theo từng chi nhánh và mọi môn học (hoặc thêm giáo viên & môn mới), **upload và download tệp học liệu thật** (PDF, Word, Slide, Ảnh...), **tạo/upload và tải xuống bài tập** (`.doc` bản học sinh, `.doc` kèm đáp án, `.json`, tệp gốc), nhập nhanh câu hỏi trắc nghiệm, quản lý lớp & điểm danh học sinh, chấm bài (kèm file ảnh/tự luận học sinh nộp), xuất bảng điểm CSV/Excel, chấm công & xem lịch tuần/tháng.
   - **Học sinh**: Chọn học sinh theo lớp, xem thông báo của lớp, xem/tải tài liệu học liệu, đánh dấu đã học, tải đề bài, làm trắc nghiệm (có đếm thời gian nếu đặt) hoặc nộp ảnh/file bài tự luận, xem tiến độ & nhận xét giáo viên.
   - **Quản lý chi nhánh & Phụ huynh**: Quản lý đa chi nhánh, tính lương, phản hồi phụ huynh, thông báo và theo dõi tiến độ của con.
4. Dữ liệu và tệp đã tải lên được **tự động lưu trên trình duyệt**. Bạn có thể bấm nút **Sao lưu / Dữ liệu** ở góc trên phải để **xuất file sao lưu `.json`** (kèm toàn bộ tệp đính kèm), **khôi phục từ file**, hoặc **đặt lại về dữ liệu mẫu ban đầu**.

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

## 3. Cách sửa dữ liệu mẫu (không cần đụng code giao diện)

Mở file `js/data.js` bằng Notepad, VS Code hoặc trình soạn thảo bất kỳ:
- **Đổi tên trung tâm & mức lương/giờ**: sửa `center.name` và `center.hourlyRate` (mặc định `50000`).
- **Thêm/sửa chi nhánh & quản lý**: sửa trong danh sách `branches` (`CN_01`, `CN_02`, `CN_03`...).
- **Sửa tên giáo viên / lớp / học sinh / phụ huynh**: sửa trong các danh sách `teachers`, `classes`, `students`, `parents` (gắn `branchId` đúng chi nhánh).
- **Thêm học liệu / bài tập**: thêm phần tử mới theo đúng mẫu trong `materials` hoặc `assignments` (hỗ trợ cả `type: "quiz"` trắc nghiệm và `type: "essay"` tự luận).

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
2. Mở `js/views/teacher.js`, thêm nhánh `case "ten-man-hinh": return this.renderTenManHinh(CLP);` vào hàm `render(...)`, rồi viết hàm `renderTenManHinh(CLP)` trả về chuỗi HTML.
