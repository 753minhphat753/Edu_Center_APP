/* ============================================================================
   DỮ LIỆU KHỞI TẠO - HỆ THỐNG DẠY THÊM CHẤT LƯỢNG TRUNG NAM
   ----------------------------------------------------------------------------
   - Đã xóa toàn bộ dữ liệu mẫu (học liệu, bài tập, bài nộp, nhận xét...).
   - Chỉ giữ cấu hình nền: trung tâm, cơ sở, giáo viên, 2 lớp Toán 6
     và các tài khoản demo (Quản lý / Giáo viên / 6 Học sinh).
   - Muốn đổi mật khẩu demo: sửa mục "accounts" bên dưới.
   ============================================================================ */

(function () {
  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }
  function monthKeyOf(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1);
  }
  function monthLabelOf(d) {
    return "Tháng " + (d.getMonth() + 1) + "/" + d.getFullYear();
  }
  function daysOfMonth(d, maxDay) {
    var last = maxDay || new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    var list = [];
    for (var i = 1; i <= last; i++) list.push(pad2(i) + "/" + pad2(d.getMonth() + 1));
    return list;
  }

  var now = new Date();
  var todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  var curMonthKey = monthKeyOf(todayDate);
  var prevMonthKey = monthKeyOf(prevMonthDate);

  var monthlyRecords = {};
  monthlyRecords[curMonthKey] = { GV01: [] };
  monthlyRecords[prevMonthKey] = { GV01: [] };

  window.DEMO_DATA = {
    // 1. THÔNG TIN TRUNG TÂM
    center: {
      name: "Hệ thống dạy thêm chất lượng Trung Nam",
      hourlyRate: 80000,
      hotline: ""
    },

    // 2. CƠ SỞ ĐÀO TẠO
    branches: [
      {
        id: "CN_01",
        name: "Cơ sở chính – Trung Nam",
        managerName: "Ban Quản lý Trung Nam",
        address: "Hệ thống dạy thêm chất lượng Trung Nam"
      }
    ],

    // 3. TÀI KHOẢN ĐĂNG NHẬP DEMO (chỉ dùng để trình diễn, lưu trên trình duyệt)
    accounts: [
      { username: "quanly", password: "trungnam123", role: "admin", refId: "CN_01", displayName: "Ban Quản lý Trung Nam" },
      { username: "giaovien", password: "trungnam123", role: "teacher", refId: "GV01", displayName: "Thầy Đặng Minh Phát" },
      { username: "hocsinh", password: "trungnam123", role: "student", refId: "HS01", displayName: "Học sinh Demo" },
      { username: "hocsinh1", password: "trungnam123", role: "student", refId: "HS02", displayName: "Học sinh 1" },
      { username: "hocsinh2", password: "trungnam123", role: "student", refId: "HS03", displayName: "Học sinh 2" },
      { username: "hocsinh3", password: "trungnam123", role: "student", refId: "HS04", displayName: "Học sinh 3" },
      { username: "hocsinh4", password: "trungnam123", role: "student", refId: "HS05", displayName: "Học sinh 4" },
      { username: "hocsinh5", password: "trungnam123", role: "student", refId: "HS06", displayName: "Học sinh 5" }
    ],

    demoUsers: {
      branchId: "CN_01",
      teacherId: "GV01",
      studentId: "HS01",
      parentId: ""
    },

    subjects: ["Toán", "Văn", "Tiếng Anh", "Khoa học tự nhiên", "Tin học"],

    // 4. LỚP HỌC
    classes: [
      {
        id: "LOP_TOAN_6A",
        branchId: "CN_01",
        name: "Toán 6A (Nền tảng)",
        subject: "Toán",
        teacherId: "GV01",
        schedule: "Thứ 3 & Thứ 5 (17:30 - 19:00)",
        room: "Phòng 6A1",
        hoursPerSession: 1.5
      },
      {
        id: "LOP_TOAN_6B",
        branchId: "CN_01",
        name: "Toán 6B (Khá - Giỏi)",
        subject: "Toán",
        teacherId: "GV01",
        schedule: "Thứ 4 & Thứ 7 (18:00 - 19:30)",
        room: "Phòng 6B1",
        hoursPerSession: 1.5
      },
      {
        id: "LOP_TOAN_7",
        branchId: "CN_01",
        name: "Toán 7",
        subject: "Toán",
        teacherId: "GV01",
        schedule: "Thứ 2 & Thứ 6 (17:30 - 19:00)",
        room: "Phòng 7A1",
        hoursPerSession: 1.5
      },
      {
        id: "LOP_TOAN_8",
        branchId: "CN_01",
        name: "Toán 8",
        subject: "Toán",
        teacherId: "GV01",
        schedule: "Thứ 3 & Thứ 5 (19:15 - 20:45)",
        room: "Phòng 8A1",
        hoursPerSession: 1.5
      },
      {
        id: "LOP_TOAN_9",
        branchId: "CN_01",
        name: "Toán 9",
        subject: "Toán",
        teacherId: "GV01",
        schedule: "Thứ 4 & Thứ 7 (19:45 - 21:15)",
        room: "Phòng 9A1",
        hoursPerSession: 1.5
      }
    ],

    // 5. GIÁO VIÊN
    teachers: [
      {
        id: "GV01",
        branchId: "CN_01",
        name: "Đặng Minh Phát",
        subject: "Toán",
        phone: "",
        email: "",
        note: "Giáo viên phụ trách Toán khối 6 - 9"
      }
    ],

    // 6. HỌC SINH (mỗi học sinh gắn với 1 tài khoản "hocsinh…" ở mục accounts)
    students: [
      { id: "HS01", name: "Học sinh Demo", classId: "LOP_TOAN_6A", school: "", phone: "", completionRate: 0, avgScore: 0 },
      { id: "HS02", name: "Học sinh 1", classId: "LOP_TOAN_6A", school: "", phone: "", completionRate: 0, avgScore: 0 },
      { id: "HS03", name: "Học sinh 2", classId: "LOP_TOAN_6B", school: "", phone: "", completionRate: 0, avgScore: 0 },
      { id: "HS04", name: "Học sinh 3", classId: "LOP_TOAN_7", school: "", phone: "", completionRate: 0, avgScore: 0 },
      { id: "HS05", name: "Học sinh 4", classId: "LOP_TOAN_8", school: "", phone: "", completionRate: 0, avgScore: 0 },
      { id: "HS06", name: "Học sinh 5", classId: "LOP_TOAN_9", school: "", phone: "", completionRate: 0, avgScore: 0 }
    ],

    parents: [],

    // 7. DỮ LIỆU GIẢNG DẠY (bắt đầu trống)
    materials: [],
    assignments: [],
    studentSubmissions: [],
    teacherNotes: [],
    parentFeedbacks: [],
    announcements: [],

    // 8. CHẤM CÔNG & LỊCH DẠY (lịch tuần lấy theo thời khóa biểu của các lớp)
    attendance: {
      months: [
        { key: curMonthKey, label: monthLabelOf(todayDate) + " (Hiện tại)", sampleDays: daysOfMonth(todayDate, todayDate.getDate()) },
        { key: prevMonthKey, label: monthLabelOf(prevMonthDate), sampleDays: daysOfMonth(prevMonthDate) }
      ],
      monthlyRecords: monthlyRecords,
      teacherWeeklyTemplates: [
        { id: "WK01", teacherId: "GV01", weekday: 2, classId: "LOP_TOAN_6A", timeSlot: "17:30 - 19:00", hours: 1.5, room: "Phòng 6A1", lessonTitle: "" },
        { id: "WK02", teacherId: "GV01", weekday: 4, classId: "LOP_TOAN_6A", timeSlot: "17:30 - 19:00", hours: 1.5, room: "Phòng 6A1", lessonTitle: "" },
        { id: "WK03", teacherId: "GV01", weekday: 3, classId: "LOP_TOAN_6B", timeSlot: "18:00 - 19:30", hours: 1.5, room: "Phòng 6B1", lessonTitle: "" },
        { id: "WK04", teacherId: "GV01", weekday: 6, classId: "LOP_TOAN_6B", timeSlot: "18:00 - 19:30", hours: 1.5, room: "Phòng 6B1", lessonTitle: "" },
        { id: "WK05", teacherId: "GV01", weekday: 1, classId: "LOP_TOAN_7", timeSlot: "17:30 - 19:00", hours: 1.5, room: "Phòng 7A1", lessonTitle: "" },
        { id: "WK06", teacherId: "GV01", weekday: 5, classId: "LOP_TOAN_7", timeSlot: "17:30 - 19:00", hours: 1.5, room: "Phòng 7A1", lessonTitle: "" },
        { id: "WK07", teacherId: "GV01", weekday: 2, classId: "LOP_TOAN_8", timeSlot: "19:15 - 20:45", hours: 1.5, room: "Phòng 8A1", lessonTitle: "" },
        { id: "WK08", teacherId: "GV01", weekday: 4, classId: "LOP_TOAN_8", timeSlot: "19:15 - 20:45", hours: 1.5, room: "Phòng 8A1", lessonTitle: "" },
        { id: "WK09", teacherId: "GV01", weekday: 3, classId: "LOP_TOAN_9", timeSlot: "19:45 - 21:15", hours: 1.5, room: "Phòng 9A1", lessonTitle: "" },
        { id: "WK10", teacherId: "GV01", weekday: 6, classId: "LOP_TOAN_9", timeSlot: "19:45 - 21:15", hours: 1.5, room: "Phòng 9A1", lessonTitle: "" }
      ],
      customScheduleOverrides: [],
      trainingEvents: [],
      todayCheckins: {},
      teacherHistory: []
    },

    studentAttendance: [],
    studentLessonProgress: {},
    studentLessonNotes: {}
  };
})();
