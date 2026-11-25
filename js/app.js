/* ============================================================================
   ĐIỀU KHIỂN CHÍNH CỦA ỨNG DỤNG DEMO - CONNECTED LEARNING PLATFORM
   - Quản lý đổi vai trò (Quản lý chi nhánh / Giáo viên / Học sinh / Phụ huynh)
   - Hỗ trợ mô hình nhiều chi nhánh, theo dõi thời gian thật, tính lương & lịch
   - Cung cấp hàm dùng chung (modal, toast, định dạng ngày & tiền tệ)
   ============================================================================ */

(function () {
  var sessionData = JSON.parse(JSON.stringify(window.DEMO_DATA));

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
        { id: "results", label: "Kết quả & nhận xét", shortLabel: "Kết quả", icon: "edit" },
        { id: "my-attendance", label: "Chấm công của tôi", shortLabel: "Chấm công", icon: "clock" }
      ]
    },
    student: {
      roleTitle: "Học sinh",
      items: [
        { id: "lessons", label: "Bài học đã học", shortLabel: "Bài học", icon: "book" },
        { id: "homework", label: "Bài tập được giao", shortLabel: "Bài tập", icon: "check" },
        { id: "practice", label: "Luyện tập thêm", shortLabel: "Luyện tập", icon: "edit" },
        { id: "progress", label: "Tiến độ", shortLabel: "Tiến độ", icon: "chart" }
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

  var CLP = {
    data: sessionData,
    state: {
      role: "admin",
      screen: "overview",
      adminBranchId: sessionData.demoUsers.branchId || sessionData.branches[0].id,
      adminSelectedClassId: null,
      adminAccountFilter: "all",
      adminAttendanceMonth: sessionData.attendance.months[0].key,
      teacherMaterialFilter: { classId: "all", lesson: "all" },
      teacherAssignmentFilter: { classId: "all", topic: "all", difficulty: "all", type: "all" },
      teacherResultClassId: sessionData.classes[0].id,
      teacherResultAssignmentId: null,
      teacherCalendarMode: "week", // "week" | "month"
      teacherCalendarOffset: 0,    // +/- tuần hoặc tháng so với hiện tại
      studentPracticeFilter: { topic: "all", difficulty: "all" },
      studentActiveQuiz: null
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

    // Lấy ngày giờ thực tế hiện tại từ trình duyệt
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

    getWeekdayLabel: function (d) {
      return WEEKDAY_LABELS[d.getDay()];
    },

    // Lấy 7 ngày (Thứ 2 -> Chủ nhật) của tuần offset (0 = tuần này)
    getWeekDates: function (weekOffset) {
      var today = this.getTodayInfo().dateObj;
      var day = today.getDay(); // 0=CN, 1=T2...
      var diffToMonday = day === 0 ? -6 : 1 - day;
      var monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + diffToMonday + (weekOffset || 0) * 7);
      var list = [];
      for (var i = 0; i < 7; i++) {
        list.push(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
      }
      return list;
    },

    // Lấy toàn bộ ngày trong tháng offset (0 = tháng này)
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

    // Tổng hợp các buổi dạy & lịch tập huấn trong 1 ngày cụ thể cho giáo viên
    getTeacherEventsForDate: function (teacherId, dateObj) {
      var d = this.data;
      var dateIso = this.dateToIso(dateObj);
      var weekday = dateObj.getDay();
      var teacher = d.teachers.find(function (t) { return t.id === teacherId; });
      var events = [];

      // 1. Lịch cố định hằng tuần (nếu chưa bị điều chỉnh/hủy riêng ở ngày này)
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

      // 2. Các buổi dạy thêm / dời từ ngày khác sang ngày dateIso này
      d.attendance.customScheduleOverrides.forEach(function (ov) {
        if (ov.teacherId !== teacherId || ov.cancelled || ov.dateIso !== dateIso) return;
        if (ov.sourceTemplateId && ov.originalDateIso === dateIso) return; // đã xử lý ở trên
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

      // 3. Lịch tập huấn do quản lý chi nhánh thông báo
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

    // Các hàm lọc dữ liệu theo Chi nhánh đang chọn ở vai trò Quản lý
    getSelectedBranch: function () {
      var bid = this.state.adminBranchId;
      return this.data.branches.find(function (b) { return b.id === bid; }) || this.data.branches[0];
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

    getDemoTeacher: function () {
      var tid = this.data.demoUsers.teacherId;
      return this.data.teachers.find(function (t) { return t.id === tid; }) || this.data.teachers[0];
    },

    getDemoStudent: function () {
      var sid = this.data.demoUsers.studentId;
      return this.data.students.find(function (s) { return s.id === sid; }) || this.data.students[0];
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
      var subs = this.data.studentSubmissions.filter(function (s) {
        return s.studentId === student.id && typeof s.score === "number";
      });
      var demoStudent = this.getDemoStudent();
      if (student.id !== demoStudent.id && subs.length === 0) {
        return { completion: student.completionRate, avgScore: student.avgScore.toFixed(1) };
      }

      var allSubs = this.data.studentSubmissions.filter(function (s) { return s.studentId === student.id; });
      var doneAssigned = assigned.filter(function (a) {
        return allSubs.some(function (s) { return s.assignmentId === a.id; });
      }).length;

      var completion = assigned.length ? Math.round((doneAssigned / assigned.length) * 100) : 100;
      var totalScore = subs.reduce(function (sum, s) { return sum + s.score; }, 0);
      var avgScore = subs.length ? (totalScore / subs.length).toFixed(1) : "0.0";

      return { completion: completion, avgScore: avgScore };
    },

    getDifficultyBadge: function (diff) {
      if (diff === "Dễ") return "badge-success";
      if (diff === "Trung bình") return "badge-warning";
      return "badge-danger";
    },

    switchRole: function (role) {
      if (!MENU_CONFIG[role]) return;
      this.state.role = role;
      this.state.screen = MENU_CONFIG[role].items[0].id;
      this.state.studentActiveQuiz = null;
      this.state.adminSelectedClassId = null;
      this.renderAll();
    },

    navigate: function (screenId) {
      this.state.screen = screenId;
      this.state.studentActiveQuiz = null;
      this.renderAll();
      window.scrollTo({ top: 0, behavior: "auto" });
    },

    renderAll: function () {
      this.renderHeader();
      this.renderNavigation();
      this.renderCurrent();
    },

    renderHeader: function () {
      var centerLabel = document.getElementById("center-name-label");
      if (centerLabel) {
        centerLabel.textContent = this.data.center.name;
      }
      var currentRole = this.state.role;
      document.querySelectorAll(".role-btn").forEach(function (btn) {
        btn.classList.toggle("active", btn.getAttribute("data-role") === currentRole);
      });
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
        var t = this.getDemoTeacher();
        var tClasses = this.data.classes.filter(function (c) { return c.teacherId === t.id; });
        userName = t.name;
        userMeta = "Môn " + t.subject + " • Dạy " + tClasses.length + " lớp";
      } else if (role === "student") {
        var s = this.getDemoStudent();
        userName = s.name;
        userMeta = "Lớp " + this.getClassName(s.classId) + " • Học sinh mẫu";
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
          "<button type='button' class='nav-item" + activeCls + "' data-screen='" + item.id + "'>" +
            ICONS[item.icon] +
            "<span>" + CLP.esc(item.label) + "</span>" +
          "</button>"
        );
      }).join("");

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
      var backdrop = document.getElementById("modal-backdrop");
      document.getElementById("modal-title").textContent = title;
      document.getElementById("modal-body").innerHTML = bodyHtml;
      backdrop.classList.remove("hidden");
    },

    closeModal: function () {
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
      }, 2800);
    }
  };

  window.CLP = CLP;

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".role-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        CLP.switchRole(btn.getAttribute("data-role"));
      });
    });

    var modalClose = document.getElementById("modal-close");
    var modalBackdrop = document.getElementById("modal-backdrop");
    modalClose.addEventListener("click", function () { CLP.closeModal(); });
    modalBackdrop.addEventListener("click", function (e) {
      if (e.target === modalBackdrop) CLP.closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") CLP.closeModal();
    });

    CLP.renderAll();
  });
})();
