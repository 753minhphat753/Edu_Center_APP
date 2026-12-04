/* ============================================================================
   DỮ LIỆU HỆ THỐNG - HỆ THỐNG DẠY THÊM CHẤT LƯỢNG TRUNG NAM
   ----------------------------------------------------------------------------
   - Tập trung hoàn toàn vào khối Lớp 6 (Giáo viên: Đặng Minh Phát)
   - Tích hợp cấu trúc Active Learning:
     + Học liệu xem lại bài giảng (gắn file giảng viên đăng tải + tóm tắt trọng tâm)
     + Bài tập tương tác với Gợi ý từng phần (hints) & Lời giải từng bước (solutionSteps)
   ============================================================================ */

(function () {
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
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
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

  function pickSessions(days, indices, classId, hours) {
    return indices
      .filter(function (idx) { return idx < days.length; })
      .map(function (idx) {
        return { date: days[idx], classId: classId, hours: hours };
      });
  }

  var todayWeekday = todayDate.getDay();
  var altWeekday1 = (todayWeekday + 2) % 7;
  var altWeekday2 = (todayWeekday + 4) % 7;

  window.DEMO_DATA = {
    // 1. THÔNG TIN TRUNG TÂM
    center: {
      name: "Hệ thống dạy thêm chất lượng Trung Nam",
      hourlyRate: 80000,
      hotline: "0900 123 456"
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

    // Tài khoản mặc định khi mở từng vai trò
    demoUsers: {
      branchId: "CN_01",
      teacherId: "GV01", // Đặng Minh Phát
      studentId: "HS01", // Học sinh lớp 6A
      parentId: "PH01"
    },

    subjects: [
      "Toán",
      "Văn",
      "Tiếng Anh",
      "Khoa học tự nhiên",
      "Tin học"
    ],

    // 3. DANH SÁCH LỚP HỌC (Tập trung hoàn toàn vào Khối Lớp 6)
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
      }
    ],

    // 4. DANH SÁCH GIÁO VIÊN
    teachers: [
      {
        id: "GV01",
        branchId: "CN_01",
        name: "Đặng Minh Phát",
        subject: "Toán",
        phone: "Đang cập nhật",
        email: "dangminhphat@trungnam.edu.vn",
        note: "Giáo viên phụ trách khối Lớp 6 – Hệ thống dạy thêm chất lượng Trung Nam"
      }
    ],

    // 5. DANH SÁCH HỌC SINH LỚP 6
    students: [
      { id: "HS01", name: "Nguyễn Minh Khang", classId: "LOP_TOAN_6A", school: "THCS Trung Nam (Lớp 6)", phone: "0912 000 601", completionRate: 80, avgScore: 8.5 },
      { id: "HS02", name: "Trần Ngọc Bảo Hân", classId: "LOP_TOAN_6A", school: "THCS Trung Nam (Lớp 6)", phone: "0912 000 602", completionRate: 90, avgScore: 9.2 },
      { id: "HS03", name: "Lê Hoàng Gia Bảo", classId: "LOP_TOAN_6A", school: "THCS Trung Nam (Lớp 6)", phone: "0912 000 603", completionRate: 75, avgScore: 7.8 },
      { id: "HS04", name: "Phạm Thảo Nhi", classId: "LOP_TOAN_6A", school: "THCS Trung Nam (Lớp 6)", phone: "0912 000 604", completionRate: 85, avgScore: 8.4 },
      { id: "HS05", name: "Võ Tuấn Kiệt", classId: "LOP_TOAN_6B", school: "THCS Trung Nam (Lớp 6)", phone: "0912 000 605", completionRate: 92, avgScore: 9.0 },
      { id: "HS06", name: "Đặng Phương Uyên", classId: "LOP_TOAN_6B", school: "THCS Trung Nam (Lớp 6)", phone: "0912 000 606", completionRate: 88, avgScore: 8.7 }
    ],

    // 6. DANH SÁCH PHỤ HUYNH
    parents: [
      { id: "PH01", branchId: "CN_01", name: "Phụ huynh em Minh Khang", phone: "0988 600 001", studentIds: ["HS01"] },
      { id: "PH02", branchId: "CN_01", name: "Phụ huynh em Bảo Hân", phone: "0988 600 002", studentIds: ["HS02"] },
      { id: "PH03", branchId: "CN_01", name: "Phụ huynh em Gia Bảo", phone: "0988 600 003", studentIds: ["HS03"] },
      { id: "PH04", branchId: "CN_01", name: "Phụ huynh em Thảo Nhi", phone: "0988 600 004", studentIds: ["HS04"] },
      { id: "PH05", branchId: "CN_01", name: "Phụ huynh em Tuấn Kiệt", phone: "0988 600 005", studentIds: ["HS05"] },
      { id: "PH06", branchId: "CN_01", name: "Phụ huynh em Phương Uyên", phone: "0988 600 006", studentIds: ["HS06"] }
    ],

    // 7. HỌC LIỆU & TÀI LIỆU REVIEW BÀI HỌC (LỚP 6)
    materials: [
      {
        id: "HL01",
        title: "Bài 1: Tập hợp, Phần tử của tập hợp & Thứ tự trong số tự nhiên (Toán 6)",
        subject: "Toán",
        classId: "LOP_TOAN_6A",
        lesson: "Chương 1: Số tự nhiên",
        fileName: "Toan6_Bai1_TapHop_SoTuNhien.pdf",
        linkedAssignmentId: "BT01",
        createdAt: toShort(addDays(todayDate, -4)) + "/" + todayDate.getFullYear(),
        teacherId: "GV01",
        content:
          "1. Cách viết một tập hợp:\n" +
          "- Cách 1 (Liệt kê các phần tử): A = {0; 1; 2; 3; 4}\n" +
          "- Cách 2 (Chỉ ra tính chất đặc trưng): A = {x ∈ N | x < 5}\n\n" +
          "2. Ký hiệu cần nhớ:\n" +
          "- Thuộc (∈) và Không thuộc (∉).\n" +
          "- N = {0; 1; 2; 3; ...} là tập hợp số tự nhiên; N* = {1; 2; 3; ...} là tập hợp số tự nhiên khác 0.\n\n" +
          "3. Ghi nhớ khi tự ôn:\n" +
          "- Mỗi phần tử chỉ viết một lần, thứ tự tùy ý.\n" +
          "- Lưu ý phân biệt dấu '<' (không lấy đầu mút) và '≤' (có lấy đầu mút)."
      },
      {
        id: "HL02",
        title: "Bài 2: Lũy thừa với số mũ tự nhiên & Thứ tự thực hiện phép tính",
        subject: "Toán",
        classId: "LOP_TOAN_6A",
        lesson: "Chương 1: Số tự nhiên",
        fileName: "Toan6_Bai2_LuyThua_ThuTuPhepTinh.pdf",
        linkedAssignmentId: "BT02",
        createdAt: toShort(addDays(todayDate, -2)) + "/" + todayDate.getFullYear(),
        teacherId: "GV01",
        content:
          "1. Công thức lũy thừa:\n" +
          "- a^n = a . a ... a (n thừa số a, với n > 0). Quy ước: a^1 = a, a^0 = 1 (a ≠ 0).\n" +
          "- Nhân hai lũy thừa cùng cơ số: a^m . a^n = a^(m + n)\n" +
          "- Chia hai lũy thừa cùng cơ số: a^m : a^n = a^(m - n) (a ≠ 0, m ≥ n)\n\n" +
          "2. Thứ tự thực hiện phép tính:\n" +
          "- Không có ngoặc: Lũy thừa -> Nhân, Chia -> Cộng, Trừ.\n" +
          "- Có ngoặc: ( ) -> [ ] -> { }."
      },
      {
        id: "HL03",
        title: "Bài 3: Ước chung lớn nhất (ƯCLN) & Bài toán chia nhóm thực tế",
        subject: "Toán",
        classId: "",
        lesson: "Chương 2: Tính chia hết trong N",
        fileName: "Toan6_Bai3_UCLN_ChiaNhom.pdf",
        linkedAssignmentId: "BT03",
        createdAt: toShort(todayDate) + "/" + todayDate.getFullYear(),
        teacherId: "GV01",
        content:
          "1. Ba bước tìm ƯCLN(a, b):\n" +
          "- Bước 1: Phân tích mỗi số ra thừa số nguyên tố.\n" +
          "- Bước 2: Chọn ra các thừa số nguyên tố CHUNG.\n" +
          "- Bước 3: Lập tích các thừa số đã chọn, mỗi thừa số lấy với số mũ NHỎ NHẤT.\n\n" +
          "2. Dấu hiệu nhận biết bài toán đố dùng ƯCLN:\n" +
          "- Chia đều vào các phần/tổ/nhóm và hỏi số phần/tổ/nhóm NHIỀU NHẤT có thể chia được."
      }
    ],

    // 8. BÀI TẬP ACTIVE LEARNING (Gợi ý từng phần + Lời giải từng bước Step-by-Step)
    assignments: [
      {
        id: "BT01",
        type: "quiz",
        title: "Luyện tập tương tác 1: Tập hợp & Số tự nhiên (Toán 6)",
        subject: "Toán",
        topic: "Chương 1: Số tự nhiên",
        difficulty: "Dễ",
        assignedClassIds: ["LOP_TOAN_6A", "LOP_TOAN_6B"],
        isExtraPractice: true,
        dueDate: toShort(addDays(todayDate, 4)) + "/" + todayDate.getFullYear(),
        timeLimit: 0,
        teacherId: "GV01",
        questions: [
          {
            q: "Viết tập hợp A các số tự nhiên lớn hơn 3 và nhỏ hơn hoặc bằng 7 bằng cách liệt kê phần tử:",
            options: [
              "A = {3; 4; 5; 6; 7}",
              "A = {4; 5; 6; 7}",
              "A = {4; 5; 6}",
              "A = {3; 4; 5; 6}"
            ],
            correctIndex: 1,
            hints: [
              "Chú ý hai cụm từ khóa trong đề bài: 'lớn hơn 3' và 'nhỏ hơn hoặc bằng 7'.",
              "Số tự nhiên lớn hơn 3 bắt đầu từ 4 (không lấy 3). Nhỏ hơn hoặc bằng 7 tức là lấy đến cả số 7."
            ],
            solutionSteps: [
              "Bước 1 (Xác định điều kiện đầu dưới): Số tự nhiên x > 3 nên giá trị nhỏ nhất là x = 4.",
              "Bước 2 (Xác định điều kiện đầu trên): Số tự nhiên x ≤ 7 nên giá trị lớn nhất là x = 7.",
              "Bước 3 (Liệt kê đầy đủ): Các phần tử thỏa mãn là 4, 5, 6, 7 => A = {4; 5; 6; 7}."
            ],
            explanation: "x ∈ N và 3 < x ≤ 7 nên A = {4; 5; 6; 7}."
          },
          {
            q: "Số tự nhiên liền trước của số 1000 và số tự nhiên liền sau của số 99 lần lượt là:",
            options: [
              "999 và 100",
              "1001 và 98",
              "999 và 98",
              "1001 và 100"
            ],
            correctIndex: 0,
            hints: [
              "Muốn tìm số tự nhiên liền trước của số a (a > 0), ta lấy a trừ đi 1.",
              "Muốn tìm số tự nhiên liền sau của số b, ta lấy b cộng thêm 1."
            ],
            solutionSteps: [
              "Bước 1 (Tìm số liền trước của 1000): 1000 - 1 = 999.",
              "Bước 2 (Tìm số liền sau của 99): 99 + 1 = 100.",
              "Bước 3 (Kết luận theo đúng thứ tự 'lần lượt'): Hai số cần tìm là 999 và 100."
            ],
            explanation: "Liền trước của 1000 là 999; liền sau của 99 là 100."
          },
          {
            q: "Tập hợp B = {x ∈ N* | x < 5} có bao nhiêu phần tử?",
            options: [
              "5 phần tử",
              "3 phần tử",
              "4 phần tử",
              "6 phần tử"
            ],
            correctIndex: 2,
            hints: [
              "Để ý kỹ ký hiệu tập hợp là N* chứ không phải N!",
              "Tập hợp N* chỉ gồm các số tự nhiên khác 0 (tức là bắt đầu từ 1, 2, 3...)."
            ],
            solutionSteps: [
              "Bước 1 (Đọc ký hiệu tập hợp): x ∈ N* nghĩa là x ∈ {1; 2; 3; 4; ...} (không có số 0).",
              "Bước 2 (Lọc theo điều kiện x < 5): Ta được B = {1; 2; 3; 4}.",
              "Bước 3 (Đếm số phần tử): Tập hợp B có tất cả 4 phần tử."
            ],
            explanation: "Vì x ∈ N* nên không lấy 0, do đó B = {1; 2; 3; 4} có 4 phần tử."
          }
        ]
      },
      {
        id: "BT02",
        type: "quiz",
        title: "Luyện tập tương tác 2: Lũy thừa & Thứ tự phép tính (Toán 6)",
        subject: "Toán",
        topic: "Chương 1: Số tự nhiên",
        difficulty: "Trung bình",
        assignedClassIds: ["LOP_TOAN_6A", "LOP_TOAN_6B"],
        isExtraPractice: true,
        dueDate: toShort(addDays(todayDate, 5)) + "/" + todayDate.getFullYear(),
        timeLimit: 0,
        teacherId: "GV01",
        questions: [
          {
            q: "Viết kết quả phép tính 3⁴ . 3² dưới dạng một lũy thừa:",
            options: [
              "3⁸",
              "9⁶",
              "3⁶",
              "6⁶"
            ],
            correctIndex: 2,
            hints: [
              "Hai lũy thừa 3⁴ và 3² có cùng cơ số là 3.",
              "Áp dụng công thức nhân hai lũy thừa cùng cơ số: giữ nguyên cơ số, CỘNG các số mũ."
            ],
            solutionSteps: [
              "Bước 1 (Nhận dạng công thức): a^m . a^n = a^(m + n) với a = 3, m = 4, n = 2.",
              "Bước 2 (Tính số mũ mới): 4 + 2 = 6.",
              "Bước 3 (Viết kết quả): 3⁴ . 3² = 3^(4+2) = 3⁶."
            ],
            explanation: "Giữ nguyên cơ số 3 và cộng hai số mũ: 4 + 2 = 6 => 3⁶."
          },
          {
            q: "Giá trị của biểu thức A = 20 - [30 - (5 - 1)²] bằng:",
            options: [
              "6",
              "14",
              "2",
              "10"
            ],
            correctIndex: 0,
            hints: [
              "Biểu thức có ngoặc tròn ( ) và ngoặc vuông [ ] nên phải tính từ trong ngoặc tròn trước.",
              "Tính 5 - 1 = 4, sau đó tính lũy thừa 4² rồi mới tính trong ngoặc vuông [ ]."
            ],
            solutionSteps: [
              "Bước 1 (Tính trong ngoặc tròn): 5 - 1 = 4 => (5 - 1)² = 4² = 16.",
              "Bước 2 (Tính trong ngoặc vuông): 30 - 16 = 14.",
              "Bước 3 (Thực hiện phép tính ngoài ngoặc): A = 20 - 14 = 6."
            ],
            explanation: "20 - [30 - 4²] = 20 - [30 - 16] = 20 - 14 = 6."
          },
          {
            q: "Tìm số tự nhiên x biết: 2 . x - 3² = 11",
            options: [
              "x = 1",
              "x = 10",
              "x = 20",
              "x = 7"
            ],
            correctIndex: 1,
            hints: [
              "Trước tiên hãy tính giá trị của lũy thừa 3² để đưa về dạng tìm x quen thuộc.",
              "Sau khi có 2 . x - 9 = 11, coi 2 . x là số bị trừ: muốn tìm số bị trừ ta lấy hiệu cộng số trừ."
            ],
            solutionSteps: [
              "Bước 1 (Tính lũy thừa): 3² = 9, phương trình trở thành 2 . x - 9 = 11.",
              "Bước 2 (Tìm 2 . x): 2 . x = 11 + 9 = 20.",
              "Bước 3 (Tìm x): x = 20 : 2 = 10."
            ],
            explanation: "2x - 9 = 11 => 2x = 20 => x = 10."
          }
        ]
      },
      {
        id: "BT03",
        type: "essay",
        title: "Bài tập tự luận Active Learning: Tìm ƯCLN và chia nhóm (Toán 6)",
        subject: "Toán",
        topic: "Chương 2: Tính chia hết trong N",
        difficulty: "Trung bình",
        assignedClassIds: ["LOP_TOAN_6A", "LOP_TOAN_6B"],
        isExtraPractice: true,
        dueDate: toShort(addDays(todayDate, 6)) + "/" + todayDate.getFullYear(),
        teacherId: "GV01",
        essayPrompt:
          "Lớp 6A có 24 bạn nam và 18 bạn nữ. Thầy Đặng Minh Phát muốn chia đều các bạn vào các tổ sao cho số bạn nam ở mỗi tổ bằng nhau và số bạn nữ ở mỗi tổ cũng bằng nhau.\n" +
          "a) Có thể chia được nhiều nhất thành bao nhiêu tổ?\n" +
          "b) Khi chia được nhiều tổ nhất thì mỗi tổ có bao nhiêu bạn nam và bao nhiêu bạn nữ?",
        hints: [
          "Gợi ý 1 (Đọc kỹ yêu cầu): Gọi số tổ chia được là x (tổ). Vì chia đều cả 24 nam và 18 nữ vào x tổ nên 24 phải chia hết cho x và 18 cũng phải chia hết cho x.",
          "Gợi ý 2 (Mô hình hóa bài toán): x vừa là ước của 24, vừa là ước của 18, và đề bài hỏi 'nhiều nhất bao nhiêu tổ' => x chính là ƯCLN(24, 18).",
          "Gợi ý 3 (Tìm số người mỗi tổ): Sau khi tìm được x = ƯCLN(24, 18), lấy 24 : x để ra số nam mỗi tổ và 18 : x để ra số nữ mỗi tổ."
        ],
        solutionSteps: [
          "Bước 1 (Đặt ẩn và lập luận quan hệ chia hết): Gọi số tổ chia được nhiều nhất là x (tổ, x ∈ N*). Vì 24 nam và 18 nữ được chia đều vào các tổ nên 24 ⋮ x và 18 ⋮ x. Do x lớn nhất nên x = ƯCLN(24, 18).",
          "Bước 2 (Phân tích thừa số nguyên tố): Ta có 24 = 2³ . 3 và 18 = 2 . 3².",
          "Bước 3 (Tìm ƯCLN): Thừa số nguyên tố chung là 2 (số mũ nhỏ nhất là 1) và 3 (số mũ nhỏ nhất là 1). Vậy ƯCLN(24, 18) = 2¹ . 3¹ = 6. Suy ra chia được nhiều nhất 6 tổ.",
          "Bước 4 (Trả lời câu b): Khi chia thành 6 tổ, mỗi tổ có: 24 : 6 = 4 (bạn nam) và 18 : 6 = 3 (bạn nữ)."
        ],
        essaySolution:
          "a) Chia được nhiều nhất 6 tổ (vì ƯCLN(24, 18) = 6).\n" +
          "b) Khi đó mỗi tổ có 4 bạn nam và 3 bạn nữ.",
        questions: []
      }
    ],

    // 9. BÀI NỘP MẪU
    studentSubmissions: [
      {
        id: "SUB01",
        studentId: "HS01",
        assignmentId: "BT01",
        date: toShort(addDays(todayDate, -1)) + "/" + todayDate.getFullYear(),
        score: 10.0,
        correctCount: 3,
        totalCount: 3,
        answers: [1, 0, 2],
        essayAnswer: "",
        teacherComment: "Minh Khang nắm chắc phần điều kiện của tập hợp N và N*. Tiếp tục phát huy nhé!"
      }
    ],

    // 10. NHẬN XÉT CỦA GIÁO VIÊN
    teacherNotes: [
      {
        id: "NX01",
        studentId: "HS01",
        teacherId: "GV01",
        date: toShort(addDays(todayDate, -1)) + "/" + todayDate.getFullYear(),
        content: "Em Minh Khang hiểu bài nhanh ở chuyên đề Tập hợp, tự ôn tốt với phần bài tập tương tác."
      }
    ],

    // 11. PHẢN HỒI PHỤ HUYNH
    parentFeedbacks: [
      {
        id: "FB01",
        branchId: "CN_01",
        parentId: "PH01",
        studentId: "HS01",
        title: "Hỏi về tài liệu ôn tập chương Số tự nhiên lớp 6",
        content: "Nhờ thầy Phát gửi thêm file lý thuyết và bài tập tự luyện phần Lũy thừa để cháu tự xem lại ở nhà ạ.",
        createdAt: toShort(addDays(todayDate, -1)) + "/" + todayDate.getFullYear(),
        status: "Đã trả lời",
        reply: "Thầy Phát đã đăng tải file Bài 2 (Lũy thừa) kèm bài tập tương tác có gợi ý từng bước trên mục Bài học & Bài tập rồi ạ.",
        repliedAt: toShort(todayDate) + "/" + todayDate.getFullYear()
      }
    ],

    // 12. THÔNG BÁO
    announcements: [
      {
        id: "TB01",
        branchId: "CN_01",
        classId: "LOP_TOAN_6A",
        category: "Dặn dò bài tập",
        title: "Ôn lại file Bài 1 & 2 và làm bài tập tương tác tại nhà",
        content: "Các em lớp Toán 6A xem lại file bài giảng thầy Phát vừa đăng, thử tự suy nghĩ và dùng gợi ý từng phần nếu gặp câu khó trước khi xem full lời giải nhé.",
        createdAt: toShort(todayDate) + "/" + todayDate.getFullYear(),
        sender: "Thầy Đặng Minh Phát"
      }
    ],

    // 13. CHẤM CÔNG & LỊCH DẠY LỚP 6
    attendance: {
      months: [
        { key: curMonthKey, label: monthLabelOf(todayDate) + " (Hiện tại)", sampleDays: curSampleDays },
        { key: prevMonthKey, label: monthLabelOf(prevMonthDate), sampleDays: prevSampleDays }
      ],
      monthlyRecords: (function () {
        var obj = {};
        obj[curMonthKey] = {
          GV01: pickSessions(curSampleDays, [0, 1, 2], "LOP_TOAN_6A", 1.5).concat(pickSessions(curSampleDays, [1, 2], "LOP_TOAN_6B", 1.5))
        };
        obj[prevMonthKey] = {
          GV01: pickSessions(prevSampleDays, [0, 1, 2, 3, 4], "LOP_TOAN_6A", 1.5).concat(pickSessions(prevSampleDays, [0, 2, 4], "LOP_TOAN_6B", 1.5))
        };
        return obj;
      })(),
      teacherWeeklyTemplates: [
        { id: "WK01", teacherId: "GV01", weekday: todayWeekday, classId: "LOP_TOAN_6A", timeSlot: "17:30 - 19:00", hours: 1.5, room: "Phòng 6A1", lessonTitle: "Lũy thừa với số mũ tự nhiên & Thứ tự thực hiện phép tính" },
        { id: "WK02", teacherId: "GV01", weekday: altWeekday1,  classId: "LOP_TOAN_6B", timeSlot: "18:00 - 19:30", hours: 1.5, room: "Phòng 6B1", lessonTitle: "Ước chung lớn nhất & Bài toán thực tế" },
        { id: "WK03", teacherId: "GV01", weekday: altWeekday2,  classId: "LOP_TOAN_6A", timeSlot: "17:30 - 19:00", hours: 1.5, room: "Phòng 6A1", lessonTitle: "Ôn tập chương 1 Số tự nhiên (Active Learning)" }
      ],
      customScheduleOverrides: [],
      trainingEvents: [],
      todayCheckins: {},
      teacherHistory: [
        { teacherId: "GV01", date: curSampleDays[0] + "/" + todayDate.getFullYear(), className: "Toán 6A (Nền tảng)", timeSlot: "17:30 - 19:00", hours: 1.5, checkedInTime: "17:25" }
      ]
    },

    // 14. ĐIỂM DANH HỌC SINH
    studentAttendance: [
      {
        id: "DD01",
        dateIso: toIso(addDays(todayDate, -2)),
        classId: "LOP_TOAN_6A",
        teacherId: "GV01",
        note: "Bài 1 & Bài 2 Chương 1 Số tự nhiên",
        records: {
          HS01: "present",
          HS02: "present",
          HS03: "present",
          HS04: "present"
        }
      }
    ],

    // 15. TIẾN ĐỘ REVIEW HỌC LIỆU & GHI CHÚ TỰ HỌC
    studentLessonProgress: {
      HS01: { HL01: true }
    },
    studentLessonNotes: {
      HS01: {
        HL01: "Chú ý phân biệt tập N (có số 0) và N* (không có số 0)."
      }
    }
  };
})();
