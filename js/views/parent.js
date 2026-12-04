/* ============================================================================
   MÀN HÌNH VAI TRÒ: PHỤ HUYNH (dùng 1 phụ huynh mẫu có 1 con: Bà Lê Thị Hồng - con Trần Bảo Nam)
   Bao gồm 3 mục:
   1. Tổng quan của con (nội dung đang học, bài tập đã/chưa hoàn thành, kết quả gần đây)
   2. Nhận xét của giáo viên (theo dòng thời gian)
   3. Gửi phản hồi (form gửi phản hồi đến quản lý chi nhánh + danh sách kèm trạng thái)
   ============================================================================ */

window.CLP_VIEWS = window.CLP_VIEWS || {};

window.CLP_VIEWS.parent = {
  render: function (screen, CLP) {
    switch (screen) {
      case "child-overview":
        return this.renderChildOverview(CLP);
      case "teacher-notes":
        return this.renderTeacherNotes(CLP);
      case "send-feedback":
        return this.renderSendFeedback(CLP);
      default:
        return this.renderChildOverview(CLP);
    }
  },

  /* --------------------------------------------------------------------------
     1. TỔNG QUAN CỦA CON
     -------------------------------------------------------------------------- */
  renderChildOverview: function (CLP) {
    var parent = CLP.getDemoParent();
    var child = CLP.getDemoChildOfParent(parent);
    var childClass = CLP.data.classes.find(function (c) { return c.id === child.classId; });

    var currentLessons = CLP.data.materials.filter(function (m) {
      return m.classId === child.classId;
    }).slice(-3).reverse();

    var lessonsHtml = currentLessons.map(function (m) {
      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(m.title) + "</div>" +
            "<div class='item-card-meta'>" +
              "<span class='badge badge-primary'>" + CLP.esc(m.subject) + "</span>" +
              "<span>" + CLP.esc(m.lesson) + "</span>" +
              "<span>•</span>" +
              "<span>Ngày " + CLP.esc(m.createdAt) + "</span>" +
            "</div>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    var assigned = CLP.data.assignments.filter(function (a) {
      return a.assignedClassIds.indexOf(child.classId) !== -1;
    });
    var doneList = [];
    var pendingList = [];
    assigned.forEach(function (a) {
      var sub = CLP.getSubmission(child.id, a.id);
      if (sub) doneList.push({ assignment: a, sub: sub });
      else pendingList.push(a);
    });

    var homeworkHtml =
      doneList.map(function (item) {
        var scoreBadge = typeof item.sub.score === "number"
          ? "<span>Điểm: <strong>" + item.sub.score.toFixed(1) + "/10</strong></span>"
          : "<span>Chờ giáo viên chấm</span>";
        return (
          "<div class='item-card'>" +
            "<div class='item-card-main'>" +
              "<div class='item-card-title'>" + CLP.esc(item.assignment.title) + "</div>" +
              "<div class='item-card-meta'>" +
                "<span class='badge badge-success'>Đã hoàn thành</span>" +
                scoreBadge +
              "</div>" +
            "</div>" +
          "</div>"
        );
      }).join("") +
      pendingList.map(function (a) {
        return (
          "<div class='item-card'>" +
            "<div class='item-card-main'>" +
              "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
              "<div class='item-card-meta'>" +
                "<span class='badge badge-warning'>Chưa hoàn thành</span>" +
                "<span>Hạn nộp: " + CLP.esc(a.dueDate) + "</span>" +
              "</div>" +
            "</div>" +
          "</div>"
        );
      }).join("");

    var recentSubs = CLP.data.studentSubmissions.filter(function (s) {
      return s.studentId === child.id && typeof s.score === "number";
    }).slice().reverse();

    var recentRows = recentSubs.map(function (sub) {
      var a = CLP.data.assignments.find(function (item) { return item.id === sub.assignmentId; });
      var detail = a && a.type === "essay" ? "Tự luận" : (sub.correctCount + "/" + sub.totalCount + " câu");
      return (
        "<tr>" +
          "<td>" + CLP.esc(sub.date) + "</td>" +
          "<td><strong>" + CLP.esc(a ? a.title : sub.assignmentId) + "</strong></td>" +
          "<td>" + CLP.esc(detail) + "</td>" +
          "<td><strong>" + sub.score.toFixed(1) + "</strong> / 10</td>" +
        "</tr>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Tổng quan của con: " + CLP.esc(child.name) + "</h2>" +
          "<p class='page-desc'>Lớp " + CLP.esc(childClass ? childClass.name : "") + " • Giáo viên: " + CLP.esc(childClass ? CLP.getTeacherName(childClass.teacherId) : "") + " • " + CLP.esc(childClass ? childClass.schedule : "") + "</p>" +
        "</div>" +
      "</div>" +

      "<div class='stats-grid stats-grid-3'>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Bài tập đã hoàn thành</div>" +
          "<div class='stat-value'>" + doneList.length + "/" + assigned.length + "</div>" +
          "<div class='stat-note'>Bài tập giáo viên giao trên lớp</div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Bài tập chưa làm</div>" +
          "<div class='stat-value'>" + pendingList.length + "</div>" +
          "<div class='stat-note'>Cần hoàn thành đúng hạn</div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Điểm trung bình gần đây</div>" +
          "<div class='stat-value'>" + CLP.getStudentLiveStats(child).avgScore + "</div>" +
          "<div class='stat-note'>Tính trên " + recentSubs.length + " bài đã có điểm</div>" +
        "</div>" +
      "</div>" +

      "<div class='grid-2'>" +
        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Nội dung đang học</h3></div>" +
          "<div class='item-list'>" + lessonsHtml + "</div>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Tình hình bài tập được giao</h3></div>" +
          "<div class='item-list'>" +
            (homeworkHtml || "<div class='empty-state'>Chưa có bài tập được giao.</div>") +
          "</div>" +
        "</section>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='card-header'><h3 class='card-title'>Kết quả làm bài gần đây</h3></div>" +
        "<div class='table-wrap'>" +
          "<table class='data-table'>" +
            "<thead><tr><th>Ngày</th><th>Bài tập</th><th>Chi tiết</th><th>Điểm</th></tr></thead>" +
            "<tbody>" + recentRows + "</tbody>" +
          "</table>" +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     2. NHẬN XÉT CỦA GIÁO VIÊN
     -------------------------------------------------------------------------- */
  renderTeacherNotes: function (CLP) {
    var parent = CLP.getDemoParent();
    var child = CLP.getDemoChildOfParent(parent);
    var notes = CLP.data.teacherNotes.filter(function (n) {
      return n.studentId === child.id;
    });

    var listHtml = notes.map(function (n) {
      var teacher = CLP.data.teachers.find(function (t) { return t.id === n.teacherId; });
      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-meta' style='margin-top:0; margin-bottom:6px;'>" +
              "<span class='badge badge-primary'>" + CLP.esc(n.date) + "</span>" +
              "<strong>" + CLP.esc(teacher ? teacher.name : "Giáo viên") + "</strong>" +
              (teacher ? "<span>(" + CLP.esc(teacher.subject) + ")</span>" : "") +
            "</div>" +
            "<p class='item-card-desc' style='margin-top:0; color:var(--color-text);'>" + CLP.esc(n.content) + "</p>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Nhận xét của giáo viên</h2>" +
          "<p class='page-desc'>Theo dõi nhận xét của thầy cô về em " + CLP.esc(child.name) + " theo thời gian.</p>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='item-list'>" +
          (listHtml || "<div class='empty-state'>Chưa có nhận xét nào từ giáo viên.</div>") +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     3. GỬI PHẢN HỒI ĐẾN QUẢN LÝ CHI NHÁNH
     -------------------------------------------------------------------------- */
  renderSendFeedback: function (CLP) {
    var parent = CLP.getDemoParent();
    var child = CLP.getDemoChildOfParent(parent);
    var myFeedbacks = CLP.data.parentFeedbacks.filter(function (f) {
      return f.parentId === parent.id;
    });

    var listHtml = myFeedbacks.map(function (f) {
      var isDone = f.status === "Đã trả lời";
      var badge = isDone ? "badge-success" : "badge-warning";
      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(f.title) + "</div>" +
            "<div class='item-card-meta'>" +
              "<span>Ngày gửi: " + CLP.esc(f.createdAt) + "</span>" +
              "<span class='badge " + badge + "'>" + CLP.esc(f.status) + "</span>" +
            "</div>" +
            "<p class='item-card-desc'>" + CLP.esc(f.content) + "</p>" +
            (isDone && f.reply
              ? "<div class='quiz-explanation'><strong>Phản hồi từ trung tâm (" + CLP.esc(f.repliedAt) + "):</strong> " + CLP.esc(f.reply) + "</div>"
              : "") +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Gửi phản hồi đến trung tâm</h2>" +
          "<p class='page-desc'>Trao đổi với quản lý chi nhánh về lịch học, tình hình học tập của em " + CLP.esc(child.name) + ".</p>" +
        "</div>" +
      "</div>" +

      "<div class='grid-2'>" +
        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Gửi câu hỏi / phản hồi mới</h3></div>" +
          "<form id='form-parent-feedback'>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label' for='fb-title'>Tiêu đề</label>" +
              "<input class='form-control' type='text' id='fb-title' placeholder='VD: Hỏi về lịch học bù tuần này' required />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='fb-content'>Nội dung trao đổi</label>" +
              "<textarea class='form-control' id='fb-content' placeholder='Nhập nội dung cần trung tâm hoặc giáo viên giải đáp...' required></textarea>" +
            "</div>" +
            "<div class='form-actions'>" +
              "<button type='submit' class='btn btn-primary'>Gửi phản hồi</button>" +
            "</div>" +
          "</form>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Phản hồi đã gửi (" + myFeedbacks.length + ")</h3></div>" +
          "<div class='item-list'>" + listHtml + "</div>" +
        "</section>" +
      "</div>"
    );
  },

  bindEvents: function (container, CLP) {
    var fbForm = container.querySelector("#form-parent-feedback");
    if (fbForm) {
      fbForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var title = document.getElementById("fb-title").value.trim();
        var content = document.getElementById("fb-content").value.trim();
        if (!title || !content) return;

        var parent = CLP.getDemoParent();
        var child = CLP.getDemoChildOfParent(parent);
        var childClass = CLP.data.classes.find(function (c) { return c.id === child.classId; });

        CLP.data.parentFeedbacks.unshift({
          id: "FB" + Date.now(),
          branchId: parent.branchId || (childClass ? childClass.branchId : "CN_01"),
          parentId: parent.id,
          studentId: child.id,
          title: title,
          content: content,
          createdAt: CLP.getTodayDateStr(),
          status: "Chưa trả lời",
          reply: "",
          repliedAt: ""
        });

        CLP.save();
        CLP.showToast("Đã gửi phản hồi đến quản lý chi nhánh.");
        CLP.renderCurrent();
      });
    }
  }
};
