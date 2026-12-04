/* ============================================================================
   MÀN HÌNH VAI TRÒ: HỌC SINH (ACTIVE LEARNING - KHỐI LỚP 6)
   Bao gồm 4 mục:
   1. Bài học & Review (Xem trực tiếp file giảng viên đăng tải, ghi chú tự ôn, luyện tập ngay)
   2. Bài tập được giao (Interactive: từng câu/bài, Gợi ý từng phần -> Lời giải từng phần -> Full Step-by-Step)
   3. Luyện tập thêm (Kho tự luyện ngoài giờ)
   4. Tiến độ (Hoàn thành, chuyên cần, biểu đồ điểm & nhận xét của giáo viên)
   ============================================================================ */

window.CLP_VIEWS = window.CLP_VIEWS || {};

(function () {
  var activeQuizTimer = null;

  function clearQuizTimer() {
    if (activeQuizTimer) {
      clearInterval(activeQuizTimer);
      activeQuizTimer = null;
    }
  }

  function createActiveQuizState(aid, mode, existingSub) {
    return {
      assignmentId: aid,
      mode: mode,
      viewLayout: "step",
      currentIndex: 0,
      answers: mode === "review" && existingSub ? (existingSub.answers || []).slice() : [],
      checkedMap: {},
      revealedHints: {},
      revealedSteps: {},
      fullShown: {},
      confirmFull: {},
      remainingSeconds: null
    };
  }

  function buildEmbedUrl(url) {
    if (!url) return null;
    var ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (ytMatch) {
      return "https://www.youtube.com/embed/" + ytMatch[1];
    }
    var driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
    if (driveMatch) {
      return "https://drive.google.com/file/d/" + driveMatch[1] + "/preview";
    }
    return null;
  }

  function formatStepText(raw, idx) {
    var txt = String(raw || "").trim();
    var hasPrefix = /^(Bước|Step)\s*\d+/i.test(txt);
    return {
      badge: "Bước " + (idx + 1),
      body: hasPrefix ? txt.replace(/^(Bước|Step)\s*\d+\s*[:.\-]?\s*/i, "") : txt
    };
  }

  // Khối Active Learning dùng chung cho cả câu Trắc nghiệm và bài Tự luận
  function renderScaffoldingPanel(CLP, cfg) {
    var key = cfg.itemKey;
    var hints = Array.isArray(cfg.hints) ? cfg.hints : [];
    var steps = Array.isArray(cfg.solutionSteps) && cfg.solutionSteps.length
      ? cfg.solutionSteps
      : (cfg.finalExplanation ? [cfg.finalExplanation] : []);

    var qState = cfg.quizState || {};
    var usedHints = (qState.revealedHints && qState.revealedHints[key]) || 0;
    var usedSteps = (qState.revealedSteps && qState.revealedSteps[key]) || 0;
    var isFull = Boolean(cfg.forceFull || (qState.fullShown && qState.fullShown[key]));
    var needConfirm = Boolean(qState.confirmFull && qState.confirmFull[key]);

    if (!hints.length && !steps.length && !cfg.finalExplanation) {
      return "";
    }

    var shownHintsCount = isFull ? hints.length : Math.min(usedHints, hints.length);
    var shownStepsCount = isFull ? steps.length : Math.min(usedSteps, steps.length);

    var hintBtnHtml = hints.length
      ? "<button type='button' class='btn btn-hint btn-sm' data-reveal-hint='" + CLP.esc(key) + "'" + (shownHintsCount >= hints.length ? " disabled" : "") + ">" +
          "💡 Gợi ý từng phần (" + shownHintsCount + "/" + hints.length + ")" +
        "</button>"
      : "";

    var stepBtnHtml = steps.length
      ? "<button type='button' class='btn btn-step btn-sm' data-reveal-step='" + CLP.esc(key) + "'" + (shownStepsCount >= steps.length ? " disabled" : "") + ">" +
          "🪜 Lời giải từng phần (" + shownStepsCount + "/" + steps.length + ")" +
        "</button>"
      : "";

    var fullBtnHtml = (steps.length || cfg.finalExplanation)
      ? "<button type='button' class='btn " + (isFull ? "btn-primary" : "btn-outline") + " btn-sm' data-toggle-full='" + CLP.esc(key) + "'>" +
          (isFull ? "📖 Thu gọn lời giải Step-by-Step" : "📖 Xem full lời giải Step-by-Step") +
        "</button>"
      : "";

    var nudgeHtml = (!isFull && needConfirm)
      ? "<div class='nudge-box'>" +
          "<span><strong>Active Learning:</strong> Em hãy thử tự làm hoặc mở Gợi ý từng phần trước để rèn cách tư duy nhé!</span>" +
          "<button type='button' class='btn btn-primary btn-sm' data-confirm-full='" + CLP.esc(key) + "'>Xác nhận xem full lời giải</button>" +
        "</div>"
      : "";

    var hintsListHtml = shownHintsCount > 0
      ? "<div class='hint-stack'>" +
          hints.slice(0, shownHintsCount).map(function (h, i) {
            return "<div class='hint-card'><strong>Gợi ý " + (i + 1) + ":</strong> " + CLP.esc(h) + "</div>";
          }).join("") +
        "</div>"
      : "";

    var stepsListHtml = shownStepsCount > 0
      ? "<div class='step-stack'>" +
          steps.slice(0, shownStepsCount).map(function (st, i) {
            var parsed = formatStepText(st, i);
            return (
              "<div class='step-card'>" +
                "<span class='step-num-badge'>" + CLP.esc(parsed.badge) + "</span>" +
                "<div style='white-space:pre-line;'>" + CLP.esc(parsed.body) + "</div>" +
              "</div>"
            );
          }).join("") +
        "</div>"
      : "";

    var finalSummaryHtml = (isFull && cfg.finalExplanation)
      ? "<div class='quiz-explanation' style='margin-top:8px; border-left:3px solid #059669; background:#ecfdf5; color:#065f46;'>" +
          "<strong>Kết luận / Chốt đáp án:</strong> " +
          "<span style='white-space:pre-line;'>" + CLP.esc(cfg.finalExplanation) + "</span>" +
        "</div>"
      : "";

    return (
      "<div class='scaffolding-panel'>" +
        "<div class='scaffolding-actions'>" +
          hintBtnHtml +
          stepBtnHtml +
          fullBtnHtml +
        "</div>" +
        nudgeHtml +
        hintsListHtml +
        stepsListHtml +
        finalSummaryHtml +
      "</div>"
    );
  }

  function computeScaffoldingUsage(quizState) {
    var hintsUsed = 0;
    var stepsUsed = 0;
    var fullUsed = false;
    if (!quizState) return { hintsUsed: 0, stepsUsed: 0, fullSolutionUsed: false };
    Object.keys(quizState.revealedHints || {}).forEach(function (k) {
      hintsUsed += quizState.revealedHints[k] || 0;
    });
    Object.keys(quizState.revealedSteps || {}).forEach(function (k) {
      stepsUsed += quizState.revealedSteps[k] || 0;
    });
    Object.keys(quizState.fullShown || {}).forEach(function (k) {
      if (quizState.fullShown[k]) fullUsed = true;
    });
    return {
      hintsUsed: hintsUsed,
      stepsUsed: stepsUsed,
      fullSolutionUsed: fullUsed
    };
  }

  window.CLP_VIEWS.student = {
    render: function (screen, CLP) {
      clearQuizTimer();
      var bar = this.renderStudentBar(CLP);
      var body = "";
      if (CLP.state.studentActiveQuiz && (screen === "homework" || screen === "practice")) {
        body = this.renderTaskRunner(CLP);
      } else if (CLP.state.studentActiveMaterialId && screen === "lessons") {
        body = this.renderLessonViewer(CLP);
      } else {
        switch (screen) {
          case "lessons":
            body = this.renderLessons(CLP);
            break;
          case "homework":
            body = this.renderHomework(CLP);
            break;
          case "practice":
            body = this.renderPractice(CLP);
            break;
          case "progress":
            body = this.renderProgress(CLP);
            break;
          default:
            body = this.renderLessons(CLP);
        }
      }
      return bar + body;
    },

    renderStudentBar: function (CLP) {
      var student = CLP.getActiveStudent();
      var sClass = CLP.data.classes.find(function (c) { return c.id === student.classId; });

      var groupedOpts = CLP.data.classes.map(function (c) {
        var clsStudents = CLP.data.students.filter(function (s) { return s.classId === c.id; });
        if (!clsStudents.length) return "";
        var opts = clsStudents.map(function (s) {
          return "<option value='" + CLP.esc(s.id) + "'" + (s.id === student.id ? " selected" : "") + ">" +
            CLP.esc(s.name) + " (" + CLP.esc(s.id) + ")</option>";
        }).join("");
        return "<optgroup label='Lớp " + CLP.esc(c.name) + " – " + CLP.esc(c.subject) + "'>" + opts + "</optgroup>";
      }).join("");

      return (
        "<div class='branch-bar'>" +
          "<div class='branch-bar-left'>" +
            "<label class='form-label' for='student-active-select' style='margin:0;'>Học sinh:</label>" +
            "<select class='form-control' id='student-active-select' style='width:auto; min-width:240px;'>" + groupedOpts + "</select>" +
          "</div>" +
          "<div style='font-size:13px; color:var(--color-text-muted);'>" +
            (sClass
              ? "Lớp <strong>" + CLP.esc(sClass.name) + "</strong> • Môn " + CLP.esc(sClass.subject) + " • GV: " + CLP.esc(CLP.getTeacherName(sClass.teacherId))
              : "Chưa xếp lớp") +
          "</div>" +
        "</div>"
      );
    },

    /* --------------------------------------------------------------------------
       1. BÀI HỌC & REVIEW (XEM TRỰC TIẾP FILE GIẢNG VIÊN ĐĂNG TẢI)
       -------------------------------------------------------------------------- */
    renderLessons: function (CLP) {
      var student = CLP.getActiveStudent();
      var sClass = CLP.data.classes.find(function (c) { return c.id === student.classId; });
      var f = CLP.state.studentLessonFilter || { lesson: "all", query: "" };
      var progressMap = (CLP.data.studentLessonProgress && CLP.data.studentLessonProgress[student.id]) || {};

      var classAnnouncements = CLP.data.announcements.filter(function (a) {
        return a.classId === student.classId;
      }).slice(0, 3);

      var annBanner = classAnnouncements.length
        ? "<section class='card'>" +
            "<div class='card-header'><h3 class='card-title'>Thông báo & Dặn dò mới cho lớp " + CLP.esc(CLP.getClassName(student.classId)) + "</h3></div>" +
            "<div class='item-list'>" +
              classAnnouncements.map(function (a) {
                return (
                  "<div class='announcement-banner'>" +
                    "<div style='display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;'>" +
                      "<strong>" + CLP.esc(a.title) + "</strong>" +
                      "<span class='badge badge-primary'>" + CLP.esc(a.category) + " • " + CLP.esc(a.createdAt) + "</span>" +
                    "</div>" +
                    "<p style='font-size:13.5px; color:var(--color-text-muted); margin-top:4px;'>" + CLP.esc(a.content) + "</p>" +
                  "</div>"
                );
              }).join("") +
            "</div>" +
          "</section>"
        : "";

      var classLessons = CLP.data.materials.filter(function (m) {
        return m.classId === student.classId || (!m.classId && sClass && m.subject === sClass.subject);
      });

      var lessonTopics = [];
      classLessons.forEach(function (m) {
        if (m.lesson && lessonTopics.indexOf(m.lesson) === -1) lessonTopics.push(m.lesson);
      });

      var qLower = (f.query || "").trim().toLowerCase();
      var filtered = classLessons.filter(function (m) {
        if (f.lesson !== "all" && m.lesson !== f.lesson) return false;
        if (qLower) {
          var hay = ((m.title || "") + " " + (m.lesson || "") + " " + (m.fileName || "")).toLowerCase();
          if (hay.indexOf(qLower) === -1) return false;
        }
        return true;
      });

      var topicOpts = "<option value='all'>Tất cả chuyên đề</option>" + lessonTopics.map(function (ls) {
        return "<option value='" + CLP.esc(ls) + "'" + (f.lesson === ls ? " selected" : "") + ">" + CLP.esc(ls) + "</option>";
      }).join("");

      var listHtml = filtered.map(function (m) {
        var isLearned = Boolean(progressMap[m.id]);
        var fileTag = m.fileId
          ? "<span class='badge badge-success'>File đính kèm: " + CLP.esc(m.fileName) + "</span>"
          : (m.fileName ? "<span class='badge badge-gray'>Tài liệu: " + CLP.esc(m.fileName) + "</span>" : "");
        return (
          "<div class='item-card'>" +
            "<div class='item-card-main'>" +
              "<div class='item-card-title'>" + CLP.esc(m.title) + "</div>" +
              "<div class='item-card-meta'>" +
                "<span class='badge badge-primary'>" + CLP.esc(m.subject) + "</span>" +
                (isLearned ? "<span class='badge badge-success'>Đã ôn xong ✓</span>" : "<span class='badge badge-gray'>Chưa ôn</span>") +
                (m.lesson ? "<span>" + CLP.esc(m.lesson) + "</span>" : "") +
                fileTag +
                "<span>• " + CLP.esc(CLP.getTeacherName(m.teacherId)) + " • " + CLP.esc(m.createdAt) + "</span>" +
              "</div>" +
              (m.content ? "<p class='item-card-desc'>" + CLP.esc(m.content.length > 150 ? m.content.slice(0, 150) + "..." : m.content) + "</p>" : "") +
            "</div>" +
            "<div class='item-card-actions'>" +
              "<button type='button' class='btn btn-primary btn-sm' data-student-lesson='" + CLP.esc(m.id) + "'>Xem & Ôn bài</button>" +
              "<button type='button' class='btn btn-outline btn-sm' data-student-dl-lesson='" + CLP.esc(m.id) + "'>Tải file</button>" +
              "<button type='button' class='btn " + (isLearned ? "btn-success" : "btn-outline") + " btn-sm' data-toggle-learned='" + CLP.esc(m.id) + "'>" + (isLearned ? "Đã ôn ✓" : "Đánh dấu đã ôn") + "</button>" +
            "</div>" +
          "</div>"
        );
      }).join("");

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Bài học & Review kiến thức – " + CLP.esc(CLP.getClassName(student.classId)) + "</h2>" +
            "<p class='page-desc'>Mở file bài giảng thầy Đặng Minh Phát đăng tải, ghi chú tự học và chuyển sang làm bài tập tương tác.</p>" +
          "</div>" +
        "</div>" +
        annBanner +
        "<section class='card'>" +
          "<div class='toolbar' style='margin-bottom:16px;'>" +
            "<div class='form-group' style='flex:1; min-width:180px;'>" +
              "<label class='form-label' for='stu-lesson-query'>Tìm bài học</label>" +
              "<input class='form-control' type='text' id='stu-lesson-query' value='" + CLP.esc(f.query || "") + "' placeholder='Nhập tên bài, chuyên đề...' />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='stu-lesson-topic'>Chuyên đề</label>" +
              "<select class='form-control' id='stu-lesson-topic'>" + topicOpts + "</select>" +
            "</div>" +
          "</div>" +
          "<div class='item-list'>" +
            (listHtml || "<div class='empty-state'>Chưa có bài giảng nào khớp bộ lọc.</div>") +
          "</div>" +
        "</section>"
      );
    },

    /* --------------------------------------------------------------------------
       1B. KHÔNG GIAN XEM FILE BÀI GIẢNG & GHI CHÚ ACTIVE REVIEW
       -------------------------------------------------------------------------- */
    renderLessonViewer: function (CLP) {
      var student = CLP.getActiveStudent();
      var mat = CLP.data.materials.find(function (m) { return m.id === CLP.state.studentActiveMaterialId; });
      if (!mat) {
        CLP.state.studentActiveMaterialId = null;
        return this.renderLessons(CLP);
      }

      var progressMap = (CLP.data.studentLessonProgress && CLP.data.studentLessonProgress[student.id]) || {};
      var isLearned = Boolean(progressMap[mat.id]);
      var notesMap = (CLP.data.studentLessonNotes && CLP.data.studentLessonNotes[student.id]) || {};
      var myNote = notesMap[mat.id] || "";

      var embedUrl = buildEmbedUrl(mat.externalUrl);
      var externalBlock = mat.externalUrl
        ? "<div style='margin-bottom:14px;'>" +
            "<div class='file-attached-bar'>" +
              "<span>Liên kết bài giảng ngoài: <strong>" + CLP.esc(mat.externalUrl) + "</strong></span>" +
              "<a href='" + CLP.esc(mat.externalUrl) + "' target='_blank' rel='noopener noreferrer' class='btn btn-outline btn-sm'>Mở tab mới ↗</a>" +
            "</div>" +
            (embedUrl ? "<iframe class='file-preview-pdf' src='" + CLP.esc(embedUrl) + "' allowfullscreen title='Xem tài liệu ngoài'></iframe>" : "") +
          "</div>"
        : "";

      var fileBlock = mat.fileId
        ? "<div id='stu-lesson-viewer-file' class='active-reader-wrap' style='margin-bottom:14px;'></div>"
        : (mat.fileName
            ? "<div class='file-preview-note' style='margin-bottom:14px;'>Tài liệu tham chiếu: <strong>" + CLP.esc(mat.fileName) + "</strong> (giáo viên chưa đính kèm tệp PDF/Ảnh mới từ máy, em có thể xem phần kiến thức trọng tâm bên dưới hoặc tải bản Word tóm tắt).</div>"
            : "");

      // Gợi ý bài tập liên quan để nối liền Review -> Practice
      var relatedAssignments = [];
      if (mat.linkedAssignmentId) {
        var linked = CLP.data.assignments.find(function (a) { return a.id === mat.linkedAssignmentId; });
        if (linked) relatedAssignments.push(linked);
      }
      CLP.data.assignments.forEach(function (a) {
        if (relatedAssignments.some(function (r) { return r.id === a.id; })) return;
        var sameClass = a.assignedClassIds.indexOf(student.classId) !== -1;
        var sameTopic = mat.lesson && a.topic && (a.topic === mat.lesson || mat.lesson.indexOf(a.topic) !== -1);
        if (sameClass && sameTopic) relatedAssignments.push(a);
      });

      var relatedHtml = relatedAssignments.length
        ? "<section class='card'>" +
            "<div class='card-header'>" +
              "<div>" +
                "<h3 class='card-title'>Bước tiếp theo (Active Learning): Luyện tập bài liên quan</h3>" +
                "<p style='font-size:13px; color:var(--color-text-light); margin-top:2px;'>Áp dụng ngay kiến thức vừa ôn với chế độ gợi ý từng phần và lời giải từng bước.</p>" +
              "</div>" +
            "</div>" +
            "<div class='item-list'>" +
              relatedAssignments.map(function (a) {
                var sub = CLP.getSubmission(student.id, a.id);
                var badge = sub && typeof sub.score === "number"
                  ? "<span class='badge badge-success'>Đã làm: " + sub.score.toFixed(1) + "/10</span>"
                  : "<span class='badge badge-primary'>" + (a.type === "essay" ? "Tự luận tương tác" : "Trắc nghiệm tương tác") + "</span>";
                return (
                  "<div class='item-card'>" +
                    "<div class='item-card-main'>" +
                      "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
                      "<div class='item-card-meta'>" + badge + "<span>Dạng: " + CLP.esc(a.topic) + "</span></div>" +
                    "</div>" +
                    "<div class='item-card-actions'>" +
                      "<button type='button' class='btn btn-primary btn-sm' data-jump-assignment='" + CLP.esc(a.id) + "'>Làm bài tương tác →</button>" +
                    "</div>" +
                  "</div>"
                );
              }).join("") +
            "</div>" +
          "</section>"
        : "";

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>" + CLP.esc(mat.title) + "</h2>" +
            "<p class='page-desc'>Môn " + CLP.esc(mat.subject) + (mat.lesson ? " • " + CLP.esc(mat.lesson) : "") + " • GV: " + CLP.esc(CLP.getTeacherName(mat.teacherId)) + "</p>" +
          "</div>" +
          "<div class='toolbar'>" +
            "<button type='button' class='btn btn-outline' id='btn-back-lessons'>← Danh sách bài học</button>" +
            "<button type='button' class='btn btn-outline' id='btn-viewer-dl-mat'>Tải file về máy</button>" +
            "<button type='button' class='btn " + (isLearned ? "btn-success" : "btn-primary") + "' data-toggle-learned='" + CLP.esc(mat.id) + "'>" + (isLearned ? "Đã ôn xong ✓" : "Đánh dấu đã ôn xong") + "</button>" +
          "</div>" +
        "</div>" +

        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Tài liệu bài giảng của giáo viên</h3></div>" +
          externalBlock +
          fileBlock +
          "<div class='quiz-explanation' style='white-space:pre-line; line-height:1.65; margin-top:0;'>" +
            "<strong>Tóm tắt kiến thức trọng tâm:</strong>\n" + CLP.esc(mat.content || "") +
          "</div>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Ghi chú tự ôn tập của em</h3></div>" +
          "<div class='active-note-box'>" +
            "<textarea class='form-control' id='stu-lesson-note-input' style='min-height:90px; background:#fff;' placeholder='Ghi lại công thức cần nhớ, lỗi hay sai hoặc câu hỏi muốn hỏi thầy Đặng Minh Phát vào buổi sau...'>" + CLP.esc(myNote) + "</textarea>" +
            "<div class='form-actions' style='margin-top:10px;'>" +
              "<button type='button' class='btn btn-primary btn-sm' id='btn-save-lesson-note'>Lưu ghi chú tự học</button>" +
            "</div>" +
          "</div>" +
        "</section>" +
        relatedHtml
      );
    },

    /* --------------------------------------------------------------------------
       2. BÀI TẬP ĐƯỢC GIAO (TRẮC NGHIỆM & TỰ LUẬN)
       -------------------------------------------------------------------------- */
    renderHomework: function (CLP) {
      var student = CLP.getActiveStudent();
      var f = CLP.state.studentHomeworkFilter || { status: "all", query: "" };
      var assigned = CLP.data.assignments.filter(function (a) {
        return a.assignedClassIds.indexOf(student.classId) !== -1;
      });

      var qLower = (f.query || "").trim().toLowerCase();
      var filtered = assigned.filter(function (a) {
        var sub = CLP.getSubmission(student.id, a.id);
        var stStatus = !sub ? "pending" : (typeof sub.score === "number" ? "graded" : "submitted");
        if (f.status !== "all" && stStatus !== f.status) return false;
        if (qLower) {
          var hay = ((a.title || "") + " " + (a.topic || "")).toLowerCase();
          if (hay.indexOf(qLower) === -1) return false;
        }
        return true;
      });

      var listHtml = filtered.map(function (a) {
        var sub = CLP.getSubmission(student.id, a.id);
        var isEssay = a.type === "essay";
        var hasScaffolding = isEssay
          ? ((a.hints && a.hints.length) || (a.solutionSteps && a.solutionSteps.length))
          : (a.questions || []).some(function (q) { return (q.hints && q.hints.length) || (q.solutionSteps && q.solutionSteps.length); });

        var typeBadge = isEssay
          ? "<span class='badge badge-warning'>Tự luận</span>"
          : "<span class='badge badge-primary'>Trắc nghiệm (" + (a.questions ? a.questions.length : 0) + " câu)</span>";

        var statusBadge = "";
        if (!sub) {
          statusBadge = "<span class='badge badge-warning'>Chưa làm • Hạn " + CLP.esc(a.dueDate) + "</span>";
        } else if (typeof sub.score === "number") {
          statusBadge = "<span class='badge badge-success'>Đã chấm • " + sub.score.toFixed(1) + "/10</span>";
        } else {
          statusBadge = "<span class='badge badge-primary'>Đã nộp • Chờ GV chấm</span>";
        }

        var actionBtns = "<button type='button' class='btn btn-outline btn-sm' data-student-dl-ass='" + CLP.esc(a.id) + "'>Tải đề</button>";
        if (isEssay) {
          actionBtns += sub
            ? "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='essay'>Xem / Làm lại</button>"
            : "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='essay'>Làm bài tương tác</button>";
        } else {
          actionBtns += sub
            ? "<button type='button' class='btn btn-outline btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='review'>Xem lời giải</button>" +
              "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='take'>Luyện lại</button>"
            : "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='take'>Làm bài tương tác</button>";
        }

        return (
          "<div class='item-card'>" +
            "<div class='item-card-main'>" +
              "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
              "<div class='item-card-meta'>" +
                typeBadge +
                (hasScaffolding ? "<span class='badge badge-success'>Có gợi ý & giải từng bước</span>" : "") +
                "<span class='badge badge-gray'>Dạng: " + CLP.esc(a.topic) + "</span>" +
                "<span class='badge " + CLP.getDifficultyBadge(a.difficulty) + "'>" + CLP.esc(a.difficulty) + "</span>" +
                (a.timeLimit ? "<span>⏱ " + a.timeLimit + " phút</span>" : "") +
                (a.fileId ? "<span class='badge badge-success'>Có tệp đính kèm</span>" : "") +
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
            "<h2 class='page-title'>Bài tập được giao – " + CLP.esc(CLP.getClassName(student.classId)) + "</h2>" +
            "<p class='page-desc'>Mỗi bài tập đều hỗ trợ mở gợi ý từng phần và lời giải từng bước để em tự tư duy trước khi xem lời giải đầy đủ.</p>" +
          "</div>" +
        "</div>" +

        "<section class='card'>" +
          "<div class='toolbar' style='margin-bottom:16px;'>" +
            "<div class='form-group' style='flex:1; min-width:180px;'>" +
              "<label class='form-label' for='stu-hw-query'>Tìm bài tập</label>" +
              "<input class='form-control' type='text' id='stu-hw-query' value='" + CLP.esc(f.query || "") + "' placeholder='Tên bài tập, dạng bài...' />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='stu-hw-status'>Trạng thái</label>" +
              "<select class='form-control' id='stu-hw-status'>" +
                "<option value='all'" + (f.status === "all" ? " selected" : "") + ">Tất cả (" + assigned.length + ")</option>" +
                "<option value='pending'" + (f.status === "pending" ? " selected" : "") + ">Chưa làm</option>" +
                "<option value='submitted'" + (f.status === "submitted" ? " selected" : "") + ">Đã nộp – Chờ chấm</option>" +
                "<option value='graded'" + (f.status === "graded" ? " selected" : "") + ">Đã có điểm</option>" +
              "</select>" +
            "</div>" +
          "</div>" +
          "<div class='item-list'>" +
            (listHtml || "<div class='empty-state'>Không có bài tập nào khớp bộ lọc.</div>") +
          "</div>" +
        "</section>"
      );
    },

    /* --------------------------------------------------------------------------
       3. LUYỆN TẬP THÊM NGOÀI GIỜ
       -------------------------------------------------------------------------- */
    renderPractice: function (CLP) {
      var student = CLP.getActiveStudent();
      var sClass = CLP.data.classes.find(function (c) { return c.id === student.classId; });
      var mySubject = sClass ? sClass.subject : "";
      var f = CLP.state.studentPracticeFilter || { subject: "my", topic: "all", difficulty: "all" };
      var extraSets = CLP.data.assignments.filter(function (a) { return a.isExtraPractice; });

      var targetSubject = f.subject === "my" ? mySubject : f.subject;
      var subjectScoped = extraSets.filter(function (a) {
        if (!targetSubject || targetSubject === "all") return true;
        return a.subject === targetSubject;
      });

      var topics = [];
      subjectScoped.forEach(function (a) {
        if (a.topic && topics.indexOf(a.topic) === -1) topics.push(a.topic);
      });

      var filtered = subjectScoped.filter(function (a) {
        if (f.topic !== "all" && a.topic !== f.topic) return false;
        if (f.difficulty !== "all" && a.difficulty !== f.difficulty) return false;
        return true;
      });

      var availSubjects = [];
      extraSets.forEach(function (a) {
        if (a.subject && availSubjects.indexOf(a.subject) === -1) availSubjects.push(a.subject);
      });
      var subjOpts =
        (mySubject ? "<option value='my'" + (f.subject === "my" ? " selected" : "") + ">Môn của lớp (" + CLP.esc(mySubject) + ")</option>" : "") +
        "<option value='all'" + (f.subject === "all" ? " selected" : "") + ">Tất cả các môn</option>" +
        availSubjects.map(function (sj) {
          return "<option value='" + CLP.esc(sj) + "'" + (f.subject === sj ? " selected" : "") + ">" + CLP.esc(sj) + "</option>";
        }).join("");

      var topicOpts = "<option value='all'>Tất cả dạng bài</option>" + topics.map(function (tp) {
        return "<option value='" + CLP.esc(tp) + "'" + (f.topic === tp ? " selected" : "") + ">" + CLP.esc(tp) + "</option>";
      }).join("");

      var listHtml = filtered.map(function (a) {
        var sub = CLP.getSubmission(student.id, a.id);
        var isEssay = a.type === "essay";
        var statusBadge = sub && typeof sub.score === "number"
          ? "<span class='badge badge-success'>Đã luyện • " + sub.score.toFixed(1) + "/10</span>"
          : (sub ? "<span class='badge badge-primary'>Đã nộp</span>" : "<span class='badge badge-gray'>Chưa làm</span>");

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
              "<button type='button' class='btn btn-outline btn-sm' data-student-dl-ass='" + CLP.esc(a.id) + "'>Tải đề</button>" +
              (sub && !isEssay
                ? "<button type='button' class='btn btn-outline btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='review'>Xem lời giải</button>"
                : "") +
              "<button type='button' class='btn btn-primary btn-sm' data-start-quiz='" + CLP.esc(a.id) + "' data-quiz-mode='" + (isEssay ? "essay" : "take") + "'>" + (sub ? "Luyện lại" : "Làm bài tương tác") + "</button>" +
            "</div>" +
          "</div>"
        );
      }).join("");

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Luyện tập thêm (Active Learning)</h2>" +
            "<p class='page-desc'>Kho bài tập tự luyện ngoài buổi học với gợi ý từng phần và lời giải từng bước.</p>" +
          "</div>" +
        "</div>" +

        "<section class='card'>" +
          "<div class='toolbar' style='margin-bottom:16px;'>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='filter-prac-subject'>Môn học</label>" +
              "<select class='form-control' id='filter-prac-subject'>" + subjOpts + "</select>" +
            "</div>" +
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
       MÀN HÌNH LÀM BÀI TƯƠNG TÁC (GỢI Ý TỪNG PHẦN -> LỜI GIẢI TỪNG BƯỚC -> FULL)
       -------------------------------------------------------------------------- */
    renderTaskRunner: function (CLP) {
      var quizState = CLP.state.studentActiveQuiz;
      var a = CLP.data.assignments.find(function (item) { return item.id === quizState.assignmentId; });
      if (!a) return "";

      var student = CLP.getActiveStudent();
      var existingSub = CLP.getSubmission(student.id, a.id);

      var promptAttachmentBar = a.fileId || a.externalUrl
        ? "<div class='file-attached-bar' style='margin-bottom:14px;'>" +
            "<div>" +
              (a.fileName ? "Tệp đề đính kèm: <strong>" + CLP.esc(a.fileName) + "</strong>" : "Tài liệu đề bài đính kèm") +
            "</div>" +
            "<div class='toolbar'>" +
              (a.externalUrl ? "<a href='" + CLP.esc(a.externalUrl) + "' target='_blank' rel='noopener noreferrer' class='btn btn-outline btn-sm'>Mở liên kết ↗</a>" : "") +
              (a.fileId ? "<button type='button' class='btn btn-primary btn-sm' id='btn-runner-dl-prompt'>Tải tệp đề bài</button>" : "") +
            "</div>" +
          "</div>"
        : "";

      // 1. BÀI TỰ LUẬN TƯƠNG TÁC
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

        var existingFileBar = existingSub && existingSub.fileId
          ? "<div class='file-attached-bar'>" +
              "<span>Ảnh/Tệp bài làm đã nộp: <strong>" + CLP.esc(existingSub.fileName) + "</strong></span>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-dl-my-essay-file'>Tải lại bài đã nộp</button>" +
            "</div>"
          : "";

        var essayScaffoldingHtml = renderScaffoldingPanel(CLP, {
          itemKey: "essay",
          hints: a.hints || [],
          solutionSteps: a.solutionSteps || [],
          finalExplanation: a.essaySolution || "",
          hasAttempted: Boolean(existingSub),
          forceFull: false,
          quizState: quizState
        });

        var isEssayFullShown = Boolean((quizState.fullShown && quizState.fullShown["essay"]) || (existingSub && typeof existingSub.score === "number"));
        var solFileBar = (isEssayFullShown && a.solutionFileId)
          ? "<div class='file-attached-bar' style='margin-top:10px;'>" +
              "<span>Tệp hướng dẫn giải chi tiết: <strong>" + CLP.esc(a.solutionFileName || "Dap-an") + "</strong></span>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-runner-dl-sol'>Tải tệp đáp án</button>" +
            "</div>"
          : "";

        return (
          "<div class='page-header'>" +
            "<div>" +
              "<h2 class='page-title'>" + CLP.esc(a.title) + "</h2>" +
              "<p class='page-desc'>Tự luận Active Learning • Dạng: " + CLP.esc(a.topic) + " • Mức độ: " + CLP.esc(a.difficulty) +
                (a.dueDate ? " • Hạn nộp: " + CLP.esc(a.dueDate) : "") + "</p>" +
            "</div>" +
            "<button type='button' class='btn btn-outline' id='btn-exit-quiz'>← Quay lại danh sách</button>" +
          "</div>" +
          gradeBox +
          "<section class='card'>" +
            "<div class='card-header'><h3 class='card-title'>Đề bài & Trợ giúp tư duy từng bước</h3>" +
              "<button type='button' class='btn btn-outline btn-sm' data-student-dl-ass='" + CLP.esc(a.id) + "'>Tải đề (.doc / tệp)</button>" +
            "</div>" +
            promptAttachmentBar +
            "<p style='white-space:pre-line; font-size:15px; line-height:1.65; margin-bottom:14px;'>" + CLP.esc(a.essayPrompt) + "</p>" +
            (a.fileId ? "<div id='stu-runner-prompt-preview' style='margin-bottom:14px;'></div>" : "") +
            essayScaffoldingHtml +
            solFileBar +
          "</section>" +
          "<section class='card'>" +
            "<div class='card-header'><h3 class='card-title'>Bài làm của em</h3></div>" +
            "<form id='form-student-essay'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label' for='student-essay-text'>Trình bày lời giải của em (hoặc ghi chú kèm ảnh chụp vở)</label>" +
                "<textarea class='form-control' id='student-essay-text' style='min-height:130px;' placeholder='Hãy thử tự giải từng bước trước khi xem lời giải đầy đủ...'>" + CLP.esc(existingSub ? existingSub.essayAnswer : "") + "</textarea>" +
              "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Tải lên ảnh chụp vở / file bài làm (Ảnh, PDF, Word - tùy chọn)</label>" +
                existingFileBar +
                "<div class='file-drop-zone' id='stu-essay-drop'>" +
                  "<input type='file' id='stu-essay-file' accept='image/*,.pdf,.doc,.docx,.txt' />" +
                  "<div id='stu-essay-file-label'>Bấm để chọn ảnh bài làm hoặc kéo thả tệp vào đây</div>" +
                "</div>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='submit' class='btn btn-primary' id='btn-submit-essay'>" + (existingSub ? "Cập nhật bài nộp" : "Nộp bài tự luận") + "</button>" +
              "</div>" +
            "</form>" +
          "</section>"
        );
      }

      // 2. BÀI TRẮC NGHIỆM TƯƠNG TÁC (ACTIVE LEARNING)
      var letters = ["A", "B", "C", "D"];
      var isReview = quizState.mode === "review";
      var userAnswers = quizState.answers || [];
      var totalQ = (a.questions || []).length;
      var curIdx = Math.max(0, Math.min(quizState.currentIndex || 0, Math.max(0, totalQ - 1)));
      var layout = isReview ? "all" : (quizState.viewLayout || "step");

      var scoreBanner = "";
      if (isReview) {
        var correctCount = 0;
        a.questions.forEach(function (q, idx) {
          if (userAnswers[idx] === q.correctIndex) correctCount++;
        });
        var score = totalQ ? (correctCount / totalQ) * 10 : 0;
        scoreBanner =
          "<div class='card' style='background-color:var(--color-primary-soft); border-color:var(--color-primary-border);'>" +
            "<div style='display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;'>" +
              "<div>" +
                "<div style='font-size:13px; color:var(--color-primary); font-weight:600;'>KẾT QUẢ BÀI LÀM</div>" +
                "<div style='font-size:24px; font-weight:700; color:var(--color-primary); margin-top:4px;'>" + score.toFixed(1) + " / 10 điểm (" + correctCount + "/" + totalQ + " câu đúng)</div>" +
                (existingSub && existingSub.teacherComment
                  ? "<div style='font-size:13.5px; color:var(--color-text); margin-top:6px;'><strong>Nhận xét của GV:</strong> " + CLP.esc(existingSub.teacherComment) + "</div>"
                  : "") +
              "</div>" +
              "<div class='toolbar'>" +
                "<button type='button' class='btn btn-outline' data-student-dl-ass='" + CLP.esc(a.id) + "'>Tải đề</button>" +
                "<button type='button' class='btn btn-primary' id='btn-retake-quiz'>Làm lại bài này</button>" +
              "</div>" +
            "</div>" +
          "</div>";
      }

      var answeredCount = 0;
      for (var ai = 0; ai < totalQ; ai++) {
        if (typeof userAnswers[ai] === "number" && userAnswers[ai] >= 0) answeredCount++;
      }

      var navPillsHtml = "";
      if (!isReview && totalQ > 0) {
        var pills = a.questions.map(function (q, qIdx) {
          var chosen = userAnswers[qIdx];
          var isChecked = Boolean(quizState.checkedMap && quizState.checkedMap[qIdx]);
          var cls = "quiz-pill";
          if (layout === "step" && qIdx === curIdx) cls += " is-current";
          else if (isChecked && typeof chosen === "number") cls += (chosen === q.correctIndex ? " is-right" : " is-wrong");
          else if (typeof chosen === "number" && chosen >= 0) cls += " is-answered";
          return "<button type='button' class='" + cls + "' data-jump-q='" + qIdx + "'>Câu " + (qIdx + 1) + "</button>";
        }).join("");

        navPillsHtml =
          "<div class='card' style='padding:14px 16px;'>" +
            "<div style='display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px;'>" +
              "<div><strong>Tiến độ:</strong> <span id='quiz-progress-text'>Đã chọn " + answeredCount + " / " + totalQ + " câu</span></div>" +
              "<div class='toolbar'>" +
                (a.timeLimit > 0 ? "<span class='badge badge-warning' id='quiz-timer-badge' style='font-size:13px; padding:5px 10px;'>⏱ Còn lại: " + formatCountdown(quizState.remainingSeconds !== null ? quizState.remainingSeconds : a.timeLimit * 60) + "</span>" : "") +
                "<div class='segmented-tabs'>" +
                  "<button type='button' class='segmented-btn" + (layout === "step" ? " active" : "") + "' data-quiz-layout='step'>Từng câu tương tác</button>" +
                  "<button type='button' class='segmented-btn" + (layout === "all" ? " active" : "") + "' data-quiz-layout='all'>Xem tất cả câu</button>" +
                "</div>" +
              "</div>" +
            "</div>" +
            "<div class='quiz-nav-pills'>" + pills + "</div>" +
          "</div>";
      }

      function renderSingleQuestion(q, qIdx) {
        var chosen = userAnswers[qIdx];
        var isChecked = Boolean(quizState.checkedMap && quizState.checkedMap[qIdx]);
        var showAnsFeedback = isReview || isChecked;

        var optionsHtml = q.options.map(function (opt, oIdx) {
          var extraClass = "";
          if (showAnsFeedback) {
            if (oIdx === q.correctIndex) extraClass = " opt-correct";
            else if (chosen === oIdx && oIdx !== q.correctIndex) extraClass = " opt-wrong";
          }
          var checkedAttr = chosen === oIdx ? " checked" : "";
          var disabledAttr = isReview ? " disabled" : "";
          var tagHtml = "";
          if (showAnsFeedback) {
            if (oIdx === q.correctIndex) tagHtml = "<span class='badge badge-success' style='margin-left:auto;'>Đáp án đúng</span>";
            else if (chosen === oIdx) tagHtml = "<span class='badge badge-danger' style='margin-left:auto;'>Em đã chọn</span>";
          }
          return (
            "<label class='quiz-option" + extraClass + "'>" +
              "<input type='radio' name='quiz-q-" + qIdx + "' value='" + oIdx + "'" + checkedAttr + disabledAttr + " />" +
              "<span><strong>" + letters[oIdx] + ".</strong> " + CLP.esc(opt) + "</span>" +
              tagHtml +
            "</label>"
          );
        }).join("");

        var checkBar = "";
        if (!isReview) {
          var feedbackBadge = "";
          if (isChecked && typeof chosen === "number" && chosen >= 0) {
            feedbackBadge = chosen === q.correctIndex
              ? "<span class='badge badge-success'>Chính xác! Em có thể xem thêm các bước để củng cố cách giải.</span>"
              : "<span class='badge badge-danger'>Chưa đúng — hãy mở Gợi ý từng phần hoặc Lời giải từng bước để tìm chỗ nhầm nhé!</span>";
          }
          checkBar =
            "<div style='display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top:10px;'>" +
              "<button type='button' class='btn btn-outline btn-sm' data-check-question='" + qIdx + "'>✓ Kiểm tra câu này</button>" +
              feedbackBadge +
            "</div>";
        }

        var scaffoldingHtml = renderScaffoldingPanel(CLP, {
          itemKey: "q_" + qIdx,
          hints: q.hints || [],
          solutionSteps: q.solutionSteps || [],
          finalExplanation: q.explanation || "",
          hasAttempted: typeof chosen === "number" && chosen >= 0,
          forceFull: isReview,
          quizState: quizState
        });

        return (
          "<div class='quiz-question'>" +
            "<div class='quiz-q-title'>Câu " + (qIdx + 1) + ": " + CLP.esc(q.q) + "</div>" +
            "<div class='quiz-options'>" + optionsHtml + "</div>" +
            checkBar +
            scaffoldingHtml +
          "</div>"
        );
      }

      var questionsHtml = "";
      if (layout === "step" && !isReview && totalQ > 0) {
        questionsHtml = renderSingleQuestion(a.questions[curIdx], curIdx);
      } else {
        questionsHtml = (a.questions || []).map(function (q, qIdx) {
          return renderSingleQuestion(q, qIdx);
        }).join("");
      }

      var bottomActions = "";
      if (!isReview) {
        var prevNextBtns = (layout === "step" && totalQ > 1)
          ? "<div class='toolbar'>" +
              "<button type='button' class='btn btn-outline' id='btn-prev-q'" + (curIdx <= 0 ? " disabled" : "") + ">← Câu trước</button>" +
              "<button type='button' class='btn btn-outline' id='btn-next-q'" + (curIdx >= totalQ - 1 ? " disabled" : "") + ">Câu tiếp →</button>" +
            "</div>"
          : "<div></div>";

        bottomActions =
          "<div style='display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-top:16px;'>" +
            prevNextBtns +
            "<button type='submit' class='btn btn-primary'>Nộp bài & Lưu kết quả</button>" +
          "</div>";
      }

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>" + CLP.esc(a.title) + "</h2>" +
            "<p class='page-desc'>Môn " + CLP.esc(a.subject) + " • Dạng: " + CLP.esc(a.topic) + " • Mức độ: " + CLP.esc(a.difficulty) + "</p>" +
          "</div>" +
          "<button type='button' class='btn btn-outline' id='btn-exit-quiz'>← Quay lại danh sách</button>" +
        "</div>" +
        promptAttachmentBar +
        (a.fileId ? "<div id='stu-runner-prompt-preview' style='margin-bottom:14px;'></div>" : "") +
        navPillsHtml +
        scoreBanner +
        "<form id='form-student-quiz'>" +
          questionsHtml +
          bottomActions +
        "</form>"
      );
    },

    /* --------------------------------------------------------------------------
       4. TIẾN ĐỘ HỌC TẬP
       -------------------------------------------------------------------------- */
    renderProgress: function (CLP) {
      var student = CLP.getActiveStudent();
      var stats = CLP.getStudentLiveStats(student);
      var allSubs = CLP.data.studentSubmissions.filter(function (s) { return s.studentId === student.id; });
      var gradedSubs = allSubs.filter(function (s) { return typeof s.score === "number"; });

      var attLogs = (CLP.data.studentAttendance || []).filter(function (l) {
        return l.classId === student.classId && l.records && l.records[student.id];
      });
      var presentCount = attLogs.filter(function (l) {
        var st = l.records[student.id];
        return st === "present" || st === "late";
      }).length;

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

      var historyRows = allSubs.slice().reverse().map(function (sub) {
        var a = CLP.data.assignments.find(function (item) { return item.id === sub.assignmentId; });
        var isAssigned = a && a.assignedClassIds.indexOf(student.classId) !== -1;
        var detailText = a && a.type === "essay" ? "Tự luận" : (sub.correctCount + "/" + sub.totalCount + " câu");
        var scoreHtml = typeof sub.score === "number"
          ? "<strong>" + sub.score.toFixed(1) + "</strong> / 10"
          : "<span class='badge badge-warning'>Chờ GV chấm</span>";
        return (
          "<tr>" +
            "<td>" + CLP.esc(sub.date) + "</td>" +
            "<td><strong>" + CLP.esc(a ? a.title : sub.assignmentId) + "</strong></td>" +
            "<td><span class='badge " + (isAssigned ? "badge-primary" : "badge-gray") + "'>" + (isAssigned ? "Bài được giao" : "Luyện tập thêm") + "</span></td>" +
            "<td>" + CLP.esc(detailText) + "</td>" +
            "<td>" + scoreHtml + "</td>" +
            "<td style='font-size:13px; max-width:260px;'>" + (sub.teacherComment ? CLP.esc(sub.teacherComment) : "<span style='color:var(--color-text-light);'>–</span>") + "</td>" +
          "</tr>"
        );
      }).join("");

      var myNotes = CLP.data.teacherNotes.filter(function (n) { return n.studentId === student.id; });
      var notesHtml = myNotes.map(function (n) {
        return (
          "<div class='item-card'>" +
            "<div class='item-card-main'>" +
              "<div class='item-card-meta' style='margin-top:0; margin-bottom:4px;'>" +
                "<span class='badge badge-primary'>" + CLP.esc(n.date) + "</span>" +
                "<strong>" + CLP.esc(CLP.getTeacherName(n.teacherId)) + "</strong>" +
              "</div>" +
              "<p class='item-card-desc' style='margin-top:0; color:var(--color-text);'>" + CLP.esc(n.content) + "</p>" +
            "</div>" +
          "</div>"
        );
      }).join("");

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Tiến độ học tập</h2>" +
            "<p class='page-desc'>Thống kê hoàn thành bài tập, điểm số, chuyên cần và nhận xét của giáo viên dành cho " + CLP.esc(student.name) + ".</p>" +
          "</div>" +
        "</div>" +

        "<div class='stats-grid'>" +
          "<div class='stat-card'>" +
            "<div class='stat-label'>Tỉ lệ hoàn thành bài giao</div>" +
            "<div class='stat-value'>" + stats.completion + "%</div>" +
            "<div class='progress-track' style='margin-top:10px;'><div class='progress-fill' style='width:" + stats.completion + "%;'></div></div>" +
          "</div>" +
          "<div class='stat-card'>" +
            "<div class='stat-label'>Số bài đã nộp / có điểm</div>" +
            "<div class='stat-value'>" + allSubs.length + " / " + gradedSubs.length + "</div>" +
            "<div class='stat-note'>Gồm trắc nghiệm & tự luận</div>" +
          "</div>" +
          "<div class='stat-card'>" +
            "<div class='stat-label'>Điểm trung bình</div>" +
            "<div class='stat-value'>" + stats.avgScore + "</div>" +
            "<div class='stat-note'>Thang điểm 10</div>" +
          "</div>" +
          "<div class='stat-card'>" +
            "<div class='stat-label'>Chuyên cần lớp học</div>" +
            "<div class='stat-value'>" + (attLogs.length ? presentCount + "/" + attLogs.length : "–") + "</div>" +
            "<div class='stat-note'>Số buổi có mặt / điểm danh</div>" +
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
              "<thead><tr><th>Ngày làm</th><th>Bộ bài tập</th><th>Phân loại</th><th>Chi tiết</th><th>Điểm</th><th>Nhận xét GV</th></tr></thead>" +
              "<tbody>" + (historyRows || "<tr><td colspan='6'>Chưa có bài nộp nào.</td></tr>") + "</tbody>" +
            "</table>" +
          "</div>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'><h3 class='card-title'>Nhận xét chung từ giáo viên (" + myNotes.length + ")</h3></div>" +
          "<div class='item-list'>" +
            (notesHtml || "<div class='empty-state'>Chưa có nhận xét chung nào từ giáo viên.</div>") +
          "</div>" +
        "</section>"
      );
    },

    /* --------------------------------------------------------------------------
       XỬ LÝ SỰ KIỆN CHO MÀN HÌNH HỌC SINH
       -------------------------------------------------------------------------- */
    bindEvents: function (container, CLP) {
      var student = CLP.getActiveStudent();

      var stuSel = container.querySelector("#student-active-select");
      if (stuSel) {
        stuSel.addEventListener("change", function () {
          CLP.setActiveStudent(stuSel.value);
        });
      }

      // Lọc bài học
      var lesTopic = container.querySelector("#stu-lesson-topic");
      var lesQuery = container.querySelector("#stu-lesson-query");
      if (lesTopic && lesQuery) {
        var applyLesFilter = function () {
          CLP.state.studentLessonFilter = { lesson: lesTopic.value, query: lesQuery.value };
          CLP.renderCurrent();
        };
        lesTopic.addEventListener("change", applyLesFilter);
        lesQuery.addEventListener("change", applyLesFilter);
        lesQuery.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); applyLesFilter(); }
        });
      }

      // Mở không gian Xem & Ôn bài
      container.querySelectorAll("[data-student-lesson]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.studentActiveMaterialId = btn.getAttribute("data-student-lesson");
          CLP.renderCurrent();
          window.scrollTo({ top: 0, behavior: "auto" });
        });
      });

      // Các sự kiện trong không gian Lesson Viewer
      var viewerFileMount = container.querySelector("#stu-lesson-viewer-file");
      if (viewerFileMount && CLP.state.studentActiveMaterialId && window.CLP_STORAGE) {
        var activeMat = CLP.data.materials.find(function (m) { return m.id === CLP.state.studentActiveMaterialId; });
        if (activeMat && activeMat.fileId) {
          window.CLP_STORAGE.mountFilePreview(viewerFileMount, activeMat.fileId, CLP.data, CLP.esc);
        }
      }

      var btnBackLessons = container.querySelector("#btn-back-lessons");
      if (btnBackLessons) {
        btnBackLessons.addEventListener("click", function () {
          CLP.state.studentActiveMaterialId = null;
          CLP.renderCurrent();
        });
      }

      var btnViewerDlMat = container.querySelector("#btn-viewer-dl-mat");
      if (btnViewerDlMat && CLP.state.studentActiveMaterialId) {
        btnViewerDlMat.addEventListener("click", function () {
          var mat = CLP.data.materials.find(function (m) { return m.id === CLP.state.studentActiveMaterialId; });
          if (mat) CLP.downloadMaterialFile(mat);
        });
      }

      var btnSaveNote = container.querySelector("#btn-save-lesson-note");
      if (btnSaveNote && CLP.state.studentActiveMaterialId) {
        btnSaveNote.addEventListener("click", function () {
          var noteInput = container.querySelector("#stu-lesson-note-input");
          var mid = CLP.state.studentActiveMaterialId;
          CLP.data.studentLessonNotes = CLP.data.studentLessonNotes || {};
          CLP.data.studentLessonNotes[student.id] = CLP.data.studentLessonNotes[student.id] || {};
          CLP.data.studentLessonNotes[student.id][mid] = noteInput ? noteInput.value.trim() : "";
          CLP.save();
          CLP.showToast("Đã lưu ghi chú tự ôn tập.");
        });
      }

      container.querySelectorAll("[data-jump-assignment]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-jump-assignment");
          var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
          if (!a) return;
          var existingSub = CLP.getSubmission(student.id, aid);
          var isAssigned = a.assignedClassIds.indexOf(student.classId) !== -1;
          CLP.state.studentActiveMaterialId = null;
          CLP.state.screen = isAssigned ? "homework" : "practice";
          CLP.state.studentActiveQuiz = createActiveQuizState(aid, a.type === "essay" ? "essay" : "take", existingSub);
          CLP.save();
          CLP.renderAll();
          window.scrollTo({ top: 0, behavior: "auto" });
        });
      });

      container.querySelectorAll("[data-student-dl-lesson]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-student-dl-lesson");
          var mat = CLP.data.materials.find(function (m) { return m.id === mid; });
          if (mat) CLP.downloadMaterialFile(mat);
        });
      });

      container.querySelectorAll("[data-toggle-learned]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-toggle-learned");
          CLP.data.studentLessonProgress = CLP.data.studentLessonProgress || {};
          CLP.data.studentLessonProgress[student.id] = CLP.data.studentLessonProgress[student.id] || {};
          if (CLP.data.studentLessonProgress[student.id][mid]) {
            delete CLP.data.studentLessonProgress[student.id][mid];
          } else {
            CLP.data.studentLessonProgress[student.id][mid] = true;
          }
          CLP.save();
          CLP.renderCurrent();
        });
      });

      // Lọc bài tập được giao
      var hwStatus = container.querySelector("#stu-hw-status");
      var hwQuery = container.querySelector("#stu-hw-query");
      if (hwStatus && hwQuery) {
        var applyHwFilter = function () {
          CLP.state.studentHomeworkFilter = { status: hwStatus.value, query: hwQuery.value };
          CLP.renderCurrent();
        };
        hwStatus.addEventListener("change", applyHwFilter);
        hwQuery.addEventListener("change", applyHwFilter);
        hwQuery.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); applyHwFilter(); }
        });
      }

      // Lọc Luyện tập thêm
      var pracSubj = container.querySelector("#filter-prac-subject");
      var topicSel = container.querySelector("#filter-prac-topic");
      var diffSel = container.querySelector("#filter-prac-diff");
      if (pracSubj && topicSel && diffSel) {
        var updatePracFilter = function (resetTopic) {
          CLP.state.studentPracticeFilter = {
            subject: pracSubj.value,
            topic: resetTopic ? "all" : topicSel.value,
            difficulty: diffSel.value
          };
          CLP.renderCurrent();
        };
        pracSubj.addEventListener("change", function () { updatePracFilter(true); });
        topicSel.addEventListener("change", function () { updatePracFilter(false); });
        diffSel.addEventListener("change", function () { updatePracFilter(false); });
      }

      // Tải đề bài tập
      container.querySelectorAll("[data-student-dl-ass]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-student-dl-ass");
          var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
          if (!a) return;
          if (a.fileId) CLP.downloadAssignmentFile(a, "attachment");
          else CLP.downloadAssignmentFile(a, "student-doc");
        });
      });

      container.querySelectorAll("[data-start-quiz]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-start-quiz");
          var mode = btn.getAttribute("data-quiz-mode") || "take";
          var existingSub = CLP.getSubmission(student.id, aid);
          CLP.state.studentActiveQuiz = createActiveQuizState(aid, mode, existingSub);
          CLP.renderCurrent();
          window.scrollTo({ top: 0, behavior: "auto" });
        });
      });

      var btnExit = container.querySelector("#btn-exit-quiz");
      if (btnExit) {
        btnExit.addEventListener("click", function () {
          clearQuizTimer();
          CLP.state.studentActiveQuiz = null;
          CLP.renderCurrent();
        });
      }

      var btnRetake = container.querySelector("#btn-retake-quiz");
      if (btnRetake && CLP.state.studentActiveQuiz) {
        btnRetake.addEventListener("click", function () {
          var aid = CLP.state.studentActiveQuiz.assignmentId;
          CLP.state.studentActiveQuiz = createActiveQuizState(aid, "take", null);
          CLP.renderCurrent();
        });
      }

      // Preview & tải tệp trong TaskRunner
      if (CLP.state.studentActiveQuiz) {
        var runnerAss = CLP.data.assignments.find(function (item) { return item.id === CLP.state.studentActiveQuiz.assignmentId; });
        var promptMount = container.querySelector("#stu-runner-prompt-preview");
        if (runnerAss && runnerAss.fileId && promptMount && window.CLP_STORAGE) {
          window.CLP_STORAGE.mountFilePreview(promptMount, runnerAss.fileId, CLP.data, CLP.esc);
        }
        var btnRunnerPrompt = container.querySelector("#btn-runner-dl-prompt");
        if (btnRunnerPrompt && runnerAss) {
          btnRunnerPrompt.addEventListener("click", function () {
            CLP.downloadAssignmentFile(runnerAss, "attachment");
          });
        }
      }

      var btnRunnerSol = container.querySelector("#btn-runner-dl-sol");
      if (btnRunnerSol && CLP.state.studentActiveQuiz) {
        btnRunnerSol.addEventListener("click", function () {
          var a = CLP.data.assignments.find(function (item) { return item.id === CLP.state.studentActiveQuiz.assignmentId; });
          if (a) CLP.downloadAssignmentFile(a, "solution-attachment");
        });
      }

      var btnDlMyEssay = container.querySelector("#btn-dl-my-essay-file");
      if (btnDlMyEssay && CLP.state.studentActiveQuiz) {
        btnDlMyEssay.addEventListener("click", function () {
          var sub = CLP.getSubmission(student.id, CLP.state.studentActiveQuiz.assignmentId);
          if (sub) CLP.downloadSubmittedFile(sub, "bai-lam-tu-luan");
        });
      }

      // SỰ KIỆN ACTIVE LEARNING: Gợi ý từng phần -> Lời giải từng phần -> Full Step-by-Step
      if (CLP.state.studentActiveQuiz) {
        var qz = CLP.state.studentActiveQuiz;
        var activeEssayTextEl = container.querySelector("#student-essay-text");
        var snapshotEssayDraft = function () {
          if (activeEssayTextEl) {
            qz.essayDraft = activeEssayTextEl.value;
          }
        };

        container.querySelectorAll("[data-reveal-hint]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            snapshotEssayDraft();
            var key = btn.getAttribute("data-reveal-hint");
            qz.revealedHints = qz.revealedHints || {};
            qz.revealedHints[key] = (qz.revealedHints[key] || 0) + 1;
            if (qz.confirmFull) delete qz.confirmFull[key];
            CLP.renderCurrent();
          });
        });

        container.querySelectorAll("[data-reveal-step]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            snapshotEssayDraft();
            var key = btn.getAttribute("data-reveal-step");
            qz.revealedSteps = qz.revealedSteps || {};
            qz.revealedSteps[key] = (qz.revealedSteps[key] || 0) + 1;
            if (qz.confirmFull) delete qz.confirmFull[key];
            CLP.renderCurrent();
          });
        });

        container.querySelectorAll("[data-toggle-full]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            snapshotEssayDraft();
            var key = btn.getAttribute("data-toggle-full");
            qz.fullShown = qz.fullShown || {};
            qz.confirmFull = qz.confirmFull || {};
            if (qz.fullShown[key]) {
              qz.fullShown[key] = false;
              CLP.renderCurrent();
              return;
            }
            var hasTried = false;
            if (key === "essay") {
              var existingSub = CLP.getSubmission(student.id, qz.assignmentId);
              var draftTxt = activeEssayTextEl ? activeEssayTextEl.value.trim() : "";
              hasTried = Boolean(existingSub || draftTxt);
            } else if (key.indexOf("q_") === 0) {
              var idx = parseInt(key.slice(2), 10);
              hasTried = typeof (qz.answers || [])[idx] === "number" && qz.answers[idx] >= 0;
            }
            var usedAny = ((qz.revealedHints && qz.revealedHints[key]) || 0) > 0 ||
              ((qz.revealedSteps && qz.revealedSteps[key]) || 0) > 0;

            if (!hasTried && !usedAny) {
              qz.confirmFull[key] = true;
              CLP.renderCurrent();
              return;
            }
            qz.fullShown[key] = true;
            delete qz.confirmFull[key];
            CLP.renderCurrent();
          });
        });

        container.querySelectorAll("[data-confirm-full]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            snapshotEssayDraft();
            var key = btn.getAttribute("data-confirm-full");
            qz.fullShown = qz.fullShown || {};
            qz.fullShown[key] = true;
            if (qz.confirmFull) delete qz.confirmFull[key];
            CLP.renderCurrent();
          });
        });

        // Phục hồi draft tự luận nếu vừa bấm mở gợi ý/bước giải
        if (activeEssayTextEl && typeof qz.essayDraft === "string") {
          activeEssayTextEl.value = qz.essayDraft;
        }
      }

      // Tự luận: upload ảnh/file + lưu bài nộp
      var essayForm = container.querySelector("#form-student-essay");
      if (essayForm && CLP.state.studentActiveQuiz) {
        var pickedEssayFile = null;
        var dropZone = container.querySelector("#stu-essay-drop");
        var fileInput = container.querySelector("#stu-essay-file");
        var fileLabel = container.querySelector("#stu-essay-file-label");

        if (dropZone && fileInput) {
          var handleStuFile = function (file) {
            if (!file) return;
            pickedEssayFile = file;
            if (fileLabel) {
              var sz = window.CLP_STORAGE ? " (" + window.CLP_STORAGE.formatBytes(file.size) + ")" : "";
              fileLabel.innerHTML = "Đã chọn: <strong>" + CLP.esc(file.name) + "</strong>" + sz;
            }
          };
          dropZone.addEventListener("click", function (e) { if (e.target !== fileInput) fileInput.click(); });
          fileInput.addEventListener("change", function () { if (fileInput.files && fileInput.files[0]) handleStuFile(fileInput.files[0]); });
          dropZone.addEventListener("dragover", function (e) { e.preventDefault(); dropZone.classList.add("is-dragover"); });
          dropZone.addEventListener("dragleave", function () { dropZone.classList.remove("is-dragover"); });
          dropZone.addEventListener("drop", function (e) {
            e.preventDefault();
            dropZone.classList.remove("is-dragover");
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleStuFile(e.dataTransfer.files[0]);
          });
        }

        essayForm.addEventListener("submit", function (e) {
          e.preventDefault();
          var text = document.getElementById("student-essay-text").value.trim();
          var aid = CLP.state.studentActiveQuiz.assignmentId;
          var existing = CLP.getSubmission(student.id, aid);
          var scaffold = computeScaffoldingUsage(CLP.state.studentActiveQuiz);

          if (!text && !pickedEssayFile && !(existing && existing.fileId)) {
            CLP.showToast("Vui lòng nhập lời giải hoặc chọn ảnh/tệp bài làm trước khi nộp.");
            return;
          }

          var submitBtn = document.getElementById("btn-submit-essay");
          submitBtn.disabled = true;
          submitBtn.textContent = "Đang nộp bài...";

          var saveP = pickedEssayFile && window.CLP_STORAGE
            ? window.CLP_STORAGE.saveFile(pickedEssayFile, CLP.data)
            : Promise.resolve(null);

          saveP.then(function (fileMeta) {
            if (existing) {
              if (fileMeta && existing.fileId && window.CLP_STORAGE) {
                window.CLP_STORAGE.deleteFile(existing.fileId, CLP.data);
              }
              existing.date = CLP.getTodayDateStr();
              existing.essayAnswer = text;
              existing.scaffoldingInfo = scaffold;
              if (fileMeta) {
                existing.fileId = fileMeta.fileId;
                existing.fileName = fileMeta.fileName;
                existing.fileSize = fileMeta.fileSize;
              }
            } else {
              CLP.data.studentSubmissions.push({
                id: CLP.nextId("SUB", CLP.data.studentSubmissions),
                studentId: student.id,
                assignmentId: aid,
                date: CLP.getTodayDateStr(),
                score: null,
                correctCount: 0,
                totalCount: 0,
                answers: [],
                essayAnswer: text,
                scaffoldingInfo: scaffold,
                fileId: fileMeta ? fileMeta.fileId : null,
                fileName: fileMeta ? fileMeta.fileName : "",
                fileSize: fileMeta ? fileMeta.fileSize : 0,
                teacherComment: ""
              });
            }

            CLP.save();
            CLP.state.studentActiveQuiz = null;
            CLP.showToast("Đã nộp bài tự luận cho thầy Đặng Minh Phát.");
            CLP.renderCurrent();
          }).catch(function (err) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Nộp bài tự luận";
            CLP.showToast(err.message || "Không thể lưu tệp bài làm.");
          });
        });
      }

      // Trắc nghiệm tương tác: lưu lựa chọn ngay, chuyển câu, kiểm tra từng câu, đếm giờ, nộp bài
      var quizForm = container.querySelector("#form-student-quiz");
      if (quizForm && CLP.state.studentActiveQuiz && CLP.state.studentActiveQuiz.mode === "take") {
        var qState = CLP.state.studentActiveQuiz;
        var activeAss = CLP.data.assignments.find(function (item) { return item.id === qState.assignmentId; });

        container.querySelectorAll("[data-jump-q]").forEach(function (pill) {
          pill.addEventListener("click", function () {
            qState.currentIndex = parseInt(pill.getAttribute("data-jump-q"), 10) || 0;
            qState.viewLayout = "step";
            CLP.renderCurrent();
          });
        });

        container.querySelectorAll("[data-quiz-layout]").forEach(function (tab) {
          tab.addEventListener("click", function () {
            qState.viewLayout = tab.getAttribute("data-quiz-layout");
            CLP.renderCurrent();
          });
        });

        var prevBtn = container.querySelector("#btn-prev-q");
        if (prevBtn) {
          prevBtn.addEventListener("click", function () {
            if (qState.currentIndex > 0) {
              qState.currentIndex--;
              CLP.renderCurrent();
            }
          });
        }
        var nextBtn = container.querySelector("#btn-next-q");
        if (nextBtn && activeAss) {
          nextBtn.addEventListener("click", function () {
            if (qState.currentIndex < activeAss.questions.length - 1) {
              qState.currentIndex++;
              CLP.renderCurrent();
            }
          });
        }

        container.querySelectorAll("[data-check-question]").forEach(function (chkBtn) {
          chkBtn.addEventListener("click", function () {
            var qIdx = parseInt(chkBtn.getAttribute("data-check-question"), 10);
            var chosen = qState.answers ? qState.answers[qIdx] : undefined;
            if (typeof chosen !== "number" || chosen < 0) {
              CLP.showToast("Em hãy chọn 1 đáp án (A/B/C/D) trước khi kiểm tra nhé.");
              return;
            }
            qState.checkedMap = qState.checkedMap || {};
            qState.checkedMap[qIdx] = true;
            CLP.renderCurrent();
          });
        });

        quizForm.addEventListener("change", function (e) {
          var target = e.target;
          if (!target || !target.name || target.name.indexOf("quiz-q-") !== 0) return;
          var qIdx = parseInt(target.name.slice(7), 10);
          if (isNaN(qIdx)) return;
          qState.answers = qState.answers || [];
          qState.answers[qIdx] = parseInt(target.value, 10);
          if (qState.confirmFull) delete qState.confirmFull["q_" + qIdx];
          CLP.renderCurrent();
        });

        var submitQuiz = function (forceSubmit) {
          if (!activeAss) return;
          var chosenAnswers = [];
          var correctCount = 0;

          for (var i = 0; i < activeAss.questions.length; i++) {
            var val = qState.answers ? qState.answers[i] : undefined;
            if (typeof val !== "number" || val < 0) {
              if (!forceSubmit) {
                qState.currentIndex = i;
                qState.viewLayout = "step";
                CLP.showToast("Em vui lòng chọn đáp án cho câu " + (i + 1) + " trước khi nộp bài.");
                CLP.renderCurrent();
                return;
              }
              chosenAnswers.push(-1);
            } else {
              chosenAnswers.push(val);
              if (val === activeAss.questions[i].correctIndex) correctCount++;
            }
          }

          clearQuizTimer();
          var score = activeAss.questions.length ? (correctCount / activeAss.questions.length) * 10 : 0;
          var scaffold = computeScaffoldingUsage(qState);
          var existing = CLP.getSubmission(student.id, activeAss.id);
          if (existing) {
            existing.date = CLP.getTodayDateStr();
            existing.score = score;
            existing.correctCount = correctCount;
            existing.totalCount = activeAss.questions.length;
            existing.answers = chosenAnswers;
            existing.scaffoldingInfo = scaffold;
          } else {
            CLP.data.studentSubmissions.push({
              id: CLP.nextId("SUB", CLP.data.studentSubmissions),
              studentId: student.id,
              assignmentId: activeAss.id,
              date: CLP.getTodayDateStr(),
              score: score,
              correctCount: correctCount,
              totalCount: activeAss.questions.length,
              answers: chosenAnswers,
              scaffoldingInfo: scaffold,
              essayAnswer: "",
              teacherComment: ""
            });
          }

          qState.mode = "review";
          qState.answers = chosenAnswers;
          qState.remainingSeconds = null;
          CLP.save();
          CLP.showToast((forceSubmit ? "Hết giờ! Hệ thống đã tự nộp bài. " : "Đã nộp bài! ") + "Em đạt " + score.toFixed(1) + "/10 điểm.");
          CLP.renderCurrent();
        };

        if (activeAss && activeAss.timeLimit > 0) {
          if (typeof qState.remainingSeconds !== "number") {
            qState.remainingSeconds = activeAss.timeLimit * 60;
          }
          var timerBadge = container.querySelector("#quiz-timer-badge");
          activeQuizTimer = setInterval(function () {
            if (!document.body.contains(quizForm)) {
              clearQuizTimer();
              return;
            }
            qState.remainingSeconds--;
            if (qState.remainingSeconds <= 0) {
              submitQuiz(true);
              return;
            }
            if (timerBadge) {
              timerBadge.textContent = "⏱ Còn lại: " + formatCountdown(qState.remainingSeconds);
            }
          }, 1000);
        }

        quizForm.addEventListener("submit", function (e) {
          e.preventDefault();
          submitQuiz(false);
        });
      }
    }
  };

  function formatCountdown(totalSec) {
    var sec = Math.max(0, totalSec || 0);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }
})();
