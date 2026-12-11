/* ============================================================================
   ĐIỀU KHIỂN CHÍNH CỦA ỨNG DỤNG - CONNECTED LEARNING PLATFORM
   - Quản lý đổi vai trò (Quản lý chi nhánh / Giáo viên / Học sinh / Phụ huynh)
   - Lưu trữ bền vững qua localStorage + IndexedDB (js/storage.js)
   - Cung cấp hàm dùng chung (modal, toast, tải xuống tệp, định dạng ngày & tiền tệ)
   ============================================================================ */

(function () {
  var defaultData = JSON.parse(JSON.stringify(window.DEMO_DATA));

  function hydrateData(saved) {
    if (!saved || typeof saved !== "object") return defaultData;
    var merged = Object.assign({}, defaultData, saved);
    merged.center = Object.assign({}, defaultData.center, saved.center || {});
    merged.demoUsers = Object.assign({}, defaultData.demoUsers, saved.demoUsers || {});
    merged.attendance = Object.assign({}, defaultData.attendance, saved.attendance || {});
    if (!Array.isArray(merged.subjects) || !merged.subjects.length) {
      merged.subjects = defaultData.subjects.slice();
    }
    if (!Array.isArray(merged.accounts) || !merged.accounts.length) {
      merged.accounts = defaultData.accounts.slice();
    } else {
      // Bổ sung tài khoản mặc định mới (vd. hocsinh6..9) cho trình duyệt đã lưu dữ liệu cũ
      defaultData.accounts.forEach(function (a) {
        var exists = merged.accounts.some(function (x) { return x.username.toLowerCase() === a.username.toLowerCase(); });
        if (!exists) merged.accounts.push(Object.assign({}, a));
      });
    }
    if (Array.isArray(merged.students)) {
      defaultData.students.forEach(function (s) {
        if (!merged.students.some(function (x) { return x.id === s.id; })) merged.students.push(Object.assign({}, s));
      });
    }
    // Bổ sung lớp mới (vd. Toán 7, 8, 9) và lịch dạy tuần của chúng cho dữ liệu cũ
    if (Array.isArray(merged.classes)) {
      defaultData.classes.forEach(function (c) {
        if (!merged.classes.some(function (x) { return x.id === c.id; })) merged.classes.push(Object.assign({}, c));
      });
    }
    var tpl = merged.attendance && merged.attendance.teacherWeeklyTemplates;
    if (Array.isArray(tpl) && tpl !== defaultData.attendance.teacherWeeklyTemplates) {
      merged.attendance.teacherWeeklyTemplates = tpl.slice();
      defaultData.attendance.teacherWeeklyTemplates.forEach(function (t) {
        if (!tpl.some(function (x) { return x.id === t.id; })) merged.attendance.teacherWeeklyTemplates.push(Object.assign({}, t));
      });
    }
    // Chuyển một lần: mỗi khối một học sinh (hocsinh6..9), bỏ lớp 6B và các tài khoản cũ
    merged.migrations = Object.assign({}, merged.migrations);
    if (!merged.migrations.onePerGrade) {
      var REMOVED_CLASS = "LOP_TOAN_6B";
      var oldUsers = ["hocsinh", "hocsinh1", "hocsinh2", "hocsinh3", "hocsinh4", "hocsinh5"];
      if (Array.isArray(merged.accounts)) {
        merged.accounts = merged.accounts.filter(function (a) {
          return !(a.role === "student" && oldUsers.indexOf(String(a.username).toLowerCase()) !== -1);
        });
      }
      if (Array.isArray(merged.students)) {
        merged.students = merged.students.filter(function (s) {
          return s.classId !== REMOVED_CLASS && s.id !== "HS02" && s.id !== "HS03";
        }).map(function (s) {
          var d = defaultData.students.find(function (x) { return x.id === s.id; });
          return d ? Object.assign({}, s, { name: d.name, classId: d.classId }) : s;
        });
      }
      if (Array.isArray(merged.classes)) {
        merged.classes = merged.classes.filter(function (c) { return c.id !== REMOVED_CLASS; }).map(function (c) {
          return c.id === "LOP_TOAN_6A" && /^Toán 6A/.test(c.name || "") ? Object.assign({}, c, { name: "Toán 6" }) : c;
        });
      }
      (merged.assignments || []).forEach(function (a) {
        if (Array.isArray(a.assignedClassIds)) a.assignedClassIds = a.assignedClassIds.filter(function (id) { return id !== REMOVED_CLASS; });
      });
      (merged.materials || []).forEach(function (m) {
        if (Array.isArray(m.classIds)) m.classIds = m.classIds.filter(function (id) { return id !== REMOVED_CLASS; });
        if (m.classId === REMOVED_CLASS) m.classId = (m.classIds && m.classIds[0]) || "";
      });
      if (merged.attendance && Array.isArray(merged.attendance.teacherWeeklyTemplates)) {
        merged.attendance.teacherWeeklyTemplates = merged.attendance.teacherWeeklyTemplates.filter(function (t) { return t.classId !== REMOVED_CLASS; });
      }
      merged.migrations.onePerGrade = true;
    }
    ["materials", "assignments", "studentSubmissions", "teacherNotes", "parentFeedbacks", "announcements", "students", "parents", "classes", "teachers"].forEach(function (k) {
      if (!Array.isArray(merged[k])) merged[k] = (defaultData[k] || []).slice();
    });
    if (!Array.isArray(merged.studentAttendance)) {
      merged.studentAttendance = defaultData.studentAttendance.slice();
    }
    if (!merged.studentLessonProgress || typeof merged.studentLessonProgress !== "object") {
      merged.studentLessonProgress = {};
    }
    if (!merged.studentLessonNotes || typeof merged.studentLessonNotes !== "object") {
      merged.studentLessonNotes = {};
    }
    return merged;
  }

  var storage = window.CLP_STORAGE || null;
  var savedData = storage ? storage.loadData() : null;
  var savedUi = storage ? storage.loadUiState() : null;
  var sessionData = hydrateData(savedData);

  var WEEKDAY_LABELS = [
    "Chủ nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy"
  ];

  var ICONS = {
    grid: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><rect x='3' y='3' width='7' height='7' rx='1'/><rect x='14' y='3' width='7' height='7' rx='1'/><rect x='3' y='14' width='7' height='7' rx='1'/><rect x='14' y='14' width='7' height='7' rx='1'/></svg>",
    users: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><path d='M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2'/><circle cx='9' cy='7' r='4'/><path d='M23 21v-2a4 4 0 0 0-3-3.87'/><path d='M16 3.13a4 4 0 0 1 0 7.75'/></svg>",
    link: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71'/><path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'/></svg>",
    clock: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='12' cy='12' r='10'/><polyline points='12 6 12 12 16 14'/></svg>",
    message: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><path d='M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'/></svg>",
    bell: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><path d='M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9'/><path d='M13.73 21a2 2 0 0 1-3.46 0'/></svg>",
    book: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><path d='M4 19.5A2.5 2.5 0 0 1 6.5 17H20'/><path d='M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'/></svg>",
    edit: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><path d='M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7'/><path d='M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z'/></svg>",
    chart: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><line x1='18' y1='20' x2='18' y2='10'/><line x1='12' y1='20' x2='12' y2='4'/><line x1='6' y1='20' x2='6' y2='14'/></svg>",
    check: "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><polyline points='9 11 12 14 22 4'/><path d='M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'/></svg>"
  };

  // ============================================================================
  // CẤU HÌNH MENU THEO TỪNG VAI TRÒ (dễ thêm màn hình mới tại đây)
  // ============================================================================
  var MENU_CONFIG = {
    admin: {
      roleTitle: "Quản lý chi nhánh",
      items: [
        { id: "overview", label: "Tổng quan", shortLabel: "Tổng quan", icon: "grid" },
        { id: "classes", label: "Lớp học & học sinh", shortLabel: "Lớp học", icon: "users" },
        { id: "accounts", label: "Tài khoản & liên kết", shortLabel: "Tài khoản", icon: "link" },
        { id: "attendance", label: "Chấm công & Tính lương", shortLabel: "Công & Lương", icon: "clock" },
        { id: "feedback", label: "Phản hồi phụ huynh", shortLabel: "Phản hồi", icon: "message" },
        { id: "announcements", label: "Thông báo", shortLabel: "Thông báo", icon: "bell" }
      ]
    },
    teacher: {
      roleTitle: "Giáo viên",
      items: [
        { id: "materials", label: "Học liệu", shortLabel: "Học liệu", icon: "book" },
        { id: "assignments", label: "Bài tập", shortLabel: "Bài tập", icon: "check" },
        { id: "results", label: "Kết quả & Nhận xét", shortLabel: "Nhận xét", icon: "edit" },
        { id: "my-classes", label: "Lớp dạy & Học sinh", shortLabel: "Lớp dạy", icon: "users" },
        { id: "my-attendance", label: "Chấm công của tôi", shortLabel: "Chấm công", icon: "clock" }
      ]
    },
    student: {
      roleTitle: "Học sinh",
      items: [
        { id: "lessons", label: "Bài học & Review", shortLabel: "Bài học", icon: "book" },
        { id: "homework", label: "Bài tập", shortLabel: "Bài tập", icon: "check" }
      ]
    },
    parent: {
      roleTitle: "Phụ huynh",
      items: [
        { id: "child-overview", label: "Tổng quan của con", shortLabel: "Tổng quan", icon: "grid" },
        { id: "teacher-notes", label: "Nhận xét của giáo viên", shortLabel: "Nhận xét", icon: "edit" },
        { id: "send-feedback", label: "Gửi phản hồi", shortLabel: "Phản hồi", icon: "message" }
      ]
    }
  };

  var toastTimer = null;

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  // Phiên đăng nhập demo (lưu trên trình duyệt). Vai trò Phụ huynh tạm ẩn trong đợt này.
  var savedSession = (savedUi && savedUi.session && MENU_CONFIG[savedUi.session.role]) ? savedUi.session : null;
  // Tài khoản đã bị xóa (vd. hocsinh1..5 cũ) thì đăng xuất
  if (savedSession && !sessionData.accounts.some(function (a) { return a.username === savedSession.username && a.refId === savedSession.refId; })) savedSession = null;
  var initialRole = savedSession ? savedSession.role : "teacher";
  var initialScreen = MENU_CONFIG[initialRole].items[0].id;
  if (savedSession && savedUi.screen && MENU_CONFIG[initialRole].items.some(function (it) { return it.id === savedUi.screen; })) {
    initialScreen = savedUi.screen;
  }

  var CLP = {
    data: sessionData,
    state: {
      session: savedSession,
      role: initialRole,
      screen: initialScreen,
      teacherId: (savedSession && savedSession.role === "teacher" && savedSession.refId) || sessionData.demoUsers.teacherId || (sessionData.teachers[0] && sessionData.teachers[0].id),
      studentId: (savedSession && savedSession.role === "student" && savedSession.refId) || sessionData.demoUsers.studentId || (sessionData.students[0] && sessionData.students[0].id),
      adminBranchId: (savedUi && savedUi.adminBranchId) || sessionData.demoUsers.branchId || sessionData.branches[0].id,
      adminSelectedClassId: null,
      adminAccountFilter: "all",
      adminAttendanceMonth: sessionData.attendance.months[0].key,
      teacherMaterialFilter: { scope: "subject", classId: "all", lesson: "all", query: "" },
      teacherAssignmentFilter: { classId: "all", topic: "all", difficulty: "all", type: "all", query: "" },
      teacherResultClassId: null,
      teacherResultAssignmentId: null,
      teacherClassSelectedId: null,
      teacherClassTab: "students",
      teacherAttendanceDate: null,
      teacherCalendarMode: "week",
      teacherCalendarOffset: 0,
      sidebarCollapsed: Boolean(savedUi && savedUi.sidebarCollapsed),
      studentLessonFilter: { lesson: "all", query: "" },
      studentActiveMaterialId: null,
      studentHomeworkFilter: { status: "all", query: "" },
      studentPracticeFilter: { subject: "my", topic: "all", difficulty: "all" },
      studentActiveQuiz: null
    },

    save: function () {
      if (!storage) return;
      storage.saveData(this.data);
      storage.saveUiState({
        session: this.state.session,
        role: this.state.role,
        screen: this.state.screen,
        teacherId: this.state.teacherId,
        studentId: this.state.studentId,
        adminBranchId: this.state.adminBranchId,
        sidebarCollapsed: Boolean(this.state.sidebarCollapsed)
      });
    },

    nextId: function (prefix, list) {
      var maxNum = 0;
      (list || []).forEach(function (item) {
        if (item && typeof item.id === "string" && item.id.indexOf(prefix) === 0) {
          var tail = parseInt(item.id.slice(prefix.length), 10);
          if (!isNaN(tail) && tail > maxNum) maxNum = tail;
        }
      });
      return prefix + String(maxNum + 1).padStart(2, "0");
    },

    esc: function (str) {
      if (str === null || str === undefined) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    },

    formatCurrency: function (amount) {
      return Math.round(amount || 0).toLocaleString("vi-VN") + " đ";
    },

    getTodayInfo: function () {
      var now = new Date();
      var dateObj = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var iso = now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
      var shortDate = pad2(now.getDate()) + "/" + pad2(now.getMonth() + 1);
      var display = shortDate + "/" + now.getFullYear();
      var monthKey = now.getFullYear() + "-" + pad2(now.getMonth() + 1);
      var timeStr = pad2(now.getHours()) + ":" + pad2(now.getMinutes());
      return {
        now: now,
        dateObj: dateObj,
        iso: iso,
        shortDate: shortDate,
        display: display,
        monthKey: monthKey,
        weekday: now.getDay(),
        weekdayLabel: WEEKDAY_LABELS[now.getDay()],
        timeStr: timeStr
      };
    },

    getTodayDateStr: function () {
      return this.getTodayInfo().display;
    },

    dateToIso: function (d) {
      return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
    },

    dateToDisplay: function (d) {
      return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1) + "/" + d.getFullYear();
    },

    isoToDisplay: function (iso) {
      if (!iso || iso.indexOf("-") === -1) return iso || "";
      var p = iso.split("-");
      if (p.length !== 3) return iso;
      return p[2] + "/" + p[1] + "/" + p[0];
    },

    displayToIso: function (disp) {
      if (!disp || disp.indexOf("/") === -1) return "";
      var p = disp.split("/");
      if (p.length !== 3) return "";
      return p[2] + "-" + pad2(parseInt(p[1], 10)) + "-" + pad2(parseInt(p[0], 10));
    },

    getWeekdayLabel: function (d) {
      return WEEKDAY_LABELS[d.getDay()];
    },

    getWeekDates: function (weekOffset) {
      var today = this.getTodayInfo().dateObj;
      var day = today.getDay();
      var diffToMonday = day === 0 ? -6 : 1 - day;
      var monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + diffToMonday + (weekOffset || 0) * 7);
      var list = [];
      for (var i = 0; i < 7; i++) {
        list.push(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
      }
      return list;
    },

    getMonthDatesInfo: function (monthOffset) {
      var today = this.getTodayInfo().dateObj;
      var target = new Date(today.getFullYear(), today.getMonth() + (monthOffset || 0), 1);
      var year = target.getFullYear();
      var monthIdx = target.getMonth();
      var daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
      var dates = [];
      for (var d = 1; d <= daysInMonth; d++) {
        dates.push(new Date(year, monthIdx, d));
      }
      return {
        year: year,
        monthIdx: monthIdx,
        label: "Tháng " + (monthIdx + 1) + "/" + year,
        dates: dates
      };
    },

    getTeacherEventsForDate: function (teacherId, dateObj) {
      var d = this.data;
      var dateIso = this.dateToIso(dateObj);
      var weekday = dateObj.getDay();
      var teacher = d.teachers.find(function (t) { return t.id === teacherId; });
      var events = [];

      d.attendance.teacherWeeklyTemplates.forEach(function (tpl) {
        if (tpl.teacherId !== teacherId || tpl.weekday !== weekday) return;
        var override = d.attendance.customScheduleOverrides.find(function (ov) {
          return ov.sourceTemplateId === tpl.id && ov.originalDateIso === dateIso;
        });
        if (override) {
          if (!override.cancelled && override.dateIso === dateIso) {
            events.push({
              id: override.id,
              kind: "teaching",
              sourceTemplateId: tpl.id,
              classId: override.classId,
              title: "Lớp " + CLP.getClassName(override.classId),
              timeSlot: override.timeSlot,
              hours: override.hours,
              room: override.room,
              lessonTitle: override.lessonTitle,
              adjusted: true
            });
          }
          return;
        }
        events.push({
          id: tpl.id + "_" + dateIso,
          kind: "teaching",
          sourceTemplateId: tpl.id,
          classId: tpl.classId,
          title: "Lớp " + CLP.getClassName(tpl.classId),
          timeSlot: tpl.timeSlot,
          hours: tpl.hours,
          room: tpl.room,
          lessonTitle: tpl.lessonTitle,
          adjusted: false
        });
      });

      d.attendance.customScheduleOverrides.forEach(function (ov) {
        if (ov.teacherId !== teacherId || ov.cancelled || ov.dateIso !== dateIso) return;
        if (ov.sourceTemplateId && ov.originalDateIso === dateIso) return;
        events.push({
          id: ov.id,
          kind: "teaching",
          sourceTemplateId: ov.sourceTemplateId || null,
          classId: ov.classId,
          title: "Lớp " + CLP.getClassName(ov.classId),
          timeSlot: ov.timeSlot,
          hours: ov.hours,
          room: ov.room,
          lessonTitle: ov.lessonTitle,
          adjusted: true
        });
      });

      d.attendance.trainingEvents.forEach(function (tr) {
        if (teacher && tr.branchId !== teacher.branchId) return;
        if (tr.dateIso !== dateIso) return;
        events.push({
          id: tr.id,
          kind: "training",
          title: tr.title,
          timeSlot: tr.timeSlot,
          location: tr.location,
          sender: tr.sender
        });
      });

      return events;
    },

    getSelectedBranch: function () {
      var bid = this.state.adminBranchId;
      return this.data.branches.find(function (b) { return b.id === bid; }) || this.data.branches[0];
    },

    getBranchName: function (branchId) {
      var b = this.data.branches.find(function (item) { return item.id === branchId; });
      return b ? b.name : branchId;
    },

    getBranchClasses: function (branchId) {
      return this.data.classes.filter(function (c) { return c.branchId === branchId; });
    },

    getBranchTeachers: function (branchId) {
      return this.data.teachers.filter(function (t) { return t.branchId === branchId; });
    },

    getBranchStudents: function (branchId) {
      var classIds = this.getBranchClasses(branchId).map(function (c) { return c.id; });
      return this.data.students.filter(function (s) { return classIds.indexOf(s.classId) !== -1; });
    },

    getBranchParents: function (branchId) {
      var studentIds = this.getBranchStudents(branchId).map(function (s) { return s.id; });
      return this.data.parents.filter(function (p) {
        if (p.branchId === branchId) return true;
        return p.studentIds.some(function (sid) { return studentIds.indexOf(sid) !== -1; });
      });
    },

    getBranchFeedbacks: function (branchId) {
      return this.data.parentFeedbacks.filter(function (f) { return f.branchId === branchId; });
    },

    getBranchAnnouncements: function (branchId) {
      return this.data.announcements.filter(function (a) { return a.branchId === branchId; });
    },

    getTeacherName: function (teacherId) {
      var t = this.data.teachers.find(function (item) { return item.id === teacherId; });
      return t ? t.name : teacherId;
    },

    getClassName: function (classId) {
      if (!classId) return "Dùng chung toàn môn";
      var c = this.data.classes.find(function (item) { return item.id === classId; });
      return c ? c.name : classId;
    },

    getStudentName: function (studentId) {
      var s = this.data.students.find(function (item) { return item.id === studentId; });
      return s ? s.name : studentId;
    },

    getParentName: function (parentId) {
      var p = this.data.parents.find(function (item) { return item.id === parentId; });
      return p ? p.name : parentId;
    },

    getActiveTeacher: function () {
      var tid = this.state.teacherId || this.data.demoUsers.teacherId;
      return this.data.teachers.find(function (t) { return t.id === tid; }) || this.data.teachers[0];
    },

    getDemoTeacher: function () {
      return this.getActiveTeacher();
    },

    setActiveTeacher: function (teacherId) {
      this.state.teacherId = teacherId;
      this.state.teacherMaterialFilter = { scope: "subject", classId: "all", lesson: "all", query: "" };
      this.state.teacherAssignmentFilter = { classId: "all", topic: "all", difficulty: "all", type: "all", query: "" };
      this.state.teacherResultClassId = null;
      this.state.teacherResultAssignmentId = null;
      this.state.teacherClassSelectedId = null;
      this.save();
      this.renderAll();
    },

    getTeacherClasses: function (teacher) {
      if (!teacher) return [];
      return this.data.classes.filter(function (c) {
        return c.teacherId === teacher.id;
      });
    },

    getTeacherGradeLabel: function (teacher) {
      var myClasses = this.getTeacherClasses(teacher);
      if (!myClasses.length) return "Chưa gán lớp";
      var grades = [];
      myClasses.forEach(function (c) {
        var m = String(c.name || "").match(/\b([1-9]|1[0-2])(?=[A-Za-z]|\b)/);
        if (m && grades.indexOf(m[1]) === -1) {
          grades.push(m[1]);
        }
      });
      if (grades.length) {
        return "Lớp " + grades.join(", ");
      }
      return myClasses.map(function (c) { return c.name; }).join(", ");
    },

    getActiveStudent: function () {
      var sid = this.state.studentId || this.data.demoUsers.studentId;
      return this.data.students.find(function (s) { return s.id === sid; }) || this.data.students[0];
    },

    getDemoStudent: function () {
      return this.getActiveStudent();
    },

    setActiveStudent: function (studentId) {
      this.state.studentId = studentId;
      this.state.studentActiveQuiz = null;
      this.state.studentActiveMaterialId = null;
      this.state.studentLessonFilter = { lesson: "all", query: "" };
      this.state.studentHomeworkFilter = { status: "all", query: "" };
      this.state.studentPracticeFilter = { subject: "my", topic: "all", difficulty: "all" };
      this.save();
      this.renderAll();
    },

    getDemoParent: function () {
      var pid = this.data.demoUsers.parentId;
      return this.data.parents.find(function (p) { return p.id === pid; }) || this.data.parents[0];
    },

    getDemoChildOfParent: function (parent) {
      var childId = parent && parent.studentIds.length ? parent.studentIds[0] : this.data.demoUsers.studentId;
      return this.data.students.find(function (s) { return s.id === childId; }) || this.data.students[0];
    },

    getSubmission: function (studentId, assignmentId) {
      return this.data.studentSubmissions.find(function (s) {
        return s.studentId === studentId && s.assignmentId === assignmentId;
      }) || null;
    },

    getStudentLiveStats: function (student) {
      var assigned = this.data.assignments.filter(function (a) {
        return a.assignedClassIds.indexOf(student.classId) !== -1;
      });
      var allSubs = this.data.studentSubmissions.filter(function (s) { return s.studentId === student.id; });
      var gradedSubs = allSubs.filter(function (s) { return typeof s.score === "number"; });

      if (allSubs.length === 0 && typeof student.avgScore === "number" && student.avgScore > 0) {
        return {
          completion: student.completionRate || 0,
          avgScore: student.avgScore.toFixed(1),
          gradedCount: 0,
          pendingCount: 0
        };
      }

      var doneAssigned = assigned.filter(function (a) {
        return allSubs.some(function (s) { return s.assignmentId === a.id; });
      }).length;

      var completion = assigned.length ? Math.round((doneAssigned / assigned.length) * 100) : 100;
      var totalScore = gradedSubs.reduce(function (sum, s) { return sum + s.score; }, 0);
      var avgScore = gradedSubs.length ? (totalScore / gradedSubs.length).toFixed(1) : "0.0";

      return {
        completion: completion,
        avgScore: avgScore,
        gradedCount: gradedSubs.length,
        pendingCount: allSubs.length - gradedSubs.length
      };
    },

    getDifficultyBadge: function (diff) {
      if (diff === "Dễ") return "badge-success";
      if (diff === "Trung bình") return "badge-warning";
      return "badge-danger";
    },

    // Tải xuống tệp học liệu thật (từ IndexedDB) hoặc xuất thành file Word (.doc) nếu là nội dung văn bản
    downloadMaterialFile: function (mat) {
      if (!mat) return;
      if (mat.fileId && storage) {
        storage.getFile(mat.fileId, this.data).then(function (rec) {
          if (rec && rec.blob) {
            storage.triggerDownload(rec.blob, rec.name || mat.fileName || "hoc-lieu");
            CLP.showToast("Đang tải xuống: " + (rec.name || mat.fileName));
            return;
          }
          CLP._exportMaterialAsDoc(mat);
        });
        return;
      }
      this._exportMaterialAsDoc(mat);
    },

    _exportMaterialAsDoc: function (mat) {
      if (!storage) return;
      var html =
        "<h1>" + this.esc(mat.title) + "</h1>" +
        "<div class='meta'>Môn: <strong>" + this.esc(mat.subject) + "</strong> | Lớp: <strong>" + this.esc(this.getClassName(mat.classId)) + "</strong> | Chuyên đề: " + this.esc(mat.lesson) + " | Ngày: " + this.esc(mat.createdAt) + "</div>" +
        "<div class='box' style='white-space:pre-line;'>" + this.esc(mat.content || "") + "</div>" +
        (mat.externalUrl ? "<p><strong>Liên kết tham khảo:</strong> " + this.esc(mat.externalUrl) + "</p>" : "");
      storage.exportWordDoc(mat.fileName || mat.title, mat.title, html);
      this.showToast("Đã xuất học liệu ra tệp Word (.doc).");
    },

    // Tải xuống bài tập: bản gốc (attachment), đề cho học sinh (.doc), đề + đáp án (.doc), hoặc JSON
    downloadAssignmentFile: function (ass, mode) {
      if (!ass || !storage) return;
      var self = this;

      if (mode === "attachment" && ass.fileId) {
        storage.getFile(ass.fileId, this.data).then(function (rec) {
          if (rec && rec.blob) {
            storage.triggerDownload(rec.blob, rec.name || ass.fileName || "de-bai");
            self.showToast("Đang tải tệp đề bài: " + (rec.name || ass.fileName));
          } else {
            self.showToast("Không tìm thấy tệp đính kèm trong trình duyệt.");
          }
        });
        return;
      }

      if (mode === "solution-attachment" && ass.solutionFileId) {
        storage.getFile(ass.solutionFileId, this.data).then(function (rec) {
          if (rec && rec.blob) {
            storage.triggerDownload(rec.blob, rec.name || ass.solutionFileName || "dap-an");
            self.showToast("Đang tải tệp hướng dẫn giải: " + (rec.name || ass.solutionFileName));
          } else {
            self.showToast("Không tìm thấy tệp đáp án trong trình duyệt.");
          }
        });
        return;
      }

      if (mode === "json") {
        storage.exportJson((ass.title || ass.id) + ".json", {
          title: ass.title,
          type: ass.type,
          subject: ass.subject,
          topic: ass.topic,
          difficulty: ass.difficulty,
          dueDate: ass.dueDate,
          timeLimit: ass.timeLimit || 0,
          essayPrompt: ass.essayPrompt || "",
          hints: ass.hints || [],
          solutionSteps: ass.solutionSteps || [],
          essaySolution: ass.essaySolution || "",
          questions: ass.questions || []
        });
        this.showToast("Đã xuất bài tập ra tệp JSON.");
        return;
      }

      var includeAnswers = mode === "teacher-doc";
      var letters = ["A", "B", "C", "D"];
      var meta = "Môn: <strong>" + this.esc(ass.subject) + "</strong> | Dạng bài: " + this.esc(ass.topic) + " | Mức độ: " + this.esc(ass.difficulty) +
        (ass.dueDate ? " | Hạn nộp: " + this.esc(ass.dueDate) : "") +
        (ass.timeLimit ? " | Thời gian: " + ass.timeLimit + " phút" : "");

      var body = "<h1>" + this.esc(ass.title) + (includeAnswers ? " (Bản giáo viên - Kèm đáp án)" : " (Phiếu bài tập học sinh)") + "</h1>" +
        "<div class='meta'>" + meta + "</div>";

      if (ass.type === "essay") {
        body += "<div class='box'><strong>Đề bài:</strong><br/><div style='white-space:pre-line; margin-top:6px;'>" + this.esc(ass.essayPrompt || "") + "</div></div>";
        if (includeAnswers) {
          if (ass.hints && ass.hints.length) {
            body += "<div class='box'><strong>Gợi ý từng phần:</strong><br/>" +
              ass.hints.map(function (h, i) { return "<div>- Gợi ý " + (i + 1) + ": " + self.esc(h) + "</div>"; }).join("") +
              "</div>";
          }
          if (ass.solutionSteps && ass.solutionSteps.length) {
            body += "<div class='box'><strong>Lời giải từng bước (Step-by-Step):</strong><br/>" +
              ass.solutionSteps.map(function (st) { return "<div>" + self.esc(st) + "</div>"; }).join("") +
              "</div>";
          }
          body += "<div class='box'><strong>Kết luận & Hướng dẫn chấm:</strong><br/><div style='white-space:pre-line; margin-top:6px;'>" + this.esc(ass.essaySolution || "") + "</div></div>";
        } else {
          body += "<p><em>Họ và tên học sinh: ........................................................ Lớp: ..................</em></p><p><strong>Bài làm:</strong></p><br/><br/><br/><br/><br/><br/>";
        }
      } else {
        (ass.questions || []).forEach(function (q, idx) {
          body += "<div class='q-item'><div class='q-title'>Câu " + (idx + 1) + ": " + self.esc(q.q) + "</div>";
          (q.options || []).forEach(function (opt, oIdx) {
            var isRight = includeAnswers && oIdx === q.correctIndex;
            body += "<div class='opt" + (isRight ? " ans-right" : "") + "'>" + letters[oIdx] + ". " + self.esc(opt) + (isRight ? " (Đáp án đúng)" : "") + "</div>";
          });
          if (includeAnswers) {
            if (q.hints && q.hints.length) {
              body += "<div class='exp'>Gợi ý: " + q.hints.map(function (h) { return self.esc(h); }).join(" | ") + "</div>";
            }
            if (q.solutionSteps && q.solutionSteps.length) {
              body += "<div class='exp'>Các bước giải:<br/>" + q.solutionSteps.map(function (st) { return "- " + self.esc(st); }).join("<br/>") + "</div>";
            } else if (q.explanation) {
              body += "<div class='exp'>Lời giải: " + self.esc(q.explanation) + "</div>";
            }
          }
          body += "</div>";
        });
      }

      var suffix = includeAnswers ? "_DapAn" : "_DeBai";
      storage.exportWordDoc((ass.title || ass.id) + suffix, ass.title, body);
      this.showToast(includeAnswers ? "Đã tải xuống Đề + Đáp án (.doc)." : "Đã tải xuống Đề bài tập (.doc).");
    },

    downloadSubmittedFile: function (sub, fallbackName) {
      if (!sub || !sub.fileId || !storage) return;
      var self = this;
      storage.getFile(sub.fileId, this.data).then(function (rec) {
        if (rec && rec.blob) {
          storage.triggerDownload(rec.blob, rec.name || sub.fileName || fallbackName || "bai-lam");
          self.showToast("Đang tải bài làm: " + (rec.name || sub.fileName));
        } else {
          self.showToast("Không tìm thấy tệp bài nộp trong trình duyệt.");
        }
      });
    },

    switchRole: function (role) {
      if (!MENU_CONFIG[role]) return;
      this.state.role = role;
      this.state.screen = MENU_CONFIG[role].items[0].id;
      this.state.studentActiveQuiz = null;
      this.state.studentActiveMaterialId = null;
      this.state.adminSelectedClassId = null;
      this.save();
      this.renderAll();
    },

    navigate: function (screenId) {
      this.state.screen = screenId;
      this.state.studentActiveQuiz = null;
      this.state.studentActiveMaterialId = null;
      this.save();
      this.renderAll();
      window.scrollTo({ top: 0, behavior: "auto" });
    },

    renderAll: function () {
      var loginEl = document.getElementById("login-screen");
      if (!this.state.session) {
        document.body.classList.add("is-logged-out");
        loginEl.classList.remove("hidden");
        this.renderLogin();
        return;
      }
      document.body.classList.remove("is-logged-out");
      loginEl.classList.add("hidden");
      loginEl.innerHTML = "";
      this.renderHeader();
      this.renderNavigation();
      this.renderCurrent();
    },

    syncSidebarState: function () {
      var sidebar = document.getElementById("app-sidebar");
      var btn = document.getElementById("btn-toggle-sidebar");
      var collapsed = Boolean(this.state.sidebarCollapsed);
      if (sidebar) {
        sidebar.classList.toggle("is-collapsed", collapsed);
      }
      if (btn) {
        btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
        btn.setAttribute("title", collapsed ? "Mở rộng thanh menu" : "Thu gọn thanh menu");
        var iconEl = btn.querySelector(".sidebar-toggle-icon");
        var txtEl = btn.querySelector(".sidebar-toggle-text");
        if (iconEl) iconEl.textContent = collapsed ? "»" : "«";
        if (txtEl) txtEl.textContent = collapsed ? "Mở rộng" : "Thu gọn menu";
      }
    },

    toggleSidebar: function () {
      this.state.sidebarCollapsed = !this.state.sidebarCollapsed;
      this.save();
      this.syncSidebarState();
    },

    renderHeader: function () {
      var brandTitle = document.getElementById("brand-title-label");
      if (brandTitle) {
        brandTitle.textContent = this.data.center.name;
      }
      var centerLabel = document.getElementById("center-name-label");
      if (centerLabel) {
        var activeTeacher = this.getActiveTeacher();
        centerLabel.textContent = "Nền tảng học tập • Toán Lớp 6 – 9 • GV: " + (activeTeacher ? activeTeacher.name : "");
      }
      var sess = this.state.session;
      var userBox = document.getElementById("user-box");
      if (userBox && sess) {
        userBox.innerHTML =
          "<span class='user-box-role'>" + this.esc(MENU_CONFIG[sess.role].roleTitle) + "</span>" +
          "<span class='user-box-name'>" + this.esc(sess.displayName || sess.username) + "</span>";
      }
      var backupBtn = document.getElementById("btn-open-backup");
      if (backupBtn) backupBtn.classList.toggle("hidden", !sess || sess.role === "student");
    },

    renderNavigation: function () {
      var role = this.state.role;
      var config = MENU_CONFIG[role];
      var profileEl = document.getElementById("sidebar-profile");
      var sidebarNav = document.getElementById("sidebar-nav");
      var mobileNav = document.getElementById("mobile-nav");

      var userName = "";
      var userMeta = "";
      if (role === "admin") {
        var branch = this.getSelectedBranch();
        var branchClasses = this.getBranchClasses(branch.id);
        userName = branch.managerName;
        userMeta = branch.name + " • " + branchClasses.length + " lớp";
      } else if (role === "teacher") {
        var t = this.getActiveTeacher();
        var tClasses = this.getTeacherClasses(t);
        userName = t.name;
        userMeta = "Môn " + t.subject + " • " + this.getBranchName(t.branchId) + " • " + tClasses.length + " lớp";
      } else if (role === "student") {
        var s = this.getActiveStudent();
        var sCls = this.data.classes.find(function (c) { return c.id === s.classId; });
        userName = s.name;
        userMeta = "Lớp " + this.getClassName(s.classId) + (sCls ? " • Môn " + sCls.subject : "");
      } else {
        var p = this.getDemoParent();
        var child = this.getDemoChildOfParent(p);
        userName = p.name;
        userMeta = "Phụ huynh em " + child.name;
      }

      profileEl.innerHTML =
        "<span class='sidebar-role-tag'>" + this.esc(config.roleTitle) + "</span>" +
        "<div class='sidebar-user-name'>" + this.esc(userName) + "</div>" +
        "<div class='sidebar-user-meta'>" + this.esc(userMeta) + "</div>";

      var currentScreen = this.state.screen;
      sidebarNav.innerHTML = config.items.map(function (item) {
        var activeCls = item.id === currentScreen ? " active" : "";
        return (
          "<button type='button' class='nav-item" + activeCls + "' data-screen='" + item.id + "' title='" + CLP.esc(item.label) + "'>" +
            ICONS[item.icon] +
            "<span>" + CLP.esc(item.label) + "</span>" +
          "</button>"
        );
      }).join("");

      this.syncSidebarState();

      mobileNav.innerHTML = config.items.map(function (item) {
        var activeCls = item.id === currentScreen ? " active" : "";
        return (
          "<button type='button' class='mobile-nav-item" + activeCls + "' data-screen='" + item.id + "'>" +
            ICONS[item.icon] +
            "<span>" + CLP.esc(item.shortLabel) + "</span>" +
          "</button>"
        );
      }).join("");

      [sidebarNav, mobileNav].forEach(function (nav) {
        nav.querySelectorAll("[data-screen]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            CLP.navigate(btn.getAttribute("data-screen"));
          });
        });
      });
    },

    renderCurrent: function () {
      var mainEl = document.getElementById("main-content");
      var viewModule = window.CLP_VIEWS[this.state.role];
      if (!viewModule) {
        mainEl.innerHTML = "<div class='card'>Không tìm thấy màn hình cho vai trò này.</div>";
        return;
      }

      mainEl.innerHTML = viewModule.render(this.state.screen, this);
      if (typeof viewModule.bindEvents === "function") {
        viewModule.bindEvents(mainEl, this);
      }
    },

    openModal: function (title, bodyHtml) {
      if (storage && !this.isFocusOpen()) storage.revokeActiveUrls();
      var backdrop = document.getElementById("modal-backdrop");
      document.getElementById("modal-title").textContent = title;
      document.getElementById("modal-body").innerHTML = bodyHtml;
      backdrop.classList.remove("hidden");
    },

    closeModal: function () {
      if (storage && !this.isFocusOpen()) storage.revokeActiveUrls();
      document.getElementById("modal-backdrop").classList.add("hidden");
      document.getElementById("modal-body").innerHTML = "";
    },

    showToast: function (msg) {
      var toast = document.getElementById("toast");
      toast.textContent = msg;
      toast.classList.remove("hidden");
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toast.classList.add("hidden");
      }, 3000);
    },

    /* ------------------------------------------------------------------------
       ĐĂNG NHẬP DEMO (3 tài khoản: Quản lý / Giáo viên / Học sinh)
       ------------------------------------------------------------------------ */
    renderLogin: function () {
      var el = document.getElementById("login-screen");
      var accounts = this.data.accounts || [];
      var roleIcons = { admin: "QL", teacher: "GV", student: "HS" };
      var quick = accounts.map(function (a) {
        var cfg = MENU_CONFIG[a.role];
        if (!cfg) return "";
        return "<button type='button' class='login-quick' data-quick-user='" + CLP.esc(a.username) + "'>" +
          "<span class='login-quick-icon'>" + roleIcons[a.role] + "</span>" +
          "<span class='login-quick-text'><strong>" + CLP.esc(cfg.roleTitle) + "</strong><small>" + CLP.esc(a.displayName || a.username) + "</small></span>" +
        "</button>";
      }).join("");
      el.innerHTML =
        "<div class='login-card'>" +
          "<div class='login-brand'><div class='brand-mark'>TN</div><div>" +
            "<div class='login-title'>" + this.esc(this.data.center.name) + "</div>" +
            "<div class='login-sub'>Đăng nhập để tiếp tục</div>" +
          "</div></div>" +
          "<form id='login-form' autocomplete='off'>" +
            "<div class='form-group'><label class='form-label' for='login-user'>Tên đăng nhập</label>" +
              "<input class='form-control' id='login-user' required /></div>" +
            "<div class='form-group'><label class='form-label' for='login-pass'>Mật khẩu</label>" +
              "<input class='form-control' id='login-pass' type='password' required /></div>" +
            "<div class='login-error hidden' id='login-error'>Sai tên đăng nhập hoặc mật khẩu.</div>" +
            "<button type='submit' class='btn btn-primary login-submit'>Đăng nhập</button>" +
          "</form>" +
          "<div class='login-divider'><span>Chọn nhanh tài khoản demo</span></div>" +
          "<div class='login-quick-list'>" + quick + "</div>" +
          "<p class='login-note'>Bản demo: dữ liệu chỉ lưu trên trình duyệt của máy này. Tài khoản và mật khẩu demo nằm trong <code>js/data.js</code> (mục accounts) và README.</p>" +
        "</div>";

      document.getElementById("login-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var u = document.getElementById("login-user").value.trim().toLowerCase();
        var p = document.getElementById("login-pass").value;
        if (!CLP.login(u, p)) {
          document.getElementById("login-error").classList.remove("hidden");
        }
      });
      el.querySelectorAll("[data-quick-user]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          document.getElementById("login-user").value = btn.getAttribute("data-quick-user");
          document.getElementById("login-pass").focus();
        });
      });
      setTimeout(function () {
        var inp = document.getElementById("login-user");
        if (inp) inp.focus();
      }, 30);
    },

    login: function (username, password) {
      var acc = (this.data.accounts || []).find(function (a) {
        return a.username.toLowerCase() === username && a.password === password;
      });
      if (!acc || !MENU_CONFIG[acc.role]) return false;
      this.state.session = { username: acc.username, role: acc.role, refId: acc.refId, displayName: acc.displayName };
      if (acc.role === "teacher") this.state.teacherId = acc.refId;
      if (acc.role === "student") this.state.studentId = acc.refId;
      if (acc.role === "admin") this.state.adminBranchId = acc.refId;
      this.state.role = acc.role;
      this.state.screen = MENU_CONFIG[acc.role].items[0].id;
      this.save();
      this.renderAll();
      this.showToast("Xin chào " + (acc.displayName || acc.username) + "!");
      return true;
    },

    logout: function () {
      this.closeFocus(true);
      this.closeModal();
      this.state.session = null;
      this.save();
      this.renderAll();
    },

    /* ------------------------------------------------------------------------
       CỬA SỔ TẬP TRUNG (toàn màn hình): làm bài, xem học liệu, chấm bài
       ------------------------------------------------------------------------ */
    isFocusOpen: function () {
      var el = document.getElementById("focus-overlay");
      return Boolean(el && !el.classList.contains("hidden"));
    },

    openFocus: function (title, bodyHtml, opts) {
      if (storage) storage.revokeActiveUrls();
      var el = document.getElementById("focus-overlay");
      document.getElementById("focus-title").textContent = title;
      var body = document.getElementById("focus-body");
      body.innerHTML = bodyHtml;
      body.scrollTop = 0;
      document.getElementById("focus-actions").innerHTML = "";
      // Trình xem PDF nhúng hay "giành" focus và kéo trang xuống khi tải xong:
      // giữ cửa sổ ở đầu trang trong vài giây đầu nếu người dùng chưa tự cuộn.
      var guard = { until: Date.now() + 3000, user: false };
      var markUser = function () { guard.user = true; };
      body.onwheel = markUser;
      body.ontouchstart = markUser;
      body.onmousedown = markUser;
      body.onkeydown = markUser;
      body.onscroll = function () {
        if (!guard.user && Date.now() < guard.until && body.scrollTop !== 0) body.scrollTop = 0;
      };
      el.classList.remove("hidden");
      document.body.classList.add("focus-open");
      this._focusOpts = opts || {};
      return body;
    },

    closeFocus: function (force) {
      if (!this.isFocusOpen()) return;
      var opts = this._focusOpts || {};
      if (!force && typeof opts.confirmClose === "function") {
        var msg = opts.confirmClose();
        if (msg && !window.confirm(msg)) return;
      }
      if (document.fullscreenElement) {
        try { document.exitFullscreen(); } catch (e) {}
      }
      if (storage) storage.revokeActiveUrls();
      document.getElementById("focus-overlay").classList.add("hidden");
      document.getElementById("focus-body").innerHTML = "";
      document.getElementById("focus-actions").innerHTML = "";
      document.body.classList.remove("focus-open");
      this._focusOpts = null;
      if (typeof opts.onClose === "function") opts.onClose();
    },

    openBackupModal: function () {
      var d = this.data;
      this.openModal(
        "Quản lý & Sao lưu dữ liệu",
        "<div>" +
          "<p style='font-size:13.5px; color:var(--color-text-muted); margin-bottom:14px;'>" +
            "Mọi thay đổi (học liệu, tệp tải lên, bài tập, điểm số, chấm công) đều được <strong>tự động lưu trên trình duyệt này</strong> kể cả khi tải lại trang." +
          "</p>" +
          "<div class='stats-grid stats-grid-3' style='margin-bottom:16px;'>" +
            "<div class='stat-card'><div class='stat-label'>Giáo viên / Lớp</div><div class='stat-value' style='font-size:20px;'>" + d.teachers.length + " / " + d.classes.length + "</div></div>" +
            "<div class='stat-card'><div class='stat-label'>Học liệu</div><div class='stat-value' style='font-size:20px;'>" + d.materials.length + "</div></div>" +
            "<div class='stat-card'><div class='stat-label'>Bài tập / Bài nộp</div><div class='stat-value' style='font-size:20px;'>" + d.assignments.length + " / " + d.studentSubmissions.length + "</div></div>" +
          "</div>" +
          "<div class='quiz-question'>" +
            "<div class='quiz-q-title'>1. Xuất tệp sao lưu toàn bộ (JSON + tệp đính kèm)</div>" +
            "<p style='font-size:13px; color:var(--color-text-light); margin-bottom:10px;'>Dùng để lưu trữ dự phòng hoặc chuyển toàn bộ lớp học, tài liệu và bài tập sang máy tính khác.</p>" +
            "<button type='button' class='btn btn-primary btn-sm' id='btn-export-backup'>Tải xuống tệp sao lưu (.json)</button>" +
          "</div>" +
          "<div class='quiz-question'>" +
            "<div class='quiz-q-title'>2. Khôi phục từ tệp sao lưu (.json)</div>" +
            "<p style='font-size:13px; color:var(--color-text-light); margin-bottom:10px;'>Chọn tệp <code>CLP_SaoLuu_...json</code> đã xuất trước đó.</p>" +
            "<input type='file' id='input-import-backup' accept='.json,application/json' class='form-control' />" +
          "</div>" +
          "<div class='quiz-question' style='border-color:#fecaca; background:#fef2f2;'>" +
            "<div class='quiz-q-title' style='color:#991b1b;'>3. Xóa toàn bộ dữ liệu</div>" +
            "<p style='font-size:13px; color:#7f1d1d; margin-bottom:10px;'>Xóa mọi học liệu, bài tập, bài nộp, nhận xét và tệp đã tải lên trong trình duyệt này (nên xuất sao lưu trước).</p>" +
            "<button type='button' class='btn btn-danger btn-sm' id='btn-reset-demo'>Xóa toàn bộ dữ liệu</button>" +
          "</div>" +
          "<div class='form-actions'>" +
            "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
          "</div>" +
        "</div>"
      );

      document.getElementById("btn-export-backup").addEventListener("click", function () {
        if (!storage) return;
        storage.exportFullBackup(CLP.data).then(function (fileCount) {
          CLP.showToast("Đã xuất sao lưu (kèm " + fileCount + " tệp đính kèm).");
        });
      });

      document.getElementById("input-import-backup").addEventListener("change", function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file || !storage) return;
        storage.importFullBackup(file).then(function (res) {
          CLP.data = hydrateData(res.data);
          CLP.state.teacherId = CLP.data.teachers[0] ? CLP.data.teachers[0].id : null;
          CLP.state.studentId = CLP.data.students[0] ? CLP.data.students[0].id : null;
          CLP.save();
          CLP.closeModal();
          CLP.renderAll();
          CLP.showToast("Đã khôi phục dữ liệu thành công (" + res.fileCount + " tệp đính kèm).");
        }).catch(function (err) {
          CLP.showToast(err.message || "Không thể nhập tệp sao lưu.");
        });
      });

      document.getElementById("btn-reset-demo").addEventListener("click", function () {
        if (!window.confirm("Bạn có chắc muốn XÓA TOÀN BỘ dữ liệu và tệp đã tải lên trong trình duyệt này? Thao tác không thể hoàn tác.")) {
          return;
        }
        var fresh = JSON.parse(JSON.stringify(window.DEMO_DATA));
        var done = function () {
          var keepSession = CLP.state.session;
          CLP.data = fresh;
          CLP.state.session = keepSession;
          CLP.state.teacherId = fresh.demoUsers.teacherId;
          CLP.state.studentId = fresh.demoUsers.studentId;
          CLP.state.adminBranchId = fresh.demoUsers.branchId;
          CLP.state.teacherResultClassId = null;
          CLP.state.teacherResultAssignmentId = null;
          CLP.state.teacherClassSelectedId = null;
          CLP.state.studentActiveQuiz = null;
          CLP.state.studentActiveMaterialId = null;
          CLP.save();
          CLP.closeModal();
          CLP.renderAll();
          CLP.showToast("Đã xóa toàn bộ dữ liệu.");
        };
        if (storage) storage.resetAllStorage().then(done);
        else done();
      });
    }
  };

  window.CLP = CLP;

  document.addEventListener("DOMContentLoaded", function () {
    var logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        if (window.confirm("Đăng xuất khỏi tài khoản hiện tại?")) CLP.logout();
      });
    }
    document.getElementById("focus-close").addEventListener("click", function () { CLP.closeFocus(); });

    var backupBtn = document.getElementById("btn-open-backup");
    if (backupBtn) {
      backupBtn.addEventListener("click", function () {
        CLP.openBackupModal();
      });
    }

    var toggleSidebarBtn = document.getElementById("btn-toggle-sidebar");
    if (toggleSidebarBtn) {
      toggleSidebarBtn.addEventListener("click", function () {
        CLP.toggleSidebar();
      });
    }

    var modalClose = document.getElementById("modal-close");
    var modalBackdrop = document.getElementById("modal-backdrop");
    modalClose.addEventListener("click", function () { CLP.closeModal(); });
    modalBackdrop.addEventListener("click", function (e) {
      if (e.target === modalBackdrop) CLP.closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (!document.getElementById("modal-backdrop").classList.contains("hidden")) {
        CLP.closeModal();
      } else if (document.fullscreenElement) {
        return;
      } else if (CLP.isFocusOpen()) {
        CLP.closeFocus();
      }
    });

    CLP.renderAll();
  });
})();
