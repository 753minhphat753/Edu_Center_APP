/* ============================================================================
   MÀN HÌNH VAI TRÒ: HỌC SINH (tập trung luyện tập ngoài giờ)
   1. Bài học & Review: xem lại học liệu giáo viên đăng cho lớp, ghi chú tự ôn.
   2. Bài tập: làm bài trong cửa sổ tập trung, nộp đáp án / ảnh bài tự luận,
      xem điểm, nhận xét và lời giải của giáo viên.
   ============================================================================ */

window.CLP_VIEWS = window.CLP_VIEWS || {};

(function () {
  var L = window.CLP_LEARN;
  var UI = window.CLP_LEARN_UI;

  function esc(s) { return window.CLP.esc(s); }

  function noStudent() {
    return "<section class='card'><div class='empty-state'>Tài khoản học sinh này chưa được gắn với học sinh nào trong lớp. Liên hệ giáo viên để được thêm vào lớp.</div></section>";
  }

  /* ==========================================================================
     1. BÀI HỌC & REVIEW
     ========================================================================== */
  function renderLessons(CLP, student) {
    var f = CLP.state.slFilter || (CLP.state.slFilter = { lesson: "all", query: "", unseen: false });
    var progress = CLP.data.studentLessonProgress[student.id] || {};
    var all = L.materialsForClass(student.classId).sort(function (a, b) {
      return String(b.lessonDate || "").localeCompare(String(a.lessonDate || "")) || String(b.createdAtIso || "").localeCompare(String(a.createdAtIso || ""));
    });
    var lessons = [];
    all.forEach(function (m) { if (m.lesson && lessons.indexOf(m.lesson) === -1) lessons.push(m.lesson); });
    var q = L.stripAccents(f.query || "").toLowerCase().trim();
    var list = all.filter(function (m) {
      if (f.lesson !== "all" && m.lesson !== f.lesson) return false;
      if (f.unseen && progress[m.id]) return false;
      if (q && L.stripAccents((m.title || "") + " " + (m.lesson || "") + " " + (m.description || "")).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var seen = all.filter(function (m) { return progress[m.id]; }).length;

    var cards = list.map(function (m) {
      var d = m.lessonDate ? m.lessonDate.split("-") : null;
      var isSeen = Boolean(progress[m.id]);
      var note = ((CLP.data.studentLessonNotes[student.id] || {})[m.id] || "").trim();
      return "<div class='mat-card" + (isSeen ? "" : " is-new") + "'>" +
        "<div class='mat-date'>" + (d ? "<strong>" + d[2] + "</strong><span>Th " + Number(d[1]) + "</span>" : "<span>—</span>") + "</div>" +
        "<div class='mat-main'>" +
          "<div class='mat-title' data-sl-open='" + esc(m.id) + "'>" + esc(m.title) + "</div>" +
          "<div class='item-card-meta'>" +
            (isSeen ? "<span class='badge badge-success'>Đã xem lại</span>" : "<span class='badge badge-warning'>Chưa xem</span>") +
            (m.lesson ? "<span class='badge badge-gray'>" + esc(m.lesson) + "</span>" : "") +
            ((m.files || []).length ? "<span class='muted'>" + m.files.length + " tệp</span>" : "") +
            (note ? "<span class='muted'>Có ghi chú</span>" : "") +
          "</div>" +
          (m.description ? "<div class='mat-desc'>" + L.formatMathText(m.description) + "</div>" : "") +
        "</div>" +
        "<div class='mat-actions'><button type='button' class='btn btn-primary btn-sm' data-sl-open='" + esc(m.id) + "'>Xem lại</button></div>" +
      "</div>";
    }).join("");

    var lessonOpts = "<option value='all'>Tất cả chủ đề</option>" + lessons.map(function (ls) {
      return "<option value='" + esc(ls) + "'" + (f.lesson === ls ? " selected" : "") + ">" + esc(ls) + "</option>";
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div><h2 class='page-title'>Bài học & Review</h2>" +
        "<p class='page-desc'>Xem lại bài giảng thầy cô đã dạy ở lớp " + esc(CLP.getClassName(student.classId)) + ". Bấm <strong>Xem lại</strong> để mở tài liệu, ghi chú điều cần nhớ.</p></div>" +
      "</div>" +
      "<div class='stats-grid stats-grid-3'>" +
        "<div class='stat-card'><div class='stat-label'>Bài giảng của lớp</div><div class='stat-value'>" + all.length + "</div></div>" +
        "<div class='stat-card'><div class='stat-label'>Đã xem lại</div><div class='stat-value'>" + seen + "/" + all.length + "</div></div>" +
        "<div class='stat-card'><div class='stat-label'>Chưa xem</div><div class='stat-value'>" + (all.length - seen) + "</div></div>" +
      "</div>" +
      "<section class='card'>" +
        "<div class='toolbar' style='margin-bottom:14px;'>" +
          "<div class='form-group' style='flex:1;min-width:170px;'><label class='form-label' for='sl-q'>Tìm bài</label><input class='form-control' id='sl-q' value='" + esc(f.query || "") + "' placeholder='Tên bài, chủ đề...' /></div>" +
          "<div class='form-group'><label class='form-label' for='sl-lesson'>Chủ đề</label><select class='form-control' id='sl-lesson'>" + lessonOpts + "</select></div>" +
          "<label class='check-line'><input type='checkbox' id='sl-unseen'" + (f.unseen ? " checked" : "") + " /> Chỉ bài chưa xem</label>" +
        "</div>" +
        "<div class='mat-list'>" + (cards || "<div class='empty-state'>" + (all.length ? "Không có bài khớp bộ lọc." : "Thầy cô chưa đăng bài giảng nào cho lớp em.") + "</div>") + "</div>" +
      "</section>"
    );
  }

  function openLesson(CLP, student, mat) {
    CLP.data.studentLessonProgress[student.id] = CLP.data.studentLessonProgress[student.id] || {};
    var firstTime = !CLP.data.studentLessonProgress[student.id][mat.id];
    CLP.data.studentLessonProgress[student.id][mat.id] = true;
    CLP.data.studentLessonNotes[student.id] = CLP.data.studentLessonNotes[student.id] || {};
    CLP.save();
    var note = CLP.data.studentLessonNotes[student.id][mat.id] || "";
    var side =
      "<div class='viewer-note'>" +
        "<label class='form-label' for='sl-note'>Ghi chú tự ôn của em</label>" +
        "<textarea class='form-control' id='sl-note' rows='6' placeholder='Công thức, lỗi hay nhầm, câu muốn hỏi thầy cô...'>" + esc(note) + "</textarea>" +
        "<div class='muted' id='sl-note-status'>Ghi chú được tự động lưu.</div>" +
      "</div>";
    UI.openMaterialViewer(mat, {
      sideHtml: side,
      onBind: function (body) {
        var ta = body.querySelector("#sl-note");
        var t;
        ta.addEventListener("input", function () {
          clearTimeout(t);
          body.querySelector("#sl-note-status").textContent = "Đang lưu...";
          t = setTimeout(function () {
            CLP.data.studentLessonNotes[student.id][mat.id] = ta.value;
            CLP.save();
            var st = body.querySelector("#sl-note-status");
            if (st) st.textContent = "Đã lưu ghi chú.";
          }, 500);
        });
      },
      onClose: function () {
        CLP.renderCurrent();
      }
    });
    if (firstTime) CLP.showToast("Đã đánh dấu: em đã xem lại bài này.");
  }

  function bindLessons(container, CLP, student) {
    var f = CLP.state.slFilter;
    var qi = container.querySelector("#sl-q");
    if (qi) {
      var t;
      qi.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(function () {
          f.query = qi.value;
          CLP.renderCurrent();
          var again = document.getElementById("sl-q");
          if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
        }, 250);
      });
    }
    var ls = container.querySelector("#sl-lesson");
    if (ls) ls.addEventListener("change", function () { f.lesson = ls.value; CLP.renderCurrent(); });
    var un = container.querySelector("#sl-unseen");
    if (un) un.addEventListener("change", function () { f.unseen = un.checked; CLP.renderCurrent(); });
    container.querySelectorAll("[data-sl-open]").forEach(function (b) {
      b.addEventListener("click", function () {
        // Chỉ mở học liệu của lớp em đang học
        var m = L.materialsForClass(student.classId).find(function (x) { return x.id === b.getAttribute("data-sl-open"); });
        if (m) openLesson(CLP, student, m);
      });
    });
  }

  /* ==========================================================================
     2. BÀI TẬP
     ========================================================================== */
  function renderHomework(CLP, student) {
    var tab = CLP.state.shTab || "todo";
    var all = L.assignmentsForClass(student.classId).sort(function (a, b) {
      var da = a.dueDate || "9999";
      var db = b.dueDate || "9999";
      return da.localeCompare(db) || String(b.createdAtIso || "").localeCompare(String(a.createdAtIso || ""));
    });
    var groups = { todo: [], submitted: [], graded: [] };
    all.forEach(function (a) {
      var st = L.submissionStatus(L.getSubmission(student.id, a.id));
      groups[st.key].push(a);
    });
    if (tab === "graded") groups.graded.reverse();

    var list = groups[tab] || [];
    var cards = list.map(function (a) {
      var sub = L.getSubmission(student.id, a.id);
      var st = L.submissionStatus(sub);
      var due = L.dueInfo(a);
      var action = !sub
        ? "<button type='button' class='btn btn-primary' data-sh-do='" + esc(a.id) + "'>Làm bài</button>"
        : "<button type='button' class='btn btn-outline' data-sh-result='" + esc(a.id) + "'>Xem kết quả</button>" +
          (a.allowResubmit !== false ? "<button type='button' class='btn btn-outline btn-sm' data-sh-redo='" + esc(a.id) + "'>Làm lại</button>" : "");
      return "<div class='hw-card" + (!sub && due.overdue ? " is-overdue" : "") + "'>" +
        "<div class='hw-main'>" +
          "<div class='hw-title'>" + esc(a.title) + "</div>" +
          "<div class='item-card-meta'>" +
            "<span class='badge " + st.badge + "'>" + st.label + "</span>" +
            "<span class='badge " + (!sub && due.overdue ? "badge-danger" : (!sub && due.soon ? "badge-warning" : "badge-gray")) + "'>" + esc(due.label) + "</span>" +
            "<span class='muted'>" + esc(L.compositionLabel(a)) + "</span>" +
          "</div>" +
          (a.description ? "<div class='mat-desc'>" + L.formatMathText(a.description) + "</div>" : "") +
          (sub && sub.status === "graded" && sub.teacherComment ? "<div class='hw-comment'><strong>Thầy cô nhận xét:</strong> " + esc(sub.teacherComment) + "</div>" : "") +
        "</div>" +
        "<div class='hw-side'>" +
          (sub && typeof sub.score === "number" ? "<div class='hw-score'>" + sub.score + "<small>/10</small></div>" : "") +
          action +
        "</div>" +
      "</div>";
    }).join("");

    var empty = {
      todo: all.length ? "Tuyệt vời! Em đã làm hết bài được giao." : "Thầy cô chưa giao bài tập nào cho lớp em.",
      submitted: "Không có bài nào đang chờ chấm.",
      graded: "Chưa có bài nào được chấm."
    };

    return (
      "<div class='page-header'>" +
        "<div><h2 class='page-title'>Bài tập</h2>" +
        "<p class='page-desc'>Luyện tập thêm ở nhà. Mở đề thầy cô giao, làm ra giấy rồi chụp ảnh nộp.</p></div>" +
      "</div>" +
      "<div class='tab-bar'>" +
        "<button type='button' class='tab-btn" + (tab === "todo" ? " active" : "") + "' data-sh-tab='todo'>Cần làm" + (groups.todo.length ? " <span class='tab-count'>" + groups.todo.length + "</span>" : "") + "</button>" +
        "<button type='button' class='tab-btn" + (tab === "submitted" ? " active" : "") + "' data-sh-tab='submitted'>Chờ chấm (" + groups.submitted.length + ")</button>" +
        "<button type='button' class='tab-btn" + (tab === "graded" ? " active" : "") + "' data-sh-tab='graded'>Đã chấm (" + groups.graded.length + ")</button>" +
      "</div>" +
      "<section class='card'><div class='hw-list'>" + (cards || "<div class='empty-state'>" + empty[tab] + "</div>") + "</div></section>"
    );
  }

  function startAssignment(CLP, student, ass) {
    UI.openAssignmentRunner(ass, {
      studentId: student.id,
      onSubmitted: function (sub) {
        CLP.state.shTab = sub.status === "graded" ? "graded" : "submitted";
        CLP.renderCurrent();
        showResult(CLP, student, ass);
      }
    });
  }

  function showResult(CLP, student, ass) {
    var sub = L.getSubmission(student.id, ass.id);
    if (!sub) return;
    UI.openSubmissionResult(ass, sub, {
      onRedo: function () { startAssignment(CLP, student, ass); }
    });
  }

  function bindHomework(container, CLP, student) {
    container.querySelectorAll("[data-sh-tab]").forEach(function (b) {
      b.addEventListener("click", function () { CLP.state.shTab = b.getAttribute("data-sh-tab"); CLP.renderCurrent(); });
    });
    // Chỉ mở bài tập giao cho lớp em đang học
    function findAss(id) { return L.assignmentsForClass(student.classId).find(function (a) { return a.id === id; }); }
    container.querySelectorAll("[data-sh-do]").forEach(function (b) {
      b.addEventListener("click", function () { var ass = findAss(b.getAttribute("data-sh-do")); if (ass) startAssignment(CLP, student, ass); });
    });
    container.querySelectorAll("[data-sh-redo]").forEach(function (b) {
      b.addEventListener("click", function () {
        var ass = findAss(b.getAttribute("data-sh-redo"));
        if (!ass) return;
        var sub = L.getSubmission(student.id, ass.id);
        var msg = sub && sub.status === "graded" && !sub.autoGraded
          ? "Bài này thầy cô đã chấm. Làm lại sẽ thay bài cũ và cần thầy cô chấm lại. Tiếp tục?"
          : "Làm lại bài này? Bài mới sẽ thay bài đã nộp.";
        if (!window.confirm(msg)) return;
        startAssignment(CLP, student, ass);
      });
    });
    container.querySelectorAll("[data-sh-result]").forEach(function (b) {
      b.addEventListener("click", function () { var ass = findAss(b.getAttribute("data-sh-result")); if (ass) showResult(CLP, student, ass); });
    });
  }

  window.CLP_VIEWS.student = {
    render: function (screen, CLP) {
      var student = CLP.getActiveStudent();
      if (!student) return noStudent();
      if (screen === "homework") return renderHomework(CLP, student);
      return renderLessons(CLP, student);
    },
    bindEvents: function (container, CLP) {
      var student = CLP.getActiveStudent();
      if (!student) return;
      if (CLP.state.screen === "homework") bindHomework(container, CLP, student);
      else bindLessons(container, CLP, student);
    }
  };
})();
