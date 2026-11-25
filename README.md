# Connected Learning Platform – Web Demo

Bản mẫu giao diện (HTML + CSS + JavaScript thuần, không backend, không đăng nhập) dành cho trung tâm dạy thêm văn hóa, giúp xem trước các chức năng cho 4 vai trò: **Quản trị trung tâm**, **Giáo viên**, **Học sinh**, **Phụ huynh**.

---

## 1. Cách mở xem ngay trên máy tính

1. Mở thư mục dự án.
2. **Bấm đúp chuột vào file `index.html`** (mở bằng Chrome, Edge, Firefox hoặc Safari đều chạy được ngay, không cần cài Node.js hay chạy lệnh build).
3. Ở thanh trên cùng, bấm chọn từng vai trò để trải nghiệm giao diện tương ứng. Các thao tác thêm/gửi/nhận xét/chấm công/nộp bài được lưu tạm trong phiên xem (tải lại trang `F5` sẽ quay về dữ liệu mẫu ban đầu).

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
