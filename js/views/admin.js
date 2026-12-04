/* ============================================================================
   MÀN HÌNH VAI TRÒ: QUẢN LÝ CHI NHÁNH (ĐA CHI NHÁNH)
   Bao gồm 6 mục:
   1. Tổng quan (lọc theo chi nhánh đang quản lý)
   2. Lớp học & học sinh (các lớp thuộc chi nhánh)
   3. Tài khoản & liên kết (giáo viên, học sinh, phụ huynh của chi nhánh)
   4. Chấm công & Tính lương (tính lương = tổng giờ dạy đã chấm x đơn giá/giờ)
   5. Phản hồi từ phụ huynh
   6. Thông báo (gửi thông báo cho lớp hoặc lịch tập huấn cho giáo viên)
   ============================================================================ */

window.CLP_VIEWS = window.CLP_VIEWS || {};

window.CLP_VIEWS.admin = {
  render: function (screen, CLP) {
    var branchBar = this.renderBranchBar(CLP);
    var body = "";
    switch (screen) {
      case "overview":
        body = this.renderOverview(CLP);
        break;
      case "classes":
        body = this.renderClasses(CLP);
        break;
      case "accounts":
        body = this.renderAccounts(CLP);
        break;
      case "attendance":
        body = this.renderAttendanceAndPayroll(CLP);
        break;
      case "feedback":
        body = this.renderFeedback(CLP);
        break;
      case "announcements":
        body = this.renderAnnouncements(CLP);
        break;
      default:
        body = this.renderOverview(CLP);
    }
    return branchBar + body;
  },

  // Thanh chọn chi nhánh ở đầu màn hình Quản lý (mỗi chi nhánh có 1 quản lý riêng)
  renderBranchBar: function (CLP) {
    var current = CLP.getSelectedBranch();
    var options = CLP.data.branches.map(function (b) {
      return "<option value='" + CLP.esc(b.id) + "'" + (b.id === current.id ? " selected" : "") + ">" + CLP.esc(b.name) + "</option>";
    }).join("");

    return (
      "<div class='branch-bar'>" +
        "<div class='branch-bar-left'>" +
          "<label class='form-label' for='admin-branch-select' style='margin:0;'>Chi nhánh đang xem:</label>" +
          "<select class='form-control' id='admin-branch-select' style='width:auto;'>" + options + "</select>" +
        "</div>" +
        "<div style='font-size:13px; color:var(--color-text-muted);'>" +
          "Quản lý phụ trách: <strong>" + CLP.esc(current.managerName) + "</strong> • " + CLP.esc(current.address) +
        "</div>" +
      "</div>"
    );
  },

  /* --------------------------------------------------------------------------
     1. TỔNG QUAN CHI NHÁNH
     -------------------------------------------------------------------------- */
  renderOverview: function (CLP) {
    var branch = CLP.getSelectedBranch();
    var classes = CLP.getBranchClasses(branch.id);
    var teachers = CLP.getBranchTeachers(branch.id);
    var students = CLP.getBranchStudents(branch.id);
    var feedbacks = CLP.getBranchFeedbacks(branch.id);
    var pendingCount = feedbacks.filter(function (f) { return f.status === "Chưa trả lời"; }).length;

    var classRows = classes.map(function (c) {
      var count = CLP.data.students.filter(function (s) { return s.classId === c.id; }).length;
      return (
        "<tr>" +
          "<td style='white-space:nowrap;'><strong>" + CLP.esc(c.name) + "</strong></td>" +
          "<td style='white-space:nowrap;'>" + CLP.esc(c.subject) + "</td>" +
          "<td>" + CLP.esc(CLP.getTeacherName(c.teacherId)) + "</td>" +
          "<td style='white-space:nowrap;'>" + count + " HS</td>" +
        "</tr>"
      );
    }).join("");

    var latestFeedbacks = feedbacks.slice(0, 3).map(function (f) {
      var badgeClass = f.status === "Đã trả lời" ? "badge-success" : "badge-warning";
      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(f.title) + "</div>" +
            "<div class='item-card-meta'>" +
              "<span>" + CLP.esc(CLP.getParentName(f.parentId)) + "</span>" +
              "<span>•</span>" +
              "<span>" + CLP.esc(f.createdAt) + "</span>" +
            "</div>" +
          "</div>" +
          "<span class='badge " + badgeClass + "'>" + CLP.esc(f.status) + "</span>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Tổng quan – " + CLP.esc(branch.name) + "</h2>" +
          "<p class='page-desc'>Quản lý: " + CLP.esc(branch.managerName) + " • Hệ thống gồm " + CLP.data.branches.length + " chi nhánh trực thuộc</p>" +
        "</div>" +
      "</div>" +

      "<div class='stats-grid'>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Số lớp của chi nhánh</div>" +
          "<div class='stat-value'>" + classes.length + "</div>" +
          "<div class='stat-note'>Lịch dạy linh hoạt nhiều ca</div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Số học sinh</div>" +
          "<div class='stat-value'>" + students.length + "</div>" +
          "<div class='stat-note'>Đang theo học tại chi nhánh</div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Số giáo viên</div>" +
          "<div class='stat-value'>" + teachers.length + "</div>" +
          "<div class='stat-note'>Nhiều GV phụ trách nhiều lớp</div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Phản hồi chưa xử lý</div>" +
          "<div class='stat-value'>" + pendingCount + "</div>" +
          "<div class='stat-note'>Tổng " + feedbacks.length + " phản hồi tại chi nhánh</div>" +
        "</div>" +
      "</div>" +

      "<div class='grid-2'>" +
        "<section class='card'>" +
          "<div class='card-header'>" +
            "<h3 class='card-title'>Danh sách lớp hiện có</h3>" +
            "<button type='button' class='btn btn-outline btn-sm' data-go-screen='classes'>Xem tất cả</button>" +
          "</div>" +
          "<div class='table-wrap'>" +
            "<table class='data-table'>" +
              "<thead><tr><th>Lớp</th><th>Môn</th><th>Giáo viên</th><th>Sĩ số</th></tr></thead>" +
              "<tbody>" + classRows + "</tbody>" +
            "</table>" +
          "</div>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'>" +
            "<h3 class='card-title'>Phản hồi gần đây</h3>" +
            "<button type='button' class='btn btn-outline btn-sm' data-go-screen='feedback'>Xử lý phản hồi</button>" +
          "</div>" +
          "<div class='item-list'>" +
            (latestFeedbacks || "<div class='empty-state'>Chưa có phản hồi nào tại chi nhánh này.</div>") +
          "</div>" +
        "</section>" +
      "</div>"
    );
  },

  /* --------------------------------------------------------------------------
     2. LỚP HỌC & HỌC SINH
     -------------------------------------------------------------------------- */
  renderClasses: function (CLP) {
    var branch = CLP.getSelectedBranch();
    var classes = CLP.getBranchClasses(branch.id);
    var selectedId = CLP.state.adminSelectedClassId;

    if (selectedId) {
      var cls = classes.find(function (c) { return c.id === selectedId; });
      if (cls) {
        var classStudents = CLP.data.students.filter(function (s) { return s.classId === cls.id; });
        var studentRows = classStudents.map(function (st) {
          var parents = CLP.data.parents.filter(function (p) {
            return p.studentIds.indexOf(st.id) !== -1;
          });
          var parentText = parents.length
            ? parents.map(function (p) { return p.name + " (" + p.phone + ")"; }).join(", ")
            : "Chưa liên kết";

          return (
            "<tr>" +
              "<td>" + CLP.esc(st.id) + "</td>" +
              "<td><strong>" + CLP.esc(st.name) + "</strong></td>" +
              "<td>" + CLP.esc(st.school) + "</td>" +
              "<td>" + CLP.esc(parentText) + "</td>" +
              "<td>" + st.completionRate + "%</td>" +
            "</tr>"
          );
        }).join("");

        return (
          "<div class='page-header'>" +
            "<div>" +
              "<h2 class='page-title'>Lớp " + CLP.esc(cls.name) + "</h2>" +
              "<p class='page-desc'>Môn " + CLP.esc(cls.subject) + " • " + CLP.esc(CLP.getTeacherName(cls.teacherId)) + " • " + CLP.esc(cls.schedule) + " (" + cls.hoursPerSession + " giờ/buổi)</p>" +
            "</div>" +
            "<button type='button' class='btn btn-outline' id='btn-back-classes'>← Quay lại danh sách lớp</button>" +
          "</div>" +

          "<section class='card'>" +
            "<div class='card-header'>" +
              "<h3 class='card-title'>Danh sách học sinh (" + classStudents.length + " học sinh)</h3>" +
              "<span class='badge badge-primary'>" + CLP.esc(cls.room) + "</span>" +
            "</div>" +
            "<div class='table-wrap'>" +
              "<table class='data-table'>" +
                "<thead><tr><th>Mã HS</th><th>Họ và tên</th><th>Trường đang học</th><th>Phụ huynh liên hệ</th><th>Hoàn thành BT</th></tr></thead>" +
                "<tbody>" +
                  (studentRows || "<tr><td colspan='5'>Chưa có học sinh trong lớp này.</td></tr>") +
                "</tbody>" +
              "</table>" +
            "</div>" +
          "</section>"
        );
      }
    }

    var rows = classes.map(function (c) {
      var count = CLP.data.students.filter(function (s) { return s.classId === c.id; }).length;
      return (
        "<tr class='row-clickable' data-open-class='" + CLP.esc(c.id) + "'>" +
          "<td><strong>" + CLP.esc(c.name) + "</strong></td>" +
          "<td><span class='badge badge-primary'>" + CLP.esc(c.subject) + "</span></td>" +
          "<td>" + CLP.esc(CLP.getTeacherName(c.teacherId)) + "</td>" +
          "<td>" + CLP.esc(c.schedule) + "</td>" +
          "<td>" + c.hoursPerSession + " giờ/buổi</td>" +
          "<td><strong>" + count + "</strong> HS</td>" +
          "<td><button type='button' class='btn btn-outline btn-sm' data-open-class='" + CLP.esc(c.id) + "'>Xem học sinh</button></td>" +
        "</tr>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Lớp học & học sinh</h2>" +
          "<p class='page-desc'>Danh sách lớp học thuộc " + CLP.esc(branch.name) + ". Bấm vào lớp để xem học sinh.</p>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='table-wrap'>" +
          "<table class='data-table'>" +
            "<thead><tr><th>Tên lớp</th><th>Môn</th><th>Giáo viên</th><th>Lịch học</th><th>Thời lượng</th><th>Sĩ số</th><th>Thao tác</th></tr></thead>" +
            "<tbody>" + rows + "</tbody>" +
          "</table>" +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     3. TÀI KHOẢN & LIÊN KẾT PHỤ HUYNH - HỌC SINH
     -------------------------------------------------------------------------- */
  renderAccounts: function (CLP) {
    var branch = CLP.getSelectedBranch();
    var teachers = CLP.getBranchTeachers(branch.id);
    var students = CLP.getBranchStudents(branch.id);
    var parents = CLP.getBranchParents(branch.id);
    var filter = CLP.state.adminAccountFilter || "all";
    var records = [];

    if (filter === "all" || filter === "teacher") {
      teachers.forEach(function (t) {
        var teachingClasses = CLP.data.classes.filter(function (c) { return c.teacherId === t.id; });
        var clsNames = teachingClasses.map(function (c) { return c.name; }).join(", ");
        records.push({
          id: t.id,
          name: t.name,
          roleLabel: "Giáo viên",
          roleBadge: "badge-primary",
          info: "Môn " + t.subject + " • " + t.phone,
          linkInfo: clsNames ? "Phụ trách: " + clsNames : (t.note || "Giáo viên chi nhánh")
        });
      });
    }

    if (filter === "all" || filter === "student") {
      students.forEach(function (s) {
        var linkedParents = CLP.data.parents.filter(function (p) {
          return p.studentIds.indexOf(s.id) !== -1;
        });
        records.push({
          id: s.id,
          name: s.name,
          roleLabel: "Học sinh",
          roleBadge: "badge-gray",
          info: "Lớp " + CLP.getClassName(s.classId) + " • " + s.school,
          linkInfo: linkedParents.length
            ? "Phụ huynh: " + linkedParents.map(function (p) { return p.name; }).join(", ")
            : "Chưa liên kết phụ huynh"
        });
      });
    }

    if (filter === "all" || filter === "parent") {
      parents.forEach(function (p) {
        var childrenNames = p.studentIds.map(function (sid) {
          var st = CLP.data.students.find(function (s) { return s.id === sid; });
          return st ? st.name + " (" + CLP.getClassName(st.classId) + ")" : sid;
        });
        records.push({
          id: p.id,
          name: p.name,
          roleLabel: "Phụ huynh",
          roleBadge: "badge-success",
          info: "SĐT: " + p.phone,
          linkInfo: childrenNames.length
            ? "Liên kết HS: " + childrenNames.join(", ")
            : "Chưa liên kết học sinh"
        });
      });
    }

    var rows = records.map(function (r) {
      return (
        "<tr>" +
          "<td>" + CLP.esc(r.id) + "</td>" +
          "<td><strong>" + CLP.esc(r.name) + "</strong></td>" +
          "<td><span class='badge " + r.roleBadge + "'>" + CLP.esc(r.roleLabel) + "</span></td>" +
          "<td>" + CLP.esc(r.info) + "</td>" +
          "<td>" + CLP.esc(r.linkInfo) + "</td>" +
        "</tr>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Tài khoản & liên kết</h2>" +
          "<p class='page-desc'>Danh sách giáo viên, học sinh, phụ huynh thuộc " + CLP.esc(branch.name) + ".</p>" +
        "</div>" +
        "<div class='toolbar'>" +
          "<button type='button' class='btn btn-outline' id='btn-open-link-modal'>Liên kết PH – HS</button>" +
          "<button type='button' class='btn btn-primary' id='btn-open-account-modal'>+ Thêm tài khoản</button>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='card-header'>" +
          "<div class='toolbar'>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='account-role-filter'>Lọc theo vai trò</label>" +
              "<select class='form-control' id='account-role-filter'>" +
                "<option value='all'" + (filter === "all" ? " selected" : "") + ">Tất cả (" + (teachers.length + students.length + parents.length) + ")</option>" +
                "<option value='teacher'" + (filter === "teacher" ? " selected" : "") + ">Giáo viên (" + teachers.length + ")</option>" +
                "<option value='student'" + (filter === "student" ? " selected" : "") + ">Học sinh (" + students.length + ")</option>" +
                "<option value='parent'" + (filter === "parent" ? " selected" : "") + ">Phụ huynh (" + parents.length + ")</option>" +
              "</select>" +
            "</div>" +
          "</div>" +
        "</div>" +
        "<div class='table-wrap'>" +
          "<table class='data-table'>" +
            "<thead><tr><th>Mã</th><th>Họ và tên</th><th>Vai trò</th><th>Thông tin</th><th>Phân công / Liên kết</th></tr></thead>" +
            "<tbody>" + rows + "</tbody>" +
          "</table>" +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     4. CHẤM CÔNG & TÍNH LƯƠNG GIÁO VIÊN (GỘP CHUNG)
     Lương = Tổng số giờ dạy (từ các buổi đã chấm) x Đơn giá (mặc định 50.000đ/giờ)
     -------------------------------------------------------------------------- */
  renderAttendanceAndPayroll: function (CLP) {
    var branch = CLP.getSelectedBranch();
    var teachers = CLP.getBranchTeachers(branch.id);
    var att = CLP.data.attendance;
    var rate = CLP.data.center.hourlyRate || 50000;
    var selectedMonth = CLP.state.adminAttendanceMonth || att.months[0].key;
    var monthObj = att.months.find(function (m) { return m.key === selectedMonth; }) || att.months[0];
    var monthMap = att.monthlyRecords[monthObj.key] || {};

    var dayHeaders = monthObj.sampleDays.map(function (day) {
      return "<th class='att-cell'>" + CLP.esc(day) + "</th>";
    }).join("");

    var totalBranchSalary = 0;
    var totalBranchHours = 0;
    var totalBranchSessions = 0;

    var rows = teachers.map(function (t) {
      var sessions = monthMap[t.id] || [];
      var teacherHours = 0;
      sessions.forEach(function (s) {
        teacherHours += (typeof s === "object" ? s.hours : 1.5);
      });
      var salary = teacherHours * rate;
      totalBranchSalary += salary;
      totalBranchHours += teacherHours;
      totalBranchSessions += sessions.length;

      var dayCells = monthObj.sampleDays.map(function (day) {
        var daySessions = sessions.filter(function (s) {
          return (typeof s === "object" ? s.date : s) === day;
        });
        if (!daySessions.length) {
          return "<td class='att-cell'><span class='att-empty'>–</span></td>";
        }
        var dayHrs = daySessions.reduce(function (sum, s) { return sum + (typeof s === "object" ? s.hours : 1.5); }, 0);
        return (
          "<td class='att-cell'>" +
            "<span class='att-mark att-present' title='Đã chấm " + daySessions.length + " buổi (" + dayHrs + " giờ)'>" +
              (daySessions.length > 1 ? daySessions.length + "b" : "✓") +
            "</span>" +
          "</td>"
        );
      }).join("");

      return (
        "<tr>" +
          "<td style='white-space:nowrap;'><strong>" + CLP.esc(t.name) + "</strong></td>" +
          "<td style='white-space:nowrap;'>" + CLP.esc(t.subject) + "</td>" +
          dayCells +
          "<td class='att-cell' style='white-space:nowrap;'><strong>" + sessions.length + " buổi</strong></td>" +
          "<td class='att-cell' style='white-space:nowrap;'>" + teacherHours + " giờ</td>" +
          "<td style='white-space:nowrap;'><strong>" + CLP.formatCurrency(salary) + "</strong></td>" +
        "</tr>"
      );
    }).join("");

    var monthOptions = att.months.map(function (m) {
      return "<option value='" + CLP.esc(m.key) + "'" + (m.key === monthObj.key ? " selected" : "") + ">" + CLP.esc(m.label) + "</option>";
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Chấm công & Tính lương giáo viên</h2>" +
          "<p class='page-desc'>Công thức: <strong>Lương = Tổng số giờ đã chấm × " + CLP.formatCurrency(rate) + "/giờ</strong> (" + CLP.esc(branch.name) + ").</p>" +
        "</div>" +
        "<div class='toolbar'>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='att-month-select'>Tháng</label>" +
            "<select class='form-control' id='att-month-select'>" + monthOptions + "</select>" +
          "</div>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='hourly-rate-input'>Đơn giá / giờ (VNĐ)</label>" +
            "<input class='form-control' type='number' min='10000' step='5000' id='hourly-rate-input' value='" + rate + "' style='width:140px;' />" +
          "</div>" +
        "</div>" +
      "</div>" +

      "<div class='stats-grid stats-grid-3'>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Tổng buổi đã chấm</div>" +
          "<div class='stat-value'>" + totalBranchSessions + "</div>" +
          "<div class='stat-note'>" + CLP.esc(monthObj.label) + "</div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Tổng số giờ dạy</div>" +
          "<div class='stat-value'>" + totalBranchHours + " giờ</div>" +
          "<div class='stat-note'>Quy đổi từ lịch thực tế từng lớp</div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Tổng quỹ lương tạm tính</div>" +
          "<div class='stat-value' style='font-size:24px;'>" + CLP.formatCurrency(totalBranchSalary) + "</div>" +
          "<div class='stat-note'>Đơn giá " + CLP.formatCurrency(rate) + "/giờ</div>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='card-header'>" +
          "<h3 class='card-title'>Bảng công & lương " + CLP.esc(monthObj.label) + "</h3>" +
          "<span class='badge badge-primary'>✓ = 1 buổi • 2b = 2 buổi/ngày</span>" +
        "</div>" +
        "<div class='table-wrap'>" +
          "<table class='data-table'>" +
            "<thead><tr><th>Giáo viên</th><th>Môn</th>" + dayHeaders + "<th class='att-cell'>Tổng buổi</th><th class='att-cell'>Tổng giờ</th><th>Lương tạm tính</th></tr></thead>" +
            "<tbody>" + rows + "</tbody>" +
          "</table>" +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     5. PHẢN HỒI TỪ PHỤ HUYNH
     -------------------------------------------------------------------------- */
  renderFeedback: function (CLP) {
    var branch = CLP.getSelectedBranch();
    var feedbacks = CLP.getBranchFeedbacks(branch.id);

    var items = feedbacks.map(function (f) {
      var isDone = f.status === "Đã trả lời";
      var badge = isDone ? "badge-success" : "badge-warning";
      var btnText = isDone ? "Xem / Sửa trả lời" : "Xem & trả lời";

      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(f.title) + "</div>" +
            "<div class='item-card-meta'>" +
              "<span><strong>" + CLP.esc(CLP.getParentName(f.parentId)) + "</strong> (PH em " + CLP.esc(CLP.getStudentName(f.studentId)) + ")</span>" +
              "<span>•</span>" +
              "<span>" + CLP.esc(f.createdAt) + "</span>" +
              "<span class='badge " + badge + "'>" + CLP.esc(f.status) + "</span>" +
            "</div>" +
            "<p class='item-card-desc'>" + CLP.esc(f.content) + "</p>" +
            (f.reply
              ? "<div class='quiz-explanation'><strong>Trả lời của quản lý (" + CLP.esc(f.repliedAt) + "):</strong> " + CLP.esc(f.reply) + "</div>"
              : "") +
          "</div>" +
          "<div class='item-card-actions'>" +
            "<button type='button' class='btn " + (isDone ? "btn-outline" : "btn-primary") + " btn-sm' data-reply-feedback='" + CLP.esc(f.id) + "'>" + btnText + "</button>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Phản hồi từ phụ huynh</h2>" +
          "<p class='page-desc'>Phản hồi gửi tới " + CLP.esc(branch.name) + " (lưu tạm trong phiên demo).</p>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='item-list'>" +
          (items || "<div class='empty-state'>Chưa có phản hồi nào cho chi nhánh này.</div>") +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     6. THÔNG BÁO (LỚP HỌC HOẶC LỊCH TẬP HUẤN GIÁO VIÊN)
     -------------------------------------------------------------------------- */
  renderAnnouncements: function (CLP) {
    var branch = CLP.getSelectedBranch();
    var branchClasses = CLP.getBranchClasses(branch.id);
    var announcements = CLP.getBranchAnnouncements(branch.id);
    var todayIso = CLP.getTodayInfo().iso;

    var classOptions = branchClasses.map(function (c) {
      return "<option value='" + CLP.esc(c.id) + "'>" + CLP.esc(c.name) + " (" + CLP.esc(c.subject) + ")</option>";
    }).join("");

    var listHtml = announcements.map(function (a) {
      var targetTag = a.category === "Lịch tập huấn"
        ? "<span class='badge badge-warning'>Lịch tập huấn GV</span>"
        : "<span class='badge badge-primary'>Lớp " + CLP.esc(CLP.getClassName(a.classId)) + "</span>";
      var extraTraining = a.category === "Lịch tập huấn" && a.trainingDate
        ? "<p class='item-card-desc' style='margin-top:4px;'><strong>Thời gian:</strong> " + CLP.esc(a.trainingDate) + " (" + CLP.esc(a.trainingTime || "09:00 - 11:00") + ") • " + CLP.esc(a.trainingLocation || "") + "</p>"
        : "";

      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
            "<div class='item-card-meta'>" +
              targetTag +
              "<span class='badge badge-gray'>" + CLP.esc(a.category) + "</span>" +
              "<span>•</span>" +
              "<span>" + CLP.esc(a.createdAt) + "</span>" +
            "</div>" +
            extraTraining +
            "<p class='item-card-desc'>" + CLP.esc(a.content) + "</p>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Thông báo & Lịch tập huấn</h2>" +
          "<p class='page-desc'>Gửi thông báo lịch học/bài tập đến lớp hoặc gửi lịch tập huấn tới lịch của giáo viên chi nhánh.</p>" +
        "</div>" +
      "</div>" +

      "<div class='grid-2'>" +
        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Soạn thông báo mới</h3></div>" +
          "<form id='form-send-announcement'>" +
            "<div class='form-group' style='margin-bottom: 12px;'>" +
              "<label class='form-label' for='ann-category'>Loại thông báo</label>" +
              "<select class='form-control' id='ann-category'>" +
                "<option value='Lịch học'>Lịch học (gửi tới lớp)</option>" +
                "<option value='Bài tập'>Bài tập (gửi tới lớp)</option>" +
                "<option value='Lịch tập huấn'>Lịch tập huấn (gửi tới lịch giáo viên)</option>" +
                "<option value='Thông báo chung'>Thông báo chung</option>" +
              "</select>" +
            "</div>" +
            "<div class='form-group' id='wrap-ann-class' style='margin-bottom: 12px;'>" +
              "<label class='form-label' for='ann-class'>Gửi đến lớp</label>" +
              "<select class='form-control' id='ann-class'>" + classOptions + "</select>" +
            "</div>" +
            "<div id='wrap-ann-training' class='hidden'>" +
              "<div class='form-group' style='margin-bottom: 12px;'>" +
                "<label class='form-label' for='ann-training-date'>Ngày tập huấn</label>" +
                "<input class='form-control' type='date' id='ann-training-date' value='" + todayIso + "' />" +
              "</div>" +
              "<div class='form-group' style='margin-bottom: 12px;'>" +
                "<label class='form-label' for='ann-training-time'>Khung giờ</label>" +
                "<input class='form-control' type='text' id='ann-training-time' value='09:00 - 11:00' />" +
              "</div>" +
              "<div class='form-group' style='margin-bottom: 12px;'>" +
                "<label class='form-label' for='ann-training-loc'>Địa điểm</label>" +
                "<input class='form-control' type='text' id='ann-training-loc' value='Phòng họp tầng 2' />" +
              "</div>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom: 12px;'>" +
              "<label class='form-label' for='ann-title'>Tiêu đề</label>" +
              "<input class='form-control' type='text' id='ann-title' placeholder='VD: Lịch tập huấn chuyên môn hoặc dặn dò lớp' required />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='ann-content'>Nội dung thông báo</label>" +
              "<textarea class='form-control' id='ann-content' placeholder='Nhập nội dung chi tiết...' required></textarea>" +
            "</div>" +
            "<div class='form-actions'>" +
              "<button type='submit' class='btn btn-primary'>Gửi thông báo</button>" +
            "</div>" +
          "</form>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Thông báo đã gửi (" + announcements.length + ")</h3></div>" +
          "<div class='item-list'>" +
            (listHtml || "<div class='empty-state'>Chưa có thông báo nào tại chi nhánh này.</div>") +
          "</div>" +
        "</section>" +
      "</div>"
    );
  },

  /* --------------------------------------------------------------------------
     XỬ LÝ SỰ KIỆN CHO MÀN HÌNH QUẢN LÝ CHI NHÁNH
     -------------------------------------------------------------------------- */
  bindEvents: function (container, CLP) {
    // Đổi chi nhánh đang quản lý
    var branchSel = container.querySelector("#admin-branch-select");
    if (branchSel) {
      branchSel.addEventListener("change", function () {
        CLP.state.adminBranchId = branchSel.value;
        CLP.state.adminSelectedClassId = null;
        CLP.renderAll();
      });
    }

    // Chuyển nhanh từ Tổng quan
    container.querySelectorAll("[data-go-screen]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        CLP.navigate(btn.getAttribute("data-go-screen"));
      });
    });

    // Bấm vào lớp để xem danh sách học sinh
    container.querySelectorAll("[data-open-class]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        CLP.state.adminSelectedClassId = el.getAttribute("data-open-class");
        CLP.renderCurrent();
      });
    });

    var btnBackClasses = container.querySelector("#btn-back-classes");
    if (btnBackClasses) {
      btnBackClasses.addEventListener("click", function () {
        CLP.state.adminSelectedClassId = null;
        CLP.renderCurrent();
      });
    }

    // Lọc tài khoản
    var accountFilter = container.querySelector("#account-role-filter");
    if (accountFilter) {
      accountFilter.addEventListener("change", function () {
        CLP.state.adminAccountFilter = accountFilter.value;
        CLP.renderCurrent();
      });
    }

    // Thêm tài khoản mới vào chi nhánh đang xem
    var btnAccountModal = container.querySelector("#btn-open-account-modal");
    if (btnAccountModal) {
      btnAccountModal.addEventListener("click", function () {
        var branch = CLP.getSelectedBranch();
        var branchClasses = CLP.getBranchClasses(branch.id);
        var classOpts = branchClasses.map(function (c) {
          return "<option value='" + CLP.esc(c.id) + "'>" + CLP.esc(c.name) + "</option>";
        }).join("");

        CLP.openModal(
          "Thêm tài khoản mới – " + branch.name,
          "<form id='modal-form-account'>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Vai trò</label>" +
              "<select class='form-control' id='new-acc-role'>" +
                "<option value='student'>Học sinh</option>" +
                "<option value='parent'>Phụ huynh</option>" +
                "<option value='teacher'>Giáo viên</option>" +
              "</select>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Họ và tên</label>" +
              "<input class='form-control' type='text' id='new-acc-name' placeholder='VD: Nguyễn Văn An' required />" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Số điện thoại</label>" +
              "<input class='form-control' type='text' id='new-acc-phone' placeholder='VD: 0909 123 456' required />" +
            "</div>" +
            "<div class='form-group' id='wrap-acc-class' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Lớp học (nếu là học sinh)</label>" +
              "<select class='form-control' id='new-acc-class'>" + classOpts + "</select>" +
            "</div>" +
            "<div class='form-group hidden' id='wrap-acc-subject' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Môn giảng dạy (nếu là giáo viên)</label>" +
              "<select class='form-control' id='new-acc-subject'>" +
                (CLP.data.subjects || ["Toán", "Văn", "Tiếng Anh"]).map(function (sj) {
                  return "<option value='" + CLP.esc(sj) + "'>" + CLP.esc(sj) + "</option>";
                }).join("") +
              "</select>" +
            "</div>" +
            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
              "<button type='submit' class='btn btn-primary'>Lưu tài khoản</button>" +
            "</div>" +
          "</form>"
        );

        var roleSel = document.getElementById("new-acc-role");
        var wrapClass = document.getElementById("wrap-acc-class");
        var wrapSubj = document.getElementById("wrap-acc-subject");
        roleSel.addEventListener("change", function () {
          wrapClass.classList.toggle("hidden", roleSel.value !== "student");
          wrapSubj.classList.toggle("hidden", roleSel.value !== "teacher");
        });

        document.getElementById("modal-form-account").addEventListener("submit", function (e) {
          e.preventDefault();
          var role = roleSel.value;
          var name = document.getElementById("new-acc-name").value.trim();
          var phone = document.getElementById("new-acc-phone").value.trim();
          if (!name) return;

          if (role === "teacher") {
            CLP.data.teachers.push({
              id: CLP.nextId("GV", CLP.data.teachers),
              branchId: branch.id,
              name: name,
              subject: document.getElementById("new-acc-subject").value,
              phone: phone,
              email: "giaovien@demo.local",
              note: "Giáo viên thêm mới tại " + branch.name
            });
          } else if (role === "student") {
            CLP.data.students.push({
              id: CLP.nextId("HS", CLP.data.students),
              name: name,
              classId: document.getElementById("new-acc-class").value,
              school: "THCS Mẫu Mới",
              phone: phone,
              completionRate: 0,
              avgScore: 0
            });
          } else {
            CLP.data.parents.push({
              id: CLP.nextId("PH", CLP.data.parents),
              branchId: branch.id,
              name: name,
              phone: phone,
              studentIds: []
            });
          }

          CLP.save();
          CLP.closeModal();
          CLP.showToast("Đã thêm tài khoản vào " + branch.name + ".");
          CLP.renderAll();
        });
      });
    }

    // Liên kết phụ huynh - học sinh trong chi nhánh
    var btnLinkModal = container.querySelector("#btn-open-link-modal");
    if (btnLinkModal) {
      btnLinkModal.addEventListener("click", function () {
        var branch = CLP.getSelectedBranch();
        var branchParents = CLP.getBranchParents(branch.id);
        var branchStudents = CLP.getBranchStudents(branch.id);

        var parentOpts = branchParents.map(function (p) {
          return "<option value='" + CLP.esc(p.id) + "'>" + CLP.esc(p.name) + " (" + CLP.esc(p.id) + ")</option>";
        }).join("");
        var studentOpts = branchStudents.map(function (s) {
          return "<option value='" + CLP.esc(s.id) + "'>" + CLP.esc(s.name) + " – " + CLP.esc(CLP.getClassName(s.classId)) + "</option>";
        }).join("");

        CLP.openModal(
          "Liên kết Phụ huynh – Học sinh",
          "<form id='modal-form-link'>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Chọn phụ huynh</label>" +
              "<select class='form-control' id='link-parent-id'>" + parentOpts + "</select>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Chọn học sinh cần liên kết</label>" +
              "<select class='form-control' id='link-student-id'>" + studentOpts + "</select>" +
            "</div>" +
            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
              "<button type='submit' class='btn btn-primary'>Xác nhận liên kết</button>" +
            "</div>" +
          "</form>"
        );

        document.getElementById("modal-form-link").addEventListener("submit", function (e) {
          e.preventDefault();
          var pid = document.getElementById("link-parent-id").value;
          var sid = document.getElementById("link-student-id").value;
          var parent = CLP.data.parents.find(function (p) { return p.id === pid; });
          if (parent && parent.studentIds.indexOf(sid) === -1) {
            parent.studentIds.push(sid);
          }
          CLP.save();
          CLP.closeModal();
          CLP.showToast("Đã liên kết phụ huynh và học sinh.");
          CLP.renderCurrent();
        });
      });
    }

    // Lọc tháng chấm công & chỉnh đơn giá lương/giờ
    var monthSelect = container.querySelector("#att-month-select");
    if (monthSelect) {
      monthSelect.addEventListener("change", function () {
        CLP.state.adminAttendanceMonth = monthSelect.value;
        CLP.renderCurrent();
      });
    }

    var rateInput = container.querySelector("#hourly-rate-input");
    if (rateInput) {
      rateInput.addEventListener("change", function () {
        var val = parseInt(rateInput.value, 10);
        if (!isNaN(val) && val > 0) {
          CLP.data.center.hourlyRate = val;
          CLP.save();
          CLP.showToast("Đã cập nhật mức lương " + CLP.formatCurrency(val) + "/giờ.");
          CLP.renderCurrent();
        }
      });
    }

    // Trả lời phản hồi phụ huynh
    container.querySelectorAll("[data-reply-feedback]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var fid = btn.getAttribute("data-reply-feedback");
        var fb = CLP.data.parentFeedbacks.find(function (item) { return item.id === fid; });
        if (!fb) return;

        CLP.openModal(
          "Chi tiết phản hồi phụ huynh",
          "<div>" +
            "<p style='margin-bottom:6px;'><strong>" + CLP.esc(fb.title) + "</strong></p>" +
            "<p style='font-size:13px; color:var(--color-text-light); margin-bottom:12px;'>Người gửi: " +
              CLP.esc(CLP.getParentName(fb.parentId)) + " • Học sinh: " + CLP.esc(CLP.getStudentName(fb.studentId)) + " • " + CLP.esc(fb.createdAt) +
            "</p>" +
            "<div class='quiz-explanation' style='margin-bottom:16px;'>" + CLP.esc(fb.content) + "</div>" +
            "<form id='modal-form-reply'>" +
              "<div class='form-group'>" +
                "<label class='form-label' for='reply-text'>Câu trả lời của quản lý chi nhánh</label>" +
                "<textarea class='form-control' id='reply-text' placeholder='Nhập nội dung trả lời gửi tới phụ huynh...' required>" + CLP.esc(fb.reply || "") + "</textarea>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
                "<button type='submit' class='btn btn-primary'>Gửi trả lời</button>" +
              "</div>" +
            "</form>" +
          "</div>"
        );

        document.getElementById("modal-form-reply").addEventListener("submit", function (e) {
          e.preventDefault();
          var text = document.getElementById("reply-text").value.trim();
          if (!text) return;
          fb.reply = text;
          fb.status = "Đã trả lời";
          fb.repliedAt = CLP.getTodayDateStr();
          CLP.save();
          CLP.closeModal();
          CLP.showToast("Đã gửi câu trả lời cho phụ huynh.");
          CLP.renderCurrent();
        });
      });
    });

    // Ẩn/hiện trường ngày tập huấn khi chọn loại thông báo
    var annCat = container.querySelector("#ann-category");
    var wrapAnnClass = container.querySelector("#wrap-ann-class");
    var wrapAnnTraining = container.querySelector("#wrap-ann-training");
    if (annCat && wrapAnnClass && wrapAnnTraining) {
      annCat.addEventListener("change", function () {
        var isTraining = annCat.value === "Lịch tập huấn";
        wrapAnnClass.classList.toggle("hidden", isTraining);
        wrapAnnTraining.classList.toggle("hidden", !isTraining);
      });
    }

    // Gửi thông báo hoặc lịch tập huấn
    var annForm = container.querySelector("#form-send-announcement");
    if (annForm) {
      annForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var branch = CLP.getSelectedBranch();
        var category = document.getElementById("ann-category").value;
        var classId = document.getElementById("ann-class").value;
        var title = document.getElementById("ann-title").value.trim();
        var content = document.getElementById("ann-content").value.trim();
        if (!title || !content) return;

        var entry = {
          id: "TB" + Date.now(),
          branchId: branch.id,
          classId: category === "Lịch tập huấn" ? "" : classId,
          category: category,
          title: title,
          content: content,
          createdAt: CLP.getTodayDateStr(),
          sender: branch.managerName
        };

        if (category === "Lịch tập huấn") {
          var tDate = document.getElementById("ann-training-date").value || CLP.getTodayInfo().iso;
          var tTime = document.getElementById("ann-training-time").value.trim() || "09:00 - 11:00";
          var tLoc = document.getElementById("ann-training-loc").value.trim() || branch.name;
          entry.trainingDate = tDate;
          entry.trainingTime = tTime;
          entry.trainingLocation = tLoc;

          CLP.data.attendance.trainingEvents.push({
            id: "TR" + Date.now(),
            branchId: branch.id,
            title: title,
            dateIso: tDate,
            timeSlot: tTime,
            location: tLoc,
            sender: branch.managerName
          });
          CLP.showToast("Đã gửi lịch tập huấn tới lịch của giáo viên chi nhánh.");
        } else {
          CLP.showToast("Đã gửi thông báo đến lớp " + CLP.getClassName(classId) + ".");
        }

        CLP.data.announcements.unshift(entry);
        CLP.save();
        CLP.renderCurrent();
      });
    }
  }
};
