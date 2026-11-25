/* ============================================================================
   DỮ LIỆU MẪU CHO BẢN DEMO - CONNECTED LEARNING PLATFORM
   ----------------------------------------------------------------------------
   Ghi chú dành cho người chỉnh sửa:
   - Toàn bộ tên trung tâm, chi nhánh, quản lý, giáo viên, học sinh, phụ huynh
     và số liệu bên dưới đều là DỮ LIỆU GIẢ LẬP dùng cho bản xem trước.
   - Bạn có thể sửa trực tiếp các dòng chữ hoặc mức lương/giờ (hourlyRate)
     mà không cần đụng vào code giao diện.
   ============================================================================ */

(function () {
  // Hàm tính ngày/tháng thực tế để lịch chấm công & lịch dạy luôn khớp thời điểm mở demo
  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }
  function toIso(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function toShort(d) {
    return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1);
  }
  function addDays(base, offset) {
    var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
    return d;
  }
  function monthKeyOf(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1);
  }
  function monthLabelOf(d) {
    return "Tháng " + (d.getMonth() + 1) + "/" + d.getFullYear();
  }

  var now = new Date();
  var todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  var curMonthKey = monthKeyOf(todayDate);
  var prevMonthKey = monthKeyOf(prevMonthDate);

  // Tạo danh sách các ngày hiển thị trong tháng hiện tại (bao gồm cả hôm nay) và tháng trước
  function buildSampleDaysInMonth(year, monthIdx, maxDay) {
    var candidates = [2, 5, 9, 12, 16, 19, 23, 27];
    var list = [];
    candidates.forEach(function (dayNum) {
      if (!maxDay || dayNum <= maxDay) {
        list.push(pad2(dayNum) + "/" + pad2(monthIdx + 1));
      }
    });
    if (maxDay) {
      var todayShort = pad2(maxDay) + "/" + pad2(monthIdx + 1);
      if (list.indexOf(todayShort) === -1) {
        list.push(todayShort);
        list.sort();
      }
    }
    return list;
  }

  var curSampleDays = buildSampleDaysInMonth(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
  var prevSampleDays = buildSampleDaysInMonth(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 28);

  // Helper tạo nhanh bản ghi chấm công theo tháng
  function pickSessions(days, indices, classId, hours) {
    return indices
      .filter(function (idx) { return idx < days.length; })
      .map(function (idx) {
        return { date: days[idx], classId: classId, hours: hours };
      });
  }

  var curTodayShort = toShort(todayDate);
  var todayWeekday = todayDate.getDay(); // 0 = CN, 1 = T2 ... 6 = T7
  var altWeekday1 = (todayWeekday + 2) % 7;
  var altWeekday2 = (todayWeekday + 4) % 7;

  window.DEMO_DATA = {
    // 1. THÔNG TIN TRUNG TÂM & ĐƠN GIÁ LƯƠNG MẪU
    center: {
      name: "Trung tâm Bồi dưỡng Văn hóa Tri Thức Việt", // <-- Sửa tên trung tâm tại đây
      hourlyRate: 50000, // <-- Mức lương mặc định: 50.000 đ/giờ (dễ sửa)
      hotline: "0900 123 456"
    },

    // 2. DANH SÁCH CHI NHÁNH (mỗi chi nhánh có 1 quản lý riêng)
    branches: [
      {
        id: "CN_01",
        name: "Chi nhánh 1 – Cơ sở Bình Minh",
        managerName: "Cô Hoàng Mỹ Linh",
        address: "Số 18 Đường Hoa Phượng, Khu Bình Minh (mẫu)"
      },
      {
        id: "CN_02",
        name: "Chi nhánh 2 – Cơ sở Hoa Phượng",
        managerName: "Thầy Đỗ Minh Quang",
        address: "Số 45 Đường Lê Lợi, Khu Hoa Phượng (mẫu)"
      },
      {
        id: "CN_03",
        name: "Chi nhánh 3 – Cơ sở Sông Hồng",
        managerName: "Cô Võ Thanh Thảo",
        address: "Số 102 Đường Sông Hồng, Khu Đông (mẫu)"
      }
    ],

    // Tài khoản mẫu khi bấm từng vai trò ở đầu trang
    demoUsers: {
      branchId: "CN_01",  // Chi nhánh đang xem mặc định ở vai trò Quản lý
      teacherId: "GV01",  // Cô Nguyễn Thị Minh Anh (Môn Toán - CN_01)
      studentId: "HS01",  // Em Trần Bảo Nam (Lớp Toán 9A - CN_01)
      parentId: "PH01"    // Bà Lê Thị Hồng (Phụ huynh em Trần Bảo Nam)
    },

    subjects: ["Toán", "Văn", "Tiếng Anh"],

    // 3. DANH SÁCH LỚP HỌC THEO TỪNG CHI NHÁNH (1 giáo viên có thể dạy nhiều lớp)
    classes: [
      // Chi nhánh 1
      { id: "LOP_TOAN_9A", branchId: "CN_01", name: "Toán 9A", subject: "Toán", teacherId: "GV01", schedule: "Thứ 3 & Thứ 5 (17:30 - 19:00)", room: "Phòng 201", hoursPerSession: 1.5 },
      { id: "LOP_TOAN_8B", branchId: "CN_01", name: "Toán 8B", subject: "Toán", teacherId: "GV01", schedule: "Thứ 4 & Thứ 7 (19:15 - 20:45)", room: "Phòng 202", hoursPerSession: 1.5 },
      { id: "LOP_VAN_9A",  branchId: "CN_01", name: "Văn 9A",  subject: "Văn",  teacherId: "GV03", schedule: "Thứ 2 & Thứ 6 (17:30 - 19:00)", room: "Phòng 104", hoursPerSession: 1.5 },
      { id: "LOP_ANH_8A",  branchId: "CN_01", name: "Tiếng Anh 8A", subject: "Tiếng Anh", teacherId: "GV04", schedule: "Thứ 4 & Chủ nhật (17:30 - 19:30)", room: "Phòng 301", hoursPerSession: 2.0 },

      // Chi nhánh 2
      { id: "LOP_TOAN_9B", branchId: "CN_02", name: "Toán 9B", subject: "Toán", teacherId: "GV02", schedule: "Thứ 2 & Thứ 5 (17:30 - 19:30)", room: "P.201 - CN2", hoursPerSession: 2.0 },
      { id: "LOP_TOAN_7B", branchId: "CN_02", name: "Toán 7B", subject: "Toán", teacherId: "GV02", schedule: "Thứ 3 & Thứ 6 (18:00 - 19:30)", room: "P.202 - CN2", hoursPerSession: 1.5 },
      { id: "LOP_ANH_9B",  branchId: "CN_02", name: "Tiếng Anh 9B", subject: "Tiếng Anh", teacherId: "GV05", schedule: "Thứ 4 & Thứ 7 (17:30 - 19:00)", room: "P.301 - CN2", hoursPerSession: 1.5 },
      { id: "LOP_VAN_8B",  branchId: "CN_02", name: "Văn 8B",  subject: "Văn",  teacherId: "GV06", schedule: "Thứ 3 & Chủ nhật (17:30 - 19:00)", room: "P.102 - CN2", hoursPerSession: 1.5 },

      // Chi nhánh 3
      { id: "LOP_TOAN_8C", branchId: "CN_03", name: "Toán 8C", subject: "Toán", teacherId: "GV07", schedule: "Thứ 2 & Thứ 4 (17:30 - 19:00)", room: "P.101 - CN3", hoursPerSession: 1.5 },
      { id: "LOP_TOAN_9C", branchId: "CN_03", name: "Toán 9C", subject: "Toán", teacherId: "GV07", schedule: "Thứ 5 & Thứ 7 (18:00 - 20:00)", room: "P.102 - CN3", hoursPerSession: 2.0 },
      { id: "LOP_ANH_7A",  branchId: "CN_03", name: "Tiếng Anh 7A", subject: "Tiếng Anh", teacherId: "GV08", schedule: "Thứ 3 & Thứ 6 (17:30 - 19:00)", room: "P.201 - CN3", hoursPerSession: 1.5 }
    ],

    // 4. DANH SÁCH GIÁO VIÊN THEO CHI NHÁNH
    teachers: [
      { id: "GV01", branchId: "CN_01", name: "Cô Nguyễn Thị Minh Anh", subject: "Toán", phone: "0901 111 201", email: "minhanh.toan@demo.local", note: "Dạy lớp Toán 9A & Toán 8B" },
      { id: "GV03", branchId: "CN_01", name: "Cô Trần Thu Trang",     subject: "Văn",  phone: "0901 111 203", email: "thutrang.van@demo.local", note: "Dạy lớp Văn 9A" },
      { id: "GV04", branchId: "CN_01", name: "Thầy Lê Hoàng Nam",     subject: "Tiếng Anh", phone: "0901 111 204", email: "hoangnam.anh@demo.local", note: "Dạy lớp Tiếng Anh 8A" },

      { id: "GV02", branchId: "CN_02", name: "Thầy Phạm Quốc Huy",    subject: "Toán", phone: "0901 111 202", email: "quochuy.toan@demo.local", note: "Dạy lớp Toán 9B & Toán 7B" },
      { id: "GV05", branchId: "CN_02", name: "Cô Vũ Ngọc Diệp",       subject: "Tiếng Anh", phone: "0901 111 205", email: "ngocdiep.anh@demo.local", note: "Dạy lớp Tiếng Anh 9B" },
      { id: "GV06", branchId: "CN_02", name: "Cô Bùi Lan Phương",     subject: "Văn",  phone: "0901 111 206", email: "lanphuong.van@demo.local", note: "Dạy lớp Văn 8B" },

      { id: "GV07", branchId: "CN_03", name: "Thầy Vũ Đức Trọng",     subject: "Toán", phone: "0901 111 207", email: "ductrong.toan@demo.local", note: "Dạy lớp Toán 8C & Toán 9C" },
      { id: "GV08", branchId: "CN_03", name: "Cô Đặng Mai Anh",       subject: "Tiếng Anh", phone: "0901 111 208", email: "maianh.anh@demo.local", note: "Dạy lớp Tiếng Anh 7A" }
    ],

    // 5. DANH SÁCH HỌC SINH MẪU (phân bổ theo lớp và chi nhánh)
    students: [
      // Chi nhánh 1 (20 học sinh)
      { id: "HS01", name: "Trần Bảo Nam",      classId: "LOP_TOAN_9A", school: "THCS Bình Minh (mẫu)",  phone: "0912 000 001", completionRate: 78, avgScore: 8.7 },
      { id: "HS02", name: "Nguyễn Ngọc Hân",   classId: "LOP_TOAN_9A", school: "THCS Bình Minh (mẫu)",  phone: "0912 000 002", completionRate: 92, avgScore: 9.2 },
      { id: "HS03", name: "Lê Minh Khôi",      classId: "LOP_TOAN_9A", school: "THCS Đồng Tâm (mẫu)",   phone: "0912 000 003", completionRate: 85, avgScore: 8.1 },
      { id: "HS04", name: "Phạm Thảo Vy",      classId: "LOP_TOAN_9A", school: "THCS Hoa Phượng (mẫu)", phone: "0912 000 004", completionRate: 90, avgScore: 8.8 },
      { id: "HS05", name: "Đặng Gia Huy",      classId: "LOP_TOAN_9A", school: "THCS Đồng Tâm (mẫu)",   phone: "0912 000 005", completionRate: 65, avgScore: 7.4 },
      { id: "HS06", name: "Vũ Phương Linh",    classId: "LOP_TOAN_9A", school: "THCS Sông Hồng (mẫu)",  phone: "0912 000 006", completionRate: 88, avgScore: 8.5 },

      { id: "HS07", name: "Bùi Đức Mạnh",      classId: "LOP_TOAN_8B", school: "THCS Hoa Phượng (mẫu)", phone: "0912 000 007", completionRate: 80, avgScore: 7.9 },
      { id: "HS08", name: "Hoàng Khánh Chi",   classId: "LOP_TOAN_8B", school: "THCS Bình Minh (mẫu)",  phone: "0912 000 008", completionRate: 95, avgScore: 9.4 },
      { id: "HS09", name: "Đỗ Tuấn Kiệt",      classId: "LOP_TOAN_8B", school: "THCS Sông Hồng (mẫu)",  phone: "0912 000 009", completionRate: 70, avgScore: 7.2 },
      { id: "HS10", name: "Ngô Quỳnh Anh",     classId: "LOP_TOAN_8B", school: "THCS Đồng Tâm (mẫu)",   phone: "0912 000 010", completionRate: 84, avgScore: 8.3 },
      { id: "HS11", name: "Trịnh Nhật Quang",  classId: "LOP_TOAN_8B", school: "THCS Hoa Phượng (mẫu)", phone: "0912 000 011", completionRate: 76, avgScore: 7.8 },

      { id: "HS12", name: "Phan Mai Phương",   classId: "LOP_VAN_9A",  school: "THCS Bình Minh (mẫu)",  phone: "0912 000 012", completionRate: 94, avgScore: 9.0 },
      { id: "HS13", name: "Lý Gia Bảo",        classId: "LOP_VAN_9A",  school: "THCS Sông Hồng (mẫu)",  phone: "0912 000 013", completionRate: 72, avgScore: 7.5 },
      { id: "HS14", name: "Tạ Hà My",          classId: "LOP_VAN_9A",  school: "THCS Hoa Phượng (mẫu)", phone: "0912 000 014", completionRate: 89, avgScore: 8.6 },
      { id: "HS15", name: "Dương Trung Hiếu",  classId: "LOP_VAN_9A",  school: "THCS Đồng Tâm (mẫu)",   phone: "0912 000 015", completionRate: 68, avgScore: 7.1 },
      { id: "HS16", name: "Mai Tú Anh",        classId: "LOP_VAN_9A",  school: "THCS Bình Minh (mẫu)",  phone: "0912 000 016", completionRate: 91, avgScore: 8.9 },

      { id: "HS17", name: "Cao Minh Quân",     classId: "LOP_ANH_8A",  school: "THCS Đồng Tâm (mẫu)",   phone: "0912 000 017", completionRate: 82, avgScore: 8.4 },
      { id: "HS18", name: "Võ Diệu Nhi",       classId: "LOP_ANH_8A",  school: "THCS Hoa Phượng (mẫu)", phone: "0912 000 018", completionRate: 96, avgScore: 9.5 },
      { id: "HS19", name: "Huỳnh Tiến Đạt",    classId: "LOP_ANH_8A",  school: "THCS Sông Hồng (mẫu)",  phone: "0912 000 019", completionRate: 74, avgScore: 7.6 },
      { id: "HS20", name: "Chu Yến Nhi",       classId: "LOP_ANH_8A",  school: "THCS Bình Minh (mẫu)",  phone: "0912 000 020", completionRate: 87, avgScore: 8.7 },

      // Chi nhánh 2 (8 học sinh)
      { id: "HS21", name: "Nguyễn Hoàng Bách", classId: "LOP_TOAN_9B", school: "THCS Hoa Phượng (mẫu)", phone: "0912 100 021", completionRate: 88, avgScore: 8.6 },
      { id: "HS22", name: "Lâm Thảo Nguyên",   classId: "LOP_TOAN_9B", school: "THCS Hoa Phượng (mẫu)", phone: "0912 100 022", completionRate: 92, avgScore: 9.1 },
      { id: "HS23", name: "Trương Gia Thịnh",  classId: "LOP_TOAN_7B", school: "THCS Ánh Sao (mẫu)",    phone: "0912 100 023", completionRate: 75, avgScore: 7.7 },
      { id: "HS24", name: "Đoàn Khánh Vy",     classId: "LOP_TOAN_7B", school: "THCS Ánh Sao (mẫu)",    phone: "0912 100 024", completionRate: 84, avgScore: 8.2 },
      { id: "HS25", name: "Phùng Bảo Châu",    classId: "LOP_ANH_9B",  school: "THCS Hoa Phượng (mẫu)", phone: "0912 100 025", completionRate: 91, avgScore: 8.9 },
      { id: "HS26", name: "Kiều Anh Tuấn",     classId: "LOP_ANH_9B",  school: "THCS Hoa Phượng (mẫu)", phone: "0912 100 026", completionRate: 78, avgScore: 7.9 },
      { id: "HS27", name: "Hồ Minh Thư",       classId: "LOP_VAN_8B",  school: "THCS Ánh Sao (mẫu)",    phone: "0912 100 027", completionRate: 86, avgScore: 8.5 },
      { id: "HS28", name: "Tô Nhật Minh",      classId: "LOP_VAN_8B",  school: "THCS Hoa Phượng (mẫu)", phone: "0912 100 028", completionRate: 80, avgScore: 8.0 },

      // Chi nhánh 3 (6 học sinh)
      { id: "HS29", name: "Châu Bảo An",       classId: "LOP_TOAN_8C", school: "THCS Sông Hồng (mẫu)",  phone: "0912 200 029", completionRate: 85, avgScore: 8.4 },
      { id: "HS30", name: "Quách Tuấn Dũng",   classId: "LOP_TOAN_8C", school: "THCS Sông Hồng (mẫu)",  phone: "0912 200 030", completionRate: 79, avgScore: 7.8 },
      { id: "HS31", name: "Mạc Thùy Dương",    classId: "LOP_TOAN_9C", school: "THCS Đông Đô (mẫu)",    phone: "0912 200 031", completionRate: 93, avgScore: 9.0 },
      { id: "HS32", name: "Nghiêm Quang Vinh", classId: "LOP_TOAN_9C", school: "THCS Đông Đô (mẫu)",    phone: "0912 200 032", completionRate: 81, avgScore: 8.2 },
      { id: "HS33", name: "Đinh Hà Linh",      classId: "LOP_ANH_7A",  school: "THCS Sông Hồng (mẫu)",  phone: "0912 200 033", completionRate: 89, avgScore: 8.8 },
      { id: "HS34", name: "Vương Thiên Ân",    classId: "LOP_ANH_7A",  school: "THCS Đông Đô (mẫu)",    phone: "0912 200 034", completionRate: 76, avgScore: 7.5 }
    ],

    // 6. DANH SÁCH PHỤ HUYNH & LIÊN KẾT HỌC SINH
    parents: [
      // CN1
      { id: "PH01", branchId: "CN_01", name: "Bà Lê Thị Hồng",        phone: "0988 100 001", studentIds: ["HS01"] },
      { id: "PH02", branchId: "CN_01", name: "Ông Nguyễn Văn Thành",  phone: "0988 100 002", studentIds: ["HS02"] },
      { id: "PH03", branchId: "CN_01", name: "Bà Trần Thị Thu Hà",    phone: "0988 100 003", studentIds: ["HS03", "HS17"] },
      { id: "PH04", branchId: "CN_01", name: "Ông Phạm Minh Đức",     phone: "0988 100 004", studentIds: ["HS04"] },
      { id: "PH05", branchId: "CN_01", name: "Bà Đặng Ngọc Lan",      phone: "0988 100 005", studentIds: ["HS05"] },
      { id: "PH06", branchId: "CN_01", name: "Ông Vũ Hữu Phước",      phone: "0988 100 006", studentIds: ["HS06"] },
      { id: "PH07", branchId: "CN_01", name: "Bà Bùi Kim Oanh",       phone: "0988 100 007", studentIds: ["HS07"] },
      { id: "PH08", branchId: "CN_01", name: "Ông Hoàng Thế Vinh",    phone: "0988 100 008", studentIds: ["HS08", "HS18"] },
      { id: "PH09", branchId: "CN_01", name: "Bà Đỗ Bích Ngọc",       phone: "0988 100 009", studentIds: ["HS09"] },
      { id: "PH10", branchId: "CN_01", name: "Ông Ngô Quốc Tuấn",     phone: "0988 100 010", studentIds: ["HS10"] },
      { id: "PH11", branchId: "CN_01", name: "Bà Phan Tuyết Nhung",   phone: "0988 100 011", studentIds: ["HS12"] },
      { id: "PH12", branchId: "CN_01", name: "Ông Lý Thanh Tùng",     phone: "0988 100 012", studentIds: ["HS13"] },
      { id: "PH13", branchId: "CN_01", name: "Bà Tạ Minh Nguyệt",     phone: "0988 100 013", studentIds: ["HS14"] },
      { id: "PH14", branchId: "CN_01", name: "Ông Dương Văn Long",    phone: "0988 100 014", studentIds: ["HS15"] },
      { id: "PH15", branchId: "CN_01", name: "Bà Mai Thị Cẩm Tú",     phone: "0988 100 015", studentIds: ["HS16", "HS20"] },
      // CN2
      { id: "PH16", branchId: "CN_02", name: "Ông Nguyễn Văn Kiên",   phone: "0988 200 016", studentIds: ["HS21"] },
      { id: "PH17", branchId: "CN_02", name: "Bà Lâm Ngọc Mai",       phone: "0988 200 017", studentIds: ["HS22"] },
      { id: "PH18", branchId: "CN_02", name: "Ông Trương Hữu Nghĩa",  phone: "0988 200 018", studentIds: ["HS23", "HS24"] },
      { id: "PH19", branchId: "CN_02", name: "Bà Phùng Minh Tâm",     phone: "0988 200 019", studentIds: ["HS25", "HS26"] },
      { id: "PH20", branchId: "CN_02", name: "Ông Hồ Thanh Bình",     phone: "0988 200 020", studentIds: ["HS27", "HS28"] },
      // CN3
      { id: "PH21", branchId: "CN_03", name: "Bà Châu Thị Lệ",        phone: "0988 300 021", studentIds: ["HS29", "HS30"] },
      { id: "PH22", branchId: "CN_03", name: "Ông Mạc Văn Hải",       phone: "0988 300 022", studentIds: ["HS31"] },
      { id: "PH23", branchId: "CN_03", name: "Bà Nghiêm Thu Hiền",    phone: "0988 300 023", studentIds: ["HS32"] },
      { id: "PH24", branchId: "CN_03", name: "Ông Đinh Quốc Bảo",     phone: "0988 300 024", studentIds: ["HS33", "HS34"] }
    ],

    // 7. DANH SÁCH BÀI GIẢNG / HỌC LIỆU MẪU
    // Lưu ý: Giáo viên chỉ xem được tài liệu đúng môn mình phụ trách (VD: GV01 chỉ thấy môn Toán)
    materials: [
      {
        id: "HL01",
        title: "Bài 1: Khái niệm phương trình bậc nhất hai ẩn",
        subject: "Toán",
        classId: "LOP_TOAN_9A",
        lesson: "Chuyên đề 1: Hệ phương trình",
        fileName: "Toan9A_Bai1_PhuongTrinhBacNhatHaiAn.pdf",
        createdAt: "05/11/2026",
        teacherId: "GV01",
        content: "1. Định nghĩa: Phương trình bậc nhất hai ẩn x và y có dạng ax + by = c (với a khác 0 hoặc b khác 0).\n2. Nghiệm của phương trình: Cặp số (x0; y0) thỏa mãn a.x0 + b.y0 = c.\n3. Tập nghiệm được biểu diễn bằng một đường thẳng trên mặt phẳng tọa độ Oxy."
      },
      {
        id: "HL02",
        title: "Bài 2: Giải hệ hai phương trình bằng phương pháp thế",
        subject: "Toán",
        classId: "LOP_TOAN_9A",
        lesson: "Chuyên đề 1: Hệ phương trình",
        fileName: "Toan9A_Bai2_PhuongPhapThe.pdf",
        createdAt: "10/11/2026",
        teacherId: "GV01",
        content: "Quy tắc thế gồm 2 bước:\n- Bước 1: Biểu diễn một ẩn theo ẩn kia rồi thế vào phương trình còn lại.\n- Bước 2: Giải phương trình một ẩn vừa có, sau đó suy ra nghiệm của hệ."
      },
      {
        id: "HL03",
        title: "Bài 3: Giải hệ phương trình bằng phương pháp cộng đại số",
        subject: "Toán",
        classId: "LOP_TOAN_9A",
        lesson: "Chuyên đề 1: Hệ phương trình",
        fileName: "Toan9A_Bai3_CongDaiSo.pdf",
        createdAt: "15/11/2026",
        teacherId: "GV01",
        content: "Quy tắc cộng đại số:\n- Nhân hai vế với số thích hợp để hệ số của một ẩn bằng nhau hoặc đối nhau.\n- Cộng hoặc trừ từng vế để khử bớt một ẩn rồi giải tiếp."
      },
      {
        id: "HL04",
        title: "Bài 4: Tỉ số lượng giác của góc nhọn trong tam giác vuông",
        subject: "Toán",
        classId: "LOP_TOAN_9A",
        lesson: "Chuyên đề 2: Hình học vuông",
        fileName: "Toan9A_Bai4_TiSoLuongGiac.pdf",
        createdAt: "20/11/2026",
        teacherId: "GV01",
        content: "Với góc nhọn alpha trong tam giác vuông:\n- sin(alpha) = đối / huyền\n- cos(alpha) = kề / huyền\n- tan(alpha) = đối / kề\n- cot(alpha) = kề / đối"
      },
      {
        id: "HL05",
        title: "Bài 1: Hằng đẳng thức đáng nhớ và phân tích đa thức",
        subject: "Toán",
        classId: "LOP_TOAN_8B",
        lesson: "Chuyên đề 1: Đa thức",
        fileName: "Toan8B_Bai1_HangDangThuc.pdf",
        createdAt: "06/11/2026",
        teacherId: "GV01",
        content: "Ôn tập 7 hằng đẳng thức đáng nhớ và 3 phương pháp phân tích đa thức thành nhân tử: đặt nhân tử chung, dùng hằng đẳng thức, nhóm hạng tử."
      },
      {
        id: "HL06",
        title: "Bài 2: Tính chất đường trung bình và hình thang cân",
        subject: "Toán",
        classId: "LOP_TOAN_8B",
        lesson: "Chuyên đề 2: Tứ giác",
        fileName: "Toan8B_Bai2_HinhThangCan.pdf",
        createdAt: "14/11/2026",
        teacherId: "GV01",
        content: "Hình thang cân có hai góc kề một đáy bằng nhau, hai cạnh bên bằng nhau và hai đường chéo bằng nhau."
      },
      {
        id: "HL07",
        title: "Bài 1: Kỹ năng nhận diện và phân tích biện pháp tu từ",
        subject: "Văn",
        classId: "LOP_VAN_9A",
        lesson: "Kỹ năng Đọc hiểu",
        fileName: "Van9A_Bai1_BienPhapTuTu.pdf",
        createdAt: "08/11/2026",
        teacherId: "GV03",
        content: "Khi phân tích biện pháp tu từ cần đủ 3 ý: Gọi đúng tên & chỉ ra hình ảnh; phân tích tác dụng nghệ thuật; nêu ý nghĩa nội dung."
      },
      {
        id: "HL08",
        title: "Bài 2: Cách lập dàn ý bài văn nghị luận xã hội 200 chữ",
        subject: "Văn",
        classId: "LOP_VAN_9A",
        lesson: "Kỹ năng Viết đoạn",
        fileName: "Van9A_Bai2_NghiLuanXaHoi.docx",
        createdAt: "16/11/2026",
        teacherId: "GV03",
        content: "Bố cục: Mở đoạn (nêu vấn đề) -> Thân đoạn (giải thích, phân tích, dẫn chứng, phản đề) -> Kết đoạn (bài học nhận thức & hành động)."
      },
      {
        id: "HL09",
        title: "Unit 1: Phân biệt Thì Hiện tại hoàn thành và Quá khứ đơn",
        subject: "Tiếng Anh",
        classId: "LOP_ANH_8A",
        lesson: "Ngữ pháp trọng tâm",
        fileName: "Anh8A_Unit1_PresentPerfect_PastSimple.pdf",
        createdAt: "09/11/2026",
        teacherId: "GV04",
        content: "- Past Simple (V2/ed): hành động đã chấm dứt có thời điểm rõ ràng (yesterday, ago).\n- Present Perfect (have/has + V3/ed): hành động kéo dài đến hiện tại (since, for, already)."
      },
      {
        id: "HL10",
        title: "Unit 2: Câu điều kiện loại 1 và viết lại câu với Unless",
        subject: "Tiếng Anh",
        classId: "LOP_ANH_8A",
        lesson: "Ngữ pháp trọng tâm",
        fileName: "Anh8A_Unit2_FirstConditional.pdf",
        createdAt: "18/11/2026",
        teacherId: "GV04",
        content: "If + S + V(hiện tại đơn), S + will/can + V(nguyên mẫu). Lưu ý: Unless = If ... not."
      }
    ],

    // 8. DANH SÁCH BÀI TẬP (hỗ trợ cả Trắc nghiệm & Tự luận)
    assignments: [
      {
        id: "BT01",
        type: "quiz",
        title: "Kiểm tra nhanh: Phương trình bậc nhất hai ẩn",
        subject: "Toán",
        topic: "Đại số",
        difficulty: "Dễ",
        assignedClassIds: ["LOP_TOAN_9A"],
        isExtraPractice: false,
        dueDate: "18/11/2026",
        questions: [
          {
            q: "Phương trình nào sau đây là phương trình bậc nhất hai ẩn?",
            options: ["2x + y = 5", "x² + y = 3", "0x + 0y = 4", "xy + 2x = 1"],
            correctIndex: 0,
            explanation: "Phương trình bậc nhất hai ẩn có dạng ax + by = c với a, b không đồng thời bằng 0."
          },
          {
            q: "Cặp số (x; y) nào là nghiệm của phương trình 3x - y = 5?",
            options: ["(1; 2)", "(2; 1)", "(0; 5)", "(3; 2)"],
            correctIndex: 1,
            explanation: "Thay x = 2, y = 1 vào vế trái: 3(2) - 1 = 5 (bằng vế phải)."
          },
          {
            q: "Với x = -1, giá trị y thỏa mãn phương trình 2x + y = 4 là:",
            options: ["y = 2", "y = 4", "y = 6", "y = -6"],
            correctIndex: 2,
            explanation: "2(-1) + y = 4 => y = 6."
          },
          {
            q: "Phương trình bậc nhất hai ẩn ax + by = c (a, b không đồng thời bằng 0) có bao nhiêu nghiệm?",
            options: ["Vô nghiệm", "1 nghiệm duy nhất", "2 nghiệm", "Vô số nghiệm"],
            correctIndex: 3,
            explanation: "Tập nghiệm biểu diễn bởi một đường thẳng nên có vô số nghiệm."
          },
          {
            q: "Đồ thị của phương trình y = 2x - 3 đi qua điểm nào?",
            options: ["(0; 3)", "(1; -1)", "(2; 0)", "(-1; -1)"],
            correctIndex: 1,
            explanation: "Với x = 1 thì y = 2(1) - 3 = -1."
          }
        ]
      },
      {
        id: "BT02",
        type: "quiz",
        title: "Bài tập về nhà: Giải hệ phương trình bậc nhất hai ẩn",
        subject: "Toán",
        topic: "Đại số",
        difficulty: "Trung bình",
        assignedClassIds: ["LOP_TOAN_9A"],
        isExtraPractice: false,
        dueDate: "28/11/2026",
        questions: [
          {
            q: "Nghiệm của hệ phương trình { x + y = 5 ; x - y = 1 } là:",
            options: ["(3; 2)", "(2; 3)", "(4; 1)", "(1; 4)"],
            correctIndex: 0,
            explanation: "Cộng từng vế được 2x = 6 => x = 3, suy ra y = 2."
          },
          {
            q: "Hệ phương trình { 2x + y = 7 ; x - y = 2 } có nghiệm (x; y) là:",
            options: ["(2; 3)", "(3; 1)", "(4; -1)", "(1; 5)"],
            correctIndex: 1,
            explanation: "Cộng hai phương trình: 3x = 9 => x = 3 => y = 1."
          },
          {
            q: "Tổng hai số bằng 20, hiệu của chúng bằng 4. Hai số đó là:",
            options: ["10 và 10", "14 và 6", "12 và 8", "15 và 5"],
            correctIndex: 2,
            explanation: "Số lớn = (20 + 4)/2 = 12; số bé = 8."
          },
          {
            q: "Cho hệ { x + 2y = 4 ; 2x + 4y = 8 }. Hệ phương trình này:",
            options: ["Có nghiệm duy nhất", "Vô nghiệm", "Có 2 nghiệm", "Có vô số nghiệm"],
            correctIndex: 3,
            explanation: "Tỉ số 1/2 = 2/4 = 4/8 nên hai đường thẳng trùng nhau."
          },
          {
            q: "Với giá trị nào của m thì hệ { x + y = 3 ; x + y = m } vô nghiệm?",
            options: ["m = 3", "m khác 3", "m = 0", "Mọi m"],
            correctIndex: 1,
            explanation: "Để hai đường thẳng song song thì m phải khác 3."
          }
        ]
      },
      {
        id: "BT03",
        type: "quiz",
        title: "Chuyên đề nâng cao: Hệ thức lượng trong tam giác vuông",
        subject: "Toán",
        topic: "Hình học",
        difficulty: "Khó",
        assignedClassIds: [],
        isExtraPractice: true,
        dueDate: "30/11/2026",
        questions: [
          {
            q: "Tam giác ABC vuông tại A, đường cao AH. Biết BH = 4 cm, CH = 9 cm. Độ dài AH bằng:",
            options: ["5 cm", "6 cm", "6.5 cm", "13 cm"],
            correctIndex: 1,
            explanation: "AH² = BH . CH = 4 . 9 = 36 => AH = 6 cm."
          },
          {
            q: "Tam giác ABC vuông tại A, biết AB = 6 cm, AC = 8 cm. Độ dài đường cao AH là:",
            options: ["4.8 cm", "5 cm", "4.5 cm", "3.6 cm"],
            correctIndex: 0,
            explanation: "BC = 10 cm, AH = (6 . 8) / 10 = 4.8 cm."
          },
          {
            q: "Cho góc nhọn α có sin(α) = 3/5. Giá trị cos(α) bằng:",
            options: ["2/5", "3/4", "4/5", "5/4"],
            correctIndex: 2,
            explanation: "cos²(α) = 1 - 9/25 = 16/25 => cos(α) = 4/5."
          },
          {
            q: "Giá trị của biểu thức P = tan(25°) . tan(65°) bằng:",
            options: ["0", "1", "2", "1/2"],
            correctIndex: 1,
            explanation: "tan(65°) = cot(25°) nên tan(25°) . cot(25°) = 1."
          },
          {
            q: "Tam giác vuông có cạnh huyền 10 cm, góc nhọn 30°. Cạnh đối diện góc 30° dài:",
            options: ["5 cm", "5√3 cm", "10√3 cm", "2.5 cm"],
            correctIndex: 0,
            explanation: "10 . sin(30°) = 5 cm."
          }
        ]
      },
      {
        id: "BT04",
        type: "quiz",
        title: "Ôn tập hình học: Tứ giác và Hình thang cân",
        subject: "Toán",
        topic: "Hình học",
        difficulty: "Dễ",
        assignedClassIds: ["LOP_TOAN_8B"],
        isExtraPractice: true,
        dueDate: "25/11/2026",
        questions: [
          {
            q: "Tổng các góc trong của một tứ giác bất kỳ bằng:",
            options: ["180°", "270°", "360°", "540°"],
            correctIndex: 2,
            explanation: "Tổng 4 góc của một tứ giác luôn bằng 360°."
          },
          {
            q: "Trong hình thang cân, khẳng định nào sau đây ĐÚNG?",
            options: ["Hai đường chéo vuông góc", "Hai đường chéo bằng nhau", "Bốn cạnh bằng nhau", "Hai đáy bằng nhau"],
            correctIndex: 1,
            explanation: "Hai đường chéo của hình thang cân bằng nhau."
          },
          {
            q: "Hình thang cân ABCD (AB // CD) có góc C = 70°. Số đo góc D là:",
            options: ["70°", "110°", "90°", "140°"],
            correctIndex: 0,
            explanation: "Hai góc kề một đáy bằng nhau nên góc D = 70°."
          },
          {
            q: "Đường trung bình của hình thang có độ dài bằng:",
            options: ["Tổng hai đáy", "Hiệu hai đáy", "Nửa tổng hai đáy", "Hai lần đáy nhỏ"],
            correctIndex: 2,
            explanation: "Bằng nửa tổng hai đáy."
          },
          {
            q: "Một hình thang có hai đáy là 6 cm và 10 cm. Độ dài đường trung bình là:",
            options: ["4 cm", "8 cm", "16 cm", "12 cm"],
            correctIndex: 1,
            explanation: "(6 + 10) / 2 = 8 cm."
          }
        ]
      },
      {
        id: "BT07",
        type: "essay",
        title: "Bài tập tự luận: Giải bài toán bằng cách lập hệ phương trình",
        subject: "Toán",
        topic: "Đại số",
        difficulty: "Trung bình",
        assignedClassIds: ["LOP_TOAN_9A"],
        isExtraPractice: false,
        dueDate: "29/11/2026",
        fileName: "Toan9A_TuLuan_LapHePhuongTrinh.pdf",
        essayPrompt: "Một mảnh vườn hình chữ nhật có chu vi 34m. Nếu tăng chiều dài thêm 3m và giảm chiều rộng 2m thì diện tích không đổi. Hãy tính chiều dài và chiều rộng ban đầu của mảnh vườn.",
        essaySolution: "Gọi chiều dài là x (m), chiều rộng là y (m) (x > y > 2).\n- Chu vi = 34 => x + y = 17 (1)\n- Diện tích mới: (x + 3)(y - 2) = xy => -2x + 3y = 6 (2)\nGiải hệ (1) và (2): x = 9m, y = 8m. (Thỏa mãn điều kiện).",
        questions: []
      },
      {
        id: "BT05",
        type: "quiz",
        title: "Luyện tập Đọc hiểu: Biện pháp tu từ & Nghĩa của từ",
        subject: "Văn",
        topic: "Đọc hiểu",
        difficulty: "Trung bình",
        assignedClassIds: ["LOP_VAN_9A"],
        isExtraPractice: true,
        dueDate: "27/11/2026",
        questions: [
          {
            q: "Câu thơ 'Mặt trời của bắp thì nằm trên đồi / Mặt trời của mẹ, em nằm trên lưng' dùng biện pháp tu từ nào?",
            options: ["Nói quá", "Ẩn dụ", "Chơi chữ", "Liệt kê"],
            correctIndex: 1,
            explanation: "'Mặt trời của mẹ' là ẩn dụ chỉ em bé."
          },
          {
            q: "Biện pháp nhân hóa có tác dụng chính là gì?",
            options: ["Làm sự vật sinh động, gần gũi như con người", "Phóng đại kích thước", "Tạo âm thanh vang", "Giải thích khoa học"],
            correctIndex: 0,
            explanation: "Nhân hóa gán tính cách, hành động người cho vật."
          },
          {
            q: "Trong đoạn nghị luận xã hội 200 chữ, phần nào chiếm dung lượng trọng tâm?",
            options: ["Mở đoạn", "Giải thích từ", "Phân tích ý nghĩa và bài học", "Chép lại đề"],
            correctIndex: 2,
            explanation: "Phần phân tích ý nghĩa và rút ra bài học là trọng tâm."
          },
          {
            q: "Câu 'Anh ấy đi nhanh như gió' sử dụng kiểu so sánh nào?",
            options: ["So sánh hơn kém", "So sánh ngang bằng", "So sánh đối lập", "Không có so sánh"],
            correctIndex: 1,
            explanation: "Từ 'như' biểu thị so sánh ngang bằng."
          },
          {
            q: "Dẫn chứng trong đoạn văn nghị luận xã hội cần đảm bảo:",
            options: ["Càng dài càng tốt", "Chính xác, tiêu biểu và ngắn gọn", "Chỉ cần bịa ra", "Không cần liên quan đề"],
            correctIndex: 1,
            explanation: "Dẫn chứng phải xác thực, tiêu biểu và cô đọng."
          }
        ]
      },
      {
        id: "BT06",
        type: "quiz",
        title: "Grammar Practice: Present Perfect vs Past Simple",
        subject: "Tiếng Anh",
        topic: "Ngữ pháp",
        difficulty: "Dễ",
        assignedClassIds: ["LOP_ANH_8A"],
        isExtraPractice: true,
        dueDate: "26/11/2026",
        questions: [
          {
            q: "Lan _____ her homework two hours ago.",
            options: ["has finished", "finished", "finishes", "will finish"],
            correctIndex: 1,
            explanation: "'two hours ago' -> Quá khứ đơn (finished)."
          },
          {
            q: "We _____ in this city since 2019.",
            options: ["lived", "live", "have lived", "are living"],
            correctIndex: 2,
            explanation: "'since 2019' -> Hiện tại hoàn thành (have lived)."
          },
          {
            q: "Have you _____ visited Da Nang?",
            options: ["ever", "yesterday", "ago", "last year"],
            correctIndex: 0,
            explanation: "Câu hỏi trải nghiệm dùng 'ever'."
          },
          {
            q: "If it _____ tomorrow, we will stay at home.",
            options: ["rained", "rains", "will rain", "is raining"],
            correctIndex: 1,
            explanation: "Câu điều kiện loại 1 -> mệnh đề If dùng hiện tại đơn (rains)."
          },
          {
            q: "They haven't seen each other _____ five months.",
            options: ["since", "in", "at", "for"],
            correctIndex: 3,
            explanation: "Trước khoảng thời gian dùng 'for'."
          }
        ]
      }
    ],

    // 9. KẾT QUẢ LÀM BÀI CỦA HỌC SINH MẪU (HS01 - Trần Bảo Nam) & ĐÁNH GIÁ THEO BÀI TẬP
    studentSubmissions: [
      {
        id: "SUB01",
        studentId: "HS01",
        assignmentId: "BT01",
        date: "17/11/2026",
        score: 8.0,
        correctCount: 4,
        totalCount: 5,
        answers: [0, 1, 2, 0, 1],
        essayAnswer: "",
        teacherComment: "Làm tốt các câu tính nghiệm, chú ý đọc kỹ phần lý thuyết câu 4."
      },
      {
        id: "SUB02",
        studentId: "HS01",
        assignmentId: "BT04",
        date: "19/11/2026",
        score: 10.0,
        correctCount: 5,
        totalCount: 5,
        answers: [2, 1, 0, 2, 1],
        essayAnswer: "",
        teacherComment: ""
      },
      {
        id: "SUB03",
        studentId: "HS01",
        assignmentId: "BT06",
        date: "22/11/2026",
        score: 8.0,
        correctCount: 4,
        totalCount: 5,
        answers: [1, 2, 0, 2, 3],
        essayAnswer: "",
        teacherComment: ""
      },
      // Kết quả mẫu cho các bạn khác trong lớp Toán 9A trên bài tập BT01 (phục vụ màn Kết quả & nhận xét)
      { id: "SUB04", studentId: "HS02", assignmentId: "BT01", date: "17/11/2026", score: 10.0, correctCount: 5, totalCount: 5, answers: [0, 1, 2, 3, 1], essayAnswer: "", teacherComment: "Hoàn thành xuất sắc, nắm chắc kiến thức." },
      { id: "SUB05", studentId: "HS03", assignmentId: "BT01", date: "17/11/2026", score: 8.0,  correctCount: 4, totalCount: 5, answers: [0, 1, 2, 3, 0], essayAnswer: "", teacherComment: "Cẩn thận hơn khi kiểm tra tọa độ điểm." },
      { id: "SUB06", studentId: "HS04", assignmentId: "BT01", date: "18/11/2026", score: 8.0,  correctCount: 4, totalCount: 5, answers: [0, 1, 0, 3, 1], essayAnswer: "", teacherComment: "Nộp bài đúng hạn, làm bài khá tốt." },
      { id: "SUB07", studentId: "HS06", assignmentId: "BT01", date: "18/11/2026", score: 10.0, correctCount: 5, totalCount: 5, answers: [0, 1, 2, 3, 1], essayAnswer: "", teacherComment: "Rất tốt, phát huy thêm ở bài hệ phương trình." },
      // Bài tự luận BT07 có sẵn 1 số bài nộp của lớp Toán 9A
      { id: "SUB08", studentId: "HS02", assignmentId: "BT07", date: "24/11/2026", score: 9.5,  correctCount: 0, totalCount: 0, answers: [], essayAnswer: "Bài giải: Gọi x, y là chiều dài và rộng (x + y = 17 và (x+3)(y-2)=xy) => x = 9m, y = 8m.", teacherComment: "Trình bày sạch đẹp, đặt điều kiện chính xác." }
    ],

    // 10. NHẬN XÉT CHUNG CỦA GIÁO VIÊN (hiển thị cho Phụ huynh theo thời gian)
    teacherNotes: [
      { id: "NX01", studentId: "HS01", teacherId: "GV01", date: "23/11/2026", content: "Bảo Nam nắm chắc phần phương pháp thế, làm bài tập trên lớp nhanh. Cần cẩn thận hơn khi kiểm tra điều kiện hệ số." },
      { id: "NX02", studentId: "HS01", teacherId: "GV01", date: "16/11/2026", content: "Con tích cực giơ tay phát biểu trong buổi ôn tập chuyên đề phương trình bậc nhất hai ẩn." },
      { id: "NX03", studentId: "HS01", teacherId: "GV01", date: "09/11/2026", content: "Tuần đầu tháng con tiếp thu bài tốt, ghi chép đầy đủ. Gia đình nhắc con ôn thêm phần vẽ đồ thị." },
      { id: "NX04", studentId: "HS02", teacherId: "GV01", date: "22/11/2026", content: "Ngọc Hân giữ phong độ tốt, bài kiểm tra nhanh đạt điểm tối đa." },
      { id: "NX05", studentId: "HS05", teacherId: "GV01", date: "21/11/2026", content: "Gia Huy cần làm đầy đủ phiếu bài tập về nhà." }
    ],

    // 11. PHẢN HỒI TỪ PHỤ HUYNH ĐẾN CHI NHÁNH
    parentFeedbacks: [
      {
        id: "FB01",
        branchId: "CN_01",
        parentId: "PH01",
        studentId: "HS01",
        title: "Xin điều chỉnh lịch học bù tuần tới cho cháu Nam",
        content: "Thứ 5 tuần tới trường cháu có buổi sinh hoạt ngoại khóa đến 17:45. Gia đình xin phép cho cháu vào lớp trễ 15 phút được không ạ?",
        createdAt: "20/11/2026",
        status: "Đã trả lời",
        reply: "Trung tâm đã ghi nhận. Cô Minh Anh sẽ gửi tài liệu phần đầu buổi qua mục Học liệu và hỗ trợ kèm lại cho Nam 15 phút cuối giờ ạ.",
        repliedAt: "20/11/2026"
      },
      {
        id: "FB02",
        branchId: "CN_01",
        parentId: "PH01",
        studentId: "HS01",
        title: "Hỏi thêm bài tập luyện thêm phần Hình học",
        content: "Nhờ cô giới thiệu giúp gia đình các bộ bài tập hình học cơ bản đến nâng cao để cuối tuần cháu tự luyện thêm ở nhà.",
        createdAt: "24/11/2026",
        status: "Chưa trả lời",
        reply: "",
        repliedAt: ""
      },
      {
        id: "FB03",
        branchId: "CN_01",
        parentId: "PH05",
        studentId: "HS05",
        title: "Trao đổi tình hình làm bài tập của cháu Gia Huy",
        content: "Tôi thấy báo cáo tuần qua cháu hoàn thành bài chưa cao. Nhờ thầy cô nhắc giúp cháu trên lớp và báo gia đình phối hợp đôn đốc.",
        createdAt: "22/11/2026",
        status: "Chưa trả lời",
        reply: "",
        repliedAt: ""
      },
      {
        id: "FB04",
        branchId: "CN_01",
        parentId: "PH11",
        studentId: "HS12",
        title: "Cảm ơn cô Trang hướng dẫn phần Văn nghị luận",
        content: "Từ khi học lớp Văn 9A, cháu Mai Phương tự tin hơn hẳn khi viết đoạn văn 200 chữ.",
        createdAt: "15/11/2026",
        status: "Đã trả lời",
        reply: "Trung tâm xin cảm ơn sự đồng hành của gia đình. Cô Trang sẽ tiếp tục theo sát chuyên đề nghị luận cho cháu.",
        repliedAt: "16/11/2026"
      },
      {
        id: "FB05",
        branchId: "CN_02",
        parentId: "PH16",
        studentId: "HS21",
        title: "Hỏi lịch ôn thi học kỳ của lớp Toán 9B",
        content: "Xin hỏi thầy Quang chi nhánh mình tuần sau có mở thêm buổi phụ đạo cho lớp Toán 9B không ạ?",
        createdAt: "23/11/2026",
        status: "Chưa trả lời",
        reply: "",
        repliedAt: ""
      },
      {
        id: "FB06",
        branchId: "CN_03",
        parentId: "PH22",
        studentId: "HS31",
        title: "Xin nghỉ phép 1 buổi cho cháu Thùy Dương",
        content: "Thứ 5 này cháu có lịch khám răng định kỳ nên xin phép nghỉ buổi Toán 9C.",
        createdAt: "24/11/2026",
        status: "Đã trả lời",
        reply: "Quản lý chi nhánh 3 đã báo thầy Trọng gửi bài tập về nhà cho cháu Dương ạ.",
        repliedAt: "24/11/2026"
      }
    ],

    // 12. THÔNG BÁO CỦA CHI NHÁNH (gồm thông báo lớp & lịch tập huấn giáo viên)
    announcements: [
      {
        id: "TB01",
        branchId: "CN_01",
        classId: "LOP_TOAN_9A",
        category: "Bài tập",
        title: "Nhắc nộp bài tập Hệ phương trình",
        content: "Các em lớp Toán 9A hoàn thành bài tập trắc nghiệm và tự luận hệ phương trình trước cuối tuần.",
        createdAt: "24/11/2026",
        sender: "Cô Hoàng Mỹ Linh (Quản lý CN1)"
      },
      {
        id: "TB02",
        branchId: "CN_01",
        classId: "",
        category: "Lịch tập huấn",
        title: "Tập huấn chuyên môn: Phương pháp chấm chữa bài tự luận Toán & Văn",
        content: "Toàn bộ giáo viên Chi nhánh 1 tham dự buổi trao đổi nghiệp vụ soạn đề và nhận xét học sinh.",
        trainingDate: toIso(addDays(todayDate, 1)),
        trainingTime: "09:00 - 11:00",
        trainingLocation: "Phòng họp tầng 2 - Cơ sở Bình Minh",
        createdAt: toShort(todayDate) + "/" + todayDate.getFullYear(),
        sender: "Cô Hoàng Mỹ Linh (Quản lý CN1)"
      },
      {
        id: "TB03",
        branchId: "CN_02",
        classId: "LOP_TOAN_9B",
        category: "Lịch học",
        title: "Thông báo đổi phòng học lớp Toán 9B",
        content: "Buổi học thứ Năm tuần này lớp Toán 9B chuyển sang phòng P.203 - CN2.",
        createdAt: "22/11/2026",
        sender: "Thầy Đỗ Minh Quang (Quản lý CN2)"
      },
      {
        id: "TB04",
        branchId: "CN_03",
        classId: "LOP_TOAN_9C",
        category: "Lịch học",
        title: "Nhắc lịch kiểm tra định kỳ tháng",
        content: "Thứ Bảy tuần này lớp Toán 9C làm bài kiểm tra 45 phút đầu giờ.",
        createdAt: "23/11/2026",
        sender: "Cô Võ Thanh Thảo (Quản lý CN3)"
      }
    ],

    // 13. CHẤM CÔNG, TÍNH LƯƠNG & LỊCH DẠY THỜI GIAN THẬT
    attendance: {
      months: [
        { key: curMonthKey, label: monthLabelOf(todayDate) + " (Hiện tại)", sampleDays: curSampleDays },
        { key: prevMonthKey, label: monthLabelOf(prevMonthDate), sampleDays: prevSampleDays }
      ],
      // Mỗi buổi đã chấm lưu { date, classId, hours } để tính tổng buổi & tổng giờ * 50.000đ
      monthlyRecords: (function () {
        var obj = {};
        obj[curMonthKey] = {
          GV01: pickSessions(curSampleDays, [0, 1, 2, 3], "LOP_TOAN_9A", 1.5).concat(pickSessions(curSampleDays, [1, 3], "LOP_TOAN_8B", 1.5)),
          GV03: pickSessions(curSampleDays, [0, 1, 2, 3, 4], "LOP_VAN_9A", 1.5),
          GV04: pickSessions(curSampleDays, [0, 2, 3, 4], "LOP_ANH_8A", 2.0),
          GV02: pickSessions(curSampleDays, [0, 1, 2], "LOP_TOAN_9B", 2.0).concat(pickSessions(curSampleDays, [1, 3], "LOP_TOAN_7B", 1.5)),
          GV05: pickSessions(curSampleDays, [0, 1, 2, 3], "LOP_ANH_9B", 1.5),
          GV06: pickSessions(curSampleDays, [0, 2, 3], "LOP_VAN_8B", 1.5),
          GV07: pickSessions(curSampleDays, [0, 1, 2], "LOP_TOAN_8C", 1.5).concat(pickSessions(curSampleDays, [2, 3], "LOP_TOAN_9C", 2.0)),
          GV08: pickSessions(curSampleDays, [0, 1, 3, 4], "LOP_ANH_7A", 1.5)
        };
        obj[prevMonthKey] = {
          GV01: pickSessions(prevSampleDays, [0, 1, 2, 3, 4, 5], "LOP_TOAN_9A", 1.5).concat(pickSessions(prevSampleDays, [0, 2, 4, 6], "LOP_TOAN_8B", 1.5)),
          GV03: pickSessions(prevSampleDays, [0, 1, 2, 3, 4, 5, 6], "LOP_VAN_9A", 1.5),
          GV04: pickSessions(prevSampleDays, [0, 2, 3, 5, 6, 7], "LOP_ANH_8A", 2.0),
          GV02: pickSessions(prevSampleDays, [0, 1, 3, 4, 6], "LOP_TOAN_9B", 2.0).concat(pickSessions(prevSampleDays, [1, 2, 5], "LOP_TOAN_7B", 1.5)),
          GV05: pickSessions(prevSampleDays, [0, 1, 2, 4, 5, 7], "LOP_ANH_9B", 1.5),
          GV06: pickSessions(prevSampleDays, [1, 3, 4, 6, 7], "LOP_VAN_8B", 1.5),
          GV07: pickSessions(prevSampleDays, [0, 2, 3, 5], "LOP_TOAN_8C", 1.5).concat(pickSessions(prevSampleDays, [1, 4, 6], "LOP_TOAN_9C", 2.0)),
          GV08: pickSessions(prevSampleDays, [0, 1, 2, 4, 6, 7], "LOP_ANH_7A", 1.5)
        };
        return obj;
      })(),

      // Lịch dạy theo tuần của giáo viên mẫu (GV01) — luôn có buổi vào đúng thứ hôm nay để test chấm công ngay
      teacherWeeklyTemplates: [
        { id: "WK01", teacherId: "GV01", weekday: todayWeekday, classId: "LOP_TOAN_9A", timeSlot: "17:30 - 19:00", hours: 1.5, room: "Phòng 201", lessonTitle: "Giải hệ phương trình bằng phương pháp cộng đại số" },
        { id: "WK02", teacherId: "GV01", weekday: todayWeekday, classId: "LOP_TOAN_8B", timeSlot: "19:15 - 20:45", hours: 1.5, room: "Phòng 202", lessonTitle: "Ôn tập hình thang cân & đường trung bình" },
        { id: "WK03", teacherId: "GV01", weekday: altWeekday1,  classId: "LOP_TOAN_9A", timeSlot: "17:30 - 19:00", hours: 1.5, room: "Phòng 201", lessonTitle: "Giải bài toán bằng cách lập hệ phương trình" },
        { id: "WK04", teacherId: "GV01", weekday: altWeekday2,  classId: "LOP_TOAN_8B", timeSlot: "18:00 - 19:30", hours: 1.5, room: "Phòng 202", lessonTitle: "Phân tích đa thức thành nhân tử nâng cao" }
      ],

      // Danh sách lịch dạy phát sinh / đã điều chỉnh cụ thể theo ngày YYYY-MM-DD (để giáo viên thêm hoặc sửa lịch trong phiên)
      customScheduleOverrides: [],

      // Danh sách lịch tập huấn do quản lý thông báo (hiển thị trong lịch tuần/tháng của giáo viên)
      trainingEvents: [
        {
          id: "TR01",
          branchId: "CN_01",
          title: "Tập huấn chuyên môn: Phương pháp chấm chữa bài tự luận Toán & Văn",
          dateIso: toIso(addDays(todayDate, 1)),
          timeSlot: "09:00 - 11:00",
          location: "Phòng họp tầng 2 - Cơ sở Bình Minh",
          sender: "Cô Hoàng Mỹ Linh (Quản lý CN1)"
        },
        {
          id: "TR02",
          branchId: "CN_01",
          title: "Họp rút kinh nghiệm chuyên môn giữa tháng",
          dateIso: toIso(addDays(todayDate, 5)),
          timeSlot: "14:00 - 15:30",
          location: "Phòng họp tầng 2 - Cơ sở Bình Minh",
          sender: "Cô Hoàng Mỹ Linh (Quản lý CN1)"
        }
      ],

      // Trạng thái đã chấm công của các buổi hôm nay (theo key dateIso + templateId)
      todayCheckins: {},

      // Lịch sử công gần đây của GV01 (hiển thị chi tiết)
      teacherHistory: [
        { date: curSampleDays[curSampleDays.length > 2 ? curSampleDays.length - 2 : 0] + "/" + todayDate.getFullYear(), className: "Toán 9A", timeSlot: "17:30 - 19:00", hours: 1.5, checkedInTime: "17:22" },
        { date: curSampleDays[0] + "/" + todayDate.getFullYear(), className: "Toán 8B", timeSlot: "19:15 - 20:45", hours: 1.5, checkedInTime: "19:08" }
      ]
    }
  };
})();
