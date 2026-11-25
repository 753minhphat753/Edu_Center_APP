/* ============================================================================
   MÀN HÌNH VAI TRÒ: HỌC SINH (dùng 1 học sinh mẫu: Trần Bảo Nam - Lớp Toán 9A)
   Bao gồm 4 mục:
   1. Bài học đã học
   2. Bài tập được giao (hỗ trợ cả Trắc nghiệm & Tự luận)
   3. Luyện tập thêm (lọc theo dạng bài và mức độ khó)
   4. Tiến độ (tỉ lệ hoàn thành và điểm các lần làm dạng biểu đồ cột)
   ============================================================================ */

window.CLP_VIEWS = window.CLP_VIEWS || {};

window.CLP_VIEWS.student = {
  render: function (screen, CLP) {
    if (CLP.state.studentActiveQuiz && (screen === "homework" || screen === "practice")) {
      return this.renderTaskRunner(CLP);
    }

    switch (screen) {
      case "lessons":
        return this.renderLessons(CLP);
      case "homework":
        return this.renderHomework(CLP);
      case "practice":
        return this.renderPractice(CLP);
      case "progress":
        return this.renderProgress(CLP);
      default:
        return this.renderLessons(CLP);
    }
  },

  /* --------------------------------------------------------------------------
     1. BÀI HỌC ĐÃ HỌC
     -------------------------------------------------------------------------- */
  renderLessons: function (CLP) {
    var student = CLP.getDemoStudent();
    var lessons = CLP.data.materials.filter(function (m) {
      return m.classId === student.classId;
    });

    var listHtml = lessons.map(function (m) {
      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(m.title) + "</div>" +
            "<div class='item-card-meta'>" +
              "<span class='badge badge-primary'>" + CLP.esc(m.subject) + "</span>" +
              "<span>" + CLP.esc(m.lesson) + "</span>" +
              "<span>•</span>" +
              "<span>Ngày học: " + CLP.esc(m.createdAt) + "</span>" +
            "</div>" +
            "<p class='item-card-desc'>Tài liệu đính kèm: " + CLP.esc(m.fileName) + "</p>" +
          "</div>" +
          "<div class='item-card-actions'>" +
            "<button type='button' class='btn btn-outline btn-sm' data-student-lesson='" + CLP.esc(m.id) + "'>Xem lại bài giảng</button>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Bài học đã học</h2>" +
          "<p class='page-desc'>Danh sách bài giảng và tài liệu của lớp " + CLP.esc(CLP.getClassName(student.classId)) + ".</p>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='item-list'>" +
          (listHtml || "<div class='empty-state'>Chưa có bài giảng nào cho lớp của bạn.</div>") +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     2. BÀI TẬP ĐƯỢC GIAO (TRẮC NGHIỆM & TỰ LUẬN)
     -------------------------------------------------------------------------- */
  renderHomework: function (CLP) {
    var student = CLP.getDemoStudent();
    var assigned = CLP.data.assignments.filter(function (a) {
      return a.assignedClassIds.indexOf(student.classId) !== -1;
    });

    var listHtml = assigned.map(function (a) {
      var sub = CLP.getSubmission(student.id, a.id);
      var isEssay = a.type === "essay";
      var typeBadge = isEssay
        ? "<span class='badge badge-warning'>Tự luận</span>"
        : "<span class='badge badge-primary'>Trắc nghiệm</span>";

      var statusBadge = "";
      if (!sub) {
        statusBadge = "<span class='badge badge-warning'>Chưa làm • Hạn " + CLP.esc(a.dueDate) + "</span>";
      } else if (typeof sub.score === "number") {
        statusBadge = "<span class='badge badge-success'>Đã chấm • " + sub.score.toFixed(1) + "/10</span>";
      } else {
        statusBadge = "<span class='badge badge-primary'>Đã nộp • Chờ GV chấm</span>";
      }

      var actionBtns = "";
      if (isEssay) {
        actionBtns = sub
          ? "<button type='button' class='btn btn-outline btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='essay'>Xem / Sửa bài nộp</button>"
          : "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='essay'>Làm bài tự luận</button>";
      } else {
        actionBtns = sub
          ? "<button type='button' class='btn btn-outline btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='review'>Xem lại đáp án</button>" +
            "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='take'>Làm lại</button>"
          : "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='take'>Làm bài</button>";
      }

      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
            "<div class='item-card-meta'>" +
              typeBadge +
              "<span class='badge badge-gray'>Dạng: " + CLP.esc(a.topic) + "</span>" +
              "<span class='badge " + CLP.getDifficultyBadge(a.difficulty) + "'>" + CLP.esc(a.difficulty) + "</span>" +
              statusBadge +
            "</div>" +
          "</div>" +
          "<div class='item-card-actions'>" + actionBtns + "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Bài tập được giao</h2>" +
          "<p class='page-desc'>Các bộ bài tập trắc nghiệm và tự luận giáo viên giao cho lớp " + CLP.esc(CLP.getClassName(student.classId)) + ".</p>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='item-list'>" +
          (listHtml || "<div class='empty-state'>Hiện chưa có bài tập nào được giao cho lớp bạn.</div>") +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     3. LUYỆN TẬP THÊM NGOÀI GIỜ
     -------------------------------------------------------------------------- */
  renderPractice: function (CLP) {
    var student = CLP.getDemoStudent();
    var f = CLP.state.studentPracticeFilter || { topic: "all", difficulty: "all" };
    var extraSets = CLP.data.assignments.filter(function (a) { return a.isExtraPractice; });

    var topics = [];
    extraSets.forEach(function (a) {
      if (topics.indexOf(a.topic) === -1) topics.push(a.topic);
    });

    var filtered = extraSets.filter(function (a) {
      if (f.topic !== "all" && a.topic !== f.topic) return false;
      if (f.difficulty !== "all" && a.difficulty !== f.difficulty) return false;
      return true;
    });

    var topicOpts = "<option value='all'>Tất cả dạng bài</option>" + topics.map(function (tp) {
      return "<option value='" + CLP.esc(tp) + "'" + (f.topic === tp ? " selected" : "") + ">" + CLP.esc(tp) + "</option>";
    }).join("");

    var listHtml = filtered.map(function (a) {
      var sub = CLP.getSubmission(student.id, a.id);
      var isEssay = a.type === "essay";
      var statusBadge = sub && typeof sub.score === "number"
        ? "<span class='badge badge-success'>Đã luyện • " + sub.score.toFixed(1) + "/10</span>"
        : "<span class='badge badge-gray'>Chưa làm</span>";

      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
            "<div class='item-card-meta'>" +
              "<span class='badge badge-primary'>" + CLP.esc(a.subject) + "</span>" +
              "<span class='badge badge-gray'>Dạng: " + CLP.esc(a.topic) + "</span>" +
              "<span class='badge " + CLP.getDifficultyBadge(a.difficulty) + "'>" + CLP.esc(a.difficulty) + "</span>" +
              statusBadge +
            "</div>" +
          "</div>" +
          "<div class='item-card-actions'>" +
            (sub && !isEssay
              ? "<button type='button' class='btn btn-outline btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='review'>Xem lại</button>"
              : "") +
            "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='" + (isEssay ? "essay" : "take") + "'>" + (sub ? "Luyện lại" : "Làm bài") + "</button>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Luyện tập thêm</h2>" +
          "<p class='page-desc'>Bộ bài tập tự luyện ngoài giờ, lọc theo dạng bài và mức độ khó.</p>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='toolbar' style='margin-bottom:16px;'>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='filter-prac-topic'>Dạng bài</label>" +
            "<select class='form-control' id='filter-prac-topic'>" + topicOpts + "</select>" +
          "</div>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='filter-prac-diff'>Mức độ khó</label>" +
            "<select class='form-control' id='filter-prac-diff'>" +
              "<option value='all'" + (f.difficulty === "all" ? " selected" : "") + ">Tất cả mức độ</option>" +
              "<option value='Dễ'" + (f.difficulty === "Dễ" ? " selected" : "") + ">Dễ</option>" +
              "<option value='Trung bình'" + (f.difficulty === "Trung bình" ? " selected" : "") + ">Trung bình</option>" +
              "<option value='Khó'" + (f.difficulty === "Khó" ? " selected" : "") + ">Khó</option>" +
            "</select>" +
          "</div>" +
        "</div>" +
        "<div class='item-list'>" +
          (listHtml || "<div class='empty-state'>Không có bài luyện tập nào khớp bộ lọc.</div>") +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     MÀN HÌNH LÀM BÀI TRẮC NGHIỆM HOẶC TỰ LUẬN
     -------------------------------------------------------------------------- */
  renderTaskRunner: function (CLP) {
    var quizState = CLP.state.studentActiveQuiz;
    var a = CLP.data.assignments.find(function (item) { return item.id === quizState.assignmentId; });
    if (!a) return "";

    var student = CLP.getDemoStudent();
    var existingSub = CLP.getSubmission(student.id, a.id);

    // Nếu là bài Tự luận
    if (a.type === "essay") {
      var gradeBox = "";
      if (existingSub && typeof existingSub.score === "number") {
        gradeBox =
          "<div class='alert-banner'>" +
            "<div>" +
              "<div class='alert-banner-title'>Điểm giáo viên chấm: " + existingSub.score.toFixed(1) + " / 10</div>" +
              (existingSub.teacherComment
                ? "<div class='alert-banner-sub'><strong>Nhận xét của giáo viên:</strong> " + CLP.esc(existingSub.teacherComment) + "</div>"
                : "") +
            "</div>" +
          "</div>";
      }

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>" + CLP.esc(a.title) + "</h2>" +
            "<p class='page-desc'>Bài tập Tự luận • Dạng: " + CLP.esc(a.topic) + " • Mức độ: " + CLP.esc(a.difficulty) + "</p>" +
          "</div>" +
          "<button type='button' class='btn btn-outline' id='btn-exit-quiz'>← Quay lại danh sách</button>" +
        "</div>" +
        gradeBox +
        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Đề bài</h3>" +
            (a.fileName ? "<span class='badge badge-gray'>Tệp: " + CLP.esc(a.fileName) + "</span>" : "") +
          "</div>" +
          "<p style='white-space:pre-line; margin-bottom:16px;'>" + CLP.esc(a.essayPrompt) + "</p>" +
          "<form id='form-student-essay'>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label' for='student-essay-text'>Bài làm của em</label>" +
              "<textarea class='form-control' id='student-essay-text' style='min-height:130px;' placeholder='Nhập lời giải hoặc tóm tắt bài làm tự luận...' required>" + CLP.esc(existingSub ? existingSub.essayAnswer : "") + "</textarea>" +
            "</div>" +
            "<div class='form-actions'>" +
              "<button type='submit' class='btn btn-primary'>" + (existingSub ? "Cập nhật bài nộp" : "Nộp bài tự luận") + "</button>" +
            "</div>" +
          "</form>" +
        "</section>"
      );
    }

    // Nếu là bài Trắc nghiệm
    var letters = ["A", "B", "C", "D"];
    var isReview = quizState.mode === "review";
    var userAnswers = quizState.answers || [];
    var scoreBanner = "";

    if (isReview) {
      var correctCount = 0;
      a.questions.forEach(function (q, idx) {
        if (userAnswers[idx] === q.correctIndex) correctCount++;
      });
      var score = (correctCount / a.questions.length) * 10;
      scoreBanner =
        "<div class='card' style='background-color:var(--color-primary-soft); border-color:var(--color-primary-border);'>" +
          "<div style='display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;'>" +
            "<div>" +
              "<div style='font-size:13px; color:var(--color-primary); font-weight:600;'>KẾT QUẢ BÀI LÀM</div>" +
              "<div style='font-size:24px; font-weight:700; color:var(--color-primary); margin-top:4px;'>" + score.toFixed(1) + " / 10 điểm (" + correctCount + "/" + a.questions.length + " câu đúng)</div>" +
              (existingSub && existingSub.teacherComment
                ? "<div style='font-size:13.5px; color:var(--color-text); margin-top:6px;'><strong>Nhận xét của GV:</strong> " + CLP.esc(existingSub.teacherComment) + "</div>"
                : "") +
            "</div>" +
            "<button type='button' class='btn btn-outline' id='btn-retake-quiz'>Làm lại bài này</button>" +
          "</div>" +
        "</div>";
    }

    var questionsHtml = a.questions.map(function (q, qIdx) {
      var chosen = userAnswers[qIdx];
      var optionsHtml = q.options.map(function (opt, oIdx) {
        var extraClass = "";
        if (isReview) {
          if (oIdx === q.correctIndex) extraClass = " opt-correct";
          else if (chosen === oIdx && oIdx !== q.correctIndex) extraClass = " opt-wrong";
        }
        var checkedAttr = chosen === oIdx ? " checked" : "";
        var disabledAttr = isReview ? " disabled" : "";
        var tagHtml = "";
        if (isReview) {
          if (oIdx === q.correctIndex) tagHtml = "<span class='badge badge-success' style='margin-left:auto;'>Đáp án đúng</span>";
          else if (chosen === oIdx) tagHtml = "<span class='badge badge-danger' style='margin-left:auto;'>Bạn chọn</span>";
        }
        return (
          "<label class='quiz-option" + extraClass + "'>" +
            "<input type='radio' name='quiz-q-" + qIdx + "' value='" + oIdx + "'" + checkedAttr + disabledAttr + " />" +
            "<span><strong>" + letters[oIdx] + ".</strong> " + CLP.esc(opt) + "</span>" +
            tagHtml +
          "</label>"
        );
      }).join("");

      var explanationHtml = isReview
        ? "<div class='quiz-explanation'><strong>Lời giải:</strong> " + CLP.esc(q.explanation) + "</div>"
        : "";

      return (
        "<div class='quiz-question'>" +
          "<div class='quiz-q-title'>Câu " + (qIdx + 1) + ": " + CLP.esc(q.q) + "</div>" +
          "<div class='quiz-options'>" + optionsHtml + "</div>" +
          explanationHtml +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>" + CLP.esc(a.title) + "</h2>" +
          "<p class='page-desc'>Môn " + CLP.esc(a.subject) + " • Dạng: " + CLP.esc(a.topic) + " • Mức độ: " + CLP.esc(a.difficulty) + "</p>" +
        "</div>" +
        "<button type='button' class='btn btn-outline' id='btn-exit-quiz'>← Quay lại danh sách</button>" +
      "</div>" +
      scoreBanner +
      "<form id='form-student-quiz'>" +
        questionsHtml +
        (!isReview
          ? "<div class='form-actions'><button type='submit' class='btn btn-primary'>Nộp bài & Xem đáp án</button></div>"
          : "") +
      "</form>"
    );
  },

  /* --------------------------------------------------------------------------
     4. TIẾN ĐỘ HỌC TẬP
     -------------------------------------------------------------------------- */
  renderProgress: function (CLP) {
    var student = CLP.getDemoStudent();
    var stats = CLP.getStudentLiveStats(student);
    var gradedSubs = CLP.data.studentSubmissions.filter(function (s) {
      return s.studentId === student.id && typeof s.score === "number";
    });

    var barsHtml = gradedSubs.map(function (sub) {
      var a = CLP.data.assignments.find(function (item) { return item.id === sub.assignmentId; });
      var shortName = a ? (a.title.length > 22 ? a.title.slice(0, 22) + "..." : a.title) : sub.assignmentId;
      var heightPct = Math.max(8, Math.round(sub.score * 10));

      return (
        "<div class='bar-col'>" +
          "<div class='bar-score'>" + sub.score.toFixed(1) + "</div>" +
          "<div class='bar-rect' style='height:" + heightPct + "%;'></div>" +
          "<div class='bar-label'>" + CLP.esc(shortName) + "<br/>(" + CLP.esc(sub.date) + ")</div>" +
        "</div>"
      );
    }).join("");

    var historyRows = gradedSubs.slice().reverse().map(function (sub) {
      var a = CLP.data.assignments.find(function (item) { return item.id === sub.assignmentId; });
      var isAssigned = a && a.assignedClassIds.indexOf(student.classId) !== -1;
      var detailText = a && a.type === "essay" ? "Tự luận (GV chấm)" : (sub.correctCount + "/" + sub.totalCount + " câu");
      return (
        "<tr>" +
          "<td>" + CLP.esc(sub.date) + "</td>" +
          "<td><strong>" + CLP.esc(a ? a.title : sub.assignmentId) + "</strong></td>" +
          "<td><span class='badge " + (isAssigned ? "badge-primary" : "badge-gray") + "'>" + (isAssigned ? "Bài được giao" : "Luyện tập thêm") + "</span></td>" +
          "<td>" + CLP.esc(detailText) + "</td>" +
          "<td><strong>" + sub.score.toFixed(1) + "</strong> / 10</td>" +
        "</tr>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Tiến độ học tập</h2>" +
          "<p class='page-desc'>Thống kê hoàn thành bài tập và điểm số các lần làm bài của " + CLP.esc(student.name) + ".</p>" +
        "</div>" +
      "</div>" +

      "<div class='stats-grid stats-grid-3'>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Tỉ lệ hoàn thành bài giao</div>" +
          "<div class='stat-value'>" + stats.completion + "%</div>" +
          "<div class='progress-track' style='margin-top:10px;'><div class='progress-fill' style='width:" + stats.completion + "%;'></div></div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Số bài đã có điểm</div>" +
          "<div class='stat-value'>" + gradedSubs.length + "</div>" +
          "<div class='stat-note'>Gồm trắc nghiệm & tự luận</div>" +
        "</div>" +
        "<div class='stat-card'>" +
          "<div class='stat-label'>Điểm trung bình</div>" +
          "<div class='stat-value'>" + stats.avgScore + "</div>" +
          "<div class='stat-note'>Thang điểm 10</div>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='card-header'><h3 class='card-title'>Biểu đồ điểm các lần làm bài</h3></div>" +
        (gradedSubs.length
          ? "<div class='bar-chart'>" + barsHtml + "</div>"
          : "<div class='empty-state'>Chưa có dữ liệu điểm số nào.</div>") +
      "</section>" +

      "<section class='card'>" +
        "<div class='card-header'><h3 class='card-title'>Lịch sử làm bài chi tiết</h3></div>" +
        "<div class='table-wrap'>" +
          "<table class='data-table'>" +
            "<thead><tr><th>Ngày làm</th><th>Bộ bài tập</th><th>Phân loại</th><th>Chi tiết</th><th>Điểm</th></tr></thead>" +
            "<tbody>" + historyRows + "</tbody>" +
          "</table>" +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     XỬ LÝ SỰ KIỆN CHO MÀN HÌNH HỌC SINH
     -------------------------------------------------------------------------- */
  bindEvents: function (container, CLP) {
    container.querySelectorAll("[data-student-lesson]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mid = btn.getAttribute("data-student-lesson");
        var mat = CLP.data.materials.find(function (m) { return m.id === mid; });
        if (!mat) return;

        CLP.openModal(
          mat.title,
          "<div>" +
            "<div class='item-card-meta' style='margin-bottom:14px;'>" +
              "<span class='badge badge-primary'>" + CLP.esc(mat.subject) + "</span>" +
              "<span>" + CLP.esc(mat.lesson) + "</span>" +
              "<span>•</span>" +
              "<span>" + CLP.esc(mat.fileName) + "</span>" +
            "</div>" +
            "<div class='quiz-explanation' style='white-space:pre-line; line-height:1.6;'>" + CLP.esc(mat.content) + "</div>" +
            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-primary' onclick='window.CLP.closeModal()'>Đóng</button>" +
            "</div>" +
          "</div>"
        );
      });
    });

    var topicSel = container.querySelector("#filter-prac-topic");
    var diffSel = container.querySelector("#filter-prac-diff");
    if (topicSel && diffSel) {
      var updatePracFilter = function () {
        CLP.state.studentPracticeFilter = { topic: topicSel.value, difficulty: diffSel.value };
        CLP.renderCurrent();
      };
      topicSel.addEventListener("change", updatePracFilter);
      diffSel.addEventListener("change", updatePracFilter);
    }

    container.querySelectorAll("[data-start-quiz]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var aid = btn.getAttribute("data-start-quiz");
        var mode = btn.getAttribute("data-quiz-mode") || "take";
        var student = CLP.getDemoStudent();
        var existingSub = CLP.getSubmission(student.id, aid);

        CLP.state.studentActiveQuiz = {
          assignmentId: aid,
          mode: mode,
          answers: mode === "review" && existingSub ? existingSub.answers.slice() : []
        };
        CLP.renderCurrent();
      });
    });

    var btnExit = container.querySelector("#btn-exit-quiz");
    if (btnExit) {
      btnExit.addEventListener("click", function () {
        CLP.state.studentActiveQuiz = null;
        CLP.renderCurrent();
      });
    }

    var btnRetake = container.querySelector("#btn-retake-quiz");
    if (btnRetake) {
      btnRetake.addEventListener("click", function () {
        CLP.state.studentActiveQuiz.mode = "take";
        CLP.state.studentActiveQuiz.answers = [];
        CLP.renderCurrent();
      });
    }

    var essayForm = container.querySelector("#form-student-essay");
    if (essayForm && CLP.state.studentActiveQuiz) {
      essayForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var text = document.getElementById("student-essay-text").value.trim();
        if (!text) return;
        var student = CLP.getDemoStudent();
        var aid = CLP.state.studentActiveQuiz.assignmentId;
        var existing = CLP.getSubmission(student.id, aid);
        if (existing) {
          existing.date = CLP.getTodayDateStr();
          existing.essayAnswer = text;
        } else {
          CLP.data.studentSubmissions.push({
            id: "SUB" + Date.now(),
            studentId: student.id,
            assignmentId: aid,
            date: CLP.getTodayDateStr(),
            score: null,
            correctCount: 0,
            totalCount: 0,
            answers: [],
            essayAnswer: text,
            teacherComment: ""
          });
        }
        CLP.state.studentActiveQuiz = null;
        CLP.showToast("Đã nộp bài tự luận cho giáo viên chấm.");
        CLP.renderCurrent();
      });
    }

    var quizForm = container.querySelector("#form-student-quiz");
    if (quizForm && CLP.state.studentActiveQuiz && CLP.state.studentActiveQuiz.mode === "take") {
      quizForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var qState = CLP.state.studentActiveQuiz;
        var a = CLP.data.assignments.find(function (item) { return item.id === qState.assignmentId; });
        if (!a) return;

        var chosenAnswers = [];
        var correctCount = 0;

        for (var i = 0; i < a.questions.length; i++) {
          var checked = quizForm.querySelector("input[name='quiz-q-" + i + "']:checked");
          if (!checked) {
            CLP.showToast("Bạn vui lòng chọn đáp án cho câu " + (i + 1) + " trước khi nộp bài.");
            return;
          }
          var val = parseInt(checked.value, 10);
          chosenAnswers.push(val);
          if (val === a.questions[i].correctIndex) correctCount++;
        }

        var score = (correctCount / a.questions.length) * 10;
        var student = CLP.getDemoStudent();

        var existing = CLP.getSubmission(student.id, a.id);
        if (existing) {
          existing.date = CLP.getTodayDateStr();
          existing.score = score;
          existing.correctCount = correctCount;
          existing.totalCount = a.questions.length;
          existing.answers = chosenAnswers;
        } else {
          CLP.data.studentSubmissions.push({
            id: "SUB" + Date.now(),
            studentId: student.id,
            assignmentId: a.id,
            date: CLP.getTodayDateStr(),
            score: score,
            correctCount: correctCount,
            totalCount: a.questions.length,
            answers: chosenAnswers,
            essayAnswer: "",
            teacherComment: ""
          });
        }

        qState.mode = "review";
        qState.answers = chosenAnswers;
        CLP.showToast("Đã nộp bài! Bạn đạt " + score.toFixed(1) + "/10 điểm.");
        CLP.renderCurrent();
      });
    }
  }
};
