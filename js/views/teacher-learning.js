/* ============================================================================
   GIÁO VIÊN: HỌC LIỆU • BÀI TẬP • KẾT QUẢ & NHẬN XÉT
   1. Học liệu: đăng tệp bài giảng (PDF, Word, Ảnh) theo lớp, mở xem trực tiếp
      để giảng, tải xuống để dùng lại.
   2. Bài tập: tải file đề gốc lên là giao được; phiếu chấm tự động là tuỳ chọn.
      Học sinh xem đề trong cửa sổ tập trung, nộp ảnh bài làm.
   3. Kết quả & Nhận xét: (a) chấm & nhận xét từng bài nộp,
      (b) nhận xét chung theo học sinh (để quản lý trình bày với phụ huynh).
   ============================================================================ */

(function () {
  var L = window.CLP_LEARN;
  var UI = window.CLP_LEARN_UI;

  function C() { return window.CLP; }
  function esc(s) { return C().esc(s); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function teacherCtx(CLP) {
    var teacher = CLP.getActiveTeacher();
    return { teacher: teacher, classes: CLP.getTeacherClasses(teacher) };
  }

  function studentsOfClass(CLP, classId) {
    return CLP.data.students.filter(function (s) { return s.classId === classId; });
  }

  // Tệp có đang được học liệu / bài tập khác dùng chung không (khi "Dùng lại")
  function isFileReferenced(fileId, except) {
    var d = C().data;
    var used = false;
    d.materials.forEach(function (m) {
      if (m === except) return;
      (m.files || []).forEach(function (f) { if (f.fileId === fileId) used = true; });
    });
    d.assignments.forEach(function (a) {
      if (a === except) return;
      L.paperFiles(a).forEach(function (f) { if (f.fileId === fileId) used = true; });
      if (a.solutionFile && a.solutionFile.fileId === fileId) used = true;
    });
    return used;
  }

  function deleteUnreferenced(metas, except) {
    L.deleteFiles((metas || []).filter(function (m) { return m && !isFileReferenced(m.fileId, except); }));
  }

  function classCheckboxes(classes, selected, name) {
    if (!classes.length) return "<div class='empty-state'>Chưa có lớp nào. Vào mục <strong>Lớp dạy & Học sinh</strong> để tạo lớp.</div>";
    return "<div class='check-grid'>" + classes.map(function (c) {
      var on = selected.indexOf(c.id) !== -1;
      return "<label class='check-pill" + (on ? " on" : "") + "'><input type='checkbox' name='" + name + "' value='" + esc(c.id) + "'" + (on ? " checked" : "") + " /> " + esc(c.name) + "</label>";
    }).join("") + "</div>";
  }

  function bindCheckPills(root) {
    root.querySelectorAll(".check-pill input").forEach(function (inp) {
      inp.addEventListener("change", function () {
        inp.closest(".check-pill").classList.toggle("on", inp.checked);
      });
    });
  }

  function checkedValues(root, name) {
    return Array.prototype.slice.call(root.querySelectorAll("input[name='" + name + "']:checked")).map(function (i) { return i.value; });
  }

  // Ô chọn tệp có kéo-thả; onFiles(FileList)
  function bindDrop(zone, input, onFiles) {
    if (!zone || !input) return;
    input.addEventListener("change", function () {
      if (input.files && input.files.length) onFiles(input.files);
      input.value = "";
    });
    zone.addEventListener("dragover", function (e) { e.preventDefault(); zone.classList.add("is-dragover"); });
    zone.addEventListener("dragleave", function () { zone.classList.remove("is-dragover"); });
    zone.addEventListener("drop", function (e) {
      e.preventDefault();
      zone.classList.remove("is-dragover");
      if (e.dataTransfer && e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
    });
  }

  function pendingListHtml(existing, pending, removable) {
    var rows = [];
    (existing || []).forEach(function (f, i) {
      rows.push("<div class='pending-file'><span class='" + L.fileIconClass(f) + "'>" + L.fileIcon(f) + "</span><span class='pending-name'>" + esc(f.fileName) + "</span><span class='muted'>" + esc(window.CLP_STORAGE.formatBytes(f.fileSize)) + "</span>" +
        (removable ? "<button type='button' class='btn-icon' data-rm-existing='" + i + "' title='Gỡ tệp'>✕</button>" : "") + "</div>");
    });
    (pending || []).forEach(function (f, i) {
      var meta = { fileName: f.name, fileType: f.type, fileSize: f.size };
      rows.push("<div class='pending-file is-new'><span class='" + L.fileIconClass(meta) + "'>" + L.fileIcon(meta) + "</span><span class='pending-name'>" + esc(f.name) + "</span><span class='badge badge-primary'>Mới</span><span class='muted'>" + esc(window.CLP_STORAGE.formatBytes(f.size)) + "</span>" +
        "<button type='button' class='btn-icon' data-rm-pending='" + i + "' title='Bỏ tệp'>✕</button></div>");
    });
    return rows.join("");
  }

  /* ==========================================================================
     1. HỌC LIỆU
     ========================================================================== */
  function renderMaterials(CLP) {
    var ctx = teacherCtx(CLP);
    var f = CLP.state.tlMatFilter || (CLP.state.tlMatFilter = { classId: "all", lesson: "all", query: "" });
    var today = L.todayIso();

    var mine = CLP.data.materials.filter(function (m) { return !m.teacherId || m.teacherId === ctx.teacher.id; });
    var lessons = [];
    mine.forEach(function (m) { if (m.lesson && lessons.indexOf(m.lesson) === -1) lessons.push(m.lesson); });
    lessons.sort();

    var q = L.stripAccents(f.query || "").toLowerCase().trim();
    var list = mine.filter(function (m) {
      if (f.classId !== "all" && L.materialClassIds(m).indexOf(f.classId) === -1) return false;
      if (f.lesson !== "all" && m.lesson !== f.lesson) return false;
      if (q) {
        var hay = L.stripAccents([m.title, m.lesson, m.description].concat((m.files || []).map(function (x) { return x.fileName; })).join(" ")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) {
      return String(b.lessonDate || "").localeCompare(String(a.lessonDate || "")) || String(b.createdAtIso || "").localeCompare(String(a.createdAtIso || ""));
    });

    var todays = list.filter(function (m) { return m.lessonDate === today; });
    var others = list.filter(function (m) { return m.lessonDate !== today; });

    function card(m) {
      var cids = L.materialClassIds(m);
      var studentIds = [];
      cids.forEach(function (cid) { studentsOfClass(CLP, cid).forEach(function (s) { studentIds.push(s.id); }); });
      var viewed = studentIds.filter(function (sid) {
        var p = CLP.data.studentLessonProgress[sid];
        return p && p[m.id];
      }).length;
      var d = m.lessonDate ? m.lessonDate.split("-") : null;
      return "<div class='mat-card'>" +
        "<div class='mat-date'>" + (d ? "<strong>" + d[2] + "</strong><span>Th " + Number(d[1]) + "</span>" : "<span>—</span>") + "</div>" +
        "<div class='mat-main'>" +
          "<div class='mat-title' data-open-mat='" + esc(m.id) + "'>" + esc(m.title) + "</div>" +
          "<div class='item-card-meta'>" +
            cids.map(function (cid) { return "<span class='badge badge-primary'>" + esc(CLP.getClassName(cid)) + "</span>"; }).join("") +
            (m.lesson ? "<span class='badge badge-gray'>" + esc(m.lesson) + "</span>" : "") +
            (studentIds.length ? "<span class='muted'>" + viewed + "/" + studentIds.length + " học sinh đã xem lại</span>" : "") +
          "</div>" +
          L.fileChipsHtml(m.files, "data-mat-chip='" + esc(m.id) + "' data-chip-idx") +
        "</div>" +
        "<div class='mat-actions'>" +
          "<button type='button' class='btn btn-primary btn-sm' data-open-mat='" + esc(m.id) + "'>Mở xem</button>" +
          "<button type='button' class='btn btn-outline btn-sm' data-edit-mat='" + esc(m.id) + "'>Sửa</button>" +
          "<button type='button' class='btn btn-outline btn-sm' data-reuse-mat='" + esc(m.id) + "' title='Tạo bản sao để dùng cho lớp / năm học khác'>Dùng lại</button>" +
          "<button type='button' class='btn btn-danger-outline btn-sm' data-del-mat='" + esc(m.id) + "'>Xóa</button>" +
        "</div>" +
      "</div>";
    }

    var classOpts = "<option value='all'>Tất cả lớp</option>" + ctx.classes.map(function (c) {
      return "<option value='" + esc(c.id) + "'" + (f.classId === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>";
    }).join("");
    var lessonOpts = "<option value='all'>Tất cả chủ đề</option>" + lessons.map(function (ls) {
      return "<option value='" + esc(ls) + "'" + (f.lesson === ls ? " selected" : "") + ">" + esc(ls) + "</option>";
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div><h2 class='page-title'>Học liệu</h2>" +
        "<p class='page-desc'>Đăng trước nội dung bài giảng theo lớp. Khi lên lớp bấm <strong>Mở xem</strong> để trình chiếu, học sinh xem lại sau giờ học.</p></div>" +
        "<button type='button' class='btn btn-primary' id='btn-new-mat'>+ Đăng học liệu</button>" +
      "</div>" +
      (todays.length ? "<section class='card card-highlight'><div class='card-header'><h3 class='card-title'>Bài giảng hôm nay (" + esc(CLP.getTodayInfo().display) + ")</h3></div><div class='mat-list'>" + todays.map(card).join("") + "</div></section>" : "") +
      "<section class='card'>" +
        "<div class='toolbar' style='margin-bottom:14px;'>" +
          "<div class='form-group' style='flex:1; min-width:180px;'><label class='form-label' for='tl-mat-q'>Tìm kiếm</label>" +
            "<input class='form-control' id='tl-mat-q' value='" + esc(f.query || "") + "' placeholder='Tên bài, chủ đề, tên tệp...' /></div>" +
          "<div class='form-group'><label class='form-label' for='tl-mat-class'>Lớp</label><select class='form-control' id='tl-mat-class'>" + classOpts + "</select></div>" +
          "<div class='form-group'><label class='form-label' for='tl-mat-lesson'>Chủ đề</label><select class='form-control' id='tl-mat-lesson'>" + lessonOpts + "</select></div>" +
        "</div>" +
        "<div class='mat-list'>" +
          (others.length ? others.map(card).join("") :
            (todays.length ? "<div class='muted'>Các bài giảng của những ngày khác sẽ hiện ở đây.</div>" : "<div class='empty-state'>" + (mine.length ? "Không có học liệu khớp bộ lọc." : "Chưa có học liệu nào. Bấm <strong>+ Đăng học liệu</strong> để đăng bài giảng đầu tiên.") + "</div>")) +
        "</div>" +
      "</section>"
    );
  }

  function openMaterialForm(CLP, existing, isReuse) {
    var ctx = teacherCtx(CLP);
    var src = existing || {};
    var keptFiles = (src.files || []).slice();
    var pending = [];
    var lessons = [];
    CLP.data.materials.forEach(function (m) { if (m.lesson && lessons.indexOf(m.lesson) === -1) lessons.push(m.lesson); });
    var selected = existing ? L.materialClassIds(existing).slice() : (ctx.classes.length === 1 ? [ctx.classes[0].id] : []);
    if (isReuse) selected = [];
    var titleTxt = isReuse ? "Dùng lại học liệu" : (existing ? "Sửa học liệu" : "Đăng học liệu mới");

    CLP.openModal(titleTxt,
      "<form id='mat-form' class='form-stack'>" +
        (isReuse ? "<div class='alert-inline alert-info'>Tạo bản sao (dùng chung tệp) để giao cho lớp khác hoặc năm học sau. Chọn lớp và ngày dạy mới.</div>" : "") +
        "<div class='form-group'><label class='form-label' for='mf-title'>Tên bài giảng *</label>" +
          "<input class='form-control' id='mf-title' required value='" + esc(src.title || "") + "' placeholder='VD: Bài 5 – Phép nhân và phép chia số tự nhiên' /></div>" +
        "<div class='grid-2'>" +
          "<div class='form-group'><label class='form-label' for='mf-date'>Ngày dạy</label>" +
            "<input class='form-control' type='date' id='mf-date' value='" + esc(isReuse ? L.todayIso() : (src.lessonDate || L.todayIso())) + "' /></div>" +
          "<div class='form-group'><label class='form-label' for='mf-lesson'>Chủ đề / Chương</label>" +
            "<input class='form-control' id='mf-lesson' list='mf-lesson-list' value='" + esc(src.lesson || "") + "' placeholder='VD: Chương 1 – Số tự nhiên' />" +
            "<datalist id='mf-lesson-list'>" + lessons.map(function (l) { return "<option value='" + esc(l) + "'></option>"; }).join("") + "</datalist></div>" +
        "</div>" +
        "<div class='form-group'><label class='form-label'>Đăng cho lớp *</label>" + classCheckboxes(ctx.classes, selected, "mf-class") + "</div>" +
        "<div class='form-group'><label class='form-label' for='mf-desc'>Ghi chú cho học sinh (không bắt buộc)</label>" +
          "<textarea class='form-control' id='mf-desc' rows='3' placeholder='Trọng tâm cần nhớ, phần cần xem lại...'>" + esc(src.description || "") + "</textarea></div>" +
        "<div class='form-group'><label class='form-label'>Tệp bài giảng (PDF, Word, Ảnh — chọn được nhiều tệp)</label>" +
          "<label class='file-drop-zone' id='mf-drop'><input type='file' id='mf-files' multiple accept='" + L.MATERIAL_ACCEPT + "' />" +
            "<strong>Bấm để chọn tệp</strong> hoặc kéo thả vào đây<div class='muted'>Mẹo: lưu bài giảng Word thành PDF để hiển thị đẹp và đúng công thức nhất.</div></label>" +
          "<div class='pending-files' id='mf-file-list'></div></div>" +
        "<div class='form-actions'>" +
          "<button type='button' class='btn btn-outline' id='mf-cancel'>Hủy</button>" +
          "<button type='submit' class='btn btn-primary' id='mf-save'>" + (existing && !isReuse ? "Lưu thay đổi" : "Đăng học liệu") + "</button>" +
        "</div>" +
      "</form>"
    );

    var form = document.getElementById("mat-form");
    bindCheckPills(form);
    var listEl = document.getElementById("mf-file-list");
    function renderList() {
      listEl.innerHTML = pendingListHtml(keptFiles, pending, true);
      listEl.querySelectorAll("[data-rm-existing]").forEach(function (b) {
        b.addEventListener("click", function () { keptFiles.splice(Number(b.getAttribute("data-rm-existing")), 1); renderList(); });
      });
      listEl.querySelectorAll("[data-rm-pending]").forEach(function (b) {
        b.addEventListener("click", function () { pending.splice(Number(b.getAttribute("data-rm-pending")), 1); renderList(); });
      });
    }
    renderList();
    bindDrop(document.getElementById("mf-drop"), document.getElementById("mf-files"), function (files) {
      L.filterPickedFiles(files, L.isAllowedMaterialFile, function (m) { CLP.showToast(m); }).forEach(function (fl) { pending.push(fl); });
      renderList();
    });
    document.getElementById("mf-cancel").addEventListener("click", function () { CLP.closeModal(); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var title = document.getElementById("mf-title").value.trim();
      var classIds = checkedValues(form, "mf-class");
      if (!title) return;
      if (!classIds.length) { CLP.showToast("Hãy chọn ít nhất một lớp."); return; }
      if (!keptFiles.length && !pending.length && !document.getElementById("mf-desc").value.trim()) {
        CLP.showToast("Hãy đính kèm ít nhất một tệp bài giảng.");
        return;
      }
      var btn = document.getElementById("mf-save");
      btn.disabled = true;
      btn.textContent = "Đang lưu tệp...";
      L.saveFiles(pending).then(function (metas) {
        var stamp = L.nowStamp();
        var target;
        if (existing && !isReuse) {
          target = existing;
          var removed = (existing.files || []).filter(function (f0) {
            return !keptFiles.some(function (k) { return k.fileId === f0.fileId; });
          });
          target.files = keptFiles.concat(metas);
          deleteUnreferenced(removed, target);
        } else {
          target = {
            id: CLP.nextId("HL", CLP.data.materials),
            teacherId: ctx.teacher.id,
            subject: ctx.teacher.subject,
            createdAt: stamp.date,
            createdAtIso: stamp.iso,
            files: keptFiles.concat(metas)
          };
          CLP.data.materials.push(target);
        }
        target.title = title;
        target.lessonDate = document.getElementById("mf-date").value || "";
        target.lesson = document.getElementById("mf-lesson").value.trim();
        target.description = document.getElementById("mf-desc").value.trim();
        target.classIds = classIds;
        target.classId = classIds[0];
        target.fileName = target.files[0] ? target.files[0].fileName : "";
        target.updatedAtIso = stamp.iso;
        CLP.save();
        CLP.closeModal();
        CLP.renderCurrent();
        CLP.showToast(existing && !isReuse ? "Đã lưu học liệu." : "Đã đăng học liệu cho " + classIds.length + " lớp.");
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = "Thử lại";
        CLP.showToast((err && err.message) || "Không lưu được tệp.");
      });
    });
  }

  function bindMaterials(container, CLP) {
    var f = CLP.state.tlMatFilter;
    var qInp = container.querySelector("#tl-mat-q");
    if (qInp) {
      var t;
      qInp.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(function () {
          f.query = qInp.value;
          CLP.renderCurrent();
          var again = document.getElementById("tl-mat-q");
          if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
        }, 250);
      });
    }
    var cSel = container.querySelector("#tl-mat-class");
    if (cSel) cSel.addEventListener("change", function () { f.classId = cSel.value; CLP.renderCurrent(); });
    var lSel = container.querySelector("#tl-mat-lesson");
    if (lSel) lSel.addEventListener("change", function () { f.lesson = lSel.value; CLP.renderCurrent(); });

    var newBtn = container.querySelector("#btn-new-mat");
    if (newBtn) newBtn.addEventListener("click", function () { openMaterialForm(CLP, null); });

    function findMat(id) { return CLP.data.materials.find(function (m) { return m.id === id; }); }

    container.querySelectorAll("[data-open-mat]").forEach(function (b) {
      b.addEventListener("click", function () { UI.openMaterialViewer(findMat(b.getAttribute("data-open-mat"))); });
    });
    container.querySelectorAll("[data-mat-chip]").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = findMat(b.getAttribute("data-mat-chip"));
        var body = UI.openMaterialViewer(m);
        var target = body.querySelector("[data-viewer-file='" + b.getAttribute("data-chip-idx") + "']");
        if (target) target.click();
      });
    });
    container.querySelectorAll("[data-edit-mat]").forEach(function (b) {
      b.addEventListener("click", function () { openMaterialForm(CLP, findMat(b.getAttribute("data-edit-mat"))); });
    });
    container.querySelectorAll("[data-reuse-mat]").forEach(function (b) {
      b.addEventListener("click", function () { openMaterialForm(CLP, findMat(b.getAttribute("data-reuse-mat")), true); });
    });
    container.querySelectorAll("[data-del-mat]").forEach(function (b) {
      b.addEventListener("click", function () {
        var m = findMat(b.getAttribute("data-del-mat"));
        if (!m || !window.confirm("Xóa học liệu \"" + m.title + "\" và các tệp đính kèm?")) return;
        CLP.data.materials = CLP.data.materials.filter(function (x) { return x !== m; });
        deleteUnreferenced(m.files, m);
        CLP.save();
        CLP.renderCurrent();
        CLP.showToast("Đã xóa học liệu.");
      });
    });
  }

  /* ==========================================================================
     2. BÀI TẬP
     ========================================================================== */
  function assignmentProgress(CLP, a) {
    var total = 0;
    var submitted = 0;
    var pending = 0;
    (a.assignedClassIds || []).forEach(function (cid) {
      studentsOfClass(CLP, cid).forEach(function (s) {
        total++;
        var sub = L.getSubmission(s.id, a.id);
        if (sub) {
          submitted++;
          if (sub.status !== "graded") pending++;
        }
      });
    });
    return { total: total, submitted: submitted, pending: pending };
  }

  function renderAssignments(CLP) {
    var ctx = teacherCtx(CLP);
    var f = CLP.state.tlAssFilter || (CLP.state.tlAssFilter = { classId: "all", query: "" });
    var q = L.stripAccents(f.query || "").toLowerCase().trim();
    var list = CLP.data.assignments.filter(function (a) {
      if (a.teacherId && a.teacherId !== ctx.teacher.id) return false;
      if (f.classId === "__none__" && (a.assignedClassIds || []).length) return false;
      if (f.classId !== "all" && f.classId !== "__none__" && (a.assignedClassIds || []).indexOf(f.classId) === -1) return false;
      if (q && L.stripAccents((a.title || "") + " " + (a.description || "")).toLowerCase().indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) { return String(b.createdAtIso || "").localeCompare(String(a.createdAtIso || "")); });

    var cards = list.map(function (a) {
      var pr = assignmentProgress(CLP, a);
      var due = L.dueInfo(a);
      var classes = (a.assignedClassIds || []).map(function (cid) { return "<span class='badge badge-primary'>" + esc(CLP.getClassName(cid)) + "</span>"; }).join("") ||
        "<span class='badge badge-warning'>Chưa giao lớp</span>";
      return "<div class='item-card'>" +
        "<div class='item-card-main'>" +
          "<div class='item-card-title'>" + esc(a.title) + "</div>" +
          "<div class='item-card-meta'>" + classes +
            "<span class='badge badge-gray'>" + esc(L.compositionLabel(a)) + "</span>" +
            "<span class='badge " + (due.overdue ? "badge-danger" : "badge-gray") + "'>" + esc(due.label) + "</span>" +
          "</div>" +
          L.fileChipsHtml(L.paperFiles(a), "data-ass-chip='" + esc(a.id) + "' data-chip-idx") +
          "<div class='progress-line'>" +
            "<div class='progress-track'><div class='progress-fill' style='width:" + (pr.total ? Math.round(pr.submitted / pr.total * 100) : 0) + "%'></div></div>" +
            "<span>Đã nộp <strong>" + pr.submitted + "/" + pr.total + "</strong>" + (pr.pending ? " • <span class='text-warning'>" + pr.pending + " bài chờ chấm</span>" : "") + "</span>" +
          "</div>" +
        "</div>" +
        "<div class='item-card-actions'>" +
          (L.paperFiles(a).length ? "<button type='button' class='btn btn-primary btn-sm' data-ass-open='" + esc(a.id) + "'>Mở đề</button>" : "") +
          "<button type='button' class='btn btn-outline btn-sm' data-ass-subs='" + esc(a.id) + "'>Bài nộp</button>" +
          "<button type='button' class='btn btn-outline btn-sm' data-ass-preview='" + esc(a.id) + "'>Xem như học sinh</button>" +
          "<button type='button' class='btn btn-outline btn-sm' data-ass-edit='" + esc(a.id) + "'>Sửa</button>" +
          "<button type='button' class='btn btn-outline btn-sm' data-ass-clone='" + esc(a.id) + "'>Nhân bản</button>" +
          "<button type='button' class='btn btn-danger-outline btn-sm' data-ass-del='" + esc(a.id) + "'>Xóa</button>" +
        "</div>" +
      "</div>";
    }).join("");

    var classOpts = "<option value='all'>Tất cả</option>" + ctx.classes.map(function (c) {
      return "<option value='" + esc(c.id) + "'" + (f.classId === c.id ? " selected" : "") + ">" + esc(c.name) + "</option>";
    }).join("") + "<option value='__none__'" + (f.classId === "__none__" ? " selected" : "") + ">Chưa giao lớp</option>";

    return (
      "<div class='page-header'>" +
        "<div><h2 class='page-title'>Bài tập</h2>" +
        "<p class='page-desc'>Tải <strong>file đề gốc</strong> lên và giao cho lớp. Bấm <strong>Mở đề</strong> để trình chiếu; học sinh làm ra giấy rồi chụp ảnh nộp.</p></div>" +
        "<button type='button' class='btn btn-primary' id='btn-new-ass'>+ Tạo bài tập</button>" +
      "</div>" +
      "<section class='card'>" +
        "<div class='toolbar' style='margin-bottom:14px;'>" +
          "<div class='form-group' style='flex:1; min-width:180px;'><label class='form-label' for='tl-ass-q'>Tìm bài tập</label>" +
            "<input class='form-control' id='tl-ass-q' value='" + esc(f.query || "") + "' placeholder='Tên bài tập...' /></div>" +
          "<div class='form-group'><label class='form-label' for='tl-ass-class'>Lớp</label><select class='form-control' id='tl-ass-class'>" + classOpts + "</select></div>" +
        "</div>" +
        "<div class='item-list'>" + (cards || "<div class='empty-state'>Chưa có bài tập nào. Bấm <strong>+ Tạo bài tập</strong> để bắt đầu.</div>") + "</div>" +
      "</section>"
    );
  }

  /* ---------------- Trình soạn bài tập (cửa sổ tập trung) ---------------- */
  function newQuestion(kind) {
    return { kind: kind || "mcq", text: "", options: kind === "mcq" ? [] : [], optionCount: 4, answer: "", points: 1, solution: "" };
  }

  function openAssignmentEditor(CLP, existing, isClone) {
    var ctx = teacherCtx(CLP);
    var draft = existing ? clone(existing) : {
      title: "",
      description: "",
      assignedClassIds: ctx.classes.length === 1 ? [ctx.classes[0].id] : [],
      dueDate: "",
      sourceMode: "file",
      files: [],
      questions: [],
      showAnswers: "after-graded",
      allowResubmit: true,
      solutionText: "",
      solutionFile: null
    };
    draft.files = L.paperFiles(draft).slice();
    draft.file = null;
    draft.questions = draft.questions || [];
    if (isClone) {
      draft.title = draft.title + " (bản sao)";
      draft.assignedClassIds = [];
    }
    var pendingPapers = [];
    var pendingSolution = null;
    var dirty = false;

    // Phiếu trả lời: Phần I trắc nghiệm A–D, Phần II Đúng/Sai, Phần III trả lời ngắn (mỗi phần đánh số riêng)
    // + 1 mục "phần tự luận" (viết tay, chụp ảnh nộp)
    var oldMcqs = draft.questions.filter(function (q) { return q.kind === "mcq"; });
    var oldTfs = draft.questions.filter(function (q) { return q.kind === "tf"; });
    var oldShorts = draft.questions.filter(function (q) { return q.kind === "short" && q.num; });
    var oldWritten = draft.questions.filter(function (q) { return q.written; })[0] || null;
    var legacyOthers = draft.questions.filter(function (q) {
      return q.kind !== "mcq" && q.kind !== "tf" && !q.written && !(q.kind === "short" && q.num);
    });
    var sheet = {
      mcq: {
        count: oldMcqs.length,
        start: Number(draft.mcqStart) || Number(oldMcqs[0] && oldMcqs[0].num) || 1,
        points: oldMcqs.length ? (Number(oldMcqs[0].points) || 0) : 0.25,
        answers: oldMcqs.map(function (q) { return q.answer || ""; })
      },
      tf: {
        count: oldTfs.length,
        start: Number(oldTfs[0] && oldTfs[0].num) || 1,
        points: oldTfs.length ? (Number(oldTfs[0].points) || 0) : 1,
        defN: oldTfs.length ? L.tfCount(oldTfs[0]) : 4,
        scoring: oldTfs.length && oldTfs[0].tfScoring === "even" ? "even" : "bgd",
        items: oldTfs.map(function (q) { var n = L.tfCount(q); return { n: n, answer: L.tfNormalize(q.answer, n) }; })
      },
      short: {
        count: oldShorts.length,
        start: Number(oldShorts[0] && oldShorts[0].num) || 1,
        points: oldShorts.length ? (Number(oldShorts[0].points) || 0) : 0.5,
        answers: oldShorts.map(function (q) { return q.answer || ""; })
      },
      hasWritten: Boolean(oldWritten),
      writtenPoints: oldWritten ? (Number(oldWritten.points) || 0) : 7,
      writtenTouched: Boolean(oldWritten)
    };
    function partHead(tag, title, note) {
      return "<div class='sheet-part-head'><span class='sheet-part-tag'>" + tag + "</span><strong>" + title + "</strong>" +
        (note ? "<span class='muted'>" + note + "</span>" : "") + "</div>";
    }
    function countBar(part, p) {
      return "<div class='quick-bar'>" +
        "<input type='number' min='0' max='100' class='form-control num-sm' id='ae-" + part + "-count' value='" + p.count + "' /> câu, bắt đầu từ câu" +
        "<input type='number' min='1' max='200' class='form-control num-sm' id='ae-" + part + "-start' value='" + p.start + "' />" +
        "<span>mỗi câu</span><input type='number' min='0' step='0.05' class='form-control num-sm' id='ae-" + part + "-points' value='" + p.points + "' /> điểm" +
      "</div>";
    }
    var tfNOpts = function (sel) {
      return [4, 1, 2, 3, 5, 6].map(function (n) {
        return "<option value='" + n + "'" + (n === sel ? " selected" : "") + ">" + (n === 1 ? "1 mệnh đề" : n + " ý (" + L.TF_LETTERS.slice(0, n).join(", ") + ")") + "</option>";
      }).join("");
    };

    var html =
      "<div class='editor'>" +
        "<section class='editor-section'>" +
          "<div class='editor-step'>1</div><div class='editor-content'>" +
          "<h3 class='editor-title'>Thông tin chung</h3>" +
          "<div class='form-group'><label class='form-label' for='ae-title'>Tên bài tập *</label>" +
            "<input class='form-control' id='ae-title' value='" + esc(draft.title) + "' placeholder='VD: Luyện tập Lũy thừa – Phiếu số 1' /></div>" +
          "<div class='grid-2'>" +
            "<div class='form-group'><label class='form-label' for='ae-due'>Hạn nộp (không bắt buộc)</label><input class='form-control' type='date' id='ae-due' value='" + esc(draft.dueDate || "") + "' /></div>" +
            "<div class='form-group'><label class='form-label'>Giao cho lớp</label>" + classCheckboxes(ctx.classes, draft.assignedClassIds || [], "ae-class") + "</div>" +
          "</div>" +
          "<div class='form-group'><label class='form-label' for='ae-desc'>Hướng dẫn cho học sinh</label>" +
            "<textarea class='form-control' id='ae-desc' rows='2' placeholder='VD: Làm bài 1–5 ra giấy, chụp rõ từng trang rồi nộp.'>" + esc(draft.description || "") + "</textarea></div>" +
        "</div></section>" +

        "<section class='editor-section'>" +
          "<div class='editor-step'>2</div><div class='editor-content'>" +
          "<h3 class='editor-title'>File đề & file đáp án</h3>" +
          "<div class='form-group'><label class='form-label'>File đề (học sinh xem)</label>" +
            "<label class='file-drop-zone' id='ae-paper-drop'><input type='file' id='ae-paper' multiple accept='" + L.MATERIAL_ACCEPT + "' />" +
              "<strong>Bấm để chọn file đề</strong> hoặc kéo thả vào đây<div class='muted'>PDF, Word hoặc Ảnh — chọn được nhiều tệp.</div></label>" +
            "<div class='pending-files' id='ae-paper-list'></div></div>" +
          "<div class='form-group'><label class='form-label'>File đáp án / lời giải (không bắt buộc)</label>" +
            "<label class='file-drop-zone' id='ae-solf-drop'><input type='file' id='ae-solf' accept='" + L.MATERIAL_ACCEPT + "' /><strong>Chọn file đáp án</strong> (PDF/Ảnh/Word)" +
              "<div class='muted'>Trợ lý AI đọc file này để gợi ý cho đúng. Học sinh chỉ xem được theo cài đặt ở bước 4.</div></label>" +
            "<div class='pending-files' id='ae-solf-list'></div></div>" +
          "<div class='alert-inline alert-info hidden' id='ae-word-tip'>Đề có công thức hoặc hình vẽ? Trong Word chọn <strong>File → Save As → PDF</strong> rồi tải bản PDF lên để Trợ lý AI đọc chính xác hơn.</div>" +
        "</div></section>" +

        "<section class='editor-section'>" +
          "<div class='editor-step'>3</div><div class='editor-content'>" +
          "<h3 class='editor-title'>Phiếu trả lời <span class='muted' id='ae-total'></span></h3>" +
          "<p class='muted'>Nhập số câu của từng phần có trong đề (phần nào không có để 0). Trắc nghiệm, Đúng/Sai và Trả lời ngắn được <strong>chấm tự động</strong>; phần tự luận học sinh viết tay, chụp ảnh nộp, giáo viên chấm.</p>" +

          "<div class='sheet-part' id='ae-part-mcq'>" +
            partHead("I", "Trắc nghiệm nhiều lựa chọn", "Chọn 1 trong 4 phương án A, B, C, D") +
            countBar("mcq", sheet.mcq) +
            "<div class='quick-bar' id='ae-key-bar'>" +
              "<span>Dán nhanh đáp án:</span>" +
              "<input class='form-control' id='ae-key-str' placeholder='VD: BBBCCCBBACBA hoặc 1B 2B 3B' style='flex:1; min-width:180px;' />" +
              "<button type='button' class='btn btn-outline btn-sm' id='ae-apply-key'>Áp dụng</button>" +
              "<button type='button' class='btn btn-outline btn-sm' id='ae-key-from-file' title='Chỉ đọc được file đáp án Word (.docx)'>Điền từ file đáp án Word</button>" +
            "</div>" +
            "<div id='ae-mcq-grid' class='mcq-key-grid'></div>" +
          "</div>" +

          "<div class='sheet-part' id='ae-part-tf'>" +
            partHead("II", "Đúng / Sai", "Mỗi câu là 1 mệnh đề, hoặc gồm nhiều ý a, b, c, d — học sinh chọn Đúng hay Sai cho từng ý") +
            countBar("tf", sheet.tf) +
            "<div class='tf-settings' id='ae-tf-settings'>" +
              "<div class='quick-bar'>" +
                "<label for='ae-tf-n'>Dạng câu:</label><select class='form-control select-sm' id='ae-tf-n'>" + tfNOpts(sheet.tf.defN) + "</select>" +
                "<span class='muted'>áp dụng cho tất cả câu, có thể đổi riêng từng câu bên dưới</span>" +
              "</div>" +
              "<div class='quick-bar' id='ae-tf-scoring-bar'>" +
                "<label for='ae-tf-scoring'>Chấm câu nhiều ý:</label><select class='form-control select-sm' id='ae-tf-scoring'>" +
                  "<option value='bgd'" + (sheet.tf.scoring === "bgd" ? " selected" : "") + ">Thang Bộ GD: đúng 1 ý 10% · 2 ý 25% · 3 ý 50% · 4 ý 100% số điểm</option>" +
                  "<option value='even'" + (sheet.tf.scoring === "even" ? " selected" : "") + ">Chia đều: mỗi ý đúng được 1 phần bằng nhau</option>" +
                "</select>" +
              "</div>" +
              "<div class='quick-bar'>" +
                "<span>Dán nhanh đáp án:</span>" +
                "<input class='form-control' id='ae-tf-str' placeholder='VD: ĐSSĐ ĐĐSS SĐĐS (mỗi câu một nhóm, Đ = đúng, S = sai)' style='flex:1; min-width:180px;' />" +
                "<button type='button' class='btn btn-outline btn-sm' id='ae-tf-apply'>Áp dụng</button>" +
              "</div>" +
              "<div id='ae-tf-grid' class='tf-key-grid'></div>" +
            "</div>" +
          "</div>" +

          "<div class='sheet-part' id='ae-part-short'>" +
            partHead("III", "Trả lời ngắn", "Học sinh chỉ điền đáp án cuối cùng") +
            countBar("short", sheet.short) +
            "<div id='ae-short-settings'>" +
              "<div class='quick-bar'>" +
                "<span>Dán nhanh đáp án:</span>" +
                "<input class='form-control' id='ae-short-str' placeholder='VD: 13; -2,5; 0,75 (ngăn cách bằng dấu ;)' style='flex:1; min-width:180px;' />" +
                "<button type='button' class='btn btn-outline btn-sm' id='ae-short-apply'>Áp dụng</button>" +
              "</div>" +
              "<div id='ae-short-grid' class='short-key-grid'></div>" +
              "<p class='muted sheet-hint'>Số được so theo giá trị: <strong>0,5</strong> = 0.5 = 1/2. Câu có nhiều đáp án đúng thì ngăn bằng dấu <strong>|</strong>, VD: <code>2|-2</code>.</p>" +
            "</div>" +
          "</div>" +

          "<div class='sheet-part sheet-part-written'>" +
            "<label class='check-line'><input type='checkbox' id='ae-written'" + (sheet.hasWritten ? " checked" : "") + " /> Có phần tự luận (học sinh viết tay, chụp ảnh nộp, giáo viên chấm)</label>" +
            "<span id='ae-written-pts-wrap'>— tổng <input type='number' min='0' step='0.25' class='form-control num-sm' id='ae-written-pts' value='" + sheet.writtenPoints + "' /> điểm</span>" +
          "</div>" +
          (legacyOthers.length ? "<div class='alert-inline alert-warning'>Bài này còn " + legacyOthers.length + " câu soạn theo cách cũ (trả lời ngắn / tự luận có nội dung). Các câu đó được giữ nguyên khi lưu.</div>" : "") +
        "</div></section>" +

        "<section class='editor-section'>" +
          "<div class='editor-step'>4</div><div class='editor-content'>" +
          "<h3 class='editor-title'>Trợ lý AI & cài đặt</h3>" +
          "<div class='form-group'><label class='check-line'><input type='checkbox' id='ae-ai'" + (draft.aiHint !== false ? " checked" : "") + " /> Cho học sinh dùng <strong>Trợ lý AI gợi ý</strong> (AI đọc file đề và file đáp án, chỉ gợi ý, không đưa đáp án)</label></div>" +
          "<div class='form-group'><label class='form-label' for='ae-sol'>Lời giải chung / hướng dẫn chấm (không bắt buộc)</label>" +
            "<textarea class='form-control' id='ae-sol' rows='3'>" + esc(draft.solutionText || "") + "</textarea></div>" +
          "<div class='grid-2'>" +
            "<div class='form-group'><label class='form-label' for='ae-show'>Cho học sinh xem đáp án & lời giải</label>" +
              "<select class='form-control' id='ae-show'>" +
                "<option value='after-submit'" + (draft.showAnswers === "after-submit" ? " selected" : "") + ">Ngay sau khi nộp bài (phù hợp luyện tập)</option>" +
                "<option value='after-graded'" + (draft.showAnswers === "after-graded" ? " selected" : "") + ">Sau khi giáo viên chấm xong</option>" +
                "<option value='never'" + (draft.showAnswers === "never" ? " selected" : "") + ">Không công bố</option>" +
              "</select></div>" +
            "<div class='form-group'><label class='form-label'>Làm lại</label>" +
              "<label class='check-line'><input type='checkbox' id='ae-redo'" + (draft.allowResubmit !== false ? " checked" : "") + " /> Cho phép học sinh làm lại (bài mới thay bài cũ)</label></div>" +
          "</div>" +
        "</div></section>" +

        "<div class='editor-footer'>" +
          "<span class='muted' id='ae-summary'></span>" +
          "<button type='button' class='btn btn-outline' id='ae-cancel'>Hủy</button>" +
          "<button type='button' class='btn btn-primary' id='ae-save'>" + (existing && !isClone ? "Lưu thay đổi" : "Lưu & giao bài") + "</button>" +
        "</div>" +
      "</div>";

    var body = CLP.openFocus(existing && !isClone ? "Sửa bài tập" : "Tạo bài tập mới", html, {
      confirmClose: function () { return dirty ? "Bài tập chưa được lưu. Bạn vẫn muốn đóng?" : ""; }
    });
    bindCheckPills(body);
    body.addEventListener("input", function () { dirty = true; });

    var $ = function (sel) { return body.querySelector(sel); };

    // ----- file đề -----
    function renderPaper() {
      if ($("#ae-solf-list")) updateWordTip();
      var el = $("#ae-paper-list");
      el.innerHTML = pendingListHtml(draft.files, pendingPapers, true);
      el.querySelectorAll("[data-rm-existing]").forEach(function (b) {
        b.addEventListener("click", function () { draft.files.splice(Number(b.getAttribute("data-rm-existing")), 1); dirty = true; renderPaper(); });
      });
      el.querySelectorAll("[data-rm-pending]").forEach(function (b) {
        b.addEventListener("click", function () { pendingPapers.splice(Number(b.getAttribute("data-rm-pending")), 1); renderPaper(); });
      });
    }
    bindDrop($("#ae-paper-drop"), $("#ae-paper"), function (files) {
      L.filterPickedFiles(files, L.isAllowedMaterialFile, function (m) { CLP.showToast(m); }).forEach(function (f) {
        pendingPapers.push(f);
        dirty = true;
      });
      // Chưa đặt tên thì lấy tên file đề cho nhanh
      var title = $("#ae-title");
      if (!title.value.trim() && pendingPapers[0]) title.value = pendingPapers[0].name.replace(/\.[^.]+$/, "");
      renderPaper();
    });
    renderPaper();

    function updateWordTip() {
      var all = draft.files.concat(pendingPapers, draft.solutionFile ? [draft.solutionFile] : [], pendingSolution ? [pendingSolution] : []);
      $("#ae-word-tip").classList.toggle("hidden", !all.some(function (f) { return /\.docx?$/i.test(f.fileName || f.name || ""); }));
    }
    function renderSolFile() {
      updateWordTip();
      var el = $("#ae-solf-list");
      el.innerHTML = pendingListHtml(draft.solutionFile ? [draft.solutionFile] : [], pendingSolution ? [pendingSolution] : [], true);
      var rmE = el.querySelector("[data-rm-existing]");
      if (rmE) rmE.addEventListener("click", function () { draft.solutionFile = null; dirty = true; renderSolFile(); });
      var rmP = el.querySelector("[data-rm-pending]");
      if (rmP) rmP.addEventListener("click", function () { pendingSolution = null; renderSolFile(); });
    }
    bindDrop($("#ae-solf-drop"), $("#ae-solf"), function (files) {
      var ok = L.filterPickedFiles(files, L.isAllowedMaterialFile, function (m) { CLP.showToast(m); });
      if (ok[0]) { pendingSolution = ok[0]; draft.solutionFile = null; dirty = true; }
      renderSolFile();
    });
    renderSolFile();

    // ----- phiếu trả lời -----
    function num(v) { return Math.max(0, parseFloat(String(v).replace(",", ".")) || 0); }
    function autoTotal() {
      return sheet.mcq.count * sheet.mcq.points + sheet.tf.count * sheet.tf.points + sheet.short.count * sheet.short.points;
    }
    function sheetTotal() {
      return Math.round((autoTotal() + (sheet.hasWritten ? sheet.writtenPoints : 0) +
        legacyOthers.reduce(function (s0, q) { return s0 + (Number(q.points) || 0); }, 0)) * 100) / 100;
    }
    function renderSummary() {
      var total = sheetTotal();
      $("#ae-total").textContent = total ? "(tổng " + String(total).replace(".", ",") + " điểm → quy về thang 10)" : "";
      var parts = [];
      if (sheet.mcq.count) parts.push(sheet.mcq.count + " trắc nghiệm");
      if (sheet.tf.count) parts.push(sheet.tf.count + " đúng/sai");
      if (sheet.short.count) parts.push(sheet.short.count + " trả lời ngắn");
      if (sheet.hasWritten) parts.push("phần tự luận");
      $("#ae-summary").textContent = parts.join(" • ") || "Làm theo file đề, nộp ảnh";
      $("#ae-written-pts-wrap").classList.toggle("hidden", !sheet.hasWritten);
      $("#ae-key-bar").classList.toggle("hidden", !sheet.mcq.count);
      $("#ae-tf-settings").classList.toggle("hidden", !sheet.tf.count);
      $("#ae-tf-scoring-bar").classList.toggle("hidden", !sheet.tf.items.some(function (it) { return it.n > 1; }));
      $("#ae-short-settings").classList.toggle("hidden", !sheet.short.count);
      ["mcq", "tf", "short"].forEach(function (k) { $("#ae-part-" + k).classList.toggle("is-empty", !sheet[k].count); });
    }

    // Phần I: trắc nghiệm A–D
    function renderMcq() {
      var p = sheet.mcq;
      while (p.answers.length < p.count) p.answers.push("");
      p.answers.length = p.count;
      var grid = $("#ae-mcq-grid");
      grid.innerHTML = p.answers.map(function (a, i) {
        return "<div class='mcq-key-row" + (a ? "" : " is-missing") + "'><span class='mcq-key-num'>Câu " + (p.start + i) + "</span>" +
          ["A", "B", "C", "D"].map(function (L2) {
            return "<button type='button' class='mcq-key-opt" + (a === L2 ? " selected" : "") + "' data-key-i='" + i + "' data-key-v='" + L2 + "'>" + L2 + "</button>";
          }).join("") + "</div>";
      }).join("");
      grid.querySelectorAll("[data-key-i]").forEach(function (b) {
        b.addEventListener("click", function () {
          var i = Number(b.getAttribute("data-key-i"));
          var v = b.getAttribute("data-key-v");
          p.answers[i] = p.answers[i] === v ? "" : v;
          dirty = true;
          renderMcq();
        });
      });
      renderSummary();
    }

    // Phần II: Đúng / Sai
    function renderTf() {
      var p = sheet.tf;
      while (p.items.length < p.count) p.items.push({ n: p.defN, answer: L.tfNormalize("", p.defN) });
      p.items.length = p.count;
      var grid = $("#ae-tf-grid");
      grid.innerHTML = p.items.map(function (it, i) {
        var missing = it.answer.indexOf("_") !== -1;
        var cells = "";
        for (var j = 0; j < it.n; j++) {
          var v = it.answer.charAt(j);
          cells += "<span class='tf-key-item'>" + (it.n > 1 ? "<span class='tf-key-letter'>" + L.TF_LETTERS[j] + ")</span>" : "") +
            "<button type='button' class='tf-key-opt is-true" + (v === "T" ? " selected" : "") + "' data-tf-i='" + i + "' data-tf-j='" + j + "' data-tf-v='T' title='Đúng'>Đ</button>" +
            "<button type='button' class='tf-key-opt is-false" + (v === "F" ? " selected" : "") + "' data-tf-i='" + i + "' data-tf-j='" + j + "' data-tf-v='F' title='Sai'>S</button>" +
          "</span>";
        }
        return "<div class='tf-key-row" + (missing ? " is-missing" : "") + "'>" +
          "<span class='mcq-key-num'>Câu " + (p.start + i) + "</span>" +
          "<select class='form-control select-sm tf-n-sel' data-tf-n='" + i + "' title='Số ý của câu'>" + tfNOpts(it.n) + "</select>" +
          "<div class='tf-key-items'>" + cells + "</div>" +
        "</div>";
      }).join("");
      grid.querySelectorAll("[data-tf-i]").forEach(function (b) {
        b.addEventListener("click", function () {
          var it = p.items[Number(b.getAttribute("data-tf-i"))];
          var j = Number(b.getAttribute("data-tf-j"));
          var v = b.getAttribute("data-tf-v");
          var cur = it.answer.charAt(j);
          it.answer = it.answer.slice(0, j) + (cur === v ? "_" : v) + it.answer.slice(j + 1);
          dirty = true;
          renderTf();
        });
      });
      grid.querySelectorAll("[data-tf-n]").forEach(function (sel) {
        sel.addEventListener("change", function () {
          var it = p.items[Number(sel.getAttribute("data-tf-n"))];
          it.n = Number(sel.value) || 4;
          it.answer = L.tfNormalize(it.answer, it.n);
          dirty = true;
          renderTf();
        });
      });
      renderSummary();
    }

    // Phần III: trả lời ngắn (ô nhập không vẽ lại khi gõ để không mất con trỏ)
    function renderShort() {
      var p = sheet.short;
      while (p.answers.length < p.count) p.answers.push("");
      p.answers.length = p.count;
      var grid = $("#ae-short-grid");
      grid.innerHTML = p.answers.map(function (a, i) {
        return "<label class='short-key-row" + (String(a).trim() ? "" : " is-missing") + "'><span class='mcq-key-num'>Câu " + (p.start + i) + "</span>" +
          "<input class='form-control' data-short-i='" + i + "' value='" + esc(a) + "' placeholder='Đáp án' autocomplete='off' /></label>";
      }).join("");
      grid.querySelectorAll("[data-short-i]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          p.answers[Number(inp.getAttribute("data-short-i"))] = inp.value;
          inp.parentNode.classList.toggle("is-missing", !inp.value.trim());
        });
      });
      renderSummary();
    }
    function renderSheet() { renderMcq(); renderTf(); renderShort(); }

    function autoWrittenPoints() {
      if (sheet.writtenTouched) return;
      sheet.writtenPoints = Math.max(0, Math.round((10 - autoTotal()) * 100) / 100);
      $("#ae-written-pts").value = sheet.writtenPoints;
    }
    var renderers = { mcq: renderMcq, tf: renderTf, short: renderShort };
    ["mcq", "tf", "short"].forEach(function (k) {
      $("#ae-" + k + "-count").addEventListener("input", function () {
        sheet[k].count = Math.max(0, Math.min(100, parseInt(this.value, 10) || 0));
        autoWrittenPoints();
        renderers[k]();
      });
      $("#ae-" + k + "-start").addEventListener("input", function () {
        sheet[k].start = Math.max(1, parseInt(this.value, 10) || 1);
        renderers[k]();
      });
      $("#ae-" + k + "-points").addEventListener("input", function () {
        sheet[k].points = num(this.value);
        autoWrittenPoints();
        renderSummary();
      });
    });
    $("#ae-tf-n").addEventListener("change", function () {
      var n = Number(this.value) || 4;
      sheet.tf.defN = n;
      sheet.tf.items.forEach(function (it) { it.n = n; it.answer = L.tfNormalize(it.answer, n); });
      dirty = true;
      renderTf();
    });
    $("#ae-tf-scoring").addEventListener("change", function () { sheet.tf.scoring = this.value; });
    $("#ae-written").addEventListener("change", function () {
      sheet.hasWritten = this.checked;
      if (sheet.hasWritten) autoWrittenPoints();
      renderSummary();
    });
    $("#ae-written-pts").addEventListener("input", function () {
      sheet.writtenPoints = num(this.value);
      sheet.writtenTouched = true;
      renderSummary();
    });

    // Dán nhanh trắc nghiệm: "BBBCCC..." hoặc "1B 2B 3C" (số câu theo đề, tính từ câu bắt đầu)
    function applyKeyMap(map) {
      var applied = 0;
      Object.keys(map).forEach(function (k) {
        var i = parseInt(k, 10) - sheet.mcq.start;
        if (i >= 0 && i < sheet.mcq.count && /^[A-D]$/.test(map[k])) { sheet.mcq.answers[i] = map[k]; applied++; }
      });
      return applied;
    }
    function applyShortMap(map) {
      var applied = 0;
      Object.keys(map || {}).forEach(function (k) {
        var i = parseInt(k, 10) - sheet.short.start;
        if (i >= 0 && i < sheet.short.count && String(map[k]).trim()) { sheet.short.answers[i] = String(map[k]).trim(); applied++; }
      });
      return applied;
    }
    $("#ae-apply-key").addEventListener("click", function () {
      var raw = $("#ae-key-str").value.toUpperCase();
      if (!sheet.mcq.count) { CLP.showToast("Nhập số câu trắc nghiệm trước."); return; }
      var applied = 0;
      if (/\d/.test(raw)) {
        var map = {};
        var re = /(\d+)\s*[.:\-)]?\s*([A-D])/g;
        var m;
        while ((m = re.exec(raw))) map[m[1]] = m[2];
        applied = applyKeyMap(map);
      } else {
        raw.replace(/[^A-D]/g, "").split("").forEach(function (ch, idx) {
          if (idx < sheet.mcq.count) { sheet.mcq.answers[idx] = ch; applied++; }
        });
      }
      dirty = true;
      renderMcq();
      CLP.showToast("Đã điền đáp án cho " + applied + " câu trắc nghiệm.");
    });

    // Dán nhanh Đúng/Sai: mỗi câu một nhóm "ĐSSĐ"; nhóm 1 ký tự = câu 1 mệnh đề
    $("#ae-tf-apply").addEventListener("click", function () {
      if (!sheet.tf.count) { CLP.showToast("Nhập số câu Đúng/Sai trước."); return; }
      var groups = $("#ae-tf-str").value.split(/[\s,;|]+/).map(function (tok) {
        var t = tok.replace(/^(?:c[aâ]u)?\d+[.:)\-]*/i, "");
        return t.split("").map(L.tfChar).filter(function (c) { return c !== "_"; }).join("");
      }).filter(Boolean);
      var applied = 0;
      groups.forEach(function (g, i) {
        if (i >= sheet.tf.count) return;
        var it = sheet.tf.items[i];
        it.n = Math.min(L.TF_LETTERS.length, g.length);
        it.answer = L.tfNormalize(g, it.n);
        applied++;
      });
      dirty = true;
      renderTf();
      CLP.showToast(applied ? "Đã điền đáp án cho " + applied + " câu Đúng/Sai." : "Không nhận ra đáp án. Gõ theo mẫu: ĐSSĐ ĐĐSS ...");
    });

    // Dán nhanh trả lời ngắn: "13; -2,5; 0,75" (có thể kèm số câu: "1) 13; 2) -2,5")
    $("#ae-short-apply").addEventListener("click", function () {
      if (!sheet.short.count) { CLP.showToast("Nhập số câu trả lời ngắn trước."); return; }
      var parts = $("#ae-short-str").value.split(/[;\n]+/).map(function (x) {
        return x.trim().replace(/^(?:c[aâ]u\s*)?\d+\s*[:)]\s*/i, "").trim();
      }).filter(Boolean);
      var applied = 0;
      parts.forEach(function (a, i) {
        if (i < sheet.short.count) { sheet.short.answers[i] = a; applied++; }
      });
      dirty = true;
      renderShort();
      CLP.showToast("Đã điền đáp án cho " + applied + " câu trả lời ngắn.");
    });

    // Thử đọc đáp án từ file đáp án Word (giáo viên vẫn kiểm tra lại)
    $("#ae-key-from-file").addEventListener("click", function () {
      if (!sheet.mcq.count && !sheet.short.count) { CLP.showToast("Nhập số câu trắc nghiệm trước."); return; }
      var getBlob;
      if (pendingSolution) getBlob = Promise.resolve({ blob: pendingSolution, name: pendingSolution.name });
      else if (draft.solutionFile) getBlob = window.CLP_STORAGE.getFile(draft.solutionFile.fileId, CLP.data).then(function (r) { return r ? { blob: r.blob, name: draft.solutionFile.fileName || draft.solutionFile.name } : null; });
      else { CLP.showToast("Chưa chọn file đáp án ở bước 2."); return; }
      getBlob.then(function (f) {
        if (!f || !/\.docx$/i.test(f.name || "")) throw new Error("Chỉ tự điền được từ file đáp án Word (.docx). Với PDF/ảnh, hãy bấm chọn đáp án ở danh sách.");
        CLP.showToast("Đang đọc file đáp án...");
        return window.CLP_STORAGE.extractDocxText(f.blob);
      }).then(function (txt) {
        var key = L.parseAnswerKey(txt);
        var applied = applyKeyMap(key.mcq);
        var appliedShort = applyShortMap(key.short);
        if (key.mcqPoints && applied) { sheet.mcq.points = key.mcqPoints; $("#ae-mcq-points").value = key.mcqPoints; autoWrittenPoints(); }
        dirty = true;
        renderSheet();
        var missing = sheet.mcq.answers.filter(function (a) { return !a; }).length;
        CLP.showToast(applied || appliedShort ? "Đã điền " + applied + " câu trắc nghiệm" + (appliedShort ? ", " + appliedShort + " câu trả lời ngắn" : "") + " từ file đáp án" + (missing ? ", còn " + missing + " câu trắc nghiệm chưa có đáp án." : ". Hãy kiểm tra lại.") : "Không nhận ra đáp án trong file. Hãy chọn tay ở danh sách.");
      }).catch(function (err) {
        CLP.showToast((err && err.message) || "Không đọc được file đáp án.");
      });
    });

    $("#ae-cancel").addEventListener("click", function () { CLP.closeFocus(); });

    $("#ae-save").addEventListener("click", function () {
      var btn = this;
      draft.title = $("#ae-title").value.trim();
      draft.description = $("#ae-desc").value.trim();
      draft.dueDate = $("#ae-due").value || "";
      draft.assignedClassIds = checkedValues(body, "ae-class");
      draft.solutionText = $("#ae-sol").value.trim();
      draft.showAnswers = $("#ae-show").value;
      draft.allowResubmit = $("#ae-redo").checked;
      draft.aiHint = $("#ae-ai").checked;
      draft.sourceMode = "file";
      draft.mcqStart = sheet.mcq.start;

      // Dựng lại danh sách câu theo thứ tự phần I → II → III → tự luận → câu kiểu cũ (giữ nội dung câu cũ nếu có)
      var qs = [];
      for (var qi = 0; qi < sheet.mcq.count; qi++) {
        var base = oldMcqs[qi] ? oldMcqs[qi] : { kind: "mcq", text: "", options: [], solution: "" };
        base.kind = "mcq";
        base.num = sheet.mcq.start + qi;
        base.optionCount = (base.options && base.options.length) || 4;
        base.answer = sheet.mcq.answers[qi] || "";
        base.points = sheet.mcq.points;
        qs.push(base);
      }
      for (var ti = 0; ti < sheet.tf.count; ti++) {
        var tq = oldTfs[ti] ? oldTfs[ti] : { kind: "tf", text: "", options: [], solution: "" };
        var it = sheet.tf.items[ti];
        tq.kind = "tf";
        tq.num = sheet.tf.start + ti;
        tq.statements = it.n;
        tq.answer = it.answer;
        tq.points = sheet.tf.points;
        tq.tfScoring = sheet.tf.scoring;
        qs.push(tq);
      }
      for (var si = 0; si < sheet.short.count; si++) {
        var sq = oldShorts[si] ? oldShorts[si] : { kind: "short", text: "", options: [], solution: "" };
        sq.kind = "short";
        sq.num = sheet.short.start + si;
        sq.answer = String(sheet.short.answers[si] || "").trim();
        sq.points = sheet.short.points;
        qs.push(sq);
      }
      if (sheet.hasWritten) {
        var w = oldWritten || { kind: "essay", written: true, text: "", options: [], answer: "", solution: "" };
        w.points = sheet.writtenPoints;
        qs.push(w);
      }
      draft.questions = qs.concat(legacyOthers);

      var errors = [];
      if (!draft.title) errors.push("Chưa nhập tên bài tập.");
      var hasPaper = Boolean(draft.files.length || pendingPapers.length);
      if (!hasPaper && !draft.questions.some(function (q) { return q.text; })) errors.push("Chưa tải file đề.");
      function missingOf(list, isMissing, start) {
        var out = [];
        list.forEach(function (x, i) { if (isMissing(x)) out.push(start + i); });
        return out;
      }
      var mMcq = missingOf(sheet.mcq.answers, function (a) { return !a; }, sheet.mcq.start);
      var mTf = missingOf(sheet.tf.items, function (it2) { return it2.answer.indexOf("_") !== -1; }, sheet.tf.start);
      var mShort = missingOf(sheet.short.answers, function (a) { return !String(a).trim(); }, sheet.short.start);
      if (mMcq.length) errors.push("Trắc nghiệm: câu " + mMcq.join(", ") + " chưa chọn đáp án.");
      if (mTf.length) errors.push("Đúng/Sai: câu " + mTf.join(", ") + " chưa chọn đủ Đúng/Sai cho các ý.");
      if (mShort.length) errors.push("Trả lời ngắn: câu " + mShort.join(", ") + " chưa nhập đáp án.");
      if (legacyOthers.some(function (q) { return q.kind === "short" && !String(q.answer || "").trim(); })) errors.push("Còn câu trả lời ngắn (kiểu cũ) chưa có đáp án.");
      if (errors.length) { window.alert("Chưa lưu được:\n- " + errors.join("\n- ")); return; }
      if (!draft.assignedClassIds.length && !window.confirm("Bài tập chưa giao cho lớp nào (học sinh sẽ chưa thấy). Vẫn lưu?")) return;

      btn.disabled = true;
      btn.textContent = "Đang lưu...";
      var toSave = pendingPapers.concat(pendingSolution ? [pendingSolution] : []);
      L.saveFiles(toSave).then(function (metas) {
        draft.files = draft.files.concat(metas.slice(0, pendingPapers.length));
        if (pendingSolution) draft.solutionFile = metas[pendingPapers.length];
        draft.questions.forEach(function (q) {
          if (q.kind !== "mcq") { q.options = []; delete q.optionCount; }
          else if (!q.options || !q.options.some(function (o) { return o && o.trim(); })) { q.options = []; }
        });
        var stamp = L.nowStamp();
        if (existing && !isClone) {
          var oldFiles = L.paperFiles(existing).concat(existing.solutionFile ? [existing.solutionFile] : []).filter(function (f0) {
            return !draft.files.some(function (f) { return f.fileId === f0.fileId; }) && !(draft.solutionFile && draft.solutionFile.fileId === f0.fileId);
          });
          Object.keys(draft).forEach(function (k) { existing[k] = draft[k]; });
          existing.updatedAtIso = stamp.iso;
          deleteUnreferenced(oldFiles, existing);
        } else {
          draft.id = CLP.nextId("BT", CLP.data.assignments);
          draft.teacherId = ctx.teacher.id;
          draft.subject = ctx.teacher.subject;
          draft.createdAt = stamp.date;
          draft.createdAtIso = stamp.iso;
          CLP.data.assignments.push(draft);
        }
        CLP.save();
        dirty = false;
        CLP.closeFocus(true);
        CLP.renderCurrent();
        CLP.showToast(existing && !isClone ? "Đã lưu bài tập." : "Đã tạo bài tập" + (draft.assignedClassIds.length ? " và giao cho " + draft.assignedClassIds.length + " lớp." : "."));
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = "Thử lại";
        CLP.showToast((err && err.message) || "Không lưu được.");
      });
    });

    renderSheet();
  }

  function bindAssignments(container, CLP) {
    var f = CLP.state.tlAssFilter;
    var qInp = container.querySelector("#tl-ass-q");
    if (qInp) {
      var t;
      qInp.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(function () {
          f.query = qInp.value;
          CLP.renderCurrent();
          var again = document.getElementById("tl-ass-q");
          if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
        }, 250);
      });
    }
    var cSel = container.querySelector("#tl-ass-class");
    if (cSel) cSel.addEventListener("change", function () { f.classId = cSel.value; CLP.renderCurrent(); });

    function findAss(id) { return CLP.data.assignments.find(function (a) { return a.id === id; }); }

    var nb = container.querySelector("#btn-new-ass");
    if (nb) nb.addEventListener("click", function () { openAssignmentEditor(CLP, null); });
    container.querySelectorAll("[data-ass-edit]").forEach(function (b) {
      b.addEventListener("click", function () { openAssignmentEditor(CLP, findAss(b.getAttribute("data-ass-edit"))); });
    });
    container.querySelectorAll("[data-ass-clone]").forEach(function (b) {
      b.addEventListener("click", function () { openAssignmentEditor(CLP, findAss(b.getAttribute("data-ass-clone")), true); });
    });
    function openPaper(a) {
      return UI.openMaterialViewer({
        title: a.title,
        description: a.description,
        classIds: a.assignedClassIds || [],
        files: L.paperFiles(a)
      }, { filesTitle: "File đề" });
    }
    container.querySelectorAll("[data-ass-open]").forEach(function (b) {
      b.addEventListener("click", function () { openPaper(findAss(b.getAttribute("data-ass-open"))); });
    });
    container.querySelectorAll("[data-ass-chip]").forEach(function (b) {
      b.addEventListener("click", function () {
        var body = openPaper(findAss(b.getAttribute("data-ass-chip")));
        var target = body.querySelector("[data-viewer-file='" + b.getAttribute("data-chip-idx") + "']");
        if (target) target.click();
      });
    });
    container.querySelectorAll("[data-ass-preview]").forEach(function (b) {
      b.addEventListener("click", function () { UI.openAssignmentRunner(findAss(b.getAttribute("data-ass-preview")), { preview: true }); });
    });
    container.querySelectorAll("[data-ass-subs]").forEach(function (b) {
      b.addEventListener("click", function () {
        var a = findAss(b.getAttribute("data-ass-subs"));
        CLP.state.tlResTab = "work";
        CLP.state.tlResAssId = a.id;
        CLP.state.tlResClassId = (a.assignedClassIds || [])[0] || CLP.state.tlResClassId;
        CLP.navigate("results");
      });
    });
    container.querySelectorAll("[data-ass-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        var a = findAss(b.getAttribute("data-ass-del"));
        var subs = CLP.data.studentSubmissions.filter(function (s) { return s.assignmentId === a.id; });
        if (!window.confirm("Xóa bài tập \"" + a.title + "\"" + (subs.length ? " cùng " + subs.length + " bài nộp của học sinh" : "") + "?")) return;
        subs.forEach(function (s) { L.deleteFiles(s.files); L.deleteFiles(s.feedbackFiles); });
        CLP.data.studentSubmissions = CLP.data.studentSubmissions.filter(function (s) { return s.assignmentId !== a.id; });
        CLP.data.assignments = CLP.data.assignments.filter(function (x) { return x !== a; });
        deleteUnreferenced(L.paperFiles(a).concat(a.solutionFile ? [a.solutionFile] : []), a);
        CLP.save();
        CLP.renderCurrent();
        CLP.showToast("Đã xóa bài tập.");
      });
    });
  }

  /* ==========================================================================
     3. KẾT QUẢ & NHẬN XÉT
     ========================================================================== */
  function renderResults(CLP) {
    var tab = CLP.state.tlResTab || "work";
    var ctx = teacherCtx(CLP);
    var pendingCount = CLP.data.studentSubmissions.filter(function (s) {
      var a = CLP.data.assignments.find(function (x) { return x.id === s.assignmentId; });
      return a && s.status !== "graded" && (!a.teacherId || a.teacherId === ctx.teacher.id);
    }).length;
    var head =
      "<div class='page-header'>" +
        "<div><h2 class='page-title'>Kết quả & Nhận xét</h2>" +
        "<p class='page-desc'>(1) Chấm và nhận xét từng bài học sinh nộp. (2) Nhận xét chung theo học sinh để quản lý xem và trình bày với phụ huynh.</p></div>" +
      "</div>" +
      "<div class='tab-bar'>" +
        "<button type='button' class='tab-btn" + (tab === "work" ? " active" : "") + "' data-res-tab='work'>Nhận xét bài tập" + (pendingCount ? " <span class='tab-count'>" + pendingCount + "</span>" : "") + "</button>" +
        "<button type='button' class='tab-btn" + (tab === "general" ? " active" : "") + "' data-res-tab='general'>Nhận xét chung</button>" +
      "</div>";
    if (!ctx.classes.length) {
      return head + "<section class='card'><div class='empty-state'>Chưa có lớp nào. Vào mục <strong>Lớp dạy & Học sinh</strong> để tạo lớp và thêm học sinh.</div></section>";
    }
    return head + (tab === "general" ? renderGeneralNotes(CLP, ctx) : renderWorkResults(CLP, ctx));
  }

  function ensureResClass(CLP, ctx) {
    var cid = CLP.state.tlResClassId;
    if (!ctx.classes.some(function (c) { return c.id === cid; })) {
      cid = ctx.classes[0].id;
      CLP.state.tlResClassId = cid;
    }
    return cid;
  }

  function renderWorkResults(CLP, ctx) {
    // Hộp "Bài chờ chấm" trên tất cả các lớp
    var pendings = CLP.data.studentSubmissions.filter(function (s) { return s.status !== "graded"; }).map(function (s) {
      return { sub: s, ass: CLP.data.assignments.find(function (a) { return a.id === s.assignmentId; }) };
    }).filter(function (x) { return x.ass && (!x.ass.teacherId || x.ass.teacherId === ctx.teacher.id); })
      .sort(function (a, b) { return String(a.sub.submittedAt).localeCompare(String(b.sub.submittedAt)); });

    var pendingHtml = pendings.length ? (
      "<section class='card card-highlight'>" +
        "<div class='card-header'><h3 class='card-title'>Bài chờ chấm (" + pendings.length + ")</h3></div>" +
        "<div class='pending-grid'>" + pendings.slice(0, 12).map(function (x) {
          return "<button type='button' class='pending-item' data-grade='" + esc(x.sub.id) + "'>" +
            "<strong>" + esc(CLP.getStudentName(x.sub.studentId)) + "</strong>" +
            "<span>" + esc(x.ass.title) + "</span>" +
            "<span class='muted'>" + esc(L.formatStamp(x.sub.submittedAt)) + " • " + (x.sub.files || []).length + " ảnh</span>" +
          "</button>";
        }).join("") + "</div>" +
      "</section>"
    ) : "";

    var classId = ensureResClass(CLP, ctx);
    var classAss = L.assignmentsForClass(classId).sort(function (a, b) { return String(b.createdAtIso || "").localeCompare(String(a.createdAtIso || "")); });
    var ass = classAss.find(function (a) { return a.id === CLP.state.tlResAssId; }) || classAss[0] || null;
    CLP.state.tlResAssId = ass ? ass.id : null;

    var classOpts = ctx.classes.map(function (c) {
      return "<option value='" + esc(c.id) + "'" + (c.id === classId ? " selected" : "") + ">" + esc(c.name) + "</option>";
    }).join("");
    var assOpts = classAss.length ? classAss.map(function (a) {
      return "<option value='" + esc(a.id) + "'" + (ass && a.id === ass.id ? " selected" : "") + ">" + esc(a.title) + "</option>";
    }).join("") : "<option value=''>— Lớp chưa có bài tập —</option>";

    var content = "";
    if (!ass) {
      content = "<div class='empty-state'>Lớp này chưa được giao bài tập nào.</div>";
    } else {
      var students = studentsOfClass(CLP, classId);
      var scores = [];
      var submitted = 0;
      var rows = students.map(function (s) {
        var sub = L.getSubmission(s.id, ass.id);
        var st = L.submissionStatus(sub);
        if (sub) submitted++;
        if (sub && typeof sub.score === "number") scores.push(sub.score);
        return "<tr>" +
          "<td><strong>" + esc(s.name) + "</strong></td>" +
          "<td><span class='badge " + st.badge + "'>" + st.label + "</span>" + (sub && sub.attempt > 1 ? " <span class='muted'>lần " + sub.attempt + "</span>" : "") + "</td>" +
          "<td class='nowrap'>" + (sub ? esc(L.formatStamp(sub.submittedAt)) : "—") + "</td>" +
          "<td class='nowrap'>" + (sub && typeof sub.score === "number" ? "<strong>" + sub.score + "</strong>/10" : (sub && sub.totalCount ? "<span class='muted'>Tự động: " + sub.correctCount + "/" + sub.totalCount + "</span>" : "—")) + "</td>" +
          "<td class='cell-comment'>" + (sub && sub.teacherComment ? esc(sub.teacherComment) : "<span class='muted'>—</span>") + "</td>" +
          "<td>" + (sub ? "<button type='button' class='btn btn-" + (sub.status === "graded" ? "outline" : "primary") + " btn-sm' data-grade='" + esc(sub.id) + "'>" + (sub.status === "graded" ? "Xem / sửa" : "Chấm bài") + "</button>" : "") + "</td>" +
        "</tr>";
      }).join("");
      var avg = scores.length ? (scores.reduce(function (a, b) { return a + b; }, 0) / scores.length).toFixed(1) : "–";

      // Thống kê tỉ lệ đúng từng câu tự động
      var subs = students.map(function (s) { return L.getSubmission(s.id, ass.id); }).filter(Boolean);
      var statRows = "";
      if (subs.length) {
        statRows = (ass.questions || []).map(function (q, i) {
          if (q.kind === "essay") return "";
          var right = subs.filter(function (s) { return L.gradeAuto(ass, s.answers).details[i].correct; }).length;
          var pct = Math.round(right / subs.length * 100);
          var color = pct < 50 ? "#dc2626" : (pct < 80 ? "#d97706" : "var(--color-primary)");
          return "<div class='analysis-row'><div style='min-width:62px;font-weight:600;'>" + esc(L.questionLabel(ass, i)) + "</div>" +
            "<div class='analysis-bar-track'><div class='analysis-bar-fill' style='width:" + pct + "%;background:" + color + ";'></div></div>" +
            "<div style='min-width:120px;text-align:right;'><strong>" + pct + "%</strong> (" + right + "/" + subs.length + " đúng)</div></div>";
        }).join("");
      }

      content =
        "<div class='stats-grid' style='margin-bottom:14px;'>" +
          "<div class='stat-card'><div class='stat-label'>Đã nộp</div><div class='stat-value'>" + submitted + "/" + students.length + "</div></div>" +
          "<div class='stat-card'><div class='stat-label'>Chờ chấm</div><div class='stat-value'>" + subs.filter(function (s) { return s.status !== "graded"; }).length + "</div></div>" +
          "<div class='stat-card'><div class='stat-label'>Điểm trung bình</div><div class='stat-value'>" + avg + "</div></div>" +
          "<div class='stat-card'><div class='stat-label'>Cấu trúc</div><div class='stat-note'>" + esc(L.compositionLabel(ass)) + "</div></div>" +
        "</div>" +
        "<div class='card-header'><h3 class='card-title'>" + esc(ass.title) + "</h3>" +
          "<button type='button' class='btn btn-outline btn-sm' id='btn-res-csv'>Xuất bảng điểm (.csv)</button></div>" +
        "<div class='table-wrap'><table class='data-table'><thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Nộp lúc</th><th>Điểm</th><th>Nhận xét</th><th></th></tr></thead>" +
          "<tbody>" + (rows || "<tr><td colspan='6'>Lớp chưa có học sinh.</td></tr>") + "</tbody></table></div>" +
        (statRows.replace(/\s/g, "") ? "<div class='card-header' style='margin-top:18px;'><h3 class='card-title'>Tỉ lệ đúng từng câu (chấm tự động)</h3></div>" + statRows : "");
    }

    return pendingHtml +
      "<section class='card'>" +
        "<div class='toolbar' style='margin-bottom:14px;'>" +
          "<div class='form-group'><label class='form-label' for='res-class'>Lớp</label><select class='form-control' id='res-class'>" + classOpts + "</select></div>" +
          "<div class='form-group' style='flex:1;min-width:220px;'><label class='form-label' for='res-ass'>Bài tập</label><select class='form-control' id='res-ass'>" + assOpts + "</select></div>" +
        "</div>" +
        content +
      "</section>";
  }

  var QUICK_COMMENTS = [
    "Bài làm tốt, trình bày rõ ràng.",
    "Cần trình bày các bước giải đầy đủ hơn.",
    "Xem lại phần tính toán, còn nhầm lẫn.",
    "Em xem lời giải giáo viên gửi và làm lại nhé.",
    "Có tiến bộ so với bài trước!"
  ];

  function openGrading(CLP, subId) {
    var sub = CLP.data.studentSubmissions.find(function (s) { return s.id === subId; });
    if (!sub) return;
    var ass = CLP.data.assignments.find(function (a) { return a.id === sub.assignmentId; });
    if (!ass) return;
    var graded = L.gradeAuto(ass, sub.answers);
    var hasQuestions = (ass.questions || []).length > 0;
    var paper = L.paperFiles(ass);
    var essayPts = (sub.essayPoints || []).slice();
    var keptFeedback = (sub.feedbackFiles || []).slice();
    var pendingFeedback = [];
    var dirty = false;

    var essayInputs = (ass.questions || []).map(function (q, i) {
      if (q.kind !== "essay") return "";
      var v = typeof essayPts[i] === "number" ? essayPts[i] : "";
      return "<label class='grade-essay'><span>" + esc(L.questionLabel(ass, i)) + (q.written ? " (viết tay)" : " (tự luận)") + "</span>" +
        "<input type='number' class='form-control num-sm' min='0' max='" + (Number(q.points) || 0) + "' step='0.25' data-essay='" + i + "' value='" + v + "' /> / " + (Number(q.points) || 0) + " đ</label>";
    }).join("");

    var html =
      "<div class='grade-layout'>" +
        "<section class='grade-work'>" +
          "<div class='grade-student'><strong>" + esc(CLP.getStudentName(sub.studentId)) + "</strong> • " + esc(CLP.getClassName((CLP.data.students.find(function (s) { return s.id === sub.studentId; }) || {}).classId)) +
            " • nộp " + esc(L.formatStamp(sub.submittedAt)) + (sub.attempt > 1 ? " (lần " + sub.attempt + ")" : "") + "</div>" +
          UI.workFilesHtml(sub.files, "Ảnh bài làm của học sinh") +
          ((sub.files || []).length ? "" : (L.needsUpload(ass) ? "<div class='alert-inline alert-warning'>Học sinh không đính kèm ảnh bài làm.</div>" : "")) +
          (hasQuestions ? "<div class='runner-section-title'>Phần trả lời trên web (kèm đáp án)</div>" +
            "<div class='q-list'>" + UI.reviewQuestionsHtml(ass, sub, true) + "</div>" : "") +
          (paper.length ? "<details class='help-box' id='grade-paper'><summary>Xem file đề</summary>" + UI.paperPaneHtml(paper) + "</details>" : "") +
        "</section>" +
        "<aside class='grade-panel'>" +
          "<div class='grade-box'>" +
            (hasQuestions ? "<div class='grade-line'><span>Chấm tự động (trắc nghiệm, đúng/sai, trả lời ngắn)</span><strong>" + graded.autoPoints + " / " + graded.autoMax + " đ</strong></div>" +
              essayInputs +
              "<div class='grade-line grade-total'><span>Điểm quy đổi</span><strong id='g-calc'>–</strong></div>" : "") +
            "<div class='form-group'><label class='form-label' for='g-score'>Điểm cuối (thang 10)</label>" +
              "<input type='number' class='form-control' id='g-score' min='0' max='10' step='0.25' /></div>" +
          "</div>" +
          "<div class='form-group'><label class='form-label' for='g-comment'>Nhận xét cho học sinh</label>" +
            "<textarea class='form-control' id='g-comment' rows='5' placeholder='Nhận xét, chỉ ra lỗi sai, hướng sửa...'>" + esc(sub.teacherComment || "") + "</textarea>" +
            "<div class='quick-chips'>" + QUICK_COMMENTS.map(function (c, i) { return "<button type='button' class='chip' data-chip='" + i + "'>" + esc(c) + "</button>"; }).join("") + "</div></div>" +
          "<div class='form-group'><label class='form-label'>Lời giải / ảnh chữa bài gửi học sinh</label>" +
            "<label class='file-drop-zone' id='g-drop'><input type='file' id='g-files' multiple accept='" + L.MATERIAL_ACCEPT + "' /><strong>Chọn ảnh / file lời giải</strong></label>" +
            "<div class='pending-files' id='g-file-list'></div></div>" +
          "<div class='grade-actions'>" +
            "<button type='button' class='btn btn-primary' id='g-save'>Lưu chấm & nhận xét</button>" +
            "<button type='button' class='btn btn-outline' id='g-save-next'>Lưu & bài tiếp theo →</button>" +
          "</div>" +
        "</aside>" +
      "</div>";

    var body = CLP.openFocus("Chấm bài: " + ass.title, html, {
      confirmClose: function () { return dirty ? "Chưa lưu kết quả chấm. Vẫn đóng?" : ""; }
    });
    UI.mountWorkFiles(body);
    var paperBox = body.querySelector("#grade-paper");
    if (paperBox) {
      paperBox.addEventListener("toggle", function () {
        if (this.open && !this.querySelector("[data-paper-view]").innerHTML) UI.mountPaper(this, paper);
      });
    }
    var $ = function (s) { return body.querySelector(s); };
    body.addEventListener("input", function () { dirty = true; });

    var scoreInp = $("#g-score");
    var touchedScore = typeof sub.score === "number" && sub.status === "graded" && !sub.autoGraded;
    function recalc() {
      var arr = [];
      body.querySelectorAll("[data-essay]").forEach(function (inp) {
        var i = Number(inp.getAttribute("data-essay"));
        var max = Number(ass.questions[i].points) || 0;
        var v = inp.value === "" ? null : Math.max(0, Math.min(max, parseFloat(inp.value) || 0));
        arr[i] = v;
      });
      if (!hasQuestions) return arr; // chỉ có file đề: giáo viên nhập thẳng điểm cuối
      var calc = L.computeScore(ass, graded.autoPoints, arr);
      $("#g-calc").textContent = calc + " / 10";
      if (!touchedScore) scoreInp.value = calc;
      return arr;
    }
    body.querySelectorAll("[data-essay]").forEach(function (inp) { inp.addEventListener("input", recalc); });
    scoreInp.addEventListener("input", function () { touchedScore = true; });
    if (touchedScore) scoreInp.value = sub.score;
    recalc();

    body.querySelectorAll("[data-chip]").forEach(function (b) {
      b.addEventListener("click", function () {
        var ta = $("#g-comment");
        ta.value = (ta.value.trim() ? ta.value.trim() + " " : "") + QUICK_COMMENTS[Number(b.getAttribute("data-chip"))];
        dirty = true;
      });
    });

    function renderFb() {
      var el = $("#g-file-list");
      el.innerHTML = pendingListHtml(keptFeedback, pendingFeedback, true);
      el.querySelectorAll("[data-rm-existing]").forEach(function (b) {
        b.addEventListener("click", function () { keptFeedback.splice(Number(b.getAttribute("data-rm-existing")), 1); dirty = true; renderFb(); });
      });
      el.querySelectorAll("[data-rm-pending]").forEach(function (b) {
        b.addEventListener("click", function () { pendingFeedback.splice(Number(b.getAttribute("data-rm-pending")), 1); renderFb(); });
      });
    }
    bindDrop($("#g-drop"), $("#g-files"), function (files) {
      L.filterPickedFiles(files, L.isAllowedMaterialFile, function (m) { CLP.showToast(m); }).forEach(function (f) { pendingFeedback.push(f); });
      dirty = true;
      renderFb();
    });
    renderFb();

    function save(goNext) {
      var arr = recalc();
      var missing = [];
      (ass.questions || []).forEach(function (q, i) { if (q.kind === "essay" && (arr[i] === null || arr[i] === undefined)) missing.push(L.questionLabel(ass, i)); });
      if (missing.length && !window.confirm(missing.join(", ") + " chưa nhập điểm tự luận (sẽ tính 0). Vẫn lưu?")) return;
      var score = parseFloat(scoreInp.value);
      if (isNaN(score) && !hasQuestions) {
        CLP.showToast("Hãy nhập điểm cuối (thang 10).");
        scoreInp.focus();
        return;
      }
      if (isNaN(score)) score = L.computeScore(ass, graded.autoPoints, arr);
      score = Math.max(0, Math.min(10, score));
      var btns = body.querySelectorAll(".grade-actions .btn");
      btns.forEach(function (b) { b.disabled = true; });
      L.saveFiles(pendingFeedback, { compressImages: true }).then(function (metas) {
        var removed = (sub.feedbackFiles || []).filter(function (f0) { return !keptFeedback.some(function (k) { return k.fileId === f0.fileId; }); });
        L.deleteFiles(removed);
        sub.essayPoints = arr.map(function (v) { return v === null || v === undefined ? (v === null ? 0 : v) : v; });
        sub.score = Math.round(score * 100) / 100;
        sub.teacherComment = $("#g-comment").value.trim();
        sub.feedbackFiles = keptFeedback.concat(metas);
        sub.status = "graded";
        sub.autoGraded = false;
        sub.gradedAt = new Date().toISOString();
        CLP.save();
        dirty = false;
        CLP.closeFocus(true);
        CLP.renderCurrent();
        CLP.showToast("Đã lưu chấm bài của " + CLP.getStudentName(sub.studentId) + ".");
        if (goNext) {
          var next = CLP.data.studentSubmissions.filter(function (s) { return s.status !== "graded"; })
            .sort(function (a, b) { return (a.assignmentId === ass.id ? 0 : 1) - (b.assignmentId === ass.id ? 0 : 1) || String(a.submittedAt).localeCompare(String(b.submittedAt)); })[0];
          if (next) openGrading(CLP, next.id);
          else CLP.showToast("Đã chấm hết bài chờ chấm!");
        }
      }).catch(function (err) {
        btns.forEach(function (b) { b.disabled = false; });
        CLP.showToast((err && err.message) || "Không lưu được.");
      });
    }
    $("#g-save").addEventListener("click", function () { save(false); });
    $("#g-save-next").addEventListener("click", function () { save(true); });
  }

  /* ---------------- Nhận xét chung theo học sinh ---------------- */
  var NOTE_ASPECTS = ["Kiến thức", "Kỹ năng làm bài", "Chuyên cần", "Thái độ học tập"];

  function studentSummary(CLP, student) {
    var assigned = L.assignmentsForClass(student.classId);
    var subs = CLP.data.studentSubmissions.filter(function (s) { return s.studentId === student.id; });
    var scored = subs.filter(function (s) { return typeof s.score === "number"; });
    var avg = scored.length ? (scored.reduce(function (a, s) { return a + s.score; }, 0) / scored.length).toFixed(1) : "–";
    var viewed = Object.keys(CLP.data.studentLessonProgress[student.id] || {}).length;
    return { assigned: assigned.length, submitted: subs.length, avg: avg, viewed: viewed, totalMat: L.materialsForClass(student.classId).length };
  }

  function notesOf(CLP, studentId) {
    return CLP.data.teacherNotes.filter(function (n) { return n.studentId === studentId; })
      .sort(function (a, b) { return String(b.dateIso || "").localeCompare(String(a.dateIso || "")); });
  }

  function renderGeneralNotes(CLP, ctx) {
    var classId = ensureResClass(CLP, ctx);
    var students = studentsOfClass(CLP, classId);
    var classOpts = ctx.classes.map(function (c) {
      return "<option value='" + esc(c.id) + "'" + (c.id === classId ? " selected" : "") + ">" + esc(c.name) + "</option>";
    }).join("");

    var cards = students.map(function (s) {
      var sm = studentSummary(CLP, s);
      var notes = notesOf(CLP, s.id);
      var last = notes[0];
      return "<div class='note-card'>" +
        "<div class='note-card-head'>" +
          "<div><div class='note-name'>" + esc(s.name) + "</div>" +
            "<div class='muted'>Bài tập " + sm.submitted + "/" + sm.assigned + " • ĐTB " + sm.avg + " • Đã xem " + sm.viewed + "/" + sm.totalMat + " học liệu</div></div>" +
          "<div class='note-actions'>" +
            "<button type='button' class='btn btn-primary btn-sm' data-note-new='" + esc(s.id) + "'>Viết nhận xét</button>" +
            (notes.length ? "<button type='button' class='btn btn-outline btn-sm' data-note-export='" + esc(s.id) + "'>Xuất phiếu (.doc)</button>" : "") +
          "</div>" +
        "</div>" +
        (last ? "<div class='note-last'><div class='note-period'>" + esc(last.period || last.date) + (last.aspects && last.aspects.length ? " • " + esc(last.aspects.join(", ")) : "") + "</div>" +
          "<div>" + esc(last.content) + "</div></div>" : "<div class='muted'>Chưa có nhận xét chung.</div>") +
        (notes.length ? "<details class='note-history'><summary>Lịch sử nhận xét (" + notes.length + ")</summary>" + notes.map(function (n) {
          return "<div class='note-item'><div class='note-item-head'><strong>" + esc(n.period || n.date) + "</strong><span class='muted'>" + esc(n.date || "") + "</span>" +
            "<span class='note-item-tools'><button type='button' class='btn-link' data-note-edit='" + esc(n.id) + "'>Sửa</button><button type='button' class='btn-link danger' data-note-del='" + esc(n.id) + "'>Xóa</button></span></div>" +
            (n.strengths ? "<div><span class='meta-label'>Ưu điểm:</span> " + esc(n.strengths) + "</div>" : "") +
            (n.improvements ? "<div><span class='meta-label'>Cần cải thiện:</span> " + esc(n.improvements) + "</div>" : "") +
            "<div><span class='meta-label'>Nhận xét:</span> " + esc(n.content) + "</div>" +
            (n.parentAdvice ? "<div><span class='meta-label'>Đề xuất với phụ huynh:</span> " + esc(n.parentAdvice) + "</div>" : "") +
          "</div>";
        }).join("") + "</details>" : "") +
      "</div>";
    }).join("");

    return "<section class='card'>" +
      "<div class='toolbar' style='margin-bottom:14px;justify-content:space-between;'>" +
        "<div class='form-group'><label class='form-label' for='res-class'>Lớp</label><select class='form-control' id='res-class'>" + classOpts + "</select></div>" +
        (students.length ? "<button type='button' class='btn btn-outline btn-sm' id='btn-note-export-class'>Xuất phiếu nhận xét cả lớp (.doc)</button>" : "") +
      "</div>" +
      "<p class='muted' style='margin-top:0;'>Nhận xét chung được lưu theo từng kỳ (tuần / tháng), kèm số liệu học tập, để quản lý xem lại và trình bày với phụ huynh.</p>" +
      "<div class='note-list'>" + (cards || "<div class='empty-state'>Lớp chưa có học sinh. Thêm học sinh ở mục <strong>Lớp dạy & Học sinh</strong>.</div>") + "</div>" +
    "</section>";
  }

  function openNoteForm(CLP, studentId, existing) {
    var ctx = teacherCtx(CLP);
    var info = CLP.getTodayInfo();
    var n = existing || {};
    var aspects = n.aspects || [];
    CLP.openModal((existing ? "Sửa nhận xét – " : "Nhận xét chung – ") + CLP.getStudentName(studentId),
      "<form id='note-form' class='form-stack'>" +
        "<div class='grid-2'>" +
          "<div class='form-group'><label class='form-label' for='nf-period'>Kỳ nhận xét</label>" +
            "<input class='form-control' id='nf-period' value='" + esc(n.period || ("Tháng " + (info.now.getMonth() + 1) + "/" + info.now.getFullYear())) + "' /></div>" +
          "<div class='form-group'><label class='form-label'>Các mặt nhận xét</label><div class='check-grid'>" +
            NOTE_ASPECTS.map(function (a) {
              var on = aspects.indexOf(a) !== -1;
              return "<label class='check-pill" + (on ? " on" : "") + "'><input type='checkbox' name='nf-aspect' value='" + esc(a) + "'" + (on ? " checked" : "") + " /> " + esc(a) + "</label>";
            }).join("") + "</div></div>" +
        "</div>" +
        "<div class='form-group'><label class='form-label' for='nf-strengths'>Ưu điểm</label><textarea class='form-control' id='nf-strengths' rows='2'>" + esc(n.strengths || "") + "</textarea></div>" +
        "<div class='form-group'><label class='form-label' for='nf-improve'>Cần cải thiện</label><textarea class='form-control' id='nf-improve' rows='2'>" + esc(n.improvements || "") + "</textarea></div>" +
        "<div class='form-group'><label class='form-label' for='nf-content'>Nhận xét chung *</label><textarea class='form-control' id='nf-content' rows='3' required>" + esc(n.content || "") + "</textarea></div>" +
        "<div class='form-group'><label class='form-label' for='nf-advice'>Đề xuất với phụ huynh</label><textarea class='form-control' id='nf-advice' rows='2'>" + esc(n.parentAdvice || "") + "</textarea></div>" +
        "<div class='form-actions'><button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button><button type='submit' class='btn btn-primary'>Lưu nhận xét</button></div>" +
      "</form>"
    );
    var form = document.getElementById("note-form");
    bindCheckPills(form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var content = document.getElementById("nf-content").value.trim();
      if (!content) return;
      var target = existing;
      if (!target) {
        target = { id: CLP.nextId("NX", CLP.data.teacherNotes), studentId: studentId, teacherId: ctx.teacher.id, date: info.display, dateIso: info.iso };
        CLP.data.teacherNotes.push(target);
      }
      target.period = document.getElementById("nf-period").value.trim();
      target.aspects = checkedValues(form, "nf-aspect");
      target.strengths = document.getElementById("nf-strengths").value.trim();
      target.improvements = document.getElementById("nf-improve").value.trim();
      target.content = content;
      target.parentAdvice = document.getElementById("nf-advice").value.trim();
      CLP.save();
      CLP.closeModal();
      CLP.renderCurrent();
      CLP.showToast("Đã lưu nhận xét.");
    });
  }

  function exportNotesDoc(CLP, students, fileLabel) {
    var ctx = teacherCtx(CLP);
    var body = students.map(function (s, idx) {
      var sm = studentSummary(CLP, s);
      var notes = notesOf(CLP, s.id);
      return (idx ? "<br style='page-break-before:always' />" : "") +
        "<h1>Phiếu nhận xét học sinh</h1>" +
        "<div class='meta'>Học sinh: <strong>" + esc(s.name) + "</strong> | Lớp: <strong>" + esc(CLP.getClassName(s.classId)) + "</strong> | Giáo viên: " + esc(ctx.teacher.name) + " | Ngày xuất: " + esc(CLP.getTodayInfo().display) + "</div>" +
        "<div class='box'>Bài tập đã nộp: <strong>" + sm.submitted + "/" + sm.assigned + "</strong> • Điểm trung bình: <strong>" + sm.avg + "</strong> • Học liệu đã xem lại: <strong>" + sm.viewed + "/" + sm.totalMat + "</strong></div>" +
        (notes.length ? notes.map(function (n) {
          return "<div class='q-item'><div class='q-title'>" + esc(n.period || n.date) + (n.aspects && n.aspects.length ? " – " + esc(n.aspects.join(", ")) : "") + "</div>" +
            (n.strengths ? "<div class='opt'><strong>Ưu điểm:</strong> " + esc(n.strengths) + "</div>" : "") +
            (n.improvements ? "<div class='opt'><strong>Cần cải thiện:</strong> " + esc(n.improvements) + "</div>" : "") +
            "<div class='opt'><strong>Nhận xét chung:</strong> " + esc(n.content) + "</div>" +
            (n.parentAdvice ? "<div class='opt'><strong>Đề xuất với phụ huynh:</strong> " + esc(n.parentAdvice) + "</div>" : "") +
          "</div>";
        }).join("") : "<p><em>Chưa có nhận xét.</em></p>");
    }).join("");
    window.CLP_STORAGE.exportWordDoc("PhieuNhanXet_" + L.stripAccents(fileLabel).replace(/[^\w]+/g, "_"), "Phiếu nhận xét", body);
    CLP.showToast("Đã xuất phiếu nhận xét (.doc).");
  }

  function bindResults(container, CLP) {
    container.querySelectorAll("[data-res-tab]").forEach(function (b) {
      b.addEventListener("click", function () { CLP.state.tlResTab = b.getAttribute("data-res-tab"); CLP.renderCurrent(); });
    });
    var cSel = container.querySelector("#res-class");
    if (cSel) cSel.addEventListener("change", function () { CLP.state.tlResClassId = cSel.value; CLP.state.tlResAssId = null; CLP.renderCurrent(); });
    var aSel = container.querySelector("#res-ass");
    if (aSel) aSel.addEventListener("change", function () { CLP.state.tlResAssId = aSel.value; CLP.renderCurrent(); });
    container.querySelectorAll("[data-grade]").forEach(function (b) {
      b.addEventListener("click", function () { openGrading(CLP, b.getAttribute("data-grade")); });
    });

    var csv = container.querySelector("#btn-res-csv");
    if (csv) {
      csv.addEventListener("click", function () {
        var ass = CLP.data.assignments.find(function (a) { return a.id === CLP.state.tlResAssId; });
        if (!ass) return;
        var rows = studentsOfClass(CLP, CLP.state.tlResClassId).map(function (s) {
          var sub = L.getSubmission(s.id, ass.id);
          return [s.name, L.submissionStatus(sub).label, sub ? L.formatStamp(sub.submittedAt) : "", sub ? sub.correctCount + "/" + sub.totalCount : "", sub && typeof sub.score === "number" ? sub.score : "", sub ? sub.teacherComment || "" : ""];
        });
        window.CLP_STORAGE.exportCsv("BangDiem_" + L.stripAccents(ass.title).replace(/[^\w]+/g, "_") + ".csv",
          ["Học sinh", "Trạng thái", "Nộp lúc", "Đúng (tự động)", "Điểm /10", "Nhận xét"], rows);
        CLP.showToast("Đã xuất bảng điểm.");
      });
    }

    container.querySelectorAll("[data-note-new]").forEach(function (b) {
      b.addEventListener("click", function () { openNoteForm(CLP, b.getAttribute("data-note-new")); });
    });
    container.querySelectorAll("[data-note-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = CLP.data.teacherNotes.find(function (x) { return x.id === b.getAttribute("data-note-edit"); });
        if (n) openNoteForm(CLP, n.studentId, n);
      });
    });
    container.querySelectorAll("[data-note-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!window.confirm("Xóa nhận xét này?")) return;
        CLP.data.teacherNotes = CLP.data.teacherNotes.filter(function (x) { return x.id !== b.getAttribute("data-note-del"); });
        CLP.save();
        CLP.renderCurrent();
      });
    });
    container.querySelectorAll("[data-note-export]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = CLP.data.students.find(function (x) { return x.id === b.getAttribute("data-note-export"); });
        if (s) exportNotesDoc(CLP, [s], s.name);
      });
    });
    var exClass = container.querySelector("#btn-note-export-class");
    if (exClass) {
      exClass.addEventListener("click", function () {
        exportNotesDoc(CLP, studentsOfClass(CLP, CLP.state.tlResClassId), CLP.getClassName(CLP.state.tlResClassId));
      });
    }
  }

  /* ==========================================================================
     ĐIỀU PHỐI
     ========================================================================== */
  window.CLP_TEACHER_LEARNING = {
    render: function (screen, CLP) {
      if (screen === "assignments") return renderAssignments(CLP);
      if (screen === "results") return renderResults(CLP);
      return renderMaterials(CLP);
    },
    bindEvents: function (container, CLP) {
      var screen = CLP.state.screen;
      if (screen === "assignments") bindAssignments(container, CLP);
      else if (screen === "results") bindResults(container, CLP);
      else if (screen === "materials") bindMaterials(container, CLP);
    },
    openGrading: openGrading
  };
})();
