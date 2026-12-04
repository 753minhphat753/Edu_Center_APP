/* ============================================================================
   MÀN HÌNH VAI TRÒ: GIÁO VIÊN (HOẠT ĐỘNG CHO TOÀN BỘ GIÁO VIÊN & MỌI MÔN HỌC)
   Bao gồm 5 mục:
   1. Học liệu (Upload/Download tệp thật, xem trước PDF/Ảnh/Text, sửa, xóa, lọc)
   2. Bài tập (Upload/Download đề & đáp án .doc/.json/tệp gốc, nhập nhanh câu hỏi, sửa, xóa, giao lớp)
   3. Kết quả & nhận xét (Xem chi tiết từng câu, thống kê câu hay sai, chấm bài có ảnh/tệp, xuất CSV/Excel)
   4. Lớp dạy & Học sinh (Tạo lớp, thêm danh sách HS, điểm danh theo buổi, gửi thông báo & nhận xét)
   5. Chấm công của tôi (Thời gian thật, chấm/hủy công, lịch tuần/tháng, lịch tập huấn)
   ============================================================================ */

window.CLP_VIEWS = window.CLP_VIEWS || {};

(function () {
  function stripAccents(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, function (ch) { return ch === "đ" ? "d" : "D"; });
  }

  function parseQuickQuizText(raw) {
    var trimmed = (raw || "").trim();
    if (!trimmed) return [];

    // Hỗ trợ JSON nếu dán/tải từ file .json
    if (trimmed[0] === "[" || trimmed[0] === "{") {
      try {
        var parsedJson = JSON.parse(trimmed);
        var arr = Array.isArray(parsedJson) ? parsedJson : (parsedJson.questions || []);
        if (Array.isArray(arr) && arr.length) {
          return arr.filter(function (q) { return q && q.q; }).map(function (q) {
            var opts = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
            while (opts.length < 4) opts.push("Phương án " + ["A", "B", "C", "D"][opts.length]);
            return {
              q: String(q.q),
              options: opts,
              correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
              hints: Array.isArray(q.hints) ? q.hints.map(String).filter(Boolean) : [],
              solutionSteps: Array.isArray(q.solutionSteps) ? q.solutionSteps.map(String).filter(Boolean) : [],
              explanation: q.explanation ? String(q.explanation) : ""
            };
          });
        }
      } catch (e) {}
    }

    var lines = trimmed.replace(/\r\n/g, "\n").split("\n");
    var questions = [];
    var current = null;
    var lastSection = "q";
    var letterMap = { A: 0, B: 1, C: 2, D: 3 };

    function flushCurrent() {
      if (!current || !current.q.trim()) return;
      while (current.options.length < 4) {
        current.options.push("Phương án " + ["A", "B", "C", "D"][current.options.length]);
      }
      questions.push({
        q: current.q.trim(),
        options: current.options.slice(0, 4),
        correctIndex: current.correctIndex,
        hints: current.hints.filter(Boolean),
        solutionSteps: current.solutionSteps.filter(Boolean),
        explanation: current.explanation.trim()
      });
      current = null;
      lastSection = "q";
    }

    lines.forEach(function (rawLine) {
      var line = rawLine.trim();
      if (!line) return;
      var norm = stripAccents(line);

      var qMatch = norm.match(/^((?:Cau|Bai|Question|Q)\s*\d+\s*[:.)\-]?\s*)(.+)$/i) ||
        (!/^[A-D]\s*[.)]/i.test(norm) && norm.match(/^(\d+\s*[.)]\s+)(.+)$/));
      if (qMatch && !/^[A-D]\s*[.)]/i.test(norm)) {
        flushCurrent();
        current = { q: line.slice(qMatch[1].length).trim(), options: [], correctIndex: 0, hints: [], solutionSteps: [], explanation: "" };
        lastSection = "q";
        return;
      }

      if (!current) {
        current = { q: line, options: [], correctIndex: 0, hints: [], solutionSteps: [], explanation: "" };
        lastSection = "q";
        return;
      }

      var ansMatch = norm.match(/^(?:Dap an(?:\s*dung)?|DA|Answer)\s*[:\-]?\s*([A-D])\b/i);
      if (ansMatch) {
        current.correctIndex = letterMap[ansMatch[1].toUpperCase()] || 0;
        lastSection = "ans";
        return;
      }

      var hintMatch = norm.match(/^((?:Goi y(?:\s*\d+)?|Hint(?:\s*\d+)?)\s*[:.\-]\s*)(.+)$/i);
      if (hintMatch) {
        current.hints.push(line.slice(hintMatch[1].length).trim());
        lastSection = "hint";
        return;
      }

      var stepMatch = norm.match(/^((?:Buoc|Step)\s*\d+\s*[:.\-]\s*)(.+)$/i);
      if (stepMatch) {
        current.solutionSteps.push(line);
        lastSection = "step";
        return;
      }

      var expMatch = norm.match(/^((?:Giai thich|Loi giai|Huong dan|HD|Explanation)\s*[:\-]?\s*)(.+)$/i);
      if (expMatch) {
        current.explanation = line.slice(expMatch[1].length).trim();
        lastSection = "exp";
        return;
      }

      var optMatch = line.match(/^(\*?)\s*([A-D])\s*[.):]\s*(.+)$/i);
      if (optMatch) {
        var isStar = optMatch[1] === "*" || /\(\*\)$/.test(optMatch[3]) || /\*$/.test(optMatch[3]);
        var idx = letterMap[optMatch[2].toUpperCase()];
        var optText = optMatch[3].replace(/\s*\(\*\)\s*$/, "").replace(/\s*\*$/, "").trim();
        current.options[idx] = optText;
        if (isStar) current.correctIndex = idx;
        lastSection = "opt";
        return;
      }

      if (lastSection === "q" && current.options.length === 0) {
        current.q += " " + line;
      } else if (lastSection === "hint" && current.hints.length) {
        current.hints[current.hints.length - 1] += " " + line;
      } else if (lastSection === "step" && current.solutionSteps.length) {
        current.solutionSteps[current.solutionSteps.length - 1] += " " + line;
      } else if (current.explanation) {
        current.explanation += " " + line;
      }
    });

    flushCurrent();
    return questions;
  }

  function bindFileDropZone(zoneId, inputId, labelId, onFilePicked) {
    var zone = document.getElementById(zoneId);
    var input = document.getElementById(inputId);
    var label = document.getElementById(labelId);
    if (!zone || !input) return;

    function handleFile(file) {
      if (!file) return;
      if (label) {
        var sizeStr = window.CLP_STORAGE ? window.CLP_STORAGE.formatBytes(file.size) : "";
        label.innerHTML = "Đã chọn: <strong>" + window.CLP.esc(file.name) + "</strong>" + (sizeStr ? " (" + sizeStr + ")" : "");
      }
      if (typeof onFilePicked === "function") onFilePicked(file);
    }

    zone.addEventListener("click", function (e) {
      if (e.target !== input) input.click();
    });
    input.addEventListener("change", function () {
      if (input.files && input.files[0]) handleFile(input.files[0]);
    });
    zone.addEventListener("dragover", function (e) {
      e.preventDefault();
      zone.classList.add("is-dragover");
    });
    zone.addEventListener("dragleave", function () {
      zone.classList.remove("is-dragover");
    });
    zone.addEventListener("drop", function (e) {
      e.preventDefault();
      zone.classList.remove("is-dragover");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFile(e.dataTransfer.files[0]);
      }
    });
  }

  function getVisibleMaterialsForTeacher(CLP, teacher, scope) {
    var myClasses = CLP.getTeacherClasses(teacher).map(function (c) { return c.id; });
    return CLP.data.materials.filter(function (m) {
      if (m.subject !== teacher.subject) return false;
      if (scope === "my-classes") {
        return !m.classId || m.teacherId === teacher.id || myClasses.indexOf(m.classId) !== -1;
      }
      return true;
    });
  }

  function getClassOptionsForTeacher(CLP, teacher, selectedClassId, includeSharedOption) {
    var myClasses = CLP.getTeacherClasses(teacher);
    var otherSubjectClasses = CLP.data.classes.filter(function (c) {
      return c.subject === teacher.subject && c.teacherId !== teacher.id;
    });

    var html = "";
    if (includeSharedOption) {
      html += "<option value=''" + (selectedClassId === "" ? " selected" : "") + ">Dùng chung toàn môn " + CLP.esc(teacher.subject) + "</option>";
    }
    if (myClasses.length) {
      html += "<optgroup label='Lớp tôi phụ trách'>";
      myClasses.forEach(function (c) {
        html += "<option value='" + CLP.esc(c.id) + "'" + (selectedClassId === c.id ? " selected" : "") + ">Lớp " + CLP.esc(c.name) + " (" + CLP.esc(CLP.getBranchName(c.branchId)) + ")</option>";
      });
      html += "</optgroup>";
    }
    if (otherSubjectClasses.length) {
      html += "<optgroup label='Lớp khác cùng môn " + CLP.esc(teacher.subject) + "'>";
      otherSubjectClasses.forEach(function (c) {
        html += "<option value='" + CLP.esc(c.id) + "'" + (selectedClassId === c.id ? " selected" : "") + ">Lớp " + CLP.esc(c.name) + " (" + CLP.esc(CLP.getTeacherName(c.teacherId)) + ")</option>";
      });
      html += "</optgroup>";
    }
    return html;
  }

  window.CLP_VIEWS.teacher = {
    render: function (screen, CLP) {
      var bar = this.renderTeacherBar(CLP);
      var body = "";
      switch (screen) {
        case "materials":
          body = this.renderMaterials(CLP);
          break;
        case "assignments":
          body = this.renderAssignments(CLP);
          break;
        case "results":
          body = this.renderResults(CLP);
          break;
        case "my-classes":
          body = this.renderMyClasses(CLP);
          break;
        case "my-attendance":
          body = this.renderMyAttendance(CLP);
          break;
        default:
          body = this.renderMaterials(CLP);
      }
      return bar + body;
    },

    renderTeacherBar: function (CLP) {
      var teacher = CLP.getActiveTeacher();
      var myClasses = CLP.getTeacherClasses(teacher);
      var groupedOpts = CLP.data.branches.map(function (b) {
        var bTeachers = CLP.data.teachers.filter(function (t) { return t.branchId === b.id; });
        if (!bTeachers.length) return "";
        var opts = bTeachers.map(function (t) {
          var clsCount = CLP.getTeacherClasses(t).length;
          return "<option value='" + CLP.esc(t.id) + "'" + (t.id === teacher.id ? " selected" : "") + ">" +
            CLP.esc(t.name) + " – Môn " + CLP.esc(t.subject) + " (" + clsCount + " lớp)</option>";
        }).join("");
        return "<optgroup label='" + CLP.esc(b.name) + "'>" + opts + "</optgroup>";
      }).join("");

      var classNames = myClasses.length
        ? myClasses.map(function (c) { return c.name; }).join(", ")
        : "Chưa gán lớp (có thể tạo lớp ở mục Lớp dạy)";

      return (
        "<div class='branch-bar'>" +
          "<div class='branch-bar-left'>" +
            "<label class='form-label' for='teacher-active-select' style='margin:0;'>Giáo viên:</label>" +
            "<select class='form-control' id='teacher-active-select' style='width:auto; min-width:260px;'>" + groupedOpts + "</select>" +
            "<button type='button' class='btn btn-outline btn-sm' id='btn-quick-add-teacher'>+ Thêm giáo viên</button>" +
          "</div>" +
          "<div style='font-size:13px; color:var(--color-text-muted);'>" +
            "<span class='badge badge-primary' style='margin-right:6px;'>Môn " + CLP.esc(teacher.subject) + "</span>" +
            "<span>" + CLP.esc(CLP.getBranchName(teacher.branchId)) + " • Lớp: <strong>" + CLP.esc(classNames) + "</strong></span>" +
          "</div>" +
        "</div>"
      );
    },

    /* --------------------------------------------------------------------------
       1. HỌC LIỆU (UPLOAD / DOWNLOAD TỆP THẬT, XEM TRƯỚC, SỬA, XÓA)
       -------------------------------------------------------------------------- */
    renderMaterials: function (CLP) {
      var teacher = CLP.getActiveTeacher();
      var mySubject = teacher.subject;
      var f = CLP.state.teacherMaterialFilter || { scope: "subject", classId: "all", lesson: "all", query: "" };

      var subjectMaterials = getVisibleMaterialsForTeacher(CLP, teacher, f.scope || "subject");

      var classMap = {};
      var classList = [];
      CLP.getTeacherClasses(teacher).forEach(function (c) {
        if (!classMap[c.id]) {
          classMap[c.id] = true;
          classList.push(c);
        }
      });
      CLP.data.classes.forEach(function (c) {
        if (c.subject === mySubject && !classMap[c.id]) {
          classMap[c.id] = true;
          classList.push(c);
        }
      });

      var lessonSet = [];
      subjectMaterials.forEach(function (m) {
        var matchCls = f.classId === "all" || (f.classId === "__shared__" ? !m.classId : m.classId === f.classId);
        if (matchCls && m.lesson && lessonSet.indexOf(m.lesson) === -1) {
          lessonSet.push(m.lesson);
        }
      });

      var qLower = (f.query || "").trim().toLowerCase();
      var filtered = subjectMaterials.filter(function (m) {
        if (f.classId === "__shared__" && m.classId) return false;
        if (f.classId !== "all" && f.classId !== "__shared__" && m.classId !== f.classId) return false;
        if (f.lesson !== "all" && m.lesson !== f.lesson) return false;
        if (qLower) {
          var hay = ((m.title || "") + " " + (m.lesson || "") + " " + (m.fileName || "") + " " + (m.content || "")).toLowerCase();
          if (hay.indexOf(qLower) === -1) return false;
        }
        return true;
      });

      var classOpts =
        "<option value='all'" + (f.classId === "all" ? " selected" : "") + ">Tất cả lớp môn " + CLP.esc(mySubject) + "</option>" +
        "<option value='__shared__'" + (f.classId === "__shared__" ? " selected" : "") + ">Tài liệu dùng chung môn</option>" +
        classList.map(function (c) {
          var mine = c.teacherId === teacher.id ? " ★" : "";
          return "<option value='" + CLP.esc(c.id) + "'" + (f.classId === c.id ? " selected" : "") + ">Lớp " + CLP.esc(c.name) + mine + "</option>";
        }).join("");

      var lessonOpts = "<option value='all'>Tất cả chuyên đề / bài học</option>" +
        lessonSet.map(function (ls) {
          return "<option value='" + CLP.esc(ls) + "'" + (f.lesson === ls ? " selected" : "") + ">" + CLP.esc(ls) + "</option>";
        }).join("");

      var listHtml = filtered.map(function (m) {
        var sizeTag = m.fileSize && window.CLP_STORAGE ? " (" + window.CLP_STORAGE.formatBytes(m.fileSize) + ")" : "";
        var fileBadge = m.fileId
          ? "<span class='badge badge-success'>Tệp thật: " + CLP.esc(m.fileName) + sizeTag + "</span>"
          : (m.fileName ? "<span class='badge badge-gray'>Tài liệu: " + CLP.esc(m.fileName) + "</span>" : "");
        var linkBadge = m.externalUrl
          ? "<a href='" + CLP.esc(m.externalUrl) + "' target='_blank' rel='noopener noreferrer' class='badge badge-primary'>Mở liên kết ngoài ↗</a>"
          : "";

        return (
          "<div class='item-card'>" +
            "<div class='item-card-main'>" +
              "<div class='item-card-title'>" + CLP.esc(m.title) + "</div>" +
              "<div class='item-card-meta'>" +
                "<span class='badge badge-primary'>" + CLP.esc(m.subject) + "</span>" +
                "<span class='badge badge-gray'>" + (m.classId ? "Lớp " + CLP.esc(CLP.getClassName(m.classId)) : "Dùng chung môn") + "</span>" +
                (m.lesson ? "<span>" + CLP.esc(m.lesson) + "</span>" : "") +
                fileBadge +
                linkBadge +
                "<span>•</span>" +
                "<span>" + CLP.esc(CLP.getTeacherName(m.teacherId)) + " • " + CLP.esc(m.createdAt) + "</span>" +
              "</div>" +
              (m.content ? "<p class='item-card-desc'>" + CLP.esc(m.content.length > 160 ? m.content.slice(0, 160) + "..." : m.content) + "</p>" : "") +
            "</div>" +
            "<div class='item-card-actions'>" +
              "<button type='button' class='btn btn-outline btn-sm' data-view-material='" + CLP.esc(m.id) + "'>Xem</button>" +
              "<button type='button' class='btn btn-primary btn-sm' data-download-material='" + CLP.esc(m.id) + "'>Tải xuống</button>" +
              "<button type='button' class='btn btn-outline btn-sm' data-edit-material='" + CLP.esc(m.id) + "'>Sửa</button>" +
              "<button type='button' class='btn btn-danger-outline btn-sm' data-delete-material='" + CLP.esc(m.id) + "'>Xóa</button>" +
            "</div>" +
          "</div>"
        );
      }).join("");

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Học liệu môn " + CLP.esc(mySubject) + " (" + filtered.length + ")</h2>" +
            "<p class='page-desc'>Tải lên tệp bài giảng thật (PDF, Word, Slide, Ảnh...), xem trước, tải xuống và chia sẻ cho lớp học.</p>" +
          "</div>" +
          "<button type='button' class='btn btn-primary' id='btn-upload-material'>+ Tải lên học liệu</button>" +
        "</div>" +

        "<section class='card'>" +
          "<div class='toolbar' style='margin-bottom:16px;'>" +
            "<div class='form-group' style='flex:1; min-width:180px;'>" +
              "<label class='form-label' for='filter-mat-query'>Tìm kiếm học liệu</label>" +
              "<input class='form-control' type='text' id='filter-mat-query' value='" + CLP.esc(f.query || "") + "' placeholder='Nhập tên bài, chuyên đề, tên tệp...' />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='filter-mat-scope'>Phạm vi</label>" +
              "<select class='form-control' id='filter-mat-scope'>" +
                "<option value='subject'" + ((f.scope || "subject") === "subject" ? " selected" : "") + ">Kho chung môn " + CLP.esc(mySubject) + "</option>" +
                "<option value='my-classes'" + (f.scope === "my-classes" ? " selected" : "") + ">Chỉ lớp tôi phụ trách</option>" +
              "</select>" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='filter-mat-class'>Lớp học</label>" +
              "<select class='form-control' id='filter-mat-class'>" + classOpts + "</select>" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='filter-mat-lesson'>Chuyên đề / Bài học</label>" +
              "<select class='form-control' id='filter-mat-lesson'>" + lessonOpts + "</select>" +
            "</div>" +
            "<button type='button' class='btn btn-outline' id='btn-reset-mat-filter'>Đặt lại</button>" +
          "</div>" +

          "<div class='item-list'>" +
            (listHtml || "<div class='empty-state'>Chưa có học liệu môn " + CLP.esc(mySubject) + " khớp bộ lọc. Hãy bấm '+ Tải lên học liệu' để thêm mới.</div>") +
          "</div>" +
        "</section>"
      );
    },

    /* --------------------------------------------------------------------------
       2. BÀI TẬP (UPLOAD / DOWNLOAD ĐỀ & ĐÁP ÁN, NHẬP NHANH, SỬA, XÓA, GIAO LỚP)
       -------------------------------------------------------------------------- */
    renderAssignments: function (CLP) {
      var teacher = CLP.getActiveTeacher();
      var mySubject = teacher.subject;
      var f = CLP.state.teacherAssignmentFilter || { classId: "all", topic: "all", difficulty: "all", type: "all", query: "" };

      var myAssignments = CLP.data.assignments.filter(function (a) {
        return a.subject === mySubject;
      });

      var myClasses = CLP.getTeacherClasses(teacher);
      var branchSameSubject = CLP.data.classes.filter(function (c) {
        return c.subject === mySubject && c.branchId === teacher.branchId && c.teacherId !== teacher.id;
      });
      var filterClasses = myClasses.concat(branchSameSubject);

      var topics = [];
      myAssignments.forEach(function (a) {
        if (a.topic && topics.indexOf(a.topic) === -1) topics.push(a.topic);
      });

      var qLower = (f.query || "").trim().toLowerCase();
      var filtered = myAssignments.filter(function (a) {
        if (f.classId === "__unassigned__" && a.assignedClassIds.length > 0) return false;
        if (f.classId === "__extra__" && !a.isExtraPractice) return false;
        if (f.classId !== "all" && f.classId !== "__unassigned__" && f.classId !== "__extra__" && a.assignedClassIds.indexOf(f.classId) === -1) return false;
        if (f.topic !== "all" && a.topic !== f.topic) return false;
        if (f.difficulty !== "all" && a.difficulty !== f.difficulty) return false;
        if (f.type !== "all" && (a.type || "quiz") !== f.type) return false;
        if (qLower) {
          var hay = ((a.title || "") + " " + (a.topic || "") + " " + (a.fileName || "")).toLowerCase();
          if (hay.indexOf(qLower) === -1) return false;
        }
        return true;
      });

      var classOpts =
        "<option value='all'" + (f.classId === "all" ? " selected" : "") + ">Tất cả bài tập môn " + CLP.esc(mySubject) + "</option>" +
        "<option value='__extra__'" + (f.classId === "__extra__" ? " selected" : "") + ">Trong kho Luyện tập thêm</option>" +
        "<option value='__unassigned__'" + (f.classId === "__unassigned__" ? " selected" : "") + ">Chưa giao cho lớp nào</option>" +
        filterClasses.map(function (c) {
          return "<option value='" + CLP.esc(c.id) + "'" + (f.classId === c.id ? " selected" : "") + ">Đã giao: " + CLP.esc(c.name) + "</option>";
        }).join("");

      var topicOpts = "<option value='all'>Tất cả dạng bài</option>" + topics.map(function (tp) {
        return "<option value='" + CLP.esc(tp) + "'" + (f.topic === tp ? " selected" : "") + ">" + CLP.esc(tp) + "</option>";
      }).join("");

      var listHtml = filtered.map(function (a) {
        var diffClass = CLP.getDifficultyBadge(a.difficulty);
        var isEssay = a.type === "essay";
        var hasScaffolding = isEssay
          ? ((a.hints && a.hints.length) || (a.solutionSteps && a.solutionSteps.length))
          : (a.questions || []).some(function (q) { return (q.hints && q.hints.length) || (q.solutionSteps && q.solutionSteps.length); });
        var typeBadge = isEssay
          ? "<span class='badge badge-warning'>Tự luận</span>"
          : "<span class='badge badge-primary'>Trắc nghiệm (" + (a.questions ? a.questions.length : 0) + " câu)</span>";

        var assignedNames = a.assignedClassIds.length
          ? a.assignedClassIds.map(function (cid) { return CLP.getClassName(cid); }).join(", ")
          : "Chưa giao cho lớp nào";

        var attachBadge = a.fileId
          ? "<span class='badge badge-success'>Tệp đề: " + CLP.esc(a.fileName) + "</span>"
          : (a.fileName ? "<span class='badge badge-gray'>Tệp: " + CLP.esc(a.fileName) + "</span>" : "");

        return (
          "<div class='item-card'>" +
            "<div class='item-card-main'>" +
              "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
              "<div class='item-card-meta'>" +
                typeBadge +
                (hasScaffolding ? "<span class='badge badge-success'>Active Learning: Gợi ý & từng bước</span>" : "") +
                "<span class='badge badge-gray'>Dạng: " + CLP.esc(a.topic) + "</span>" +
                "<span class='badge " + diffClass + "'>" + CLP.esc(a.difficulty) + "</span>" +
                (a.isExtraPractice ? "<span class='badge badge-primary'>Luyện tập thêm</span>" : "") +
                (a.timeLimit ? "<span>⏱ " + a.timeLimit + " phút</span>" : "") +
                (a.dueDate ? "<span>Hạn: " + CLP.esc(a.dueDate) + "</span>" : "") +
                attachBadge +
              "</div>" +
              "<p class='item-card-desc'>Đã giao cho: <strong>" + CLP.esc(assignedNames) + "</strong></p>" +
            "</div>" +
            "<div class='item-card-actions'>" +
              "<button type='button' class='btn btn-outline btn-sm' data-view-assignment='" + CLP.esc(a.id) + "'>Xem & đáp án</button>" +
              "<button type='button' class='btn btn-primary btn-sm' data-download-ass='" + CLP.esc(a.id) + "'>Tải xuống</button>" +
              "<button type='button' class='btn btn-outline btn-sm' data-assign-class='" + CLP.esc(a.id) + "'>Giao lớp</button>" +
              "<button type='button' class='btn btn-outline btn-sm' data-edit-assignment='" + CLP.esc(a.id) + "'>Sửa</button>" +
              "<button type='button' class='btn btn-outline btn-sm' data-clone-assignment='" + CLP.esc(a.id) + "'>Nhân bản</button>" +
              "<button type='button' class='btn btn-danger-outline btn-sm' data-delete-assignment='" + CLP.esc(a.id) + "'>Xóa</button>" +
            "</div>" +
          "</div>"
        );
      }).join("");

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Bài tập môn " + CLP.esc(mySubject) + " (" + filtered.length + ")</h2>" +
            "<p class='page-desc'>Tạo/tải lên bài tập trắc nghiệm & tự luận, nhập nhanh câu hỏi từ Word/text, tải đề về máy và giao cho lớp.</p>" +
          "</div>" +
          "<button type='button' class='btn btn-primary' id='btn-add-assignment'>+ Thêm / Up bài tập</button>" +
        "</div>" +

        "<section class='card'>" +
          "<div class='toolbar' style='margin-bottom:16px;'>" +
            "<div class='form-group' style='flex:1; min-width:170px;'>" +
              "<label class='form-label' for='filter-ass-query'>Tìm bài tập</label>" +
              "<input class='form-control' type='text' id='filter-ass-query' value='" + CLP.esc(f.query || "") + "' placeholder='Tên bài tập, dạng bài...' />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='filter-ass-type'>Hình thức</label>" +
              "<select class='form-control' id='filter-ass-type'>" +
                "<option value='all'" + (f.type === "all" ? " selected" : "") + ">Tất cả</option>" +
                "<option value='quiz'" + (f.type === "quiz" ? " selected" : "") + ">Trắc nghiệm</option>" +
                "<option value='essay'" + (f.type === "essay" ? " selected" : "") + ">Tự luận</option>" +
              "</select>" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='filter-ass-topic'>Dạng bài</label>" +
              "<select class='form-control' id='filter-ass-topic'>" + topicOpts + "</select>" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='filter-ass-diff'>Mức độ</label>" +
              "<select class='form-control' id='filter-ass-diff'>" +
                "<option value='all'" + (f.difficulty === "all" ? " selected" : "") + ">Tất cả</option>" +
                "<option value='Dễ'" + (f.difficulty === "Dễ" ? " selected" : "") + ">Dễ</option>" +
                "<option value='Trung bình'" + (f.difficulty === "Trung bình" ? " selected" : "") + ">Trung bình</option>" +
                "<option value='Khó'" + (f.difficulty === "Khó" ? " selected" : "") + ">Khó</option>" +
              "</select>" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='filter-ass-class'>Phân loại / Lớp</label>" +
              "<select class='form-control' id='filter-ass-class'>" + classOpts + "</select>" +
            "</div>" +
            "<button type='button' class='btn btn-outline' id='btn-reset-ass-filter'>Đặt lại</button>" +
          "</div>" +

          "<div class='item-list'>" +
            (listHtml || "<div class='empty-state'>Không có bài tập nào khớp bộ lọc đang chọn.</div>") +
          "</div>" +
        "</section>"
      );
    },

    /* --------------------------------------------------------------------------
       3. KẾT QUẢ & NHẬN XÉT THEO BÀI TẬP ĐƯỢC GIAO CHO LỚP
       -------------------------------------------------------------------------- */
    renderResults: function (CLP) {
      var teacher = CLP.getActiveTeacher();
      var myClasses = CLP.getTeacherClasses(teacher);

      if (!myClasses.length) {
        return (
          "<div class='page-header'>" +
            "<div>" +
              "<h2 class='page-title'>Kết quả & nhận xét</h2>" +
              "<p class='page-desc'>Chấm điểm, xem chi tiết bài làm của học sinh và xuất bảng điểm.</p>" +
            "</div>" +
          "</div>" +
          "<section class='card'>" +
            "<div class='empty-state'>" +
              "Giáo viên <strong>" + CLP.esc(teacher.name) + "</strong> hiện chưa phụ trách lớp nào.<br/>" +
              "<button type='button' class='btn btn-primary btn-sm' style='margin-top:12px;' id='btn-go-my-classes'>Vào mục Lớp dạy & Học sinh để tạo lớp</button>" +
            "</div>" +
          "</section>"
        );
      }

      var selectedClassId = CLP.state.teacherResultClassId;
      if (!myClasses.some(function (c) { return c.id === selectedClassId; })) {
        selectedClassId = myClasses[0].id;
        CLP.state.teacherResultClassId = selectedClassId;
      }

      var classOptions = myClasses.map(function (c) {
        return "<option value='" + CLP.esc(c.id) + "'" + (c.id === selectedClassId ? " selected" : "") + ">Lớp " + CLP.esc(c.name) + " (" + CLP.esc(c.subject) + ")</option>";
      }).join("");

      var assignedToClass = CLP.data.assignments.filter(function (a) {
        return a.assignedClassIds.indexOf(selectedClassId) !== -1;
      });

      var selectedAssignmentId = CLP.state.teacherResultAssignmentId;
      var selectedAssignment = assignedToClass.find(function (a) { return a.id === selectedAssignmentId; }) || assignedToClass[0] || null;
      CLP.state.teacherResultAssignmentId = selectedAssignment ? selectedAssignment.id : null;

      var assignmentOpts = assignedToClass.length
        ? assignedToClass.map(function (a) {
            var label = a.title + (a.type === "essay" ? " [Tự luận]" : " [Trắc nghiệm]");
            return "<option value='" + CLP.esc(a.id) + "'" + (selectedAssignment && a.id === selectedAssignment.id ? " selected" : "") + ">" + CLP.esc(label) + "</option>";
          }).join("")
        : "<option value=''>-- Lớp này chưa được giao bài tập nào --</option>";

      var contentHtml = "";
      var analysisHtml = "";

      if (!selectedAssignment) {
        contentHtml =
          "<div class='empty-state'>" +
            "Lớp <strong>" + CLP.esc(CLP.getClassName(selectedClassId)) + "</strong> chưa có bài tập nào được giao. " +
            "Vui lòng vào mục <strong>Bài tập</strong> và bấm <strong>Giao lớp</strong> để chấm điểm & đánh giá." +
          "</div>";
      } else {
        var students = CLP.data.students.filter(function (s) { return s.classId === selectedClassId; });
        var submittedCount = 0;
        var gradedScores = [];

        var rows = students.map(function (st) {
          var sub = CLP.getSubmission(st.id, selectedAssignment.id);
          if (sub) submittedCount++;
          if (sub && typeof sub.score === "number") gradedScores.push(sub.score);

          var submitBadge = sub
            ? "<span class='badge badge-success'>Đã nộp (" + CLP.esc(sub.date) + ")</span>"
            : "<span class='badge badge-gray'>Chưa nộp</span>";
          if (sub && sub.fileId) {
            submitBadge += " <span class='badge badge-primary'>Có tệp đính kèm</span>";
          }

          var scoreDisplay = sub && typeof sub.score === "number"
            ? "<strong>" + sub.score.toFixed(1) + "</strong> / 10"
            : "<span style='color:var(--color-text-light);'>Chưa chấm</span>";

          var commentDisplay = sub && sub.teacherComment
            ? CLP.esc(sub.teacherComment)
            : "<span style='color:var(--color-text-light);'>Chưa có nhận xét</span>";

          return (
            "<tr>" +
              "<td><strong>" + CLP.esc(st.name) + "</strong><div style='font-size:12px; color:var(--color-text-light);'>" + CLP.esc(st.id) + "</div></td>" +
              "<td><div style='display:flex; flex-wrap:wrap; gap:4px;'>" + submitBadge + "</div></td>" +
              "<td style='white-space:nowrap;'>" + scoreDisplay + "</td>" +
              "<td style='min-width:140px; max-width:260px; font-size:13px;'>" + commentDisplay + "</td>" +
              "<td><button type='button' class='btn btn-primary btn-sm' data-grade-student='" + CLP.esc(st.id) + "'>Chấm & Xem</button></td>" +
            "</tr>"
          );
        }).join("");

        var avgClassScore = gradedScores.length
          ? (gradedScores.reduce(function (a, b) { return a + b; }, 0) / gradedScores.length).toFixed(1)
          : "–";
        var maxScore = gradedScores.length ? Math.max.apply(null, gradedScores).toFixed(1) : "–";
        var minScore = gradedScores.length ? Math.min.apply(null, gradedScores).toFixed(1) : "–";

        contentHtml =
          "<div class='stats-grid' style='margin-bottom:16px;'>" +
            "<div class='stat-card'><div class='stat-label'>Tỉ lệ nộp bài</div><div class='stat-value' style='font-size:22px;'>" + submittedCount + "/" + students.length + "</div></div>" +
            "<div class='stat-card'><div class='stat-label'>Đã chấm điểm</div><div class='stat-value' style='font-size:22px;'>" + gradedScores.length + "/" + students.length + "</div></div>" +
            "<div class='stat-card'><div class='stat-label'>Điểm trung bình</div><div class='stat-value' style='font-size:22px;'>" + avgClassScore + "</div></div>" +
            "<div class='stat-card'><div class='stat-label'>Cao nhất / Thấp nhất</div><div class='stat-value' style='font-size:22px;'>" + maxScore + " / " + minScore + "</div></div>" +
          "</div>" +
          "<div class='card-header'>" +
            "<div>" +
              "<h3 class='card-title'>" + CLP.esc(selectedAssignment.title) + "</h3>" +
              "<p style='font-size:13px; color:var(--color-text-light); margin-top:4px;'>" +
                "Hình thức: <strong>" + (selectedAssignment.type === "essay" ? "Tự luận" : "Trắc nghiệm") + "</strong> • " +
                "Lớp " + CLP.esc(CLP.getClassName(selectedClassId)) + " (" + students.length + " học sinh)" +
              "</p>" +
            "</div>" +
            "<div class='toolbar'>" +
              "<span class='badge " + CLP.getDifficultyBadge(selectedAssignment.difficulty) + "'>" + CLP.esc(selectedAssignment.difficulty) + "</span>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-export-grades-csv'>Xuất bảng điểm (.csv)</button>" +
            "</div>" +
          "</div>" +
          "<div class='table-wrap'>" +
            "<table class='data-table'>" +
              "<thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Điểm số</th><th>Đánh giá của giáo viên</th><th>Thao tác</th></tr></thead>" +
              "<tbody>" + (rows || "<tr><td colspan='5'>Lớp chưa có học sinh.</td></tr>") + "</tbody>" +
            "</table>" +
          "</div>";

        // Thống kê câu hay sai cho bài trắc nghiệm
        if (selectedAssignment.type !== "essay" && selectedAssignment.questions && selectedAssignment.questions.length) {
          var quizSubs = students.map(function (st) {
            return CLP.getSubmission(st.id, selectedAssignment.id);
          }).filter(function (s) {
            return s && Array.isArray(s.answers) && s.answers.length > 0;
          });

          if (quizSubs.length > 0) {
            var qStatsRows = selectedAssignment.questions.map(function (q, qIdx) {
              var rightCount = quizSubs.filter(function (s) { return s.answers[qIdx] === q.correctIndex; }).length;
              var pct = Math.round((rightCount / quizSubs.length) * 100);
              var barColor = pct < 60 ? "#dc2626" : (pct < 80 ? "#d97706" : "var(--color-primary)");
              return (
                "<div class='analysis-row'>" +
                  "<div style='min-width:66px; font-weight:600;'>Câu " + (qIdx + 1) + "</div>" +
                  "<div style='flex:2; min-width:160px; color:var(--color-text-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;' title='" + CLP.esc(q.q) + "'>" + CLP.esc(q.q) + "</div>" +
                  "<div class='analysis-bar-track'><div class='analysis-bar-fill' style='width:" + pct + "%; background:" + barColor + ";'></div></div>" +
                  "<div style='min-width:110px; text-align:right;'><strong>" + pct + "%</strong> (" + rightCount + "/" + quizSubs.length + " đúng)</div>" +
                "</div>"
              );
            }).join("");

            analysisHtml =
              "<section class='card'>" +
                "<div class='card-header'>" +
                  "<h3 class='card-title'>Thống kê tỷ lệ đúng theo từng câu hỏi</h3>" +
                  "<span class='badge badge-gray'>Tính trên " + quizSubs.length + " bài nộp</span>" +
                "</div>" +
                qStatsRows +
              "</section>";
          }
        }
      }

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Kết quả & nhận xét theo bài tập</h2>" +
            "<p class='page-desc'>Chọn lớp và bài tập đã giao để xem chi tiết bài làm, chấm điểm, thống kê câu hay sai và xuất Excel/CSV.</p>" +
          "</div>" +
        "</div>" +

        "<section class='card'>" +
          "<div class='toolbar' style='margin-bottom:18px;'>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='teacher-result-class'>1. Chọn lớp học</label>" +
              "<select class='form-control' id='teacher-result-class'>" + classOptions + "</select>" +
            "</div>" +
            "<div class='form-group' style='flex:1; min-width:240px;'>" +
              "<label class='form-label' for='teacher-result-assignment'>2. Chọn bài tập đã giao cho lớp</label>" +
              "<select class='form-control' id='teacher-result-assignment'>" + assignmentOpts + "</select>" +
            "</div>" +
          "</div>" +
          contentHtml +
        "</section>" +
        analysisHtml
      );
    },

    /* --------------------------------------------------------------------------
       4. LỚP DẠY & HỌC SINH (TẠO LỚP, QUẢN LÝ HS, ĐIỂM DANH, DẶN DÒ LỚP)
       -------------------------------------------------------------------------- */
    renderMyClasses: function (CLP) {
      var teacher = CLP.getActiveTeacher();
      var myClasses = CLP.getTeacherClasses(teacher);
      var selectedId = CLP.state.teacherClassSelectedId;
      if (!myClasses.some(function (c) { return c.id === selectedId; })) {
        selectedId = myClasses.length ? myClasses[0].id : null;
        CLP.state.teacherClassSelectedId = selectedId;
      }

      var selectorHtml = myClasses.map(function (c) {
        var count = CLP.data.students.filter(function (s) { return s.classId === c.id; }).length;
        var activeCls = c.id === selectedId ? " btn-primary" : " btn-outline";
        return "<button type='button' class='btn btn-sm" + activeCls + "' data-select-my-class='" + CLP.esc(c.id) + "'>" +
          CLP.esc(c.name) + " (" + count + " HS)</button>";
      }).join("");

      var detailHtml = "";
      var activeClass = myClasses.find(function (c) { return c.id === selectedId; });

      if (!activeClass) {
        detailHtml =
          "<section class='card'><div class='empty-state'>" +
            "Giáo viên <strong>" + CLP.esc(teacher.name) + "</strong> chưa có lớp nào. Bấm <strong>+ Tạo lớp dạy mới</strong> để bắt đầu." +
          "</div></section>";
      } else {
        var tab = CLP.state.teacherClassTab || "students";
        var students = CLP.data.students.filter(function (s) { return s.classId === activeClass.id; });
        var attLogs = (CLP.data.studentAttendance || []).filter(function (r) { return r.classId === activeClass.id; });
        var classAnnouncements = CLP.data.announcements.filter(function (a) { return a.classId === activeClass.id; });

        var tabHeader =
          "<div class='card-header'>" +
            "<div>" +
              "<h3 class='card-title'>Lớp " + CLP.esc(activeClass.name) + " • Môn " + CLP.esc(activeClass.subject) + "</h3>" +
              "<p style='font-size:13px; color:var(--color-text-light); margin-top:2px;'>" +
                CLP.esc(activeClass.schedule) + " • " + CLP.esc(activeClass.room) + " • " + activeClass.hoursPerSession + " giờ/buổi • Sĩ số: " + students.length + " HS" +
              "</p>" +
            "</div>" +
            "<div class='segmented-tabs'>" +
              "<button type='button' class='segmented-btn" + (tab === "students" ? " active" : "") + "' data-class-tab='students'>Học sinh (" + students.length + ")</button>" +
              "<button type='button' class='segmented-btn" + (tab === "attendance" ? " active" : "") + "' data-class-tab='attendance'>Điểm danh (" + attLogs.length + ")</button>" +
              "<button type='button' class='segmented-btn" + (tab === "announcements" ? " active" : "") + "' data-class-tab='announcements'>Thông báo lớp (" + classAnnouncements.length + ")</button>" +
            "</div>" +
          "</div>";

        var tabBody = "";
        if (tab === "students") {
          var studentRows = students.map(function (st) {
            var stats = CLP.getStudentLiveStats(st);
            var presentCount = 0;
            attLogs.forEach(function (log) {
              if (log.records && (log.records[st.id] === "present" || log.records[st.id] === "late")) presentCount++;
            });
            var attSummary = attLogs.length ? (presentCount + "/" + attLogs.length + " buổi") : "Chưa có";

            return (
              "<tr>" +
                "<td>" + CLP.esc(st.id) + "</td>" +
                "<td><strong>" + CLP.esc(st.name) + "</strong></td>" +
                "<td>" + CLP.esc(st.school || "") + "</td>" +
                "<td>" + CLP.esc(st.phone || "") + "</td>" +
                "<td>" + stats.completion + "%</td>" +
                "<td><strong>" + stats.avgScore + "</strong></td>" +
                "<td>" + attSummary + "</td>" +
                "<td style='white-space:nowrap;'>" +
                  "<button type='button' class='btn btn-outline btn-sm' data-write-note='" + CLP.esc(st.id) + "'>Nhận xét</button> " +
                  "<button type='button' class='btn btn-danger-outline btn-sm' data-remove-student='" + CLP.esc(st.id) + "'>Xóa</button>" +
                "</td>" +
              "</tr>"
            );
          }).join("");

          tabBody =
            "<div class='toolbar' style='justify-content:space-between; margin-bottom:14px;'>" +
              "<span style='font-size:13.5px; color:var(--color-text-muted);'>Quản lý danh sách học sinh, theo dõi điểm trung bình và gửi nhận xét cho Phụ huynh & Học sinh.</span>" +
              "<button type='button' class='btn btn-primary btn-sm' id='btn-add-class-students'>+ Thêm học sinh vào lớp</button>" +
            "</div>" +
            "<div class='table-wrap'>" +
              "<table class='data-table'>" +
                "<thead><tr><th>Mã</th><th>Họ và tên</th><th>Trường</th><th>SĐT</th><th>Hoàn thành</th><th>Điểm TB</th><th>Chuyên cần</th><th>Thao tác</th></tr></thead>" +
                "<tbody>" + (studentRows || "<tr><td colspan='8'>Chưa có học sinh trong lớp này.</td></tr>") + "</tbody>" +
              "</table>" +
            "</div>";
        } else if (tab === "attendance") {
          var attDate = CLP.state.teacherAttendanceDate || CLP.getTodayInfo().iso;
          var existingLog = attLogs.find(function (l) { return l.dateIso === attDate; });
          var recMap = existingLog ? existingLog.records : {};

          var attRows = students.map(function (st) {
            var curStatus = recMap[st.id] || "present";
            return (
              "<tr data-att-student='" + CLP.esc(st.id) + "'>" +
                "<td>" + CLP.esc(st.id) + "</td>" +
                "<td><strong>" + CLP.esc(st.name) + "</strong></td>" +
                "<td>" +
                  "<div class='attendance-status-group'>" +
                    "<button type='button' class='att-pill" + (curStatus === "present" ? " active-present" : "") + "' data-att-val='present'>Có mặt</button>" +
                    "<button type='button' class='att-pill" + (curStatus === "late" ? " active-late" : "") + "' data-att-val='late'>Đi muộn</button>" +
                    "<button type='button' class='att-pill" + (curStatus === "absent" ? " active-absent" : "") + "' data-att-val='absent'>Vắng</button>" +
                    "<button type='button' class='att-pill" + (curStatus === "excused" ? " active-excused" : "") + "' data-att-val='excused'>Có phép</button>" +
                  "</div>" +
                "</td>" +
              "</tr>"
            );
          }).join("");

          var historyBadges = attLogs.slice().sort(function (a, b) {
            return b.dateIso.localeCompare(a.dateIso);
          }).slice(0, 8).map(function (log) {
            var pCount = Object.keys(log.records || {}).filter(function (k) {
              return log.records[k] === "present" || log.records[k] === "late";
            }).length;
            return "<button type='button' class='btn btn-outline btn-sm' data-load-att-date='" + CLP.esc(log.dateIso) + "'>" +
              CLP.esc(CLP.isoToDisplay(log.dateIso)) + " (" + pCount + "/" + students.length + ")</button>";
          }).join("");

          tabBody =
            "<div class='toolbar' style='margin-bottom:14px;'>" +
              "<div class='form-group'>" +
                "<label class='form-label' for='cls-att-date'>Ngày điểm danh</label>" +
                "<input class='form-control' type='date' id='cls-att-date' value='" + CLP.esc(attDate) + "' />" +
              "</div>" +
              "<div class='form-group' style='flex:1; min-width:200px;'>" +
                "<label class='form-label' for='cls-att-note'>Ghi chú buổi học</label>" +
                "<input class='form-control' type='text' id='cls-att-note' value='" + CLP.esc(existingLog ? existingLog.note : "") + "' placeholder='VD: Ôn tập chương 2, kiểm tra 15 phút...' />" +
              "</div>" +
              "<button type='button' class='btn btn-outline' id='btn-mark-all-present'>Tất cả Có mặt</button>" +
              "<button type='button' class='btn btn-primary' id='btn-save-class-attendance'>Lưu điểm danh</button>" +
            "</div>" +
            "<div class='table-wrap' style='margin-bottom:16px;'>" +
              "<table class='data-table'>" +
                "<thead><tr><th>Mã HS</th><th>Học sinh</th><th>Trạng thái điểm danh</th></tr></thead>" +
                "<tbody>" + (attRows || "<tr><td colspan='3'>Chưa có học sinh để điểm danh.</td></tr>") + "</tbody>" +
              "</table>" +
            "</div>" +
            (historyBadges ? "<div><div class='form-label' style='margin-bottom:8px;'>Các buổi đã điểm danh (bấm để xem/sửa):</div><div class='toolbar'>" + historyBadges + "</div></div>" : "");
        } else {
          var annListHtml = classAnnouncements.map(function (a) {
            return (
              "<div class='item-card'>" +
                "<div class='item-card-main'>" +
                  "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
                  "<div class='item-card-meta'>" +
                    "<span class='badge badge-primary'>" + CLP.esc(a.category) + "</span>" +
                    "<span>" + CLP.esc(a.sender) + "</span>" +
                    "<span>•</span>" +
                    "<span>" + CLP.esc(a.createdAt) + "</span>" +
                  "</div>" +
                  "<p class='item-card-desc'>" + CLP.esc(a.content) + "</p>" +
                "</div>" +
                "<div class='item-card-actions'>" +
                  "<button type='button' class='btn btn-danger-outline btn-sm' data-delete-class-ann='" + CLP.esc(a.id) + "'>Xóa</button>" +
                "</div>" +
              "</div>"
            );
          }).join("");

          tabBody =
            "<div class='grid-2'>" +
              "<div>" +
                "<h4 style='font-size:14.5px; margin-bottom:10px;'>Gửi thông báo / dặn dò cho lớp " + CLP.esc(activeClass.name) + "</h4>" +
                "<form id='form-teacher-class-ann'>" +
                  "<div class='form-group' style='margin-bottom:10px;'>" +
                    "<label class='form-label'>Phân loại</label>" +
                    "<select class='form-control' id='t-ann-cat'>" +
                      "<option value='Dặn dò bài tập'>Dặn dò bài tập</option>" +
                      "<option value='Lịch học'>Thông báo lịch học / đổi phòng</option>" +
                      "<option value='Thông báo chung'>Thông báo chung</option>" +
                    "</select>" +
                  "</div>" +
                  "<div class='form-group' style='margin-bottom:10px;'>" +
                    "<label class='form-label'>Tiêu đề</label>" +
                    "<input class='form-control' type='text' id='t-ann-title' placeholder='VD: Nhắc ôn tập trước buổi kiểm tra' required />" +
                  "</div>" +
                  "<div class='form-group'>" +
                    "<label class='form-label'>Nội dung dặn dò</label>" +
                    "<textarea class='form-control' id='t-ann-content' placeholder='Học sinh sẽ thấy thông báo này ngay ở màn hình Bài học / Bài tập...' required></textarea>" +
                  "</div>" +
                  "<div class='form-actions'>" +
                    "<button type='submit' class='btn btn-primary btn-sm'>Gửi tới lớp</button>" +
                  "</div>" +
                "</form>" +
              "</div>" +
              "<div>" +
                "<h4 style='font-size:14.5px; margin-bottom:10px;'>Thông báo đã gửi (" + classAnnouncements.length + ")</h4>" +
                "<div class='item-list'>" + (annListHtml || "<div class='empty-state'>Chưa có thông báo nào cho lớp này.</div>") + "</div>" +
              "</div>" +
            "</div>";
        }

        detailHtml =
          "<section class='card'>" +
            tabHeader +
            tabBody +
          "</section>";
      }

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Lớp dạy & Học sinh của tôi</h2>" +
            "<p class='page-desc'>Quản lý danh sách lớp, thêm học sinh, điểm danh buổi học, viết nhận xét và gửi thông báo tới học sinh.</p>" +
          "</div>" +
          "<button type='button' class='btn btn-primary' id='btn-create-teacher-class'>+ Tạo lớp dạy mới</button>" +
        "</div>" +
        (myClasses.length ? "<div class='toolbar'>" + selectorHtml + "</div>" : "") +
        detailHtml
      );
    },

    /* --------------------------------------------------------------------------
       5. CHẤM CÔNG THEO THỜI GIAN THẬT & LỊCH TUẦN / THÁNG
       -------------------------------------------------------------------------- */
    renderMyAttendance: function (CLP) {
      var teacher = CLP.getActiveTeacher();
      var today = CLP.getTodayInfo();
      var todayEvents = CLP.getTeacherEventsForDate(teacher.id, today.dateObj);
      var todayTeaching = todayEvents.filter(function (e) { return e.kind === "teaching"; });
      var todayTraining = todayEvents.filter(function (e) { return e.kind === "training"; });

      var notifySummary = todayTeaching.length > 0
        ? "Hôm nay (" + today.weekdayLabel + ", " + today.display + ") bạn có " + todayTeaching.length + " lớp cần dạy" +
          (todayTraining.length ? " và " + todayTraining.length + " lịch tập huấn." : ".")
        : "Hôm nay (" + today.weekdayLabel + ", " + today.display + ") bạn không có lớp giảng dạy nào.";

      var todayHtml = todayTeaching.length
        ? todayTeaching.map(function (ev) {
            var checkinKey = today.iso + "_" + teacher.id + "_" + ev.id;
            var legacyKey = today.iso + "_" + ev.id;
            var checkedTime = CLP.data.attendance.todayCheckins[checkinKey] || (teacher.id === "GV01" ? CLP.data.attendance.todayCheckins[legacyKey] : null);
            var statusBlock = checkedTime
              ? "<span class='badge badge-success'>Đã chấm công lúc " + CLP.esc(checkedTime) + "</span>" +
                "<button type='button' class='btn btn-outline btn-sm' data-undo-checkin-ev='" + CLP.esc(ev.id) + "'>Hủy</button>"
              : "<button type='button' class='btn btn-primary btn-sm' data-checkin-ev='" + CLP.esc(ev.id) + "'>Chấm công</button>";

            return (
              "<div class='item-card'>" +
                "<div class='item-card-main'>" +
                  "<div class='item-card-title'>" + CLP.esc(ev.title) + " • " + CLP.esc(ev.timeSlot) + "</div>" +
                  "<div class='item-card-meta'>" +
                    "<span class='badge badge-primary'>" + ev.hours + " giờ</span>" +
                    "<span>" + CLP.esc(ev.room) + "</span>" +
                    "<span>•</span>" +
                    "<span>Ngày " + CLP.esc(today.display) + "</span>" +
                  "</div>" +
                  "<p class='item-card-desc'>Nội dung dự kiến: " + CLP.esc(ev.lessonTitle) + "</p>" +
                "</div>" +
                "<div class='item-card-actions'>" +
                  "<button type='button' class='btn btn-outline btn-sm' data-goto-att-class='" + CLP.esc(ev.classId) + "'>Điểm danh HS</button>" +
                  statusBlock +
                "</div>" +
              "</div>"
            );
          }).join("")
        : "<div class='empty-state'>Không có buổi dạy nào trong ngày hôm nay. Bạn có thể bấm '+ Thêm lịch dạy' bên dưới để thêm buổi dạy bù.</div>";

      var calMode = CLP.state.teacherCalendarMode || "week";
      var calOffset = CLP.state.teacherCalendarOffset || 0;
      var calDates = [];
      var calRangeLabel = "";

      if (calMode === "week") {
        calDates = CLP.getWeekDates(calOffset);
        calRangeLabel = "Tuần: " + CLP.dateToDisplay(calDates[0]) + " – " + CLP.dateToDisplay(calDates[6]);
      } else {
        var mInfo = CLP.getMonthDatesInfo(calOffset);
        calDates = mInfo.dates;
        calRangeLabel = mInfo.label;
      }

      var scheduleRowsHtml = "";
      calDates.forEach(function (dObj) {
        var dIso = CLP.dateToIso(dObj);
        var events = CLP.getTeacherEventsForDate(teacher.id, dObj);
        if (calMode === "month" && events.length === 0 && dIso !== today.iso) return;

        var isToday = dIso === today.iso;
        var eventsHtml = events.length
          ? events.map(function (ev) {
              if (ev.kind === "training") {
                return (
                  "<div class='schedule-event-item is-training'>" +
                    "<div>" +
                      "<span class='badge badge-warning' style='margin-right:6px;'>Tập huấn (Quản lý)</span>" +
                      "<strong>" + CLP.esc(ev.title) + "</strong> • " + CLP.esc(ev.timeSlot) +
                      "<div style='font-size:12.5px; color:var(--color-text-muted); margin-top:2px;'>Địa điểm: " + CLP.esc(ev.location) + " • Người gửi: " + CLP.esc(ev.sender) + "</div>" +
                    "</div>" +
                  "</div>"
                );
              }
              return (
                "<div class='schedule-event-item'>" +
                  "<div>" +
                    "<strong>" + CLP.esc(ev.title) + "</strong> • " + CLP.esc(ev.timeSlot) + " (" + ev.hours + " giờ)" +
                    (ev.adjusted ? " <span class='badge badge-primary'>Đã điều chỉnh</span>" : "") +
                    "<div style='font-size:12.5px; color:var(--color-text-muted); margin-top:2px;'>" + CLP.esc(ev.room) + " • " + CLP.esc(ev.lessonTitle) + "</div>" +
                  "</div>" +
                  "<button type='button' class='btn btn-outline btn-sm' data-adjust-date='" + CLP.esc(dIso) + "' data-adjust-ev='" + CLP.esc(ev.id) + "'>Điều chỉnh</button>" +
                "</div>"
              );
            }).join("")
          : "<div style='font-size:13px; color:var(--color-text-light);'>Không có lịch dạy hoặc tập huấn.</div>";

        scheduleRowsHtml +=
          "<div class='schedule-day-row" + (isToday ? " is-today" : "") + "'>" +
            "<div class='schedule-day-header'>" +
              "<span>" + CLP.esc(CLP.getWeekdayLabel(dObj)) + ", " + CLP.esc(CLP.dateToDisplay(dObj)) + "</span>" +
              (isToday ? "<span class='badge badge-primary'>Hôm nay</span>" : "") +
            "</div>" +
            "<div class='schedule-events'>" + eventsHtml + "</div>" +
          "</div>";
      });

      var curMonthRecords = (CLP.data.attendance.monthlyRecords[today.monthKey] && CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id]) || [];
      var totalHours = curMonthRecords.reduce(function (sum, item) { return sum + (item.hours || 1.5); }, 0);
      var rate = CLP.data.center.hourlyRate || 50000;
      var estimatedSalary = totalHours * rate;

      var myHistory = CLP.data.attendance.teacherHistory.filter(function (h) {
        return (h.teacherId || "GV01") === teacher.id;
      });
      var historyRows = myHistory.map(function (h) {
        return (
          "<tr>" +
            "<td>" + CLP.esc(h.date) + "</td>" +
            "<td><strong>Lớp " + CLP.esc(h.className) + "</strong></td>" +
            "<td>" + CLP.esc(h.timeSlot) + "</td>" +
            "<td>" + (h.hours || 1.5) + " giờ</td>" +
            "<td><span class='badge badge-success'>Đã chấm công (" + CLP.esc(h.checkedInTime) + ")</span></td>" +
          "</tr>"
        );
      }).join("");

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Chấm công & Lịch dạy của " + CLP.esc(teacher.name) + "</h2>" +
            "<p class='page-desc'>Theo dõi ngày giờ thực tế, chấm công ca dạy và xem lịch tuần/tháng (bao gồm lịch tập huấn từ quản lý).</p>" +
          "</div>" +
        "</div>" +

        "<div class='alert-banner'>" +
          "<div>" +
            "<div class='alert-banner-title'>" + CLP.esc(notifySummary) + "</div>" +
            "<div class='alert-banner-sub'>Đồng hồ hệ thống hiện tại: <strong>" + CLP.esc(today.timeStr) + "</strong> • Tháng " + (today.dateObj.getMonth() + 1) + "/" + today.dateObj.getFullYear() + ": Đã chấm <strong>" + curMonthRecords.length + " buổi (" + totalHours + " giờ)</strong> • Lương tạm tính: <strong>" + CLP.formatCurrency(estimatedSalary) + "</strong></div>" +
          "</div>" +
        "</div>" +

        "<section class='card'>" +
          "<div class='card-header'>" +
            "<h3 class='card-title'>Chấm công buổi dạy hôm nay (" + CLP.esc(today.display) + ")</h3>" +
          "</div>" +
          "<div class='item-list'>" + todayHtml + "</div>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'>" +
            "<div>" +
              "<h3 class='card-title'>Lịch dạy & Lịch tập huấn</h3>" +
              "<p style='font-size:13px; color:var(--color-text-light); margin-top:2px;'>" + CLP.esc(calRangeLabel) + "</p>" +
            "</div>" +
            "<div class='toolbar'>" +
              "<div class='segmented-tabs'>" +
                "<button type='button' class='segmented-btn" + (calMode === "week" ? " active" : "") + "' data-cal-mode='week'>Theo tuần</button>" +
                "<button type='button' class='segmented-btn" + (calMode === "month" ? " active" : "") + "' data-cal-mode='month'>Theo tháng</button>" +
              "</div>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-cal-prev'>← Trước</button>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-cal-today'>Hôm nay</button>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-cal-next'>Sau →</button>" +
              "<button type='button' class='btn btn-primary btn-sm' id='btn-add-schedule'>+ Thêm lịch dạy</button>" +
            "</div>" +
          "</div>" +
          "<div class='schedule-days'>" +
            (scheduleRowsHtml || "<div class='empty-state'>Chưa có lịch dạy hoặc tập huấn nào trong khoảng thời gian này.</div>") +
          "</div>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'>" +
            "<h3 class='card-title'>Nhật ký đã chấm công gần đây</h3>" +
            "<span class='badge badge-primary'>Tổng tháng này: " + curMonthRecords.length + " buổi (" + totalHours + " giờ)</span>" +
          "</div>" +
          "<div class='table-wrap'>" +
            "<table class='data-table'>" +
              "<thead><tr><th>Ngày dạy</th><th>Lớp</th><th>Ca học</th><th>Thời lượng</th><th>Trạng thái</th></tr></thead>" +
              "<tbody>" + (historyRows || "<tr><td colspan='5'>Chưa có lịch sử chấm công.</td></tr>") + "</tbody>" +
            "</table>" +
          "</div>" +
        "</section>"
      );
    },

    /* --------------------------------------------------------------------------
       MODAL DÙNG CHUNG: THÊM / SỬA HỌC LIỆU (CÓ UPLOAD TỆP THẬT)
       -------------------------------------------------------------------------- */
    openMaterialModal: function (CLP, teacher, existingMat) {
      var isEdit = Boolean(existingMat);
      var subjectMaterials = CLP.data.materials.filter(function (m) { return m.subject === teacher.subject; });
      var lessons = [];
      subjectMaterials.forEach(function (m) {
        if (m.lesson && lessons.indexOf(m.lesson) === -1) lessons.push(m.lesson);
      });

      var myClasses = CLP.getTeacherClasses(teacher);
      var defaultClassId = existingMat
        ? (existingMat.classId || "")
        : (myClasses.length ? myClasses[0].id : "");

      var classOpts = getClassOptionsForTeacher(CLP, teacher, defaultClassId, true);
      var lessonDatalist = lessons.map(function (ls) {
        return "<option value='" + CLP.esc(ls) + "'></option>";
      }).join("");

      var existingFileNote = existingMat && existingMat.fileName
        ? "<div class='file-attached-bar' id='mat-existing-file-bar'>" +
            "<span>Tệp hiện tại: <strong>" + CLP.esc(existingMat.fileName) + "</strong>" +
              (existingMat.fileId ? " <span class='badge badge-success'>Tệp thật</span>" : " <span class='badge badge-gray'>Mẫu</span>") +
            "</span>" +
            "<label style='font-size:12.5px; cursor:pointer;'><input type='checkbox' id='mat-clear-file' /> Gỡ tệp</label>" +
          "</div>"
        : "";

      var linkedAssOpts = "<option value=''>-- Không gắn trực tiếp (tự gợi ý theo lớp) --</option>" +
        CLP.data.assignments.filter(function (a) { return a.subject === teacher.subject; }).map(function (a) {
          var sel = existingMat && existingMat.linkedAssignmentId === a.id ? " selected" : "";
          return "<option value='" + CLP.esc(a.id) + "'" + sel + ">" + CLP.esc(a.title) + "</option>";
        }).join("");

      CLP.openModal(
        isEdit ? "Sửa học liệu" : "Tải lên học liệu môn " + teacher.subject,
        "<form id='modal-form-material'>" +
          "<div style='display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;'>" +
            "<div class='form-group'>" +
              "<label class='form-label'>Môn học</label>" +
              "<input class='form-control' type='text' value='" + CLP.esc(teacher.subject) + "' disabled />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='up-class'>Áp dụng cho lớp</label>" +
              "<select class='form-control' id='up-class'>" + classOpts + "</select>" +
            "</div>" +
          "</div>" +
          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label' for='up-lesson'>Bài học / Chuyên đề</label>" +
            "<input class='form-control' type='text' id='up-lesson' list='mat-lesson-suggestions' value='" + CLP.esc(existingMat ? existingMat.lesson : "") + "' placeholder='VD: Chương 1: Số tự nhiên' required />" +
            "<datalist id='mat-lesson-suggestions'>" + lessonDatalist + "</datalist>" +
          "</div>" +
          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label' for='up-title'>Tên bài giảng / tài liệu</label>" +
            "<input class='form-control' type='text' id='up-title' value='" + CLP.esc(existingMat ? existingMat.title : "") + "' placeholder='VD: Bài 3: Ước chung lớn nhất (Toán 6)' required />" +
          "</div>" +
          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label'>Tải lên tệp bài giảng từ máy (PDF, Ảnh, Slide, Word, Audio, Video...)</label>" +
            existingFileNote +
            "<div class='file-drop-zone' id='mat-drop-zone'>" +
              "<input type='file' id='mat-file-input' accept='.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.gif,.txt,.mp3,.mp4,.zip' />" +
              "<div id='mat-file-label'>Bấm để chọn tệp hoặc kéo thả tệp vào đây (khuyên dùng PDF hoặc Ảnh để HS xem trực tiếp)</div>" +
            "</div>" +
          "</div>" +
          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label' for='up-url'>Hoặc gắn đường dẫn tài liệu ngoài (Google Drive, YouTube, Canva... - tùy chọn)</label>" +
            "<input class='form-control' type='url' id='up-url' value='" + CLP.esc(existingMat && existingMat.externalUrl ? existingMat.externalUrl : "") + "' placeholder='https://...' />" +
          "</div>" +
          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label' for='up-linked-ass'>Gắn bài tập thực hành Active Learning sau khi xem bài (tùy chọn)</label>" +
            "<select class='form-control' id='up-linked-ass'>" + linkedAssOpts + "</select>" +
          "</div>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='up-content'>Nội dung tóm tắt / Kiến thức trọng tâm</label>" +
            "<textarea class='form-control' id='up-content' placeholder='Nhập tóm tắt kiến thức trọng tâm để học sinh tự ôn lại cùng file bài giảng...'>" + CLP.esc(existingMat ? existingMat.content : "") + "</textarea>" +
          "</div>" +
          "<div class='form-actions'>" +
            "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
            "<button type='submit' class='btn btn-primary' id='btn-save-material'>" + (isEdit ? "Lưu thay đổi" : "Tải lên & Lưu") + "</button>" +
          "</div>" +
        "</form>"
      );

      var pickedFile = null;
      bindFileDropZone("mat-drop-zone", "mat-file-input", "mat-file-label", function (file) {
        pickedFile = file;
        var titleInput = document.getElementById("up-title");
        if (titleInput && !titleInput.value.trim()) {
          titleInput.value = file.name.replace(/\.[^.]+$/, "");
        }
      });

      document.getElementById("modal-form-material").addEventListener("submit", function (e) {
        e.preventDefault();
        var title = document.getElementById("up-title").value.trim();
        var lesson = document.getElementById("up-lesson").value.trim();
        var classId = document.getElementById("up-class").value;
        var externalUrl = document.getElementById("up-url").value.trim();
        var linkedAssId = document.getElementById("up-linked-ass") ? document.getElementById("up-linked-ass").value : "";
        var content = document.getElementById("up-content").value.trim();
        var clearOldFile = document.getElementById("mat-clear-file") ? document.getElementById("mat-clear-file").checked : false;
        if (!title) return;

        var submitBtn = document.getElementById("btn-save-material");
        submitBtn.disabled = true;
        submitBtn.textContent = "Đang lưu...";

        var filePromise = pickedFile && window.CLP_STORAGE
          ? window.CLP_STORAGE.saveFile(pickedFile, CLP.data)
          : Promise.resolve(null);

        filePromise.then(function (fileMeta) {
          if (isEdit) {
            if ((fileMeta || clearOldFile) && existingMat.fileId && window.CLP_STORAGE) {
              window.CLP_STORAGE.deleteFile(existingMat.fileId, CLP.data);
            }
            existingMat.title = title;
            existingMat.classId = classId;
            existingMat.lesson = lesson;
            existingMat.externalUrl = externalUrl;
            existingMat.linkedAssignmentId = linkedAssId || "";
            existingMat.content = content || "Tài liệu môn " + teacher.subject + ".";
            if (fileMeta) {
              existingMat.fileId = fileMeta.fileId;
              existingMat.fileName = fileMeta.fileName;
              existingMat.fileSize = fileMeta.fileSize;
              existingMat.fileType = fileMeta.fileType;
            } else if (clearOldFile) {
              delete existingMat.fileId;
              existingMat.fileName = "";
              delete existingMat.fileSize;
              delete existingMat.fileType;
            }
          } else {
            CLP.data.materials.unshift({
              id: CLP.nextId("HL", CLP.data.materials),
              title: title,
              subject: teacher.subject,
              classId: classId,
              lesson: lesson,
              fileId: fileMeta ? fileMeta.fileId : null,
              fileName: fileMeta ? fileMeta.fileName : "",
              fileSize: fileMeta ? fileMeta.fileSize : 0,
              fileType: fileMeta ? fileMeta.fileType : "",
              externalUrl: externalUrl,
              linkedAssignmentId: linkedAssId || "",
              createdAt: CLP.getTodayDateStr(),
              teacherId: teacher.id,
              content: content || "Tài liệu môn " + teacher.subject + " do " + teacher.name + " tải lên."
            });
          }

          CLP.save();
          CLP.closeModal();
          CLP.showToast(isEdit ? "Đã cập nhật học liệu." : "Đã tải lên học liệu mới cho môn " + teacher.subject + ".");
          CLP.renderCurrent();
        }).catch(function (err) {
          submitBtn.disabled = false;
          submitBtn.textContent = isEdit ? "Lưu thay đổi" : "Tải lên & Lưu";
          CLP.showToast(err.message || "Không thể lưu tệp đính kèm.");
        });
      });
    },

    /* --------------------------------------------------------------------------
       MODAL DÙNG CHUNG: THÊM / SỬA BÀI TẬP (TRẮC NGHIỆM & TỰ LUẬN + NHẬP NHANH + FILE)
       -------------------------------------------------------------------------- */
    openAssignmentModal: function (CLP, teacher, existingAss) {
      var isEdit = Boolean(existingAss);
      var myClasses = CLP.getTeacherClasses(teacher);
      var branchSameSubject = CLP.data.classes.filter(function (c) {
        return c.subject === teacher.subject && c.branchId === teacher.branchId && c.teacherId !== teacher.id;
      });
      var availableClasses = myClasses.concat(branchSameSubject);

      var curAssigned = existingAss ? existingAss.assignedClassIds : [];
      var classCheckboxes = availableClasses.length
        ? availableClasses.map(function (c) {
            var checked = curAssigned.indexOf(c.id) !== -1 ? " checked" : "";
            return (
              "<label class='quiz-option' style='padding:7px 10px;'>" +
                "<input type='checkbox' name='new-ass-cls' value='" + CLP.esc(c.id) + "'" + checked + " />" +
                "<span>Lớp " + CLP.esc(c.name) + "</span>" +
              "</label>"
            );
          }).join("")
        : "<span style='font-size:13px; color:var(--color-text-light);'>Chưa có lớp cho môn này (bạn vẫn có thể lưu vào kho bài tập và giao sau).</span>";

      var curType = existingAss ? (existingAss.type || "quiz") : "quiz";
      var curDueIso = existingAss && existingAss.dueDate ? CLP.displayToIso(existingAss.dueDate) : CLP.getTodayInfo().iso;
      var topicSuggestions = [];
      CLP.data.assignments.forEach(function (a) {
        if (a.subject === teacher.subject && a.topic && topicSuggestions.indexOf(a.topic) === -1) {
          topicSuggestions.push(a.topic);
        }
      });

      function buildQuestionBlock(idx, qData) {
        var qText = qData ? qData.q : "";
        var opts = qData && qData.options ? qData.options : ["", "", "", ""];
        var correctIdx = qData && typeof qData.correctIndex === "number" ? qData.correctIndex : 0;
        var hintsTxt = qData && Array.isArray(qData.hints) ? qData.hints.join("\n") : "";
        var stepsTxt = qData && Array.isArray(qData.solutionSteps) ? qData.solutionSteps.join("\n") : "";
        var exp = qData && qData.explanation ? qData.explanation : "";

        return (
          "<div class='question-builder-box' data-q-block='" + idx + "'>" +
            "<div class='question-builder-header'>" +
              "<span class='q-num-label' style='font-weight:600; font-size:13px;'>Câu hỏi " + (idx + 1) + "</span>" +
              "<button type='button' class='btn btn-danger-outline btn-sm' data-remove-q>Xóa câu</button>" +
            "</div>" +
            "<input class='form-control q-text' type='text' value='" + CLP.esc(qText) + "' placeholder='Nhập nội dung câu hỏi...' style='margin-bottom:8px;' />" +
            "<div style='display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:6px; margin-bottom:8px;'>" +
              "<input class='form-control q-opt-0' type='text' value='" + CLP.esc(opts[0] || "") + "' placeholder='Đáp án A' />" +
              "<input class='form-control q-opt-1' type='text' value='" + CLP.esc(opts[1] || "") + "' placeholder='Đáp án B' />" +
              "<input class='form-control q-opt-2' type='text' value='" + CLP.esc(opts[2] || "") + "' placeholder='Đáp án C' />" +
              "<input class='form-control q-opt-3' type='text' value='" + CLP.esc(opts[3] || "") + "' placeholder='Đáp án D' />" +
            "</div>" +
            "<div style='display:grid; grid-template-columns:130px 1fr; gap:8px; margin-bottom:8px;'>" +
              "<select class='form-control q-correct'>" +
                "<option value='0'" + (correctIdx === 0 ? " selected" : "") + ">Đúng: A</option>" +
                "<option value='1'" + (correctIdx === 1 ? " selected" : "") + ">Đúng: B</option>" +
                "<option value='2'" + (correctIdx === 2 ? " selected" : "") + ">Đúng: C</option>" +
                "<option value='3'" + (correctIdx === 3 ? " selected" : "") + ">Đúng: D</option>" +
              "</select>" +
              "<input class='form-control q-exp' type='text' value='" + CLP.esc(exp) + "' placeholder='Tóm tắt kết luận / đáp án...' />" +
            "</div>" +
            "<div style='display:grid; grid-template-columns:1fr 1fr; gap:8px;'>" +
              "<div>" +
                "<label class='form-label' style='font-size:12px;'>Gợi ý từng phần (mỗi dòng 1 gợi ý)</label>" +
                "<textarea class='form-control q-hints' style='min-height:66px; font-size:12.5px;' placeholder='Dòng 1: Gợi ý hướng tư duy...\nDòng 2: Gợi ý công thức / dữ kiện...'>" + CLP.esc(hintsTxt) + "</textarea>" +
              "</div>" +
              "<div>" +
                "<label class='form-label' style='font-size:12px;'>Lời giải từng bước Step-by-Step (mỗi dòng 1 bước)</label>" +
                "<textarea class='form-control q-steps' style='min-height:66px; font-size:12.5px;' placeholder='Bước 1: ...\nBước 2: ...\nBước 3: Kết luận...'>" + CLP.esc(stepsTxt) + "</textarea>" +
              "</div>" +
            "</div>" +
          "</div>"
        );
      }

      var initialQuestions = (existingAss && existingAss.questions && existingAss.questions.length)
        ? existingAss.questions
        : [null];
      var qBlocksHtml = initialQuestions.map(function (q, i) {
        return buildQuestionBlock(i, q);
      }).join("");

      var curPromptFileNote = existingAss && existingAss.fileName
        ? "<div class='file-attached-bar'>" +
            "<span>Tệp đề hiện tại: <strong>" + CLP.esc(existingAss.fileName) + "</strong></span>" +
            "<label style='font-size:12.5px; cursor:pointer;'><input type='checkbox' id='ass-clear-file' /> Gỡ tệp</label>" +
          "</div>"
        : "";

      var curSolFileNote = existingAss && existingAss.solutionFileName
        ? "<div class='file-attached-bar'>" +
            "<span>Tệp đáp án hiện tại: <strong>" + CLP.esc(existingAss.solutionFileName) + "</strong></span>" +
            "<label style='font-size:12.5px; cursor:pointer;'><input type='checkbox' id='ass-clear-sol-file' /> Gỡ tệp</label>" +
          "</div>"
        : "";

      CLP.openModal(
        (isEdit ? "Chỉnh sửa bài tập" : "Thêm / Up bài tập mới") + " (Môn " + teacher.subject + ")",
        "<form id='modal-form-ass'>" +
          "<div style='display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;'>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='new-ass-type'>Hình thức bài tập</label>" +
              "<select class='form-control' id='new-ass-type'>" +
                "<option value='quiz'" + (curType === "quiz" ? " selected" : "") + ">Trắc nghiệm (tạo hoặc nhập câu hỏi)</option>" +
                "<option value='essay'" + (curType === "essay" ? " selected" : "") + ">Tự luận (up file đề / yêu cầu viết)</option>" +
              "</select>" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='new-ass-diff'>Mức độ khó</label>" +
              "<select class='form-control' id='new-ass-diff'>" +
                "<option value='Dễ'" + (existingAss && existingAss.difficulty === "Dễ" ? " selected" : "") + ">Dễ</option>" +
                "<option value='Trung bình'" + (!existingAss || existingAss.difficulty === "Trung bình" ? " selected" : "") + ">Trung bình</option>" +
                "<option value='Khó'" + (existingAss && existingAss.difficulty === "Khó" ? " selected" : "") + ">Khó</option>" +
              "</select>" +
            "</div>" +
          "</div>" +
          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label' for='new-ass-title'>Tên bộ bài tập</label>" +
            "<input class='form-control' type='text' id='new-ass-title' value='" + CLP.esc(existingAss ? existingAss.title : "") + "' placeholder='VD: Luyện tập hệ thức Vi-ét' required />" +
          "</div>" +
          "<div style='display:grid; grid-template-columns:1fr 140px 120px; gap:10px; margin-bottom:12px;'>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='new-ass-topic'>Dạng bài / Chuyên đề</label>" +
              "<input class='form-control' type='text' id='new-ass-topic' list='ass-topic-suggestions' value='" + CLP.esc(existingAss ? existingAss.topic : (topicSuggestions[0] || "Tổng hợp")) + "' required />" +
              "<datalist id='ass-topic-suggestions'>" + topicSuggestions.map(function (tp) { return "<option value='" + CLP.esc(tp) + "'></option>"; }).join("") + "</datalist>" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='new-ass-due'>Hạn nộp</label>" +
              "<input class='form-control' type='date' id='new-ass-due' value='" + CLP.esc(curDueIso) + "' />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label' for='new-ass-limit'>Phút (0=tự do)</label>" +
              "<input class='form-control' type='number' min='0' step='5' id='new-ass-limit' value='" + (existingAss && existingAss.timeLimit ? existingAss.timeLimit : 0) + "' />" +
            "</div>" +
          "</div>" +

          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label'>Giao cho lớp</label>" +
            "<div style='display:flex; gap:8px; flex-wrap:wrap; margin-bottom:8px;'>" + classCheckboxes + "</div>" +
            "<label class='quiz-option' style='padding:7px 10px;'>" +
              "<input type='checkbox' id='new-ass-extra'" + (!existingAss || existingAss.isExtraPractice ? " checked" : "") + " />" +
              "<span style='font-size:13px;'>Hiển thị trong kho <strong>Luyện tập thêm</strong> của học sinh</span>" +
            "</label>" +
          "</div>" +

          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label'>Tải lên tệp đề bài đính kèm (PDF, Word, Ảnh... - dùng được cho cả Trắc nghiệm & Tự luận)</label>" +
            curPromptFileNote +
            "<div class='file-drop-zone' id='ass-drop-zone'>" +
              "<input type='file' id='ass-file-input' accept='.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.txt,.zip' />" +
              "<div id='ass-file-label'>Bấm để chọn tệp đề bài hoặc kéo thả vào đây (tùy chọn)</div>" +
            "</div>" +
          "</div>" +

          "<div class='form-group' style='margin-bottom:12px;'>" +
            "<label class='form-label' for='new-ass-url'>Liên kết đề bài ngoài (tùy chọn)</label>" +
            "<input class='form-control' type='url' id='new-ass-url' value='" + CLP.esc(existingAss && existingAss.externalUrl ? existingAss.externalUrl : "") + "' placeholder='https://...' />" +
          "</div>" +

          "<div id='wrap-quiz-builder' class='" + (curType === "essay" ? "hidden" : "") + "'>" +
            "<div style='display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:8px;'>" +
              "<span class='form-label' style='margin:0;'>Danh sách câu hỏi trắc nghiệm</span>" +
              "<div class='toolbar'>" +
                "<button type='button' class='btn btn-outline btn-sm' id='btn-toggle-quick-import'>Nhập nhanh từ Word/Text/JSON</button>" +
                "<button type='button' class='btn btn-outline btn-sm' id='btn-add-q-row'>+ Thêm câu hỏi</button>" +
              "</div>" +
            "</div>" +
            "<div id='quick-import-panel' class='quick-import-box hidden'>" +
              "<div style='display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;'>" +
                "<strong style='font-size:13px;'>Dán danh sách câu hỏi hoặc chọn file (.txt / .json)</strong>" +
                "<div class='toolbar'>" +
                  "<button type='button' class='btn btn-outline btn-sm' id='btn-dl-sample-import'>Tải mẫu (.txt)</button>" +
                  "<label class='btn btn-outline btn-sm' style='margin:0;'>Chọn file .txt/.json<input type='file' id='input-import-quiz-file' accept='.txt,.json' style='display:none;' /></label>" +
                "</div>" +
              "</div>" +
              "<textarea class='form-control' id='quick-import-text' style='min-height:110px; font-size:13px;' placeholder='Câu 1: Thủ đô của Việt Nam là?\nA. TP.HCM\nB. Hà Nội\nC. Đà Nẵng\nD. Huế\nĐáp án: B\nGiải thích: Hà Nội là thủ đô.'></textarea>" +
              "<div style='display:flex; justify-content:flex-end; gap:8px; margin-top:8px;'>" +
                "<button type='button' class='btn btn-primary btn-sm' id='btn-parse-quick-import'>Phân tích & thêm câu hỏi</button>" +
              "</div>" +
            "</div>" +
            "<div id='q-builder-list'>" + qBlocksHtml + "</div>" +
          "</div>" +

          "<div id='wrap-essay-builder' class='" + (curType === "essay" ? "" : "hidden") + "'>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label' for='new-ass-prompt'>Đề bài / Yêu cầu tự luận</label>" +
              "<textarea class='form-control' id='new-ass-prompt' placeholder='Nhập nội dung đề bài tự luận cho học sinh...'>" + CLP.esc(existingAss ? (existingAss.essayPrompt || "") : "") + "</textarea>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label' for='new-ass-hints'>Gợi ý từng phần cho học sinh (Active Learning – mỗi dòng 1 gợi ý)</label>" +
              "<textarea class='form-control' id='new-ass-hints' style='min-height:80px;' placeholder='Gợi ý 1: Xác định đại lượng cần tìm...\nGợi ý 2: Áp dụng tính chất / công thức...'>" + CLP.esc(existingAss && Array.isArray(existingAss.hints) ? existingAss.hints.join("\n") : "") + "</textarea>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label' for='new-ass-steps'>Lời giải từng bước Step-by-Step (mỗi dòng 1 bước)</label>" +
              "<textarea class='form-control' id='new-ass-steps' style='min-height:90px;' placeholder='Bước 1: Đặt ẩn và điều kiện...\nBước 2: Thiết lập phép tính...\nBước 3: Kết luận...'>" + CLP.esc(existingAss && Array.isArray(existingAss.solutionSteps) ? existingAss.solutionSteps.join("\n") : "") + "</textarea>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label' for='new-ass-solution'>Kết luận cuối / Đáp án tham khảo</label>" +
              "<textarea class='form-control' id='new-ass-solution' placeholder='Nhập kết luận cuối cùng hoặc hướng dẫn chấm...'>" + CLP.esc(existingAss ? (existingAss.essaySolution || "") : "") + "</textarea>" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label'>Tệp hướng dẫn giải / Đáp án đính kèm (tùy chọn)</label>" +
              curSolFileNote +
              "<div class='file-drop-zone' id='ass-sol-drop-zone'>" +
                "<input type='file' id='ass-sol-file-input' accept='.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt' />" +
                "<div id='ass-sol-file-label'>Bấm hoặc kéo thả tệp đáp án tham khảo vào đây</div>" +
              "</div>" +
            "</div>" +
          "</div>" +

          "<div class='form-actions'>" +
            "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
            "<button type='submit' class='btn btn-primary' id='btn-save-ass'>" + (isEdit ? "Lưu thay đổi" : "Lưu bài tập") + "</button>" +
          "</div>" +
        "</form>"
      );

      var pickedPromptFile = null;
      var pickedSolFile = null;
      bindFileDropZone("ass-drop-zone", "ass-file-input", "ass-file-label", function (file) {
        pickedPromptFile = file;
        var titleInput = document.getElementById("new-ass-title");
        if (titleInput && !titleInput.value.trim()) {
          titleInput.value = file.name.replace(/\.[^.]+$/, "");
        }
      });
      bindFileDropZone("ass-sol-drop-zone", "ass-sol-file-input", "ass-sol-file-label", function (file) {
        pickedSolFile = file;
      });

      var typeSel = document.getElementById("new-ass-type");
      var wrapQuiz = document.getElementById("wrap-quiz-builder");
      var wrapEssay = document.getElementById("wrap-essay-builder");
      typeSel.addEventListener("change", function () {
        var isEssay = typeSel.value === "essay";
        wrapQuiz.classList.toggle("hidden", isEssay);
        wrapEssay.classList.toggle("hidden", !isEssay);
      });

      var qList = document.getElementById("q-builder-list");
      function renumberQuestions() {
        qList.querySelectorAll("[data-q-block]").forEach(function (blk, idx) {
          var lbl = blk.querySelector(".q-num-label");
          if (lbl) lbl.textContent = "Câu hỏi " + (idx + 1);
        });
      }

      qList.addEventListener("click", function (e) {
        var rmBtn = e.target.closest("[data-remove-q]");
        if (!rmBtn) return;
        var blocks = qList.querySelectorAll("[data-q-block]");
        if (blocks.length <= 1) {
          CLP.showToast("Cần giữ ít nhất 1 khung câu hỏi.");
          return;
        }
        rmBtn.closest("[data-q-block]").remove();
        renumberQuestions();
      });

      document.getElementById("btn-add-q-row").addEventListener("click", function () {
        var nextIdx = qList.querySelectorAll("[data-q-block]").length;
        qList.insertAdjacentHTML("beforeend", buildQuestionBlock(nextIdx, null));
      });

      // Nhập nhanh câu hỏi
      var quickPanel = document.getElementById("quick-import-panel");
      document.getElementById("btn-toggle-quick-import").addEventListener("click", function () {
        quickPanel.classList.toggle("hidden");
      });

      document.getElementById("btn-dl-sample-import").addEventListener("click", function () {
        if (!window.CLP_STORAGE) return;
        var sample =
          "Câu 1: Kết quả của phép tính 2³ . 2² bằng:\nA. 2⁶\nB. 2⁵\nC. 4⁵\nD. 2¹\nĐáp án: B\n" +
          "Gợi ý 1: Hai lũy thừa có cùng cơ số là 2.\n" +
          "Gợi ý 2: Khi nhân hai lũy thừa cùng cơ số, giữ nguyên cơ số và cộng các số mũ.\n" +
          "Bước 1: Áp dụng công thức a^m . a^n = a^(m+n).\n" +
          "Bước 2: Cộng số mũ 3 + 2 = 5 => 2⁵.\n" +
          "Giải thích: 2³ . 2² = 2^(3+2) = 2⁵.\n\n" +
          "Câu 2: Số tự nhiên liền sau số 999 là:\nA. 998\nB. 1000\nC. 1001\nD. 990\nĐáp án: B\n" +
          "Gợi ý 1: Số liền sau lớn hơn số đã cho 1 đơn vị.\n" +
          "Bước 1: Lấy 999 + 1 = 1000.\n" +
          "Giải thích: 999 + 1 = 1000.";
        window.CLP_STORAGE.triggerDownload(new Blob([sample], { type: "text/plain;charset=utf-8" }), "Mau_Nhap_Nhanh_ActiveLearning.txt");
      });

      document.getElementById("input-import-quiz-file").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          document.getElementById("quick-import-text").value = reader.result || "";
        };
        reader.readAsText(f, "utf-8");
      });

      document.getElementById("btn-parse-quick-import").addEventListener("click", function () {
        var raw = document.getElementById("quick-import-text").value;
        var parsed = parseQuickQuizText(raw);
        if (!parsed.length) {
          CLP.showToast("Không nhận diện được câu hỏi. Hãy kiểm tra định dạng Câu 1 / A. / B. / Đáp án.");
          return;
        }
        // Nếu ô đầu tiên đang trống thì xóa ô trống trước khi chèn
        var existingBlocks = qList.querySelectorAll("[data-q-block]");
        if (existingBlocks.length === 1 && !existingBlocks[0].querySelector(".q-text").value.trim()) {
          existingBlocks[0].remove();
        }
        parsed.forEach(function (q) {
          var idx = qList.querySelectorAll("[data-q-block]").length;
          qList.insertAdjacentHTML("beforeend", buildQuestionBlock(idx, q));
        });
        renumberQuestions();
        quickPanel.classList.add("hidden");
        CLP.showToast("Đã nhập " + parsed.length + " câu hỏi vào danh sách.");
      });

      document.getElementById("modal-form-ass").addEventListener("submit", function (e) {
        e.preventDefault();
        var assTypeVal = typeSel.value;
        var title = document.getElementById("new-ass-title").value.trim();
        var topic = document.getElementById("new-ass-topic").value.trim() || "Tổng hợp";
        var diff = document.getElementById("new-ass-diff").value;
        var dueIso = document.getElementById("new-ass-due").value;
        var dueDate = dueIso ? CLP.isoToDisplay(dueIso) : CLP.getTodayDateStr();
        var timeLimit = parseInt(document.getElementById("new-ass-limit").value, 10) || 0;
        var isExtra = document.getElementById("new-ass-extra").checked;
        var externalUrl = document.getElementById("new-ass-url").value.trim();
        if (!title) return;

        var assignedIds = [];
        document.querySelectorAll("input[name='new-ass-cls']:checked").forEach(function (cb) {
          assignedIds.push(cb.value);
        });

        var collectedQuestions = [];
        if (assTypeVal === "quiz") {
          qList.querySelectorAll("[data-q-block]").forEach(function (blk) {
            var qText = blk.querySelector(".q-text").value.trim();
            if (!qText) return;
            var hintsRaw = blk.querySelector(".q-hints") ? blk.querySelector(".q-hints").value : "";
            var stepsRaw = blk.querySelector(".q-steps") ? blk.querySelector(".q-steps").value : "";
            var hintsArr = hintsRaw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            var stepsArr = stepsRaw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            collectedQuestions.push({
              q: qText,
              options: [
                blk.querySelector(".q-opt-0").value.trim() || "Phương án A",
                blk.querySelector(".q-opt-1").value.trim() || "Phương án B",
                blk.querySelector(".q-opt-2").value.trim() || "Phương án C",
                blk.querySelector(".q-opt-3").value.trim() || "Phương án D"
              ],
              correctIndex: parseInt(blk.querySelector(".q-correct").value, 10) || 0,
              hints: hintsArr,
              solutionSteps: stepsArr,
              explanation: blk.querySelector(".q-exp").value.trim() || (stepsArr.length ? stepsArr[stepsArr.length - 1] : "Theo hướng dẫn của giáo viên.")
            });
          });
          if (!collectedQuestions.length) {
            CLP.showToast("Vui lòng nhập ít nhất 1 câu hỏi trắc nghiệm.");
            return;
          }
        }

        var saveBtn = document.getElementById("btn-save-ass");
        saveBtn.disabled = true;
        saveBtn.textContent = "Đang lưu...";

        var clearPromptFile = document.getElementById("ass-clear-file") ? document.getElementById("ass-clear-file").checked : false;
        var clearSolFile = document.getElementById("ass-clear-sol-file") ? document.getElementById("ass-clear-sol-file").checked : false;

        var p1 = pickedPromptFile && window.CLP_STORAGE
          ? window.CLP_STORAGE.saveFile(pickedPromptFile, CLP.data)
          : Promise.resolve(null);
        var p2 = pickedSolFile && window.CLP_STORAGE
          ? window.CLP_STORAGE.saveFile(pickedSolFile, CLP.data)
          : Promise.resolve(null);

        Promise.all([p1, p2]).then(function (results) {
          var promptMeta = results[0];
          var solMeta = results[1];

          var target = existingAss || {
            id: CLP.nextId("BT", CLP.data.assignments),
            teacherId: teacher.id
          };

          if (isEdit) {
            if ((promptMeta || clearPromptFile) && target.fileId && window.CLP_STORAGE) {
              window.CLP_STORAGE.deleteFile(target.fileId, CLP.data);
            }
            if ((solMeta || clearSolFile) && target.solutionFileId && window.CLP_STORAGE) {
              window.CLP_STORAGE.deleteFile(target.solutionFileId, CLP.data);
            }
          }

          target.type = assTypeVal;
          target.title = title;
          target.subject = teacher.subject;
          target.topic = topic;
          target.difficulty = diff;
          target.assignedClassIds = assignedIds;
          target.isExtraPractice = isExtra;
          target.dueDate = dueDate;
          target.timeLimit = timeLimit;
          target.externalUrl = externalUrl;

          if (promptMeta) {
            target.fileId = promptMeta.fileId;
            target.fileName = promptMeta.fileName;
            target.fileSize = promptMeta.fileSize;
            target.fileType = promptMeta.fileType;
          } else if (clearPromptFile) {
            delete target.fileId;
            target.fileName = "";
            delete target.fileSize;
            delete target.fileType;
          }

          if (assTypeVal === "quiz") {
            target.questions = collectedQuestions;
          } else {
            target.questions = [];
            target.essayPrompt = document.getElementById("new-ass-prompt").value.trim() || "Xem chi tiết đề bài trong tệp đính kèm.";
            var essayHintsRaw = document.getElementById("new-ass-hints") ? document.getElementById("new-ass-hints").value : "";
            var essayStepsRaw = document.getElementById("new-ass-steps") ? document.getElementById("new-ass-steps").value : "";
            target.hints = essayHintsRaw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            target.solutionSteps = essayStepsRaw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            target.essaySolution = document.getElementById("new-ass-solution").value.trim() || "Giáo viên chấm trực tiếp theo bài nộp của học sinh.";
            if (solMeta) {
              target.solutionFileId = solMeta.fileId;
              target.solutionFileName = solMeta.fileName;
            } else if (clearSolFile) {
              delete target.solutionFileId;
              target.solutionFileName = "";
            }
          }

          if (!isEdit) {
            CLP.data.assignments.unshift(target);
          }

          CLP.save();
          CLP.closeModal();
          CLP.showToast(isEdit ? "Đã cập nhật bài tập." : "Đã thêm bộ bài tập mới.");
          CLP.renderCurrent();
        }).catch(function (err) {
          saveBtn.disabled = false;
          saveBtn.textContent = isEdit ? "Lưu thay đổi" : "Lưu bài tập";
          CLP.showToast(err.message || "Lỗi khi lưu tệp bài tập.");
        });
      });
    },

    /* --------------------------------------------------------------------------
       XỬ LÝ SỰ KIỆN CHO MÀN HÌNH GIÁO VIÊN
       -------------------------------------------------------------------------- */
    bindEvents: function (container, CLP) {
      var teacher = CLP.getActiveTeacher();
      var self = this;

      // Chuyển đổi giáo viên đang thao tác (hỗ trợ mọi GV & mọi môn)
      var teacherSel = container.querySelector("#teacher-active-select");
      if (teacherSel) {
        teacherSel.addEventListener("change", function () {
          CLP.setActiveTeacher(teacherSel.value);
        });
      }

      // Thêm nhanh giáo viên mới với bất kỳ môn học nào
      var btnQuickTeacher = container.querySelector("#btn-quick-add-teacher");
      if (btnQuickTeacher) {
        btnQuickTeacher.addEventListener("click", function () {
          var branchOpts = CLP.data.branches.map(function (b) {
            return "<option value='" + CLP.esc(b.id) + "'" + (b.id === teacher.branchId ? " selected" : "") + ">" + CLP.esc(b.name) + "</option>";
          }).join("");
          var subjDatalist = (CLP.data.subjects || []).map(function (s) {
            return "<option value='" + CLP.esc(s) + "'></option>";
          }).join("");

          CLP.openModal(
            "Thêm giáo viên mới",
            "<form id='modal-form-quick-teacher'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Chi nhánh</label>" +
                "<select class='form-control' id='qt-branch'>" + branchOpts + "</select>" +
              "</div>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Họ và tên giáo viên</label>" +
                "<input class='form-control' type='text' id='qt-name' placeholder='VD: Thầy Nguyễn Văn Hùng' required />" +
              "</div>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Môn giảng dạy (có thể nhập môn bất kỳ)</label>" +
                "<input class='form-control' type='text' id='qt-subject' list='qt-subj-list' placeholder='VD: Toán, Văn, Tiếng Anh, Vật lý, Tin học...' required />" +
                "<datalist id='qt-subj-list'>" + subjDatalist + "</datalist>" +
              "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Số điện thoại</label>" +
                "<input class='form-control' type='text' id='qt-phone' placeholder='VD: 0909 111 222' />" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Tạo & Chuyển sang giáo viên này</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-quick-teacher").addEventListener("submit", function (e) {
            e.preventDefault();
            var name = document.getElementById("qt-name").value.trim();
            var subj = document.getElementById("qt-subject").value.trim();
            var branchId = document.getElementById("qt-branch").value;
            var phone = document.getElementById("qt-phone").value.trim();
            if (!name || !subj) return;

            if (CLP.data.subjects.indexOf(subj) === -1) {
              CLP.data.subjects.push(subj);
            }
            var newId = CLP.nextId("GV", CLP.data.teachers);
            CLP.data.teachers.push({
              id: newId,
              branchId: branchId,
              name: name,
              subject: subj,
              phone: phone || "Đang cập nhật",
              email: newId.toLowerCase() + "@clp.local",
              note: "Giáo viên môn " + subj
            });

            CLP.closeModal();
            CLP.setActiveTeacher(newId);
            CLP.showToast("Đã thêm giáo viên " + name + " (Môn " + subj + ").");
          });
        });
      }

      // 1. HỌC LIỆU: Bộ lọc, Tìm kiếm, Xem, Tải xuống, Sửa, Xóa, Upload
      var matQuery = container.querySelector("#filter-mat-query");
      var matScope = container.querySelector("#filter-mat-scope");
      var matCls = container.querySelector("#filter-mat-class");
      var matLes = container.querySelector("#filter-mat-lesson");
      var resetMatBtn = container.querySelector("#btn-reset-mat-filter");

      if (matScope && matCls && matLes && matQuery) {
        var applyMatFilter = function (resetLesson) {
          CLP.state.teacherMaterialFilter = {
            scope: matScope.value,
            classId: matCls.value,
            lesson: resetLesson ? "all" : matLes.value,
            query: matQuery.value
          };
          CLP.renderCurrent();
        };
        matScope.addEventListener("change", function () { applyMatFilter(true); });
        matCls.addEventListener("change", function () { applyMatFilter(true); });
        matLes.addEventListener("change", function () { applyMatFilter(false); });
        matQuery.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); applyMatFilter(false); }
        });
        matQuery.addEventListener("change", function () { applyMatFilter(false); });
      }
      if (resetMatBtn) {
        resetMatBtn.addEventListener("click", function () {
          CLP.state.teacherMaterialFilter = { scope: "subject", classId: "all", lesson: "all", query: "" };
          CLP.renderCurrent();
        });
      }

      var btnUpload = container.querySelector("#btn-upload-material");
      if (btnUpload) {
        btnUpload.addEventListener("click", function () {
          self.openMaterialModal(CLP, teacher, null);
        });
      }

      container.querySelectorAll("[data-view-material]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-view-material");
          var mat = CLP.data.materials.find(function (m) { return m.id === mid; });
          if (!mat) return;

          CLP.openModal(
            mat.title,
            "<div>" +
              "<div class='item-card-meta' style='margin-bottom:14px;'>" +
                "<span class='badge badge-primary'>" + CLP.esc(mat.subject) + "</span>" +
                "<span class='badge badge-gray'>" + (mat.classId ? "Lớp " + CLP.esc(CLP.getClassName(mat.classId)) : "Dùng chung môn") + "</span>" +
                (mat.lesson ? "<span>" + CLP.esc(mat.lesson) + "</span>" : "") +
                "<span>• " + CLP.esc(CLP.getTeacherName(mat.teacherId)) + "</span>" +
              "</div>" +
              (mat.externalUrl ? "<p style='margin-bottom:10px;'><strong>Liên kết:</strong> <a href='" + CLP.esc(mat.externalUrl) + "' target='_blank' rel='noopener noreferrer'>" + CLP.esc(mat.externalUrl) + "</a></p>" : "") +
              (mat.fileId ? "<div id='mat-preview-mount' style='margin-bottom:12px;'></div>" : (mat.fileName ? "<p style='font-size:13px; color:var(--color-text-light); margin-bottom:10px;'>Tệp tài liệu: <strong>" + CLP.esc(mat.fileName) + "</strong></p>" : "")) +
              "<div class='quiz-explanation' style='white-space:pre-line; line-height:1.6;'>" + CLP.esc(mat.content) + "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-primary' id='modal-btn-dl-mat'>Tải xuống học liệu</button>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
              "</div>" +
            "</div>"
          );

          if (mat.fileId && window.CLP_STORAGE) {
            window.CLP_STORAGE.mountFilePreview(document.getElementById("mat-preview-mount"), mat.fileId, CLP.data, CLP.esc);
          }
          document.getElementById("modal-btn-dl-mat").addEventListener("click", function () {
            CLP.downloadMaterialFile(mat);
          });
        });
      });

      container.querySelectorAll("[data-download-material]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-download-material");
          var mat = CLP.data.materials.find(function (m) { return m.id === mid; });
          if (mat) CLP.downloadMaterialFile(mat);
        });
      });

      container.querySelectorAll("[data-edit-material]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-edit-material");
          var mat = CLP.data.materials.find(function (m) { return m.id === mid; });
          if (mat) self.openMaterialModal(CLP, teacher, mat);
        });
      });

      container.querySelectorAll("[data-delete-material]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-delete-material");
          var idx = CLP.data.materials.findIndex(function (m) { return m.id === mid; });
          if (idx === -1) return;
          var mat = CLP.data.materials[idx];
          if (!window.confirm("Xóa học liệu \"" + mat.title + "\"?")) return;
          if (mat.fileId && window.CLP_STORAGE) {
            window.CLP_STORAGE.deleteFile(mat.fileId, CLP.data);
          }
          CLP.data.materials.splice(idx, 1);
          CLP.save();
          CLP.showToast("Đã xóa học liệu.");
          CLP.renderCurrent();
        });
      });

      // 2. BÀI TẬP: Bộ lọc, Tìm kiếm, Thêm/Up, Download, Xem, Giao lớp, Sửa, Nhân bản, Xóa
      var assQuery = container.querySelector("#filter-ass-query");
      var assType = container.querySelector("#filter-ass-type");
      var assTopic = container.querySelector("#filter-ass-topic");
      var assDiff = container.querySelector("#filter-ass-diff");
      var assClass = container.querySelector("#filter-ass-class");
      var resetAssBtn = container.querySelector("#btn-reset-ass-filter");

      if (assType && assTopic && assDiff && assClass && assQuery) {
        var updateAssFilter = function () {
          CLP.state.teacherAssignmentFilter = {
            query: assQuery.value,
            type: assType.value,
            topic: assTopic.value,
            difficulty: assDiff.value,
            classId: assClass.value
          };
          CLP.renderCurrent();
        };
        assType.addEventListener("change", updateAssFilter);
        assTopic.addEventListener("change", updateAssFilter);
        assDiff.addEventListener("change", updateAssFilter);
        assClass.addEventListener("change", updateAssFilter);
        assQuery.addEventListener("change", updateAssFilter);
        assQuery.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); updateAssFilter(); }
        });
      }
      if (resetAssBtn) {
        resetAssBtn.addEventListener("click", function () {
          CLP.state.teacherAssignmentFilter = { classId: "all", topic: "all", difficulty: "all", type: "all", query: "" };
          CLP.renderCurrent();
        });
      }

      var btnAddAss = container.querySelector("#btn-add-assignment");
      if (btnAddAss) {
        btnAddAss.addEventListener("click", function () {
          self.openAssignmentModal(CLP, teacher, null);
        });
      }

      container.querySelectorAll("[data-edit-assignment]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-edit-assignment");
          var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
          if (a) self.openAssignmentModal(CLP, teacher, a);
        });
      });

      container.querySelectorAll("[data-clone-assignment]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-clone-assignment");
          var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
          if (!a) return;
          var copy = JSON.parse(JSON.stringify(a));
          copy.id = CLP.nextId("BT", CLP.data.assignments);
          copy.title = a.title + " (Bản sao)";
          copy.teacherId = teacher.id;
          copy.assignedClassIds = [];
          delete copy.fileId;
          delete copy.solutionFileId;
          CLP.data.assignments.unshift(copy);
          CLP.save();
          CLP.showToast("Đã nhân bản bài tập.");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-delete-assignment]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-delete-assignment");
          var idx = CLP.data.assignments.findIndex(function (item) { return item.id === aid; });
          if (idx === -1) return;
          var a = CLP.data.assignments[idx];
          if (!window.confirm("Xóa bài tập \"" + a.title + "\"?")) return;
          if (a.fileId && window.CLP_STORAGE) window.CLP_STORAGE.deleteFile(a.fileId, CLP.data);
          if (a.solutionFileId && window.CLP_STORAGE) window.CLP_STORAGE.deleteFile(a.solutionFileId, CLP.data);
          CLP.data.assignments.splice(idx, 1);
          CLP.save();
          CLP.showToast("Đã xóa bài tập.");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-download-ass]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-download-ass");
          var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
          if (!a) return;

          CLP.openModal(
            "Tải xuống bài tập: " + a.title,
            "<div>" +
              "<p style='font-size:13.5px; color:var(--color-text-muted); margin-bottom:14px;'>Chọn định dạng muốn tải về máy để in, phát cho học sinh hoặc lưu trữ:</p>" +
              "<div class='quiz-options'>" +
                (a.fileId ? "<button type='button' class='btn btn-primary' data-dl-mode='attachment'>Tải tệp đề gốc đã upload (" + CLP.esc(a.fileName) + ")</button>" : "") +
                (a.solutionFileId ? "<button type='button' class='btn btn-outline' data-dl-mode='solution-attachment'>Tải tệp đáp án gốc (" + CLP.esc(a.solutionFileName) + ")</button>" : "") +
                "<button type='button' class='btn btn-primary' data-dl-mode='student-doc'>Tải Đề bài tập – Bản học sinh (.doc)</button>" +
                "<button type='button' class='btn btn-outline' data-dl-mode='teacher-doc'>Tải Đề + Đáp án & Lời giải – Bản giáo viên (.doc)</button>" +
                "<button type='button' class='btn btn-outline' data-dl-mode='json'>Xuất dữ liệu câu hỏi (.json)</button>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
              "</div>" +
            "</div>"
          );

          document.querySelectorAll("[data-dl-mode]").forEach(function (dlBtn) {
            dlBtn.addEventListener("click", function () {
              CLP.downloadAssignmentFile(a, dlBtn.getAttribute("data-dl-mode"));
            });
          });
        });
      });

      container.querySelectorAll("[data-view-assignment]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-view-assignment");
          var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
          if (!a) return;

          var bodyHtml = "";
          if (a.type === "essay") {
            var essayHintsHtml = (a.hints && a.hints.length)
              ? "<div class='quiz-explanation' style='margin-top:8px; background:#fffbeb; border-left:3px solid #d97706;'><strong>Gợi ý từng phần:</strong><br/>" +
                  a.hints.map(function (h, i) { return "• Gợi ý " + (i + 1) + ": " + CLP.esc(h); }).join("<br/>") +
                "</div>"
              : "";
            var essayStepsHtml = (a.solutionSteps && a.solutionSteps.length)
              ? "<div class='quiz-explanation' style='margin-top:8px; background:#eff6ff; border-left:3px solid var(--color-primary);'><strong>Lời giải từng bước (Step-by-Step):</strong><br/>" +
                  a.solutionSteps.map(function (st) { return "• " + CLP.esc(st); }).join("<br/>") +
                "</div>"
              : "";
            bodyHtml =
              "<div class='quiz-question'>" +
                "<div class='quiz-q-title'>Đề bài tự luận</div>" +
                "<p style='white-space:pre-line; margin-bottom:10px;'>" + CLP.esc(a.essayPrompt) + "</p>" +
                essayHintsHtml +
                essayStepsHtml +
                "<div class='quiz-explanation' style='white-space:pre-line;'><strong>Kết luận / Hướng dẫn chấm:</strong>\n" + CLP.esc(a.essaySolution) + "</div>" +
              "</div>";
          } else {
            var letters = ["A", "B", "C", "D"];
            bodyHtml = (a.questions || []).map(function (q, idx) {
              var optsHtml = q.options.map(function (opt, oIdx) {
                var isRight = oIdx === q.correctIndex;
                return (
                  "<div class='quiz-option" + (isRight ? " opt-correct" : "") + "'>" +
                    "<strong>" + letters[oIdx] + ".</strong> " + CLP.esc(opt) +
                    (isRight ? " <span class='badge badge-success' style='margin-left:auto;'>Đáp án đúng</span>" : "") +
                  "</div>"
                );
              }).join("");

              var qHintsHtml = (q.hints && q.hints.length)
                ? "<div class='quiz-explanation' style='background:#fffbeb; border-left:3px solid #d97706;'><strong>Gợi ý từng phần:</strong><br/>" +
                    q.hints.map(function (h, i) { return "• Gợi ý " + (i + 1) + ": " + CLP.esc(h); }).join("<br/>") +
                  "</div>"
                : "";
              var qStepsHtml = (q.solutionSteps && q.solutionSteps.length)
                ? "<div class='quiz-explanation' style='background:#eff6ff; border-left:3px solid var(--color-primary);'><strong>Lời giải Step-by-Step:</strong><br/>" +
                    q.solutionSteps.map(function (st) { return "• " + CLP.esc(st); }).join("<br/>") +
                  "</div>"
                : "";

              return (
                "<div class='quiz-question'>" +
                  "<div class='quiz-q-title'>Câu " + (idx + 1) + ": " + CLP.esc(q.q) + "</div>" +
                  "<div class='quiz-options'>" + optsHtml + "</div>" +
                  qHintsHtml +
                  qStepsHtml +
                  "<div class='quiz-explanation'><strong>Tóm tắt đáp án:</strong> " + CLP.esc(q.explanation) + "</div>" +
                "</div>"
              );
            }).join("");
          }

          CLP.openModal(
            a.title,
            "<div class='item-card-meta' style='margin-bottom:14px;'>" +
              "<span class='badge badge-primary'>" + CLP.esc(a.subject) + "</span>" +
              "<span class='badge badge-gray'>Dạng: " + CLP.esc(a.topic) + "</span>" +
              "<span class='badge " + CLP.getDifficultyBadge(a.difficulty) + "'>" + CLP.esc(a.difficulty) + "</span>" +
              (a.dueDate ? "<span>Hạn: " + CLP.esc(a.dueDate) + "</span>" : "") +
              (a.timeLimit ? "<span>Thời gian: " + a.timeLimit + " phút</span>" : "") +
            "</div>" +
            (a.externalUrl ? "<p style='margin-bottom:10px;'><strong>Liên kết:</strong> <a href='" + CLP.esc(a.externalUrl) + "' target='_blank' rel='noopener noreferrer'>" + CLP.esc(a.externalUrl) + "</a></p>" : "") +
            (a.fileId ? "<div id='ass-preview-mount' style='margin-bottom:12px;'></div>" : "") +
            (a.solutionFileId ? "<div id='ass-sol-preview-mount' style='margin-bottom:12px;'></div>" : "") +
            bodyHtml +
            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-primary' id='modal-btn-dl-ass-student'>Tải Đề (.doc)</button>" +
              "<button type='button' class='btn btn-outline' id='modal-btn-dl-ass-teacher'>Tải Đề + Đáp án (.doc)</button>" +
              "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
            "</div>"
          );

          if (a.fileId && window.CLP_STORAGE) {
            window.CLP_STORAGE.mountFilePreview(document.getElementById("ass-preview-mount"), a.fileId, CLP.data, CLP.esc);
          }
          if (a.solutionFileId && window.CLP_STORAGE) {
            window.CLP_STORAGE.mountFilePreview(document.getElementById("ass-sol-preview-mount"), a.solutionFileId, CLP.data, CLP.esc);
          }
          document.getElementById("modal-btn-dl-ass-student").addEventListener("click", function () {
            CLP.downloadAssignmentFile(a, "student-doc");
          });
          document.getElementById("modal-btn-dl-ass-teacher").addEventListener("click", function () {
            CLP.downloadAssignmentFile(a, "teacher-doc");
          });
        });
      });

      container.querySelectorAll("[data-assign-class]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var aid = btn.getAttribute("data-assign-class");
          var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
          if (!a) return;

          var subjectClasses = CLP.data.classes.filter(function (c) {
            return c.teacherId === teacher.id || (c.subject === teacher.subject && c.branchId === teacher.branchId);
          });

          var checks = subjectClasses.length
            ? subjectClasses.map(function (c) {
                var checked = a.assignedClassIds.indexOf(c.id) !== -1 ? " checked" : "";
                return (
                  "<label class='quiz-option'>" +
                    "<input type='checkbox' name='assign-cls' value='" + CLP.esc(c.id) + "'" + checked + " />" +
                    "<span><strong>Lớp " + CLP.esc(c.name) + "</strong> – Môn " + CLP.esc(c.subject) + "</span>" +
                  "</label>"
                );
              }).join("")
            : "<div class='empty-state'>Chưa có lớp nào môn " + CLP.esc(teacher.subject) + " trong chi nhánh. Hãy tạo lớp ở mục Lớp dạy & Học sinh.</div>";

          var curDueIso = a.dueDate ? CLP.displayToIso(a.dueDate) : CLP.getTodayInfo().iso;
          CLP.openModal(
            "Giao bài tập cho lớp",
            "<form id='modal-form-assign'>" +
              "<p style='margin-bottom:12px;'>Chọn các lớp nhận bài tập: <strong>" + CLP.esc(a.title) + "</strong></p>" +
              "<div class='quiz-options' style='margin-bottom:12px;'>" + checks + "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label' for='assign-due-date'>Hạn nộp</label>" +
                "<input class='form-control' type='date' id='assign-due-date' value='" + CLP.esc(curDueIso) + "' />" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Lưu giao bài</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-assign").addEventListener("submit", function (e) {
            e.preventDefault();
            var selected = [];
            document.querySelectorAll("input[name='assign-cls']:checked").forEach(function (cb) {
              selected.push(cb.value);
            });
            var otherIds = a.assignedClassIds.filter(function (cid) {
              return !subjectClasses.some(function (sc) { return sc.id === cid; });
            });
            a.assignedClassIds = otherIds.concat(selected);
            var dueVal = document.getElementById("assign-due-date").value;
            if (dueVal) a.dueDate = CLP.isoToDisplay(dueVal);
            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã cập nhật lớp được giao bài tập.");
            CLP.renderCurrent();
          });
        });
      });

      // 3. KẾT QUẢ & NHẬN XÉT
      var btnGoClasses = container.querySelector("#btn-go-my-classes");
      if (btnGoClasses) {
        btnGoClasses.addEventListener("click", function () {
          CLP.navigate("my-classes");
        });
      }

      var resClassSel = container.querySelector("#teacher-result-class");
      var resAssSel = container.querySelector("#teacher-result-assignment");
      if (resClassSel) {
        resClassSel.addEventListener("change", function () {
          CLP.state.teacherResultClassId = resClassSel.value;
          CLP.state.teacherResultAssignmentId = null;
          CLP.renderCurrent();
        });
      }
      if (resAssSel) {
        resAssSel.addEventListener("change", function () {
          CLP.state.teacherResultAssignmentId = resAssSel.value;
          CLP.renderCurrent();
        });
      }

      var btnExportCsv = container.querySelector("#btn-export-grades-csv");
      if (btnExportCsv) {
        btnExportCsv.addEventListener("click", function () {
          var cid = CLP.state.teacherResultClassId;
          var aid = CLP.state.teacherResultAssignmentId;
          var ass = CLP.data.assignments.find(function (a) { return a.id === aid; });
          if (!cid || !ass || !window.CLP_STORAGE) return;
          var students = CLP.data.students.filter(function (s) { return s.classId === cid; });
          var rows = students.map(function (st) {
            var sub = CLP.getSubmission(st.id, ass.id);
            return [
              st.id,
              st.name,
              CLP.getClassName(cid),
              sub ? "Đã nộp (" + sub.date + ")" : "Chưa nộp",
              sub && typeof sub.score === "number" ? sub.score.toFixed(1) : "",
              sub && sub.teacherComment ? sub.teacherComment : ""
            ];
          });
          window.CLP_STORAGE.exportCsv(
            "BangDiem_" + CLP.getClassName(cid) + "_" + ass.id + ".csv",
            ["Mã HS", "Họ và tên", "Lớp", "Trạng thái", "Điểm", "Nhận xét giáo viên"],
            rows
          );
          CLP.showToast("Đã xuất bảng điểm CSV (mở trực tiếp bằng Excel).");
        });
      }

      container.querySelectorAll("[data-grade-student]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var sid = btn.getAttribute("data-grade-student");
          var aid = CLP.state.teacherResultAssignmentId;
          var st = CLP.data.students.find(function (s) { return s.id === sid; });
          var ass = CLP.data.assignments.find(function (a) { return a.id === aid; });
          if (!st || !ass) return;

          var sub = CLP.getSubmission(sid, aid);
          var currentScore = sub && typeof sub.score === "number" ? sub.score : "";
          var currentComment = sub && sub.teacherComment ? sub.teacherComment : "";
          var letters = ["A", "B", "C", "D"];

          var previewSubmission = "";
          var scaffoldNote = (sub && sub.scaffoldingInfo)
            ? "<div class='quiz-explanation' style='margin-bottom:10px; background:#eff6ff;'>" +
                "<strong>Quá trình tự học (Active Learning):</strong> Đã mở <strong>" + (sub.scaffoldingInfo.hintsUsed || 0) + "</strong> lượt gợi ý • " +
                "<strong>" + (sub.scaffoldingInfo.stepsUsed || 0) + "</strong> bước giải từng phần" +
                (sub.scaffoldingInfo.fullSolutionUsed ? " • Đã xem full lời giải step-by-step" : "") +
              "</div>"
            : "";

          if (sub && ass.type === "essay") {
            previewSubmission =
              scaffoldNote +
              (sub.essayAnswer
                ? "<div class='quiz-explanation' style='white-space:pre-line; margin-bottom:12px;'><strong>Bài làm tự luận của học sinh:</strong>\n" + CLP.esc(sub.essayAnswer) + "</div>"
                : "") +
              (sub.fileId ? "<div id='sub-preview-mount' style='margin-bottom:12px;'></div>" : "");
          } else if (sub && ass.type !== "essay") {
            var detailList = (ass.questions || []).map(function (q, qIdx) {
              var chosen = sub.answers ? sub.answers[qIdx] : undefined;
              var isRight = chosen === q.correctIndex;
              var chosenTxt = typeof chosen === "number" ? letters[chosen] : "–";
              var rightTxt = letters[q.correctIndex];
              return (
                "<div style='font-size:12.5px; padding:4px 0; border-bottom:1px solid var(--color-border); display:flex; justify-content:space-between; gap:8px;'>" +
                  "<span><strong>Câu " + (qIdx + 1) + ":</strong> " + CLP.esc(q.q.length > 55 ? q.q.slice(0, 55) + "..." : q.q) + "</span>" +
                  "<span class='badge " + (isRight ? "badge-success" : "badge-danger") + "'>Chọn " + chosenTxt + (isRight ? " ✓" : " (Đúng: " + rightTxt + ")") + "</span>" +
                "</div>"
              );
            }).join("");

            previewSubmission =
              scaffoldNote +
              "<p style='font-size:13px; color:var(--color-text-muted); margin-bottom:8px;'>Học sinh đã làm trắc nghiệm: đúng <strong>" + sub.correctCount + "/" + sub.totalCount + " câu</strong>.</p>" +
              (detailList ? "<div style='max-height:170px; overflow:auto; border:1px solid var(--color-border); border-radius:6px; padding:6px 10px; margin-bottom:12px; background:var(--color-bg);'>" + detailList + "</div>" : "");
          } else {
            previewSubmission = "<p style='font-size:13px; color:var(--color-text-light); margin-bottom:12px;'>Học sinh chưa nộp bài online (giáo viên vẫn có thể nhập điểm chấm trực tiếp trên lớp).</p>";
          }

          CLP.openModal(
            "Chấm điểm & Đánh giá: " + st.name,
            "<form id='modal-form-grade'>" +
              "<p style='font-size:13px; color:var(--color-text-muted); margin-bottom:10px;'>Bài tập: <strong>" + CLP.esc(ass.title) + "</strong></p>" +
              previewSubmission +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label' for='grade-score'>Điểm số (thang 10)</label>" +
                "<input class='form-control' type='number' min='0' max='10' step='0.25' id='grade-score' value='" + currentScore + "' placeholder='VD: 8.5' required />" +
              "</div>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label' for='grade-comment'>Đánh giá / Nhận xét của giáo viên</label>" +
                "<textarea class='form-control' id='grade-comment' placeholder='Ghi nhận xét về bài làm của học sinh...' required>" + CLP.esc(currentComment) + "</textarea>" +
              "</div>" +
              "<label class='quiz-option' style='margin-bottom:12px; padding:8px 10px;'>" +
                "<input type='checkbox' id='grade-sync-parent' checked />" +
                "<span style='font-size:13px;'>Đồng thời gửi nhận xét này sang mục theo dõi của Học sinh & Phụ huynh</span>" +
              "</label>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Lưu điểm & đánh giá</button>" +
              "</div>" +
            "</form>"
          );

          if (sub && sub.fileId && window.CLP_STORAGE) {
            window.CLP_STORAGE.mountFilePreview(document.getElementById("sub-preview-mount"), sub.fileId, CLP.data, CLP.esc);
          }

          document.getElementById("modal-form-grade").addEventListener("submit", function (e) {
            e.preventDefault();
            var scoreVal = parseFloat(document.getElementById("grade-score").value);
            var commentVal = document.getElementById("grade-comment").value.trim();
            var syncParent = document.getElementById("grade-sync-parent").checked;
            if (isNaN(scoreVal) || scoreVal < 0 || scoreVal > 10) return;

            if (sub) {
              sub.score = scoreVal;
              sub.teacherComment = commentVal;
            } else {
              CLP.data.studentSubmissions.push({
                id: CLP.nextId("SUB", CLP.data.studentSubmissions),
                studentId: sid,
                assignmentId: aid,
                date: CLP.getTodayDateStr(),
                score: scoreVal,
                correctCount: 0,
                totalCount: ass.questions ? ass.questions.length : 0,
                answers: [],
                essayAnswer: "",
                teacherComment: commentVal
              });
            }

            if (syncParent && commentVal) {
              CLP.data.teacherNotes.unshift({
                id: CLP.nextId("NX", CLP.data.teacherNotes),
                studentId: sid,
                teacherId: teacher.id,
                date: CLP.getTodayDateStr(),
                content: "[" + ass.title + " – " + scoreVal.toFixed(1) + "đ] " + commentVal
              });
            }

            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã lưu điểm và đánh giá cho em " + st.name + ".");
            CLP.renderCurrent();
          });
        });
      });

      // 4. LỚP DẠY & HỌC SINH
      container.querySelectorAll("[data-select-my-class]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherClassSelectedId = btn.getAttribute("data-select-my-class");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-class-tab]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherClassTab = btn.getAttribute("data-class-tab");
          CLP.renderCurrent();
        });
      });

      var btnCreateClass = container.querySelector("#btn-create-teacher-class");
      if (btnCreateClass) {
        btnCreateClass.addEventListener("click", function () {
          var weekdayBoxes = [
            { val: 1, label: "T2" }, { val: 2, label: "T3" }, { val: 3, label: "T4" },
            { val: 4, label: "T5" }, { val: 5, label: "T6" }, { val: 6, label: "T7" }, { val: 0, label: "CN" }
          ].map(function (w) {
            return "<label class='quiz-option' style='padding:5px 10px;'><input type='checkbox' name='cls-weekdays' value='" + w.val + "' /><span>" + w.label + "</span></label>";
          }).join("");

          CLP.openModal(
            "Tạo lớp dạy mới",
            "<form id='modal-form-new-class'>" +
              "<div style='display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Tên lớp</label>" +
                  "<input class='form-control' type='text' id='nc-name' placeholder='VD: " + CLP.esc(teacher.subject) + " 9C' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Môn học</label>" +
                  "<input class='form-control' type='text' id='nc-subject' value='" + CLP.esc(teacher.subject) + "' required />" +
                "</div>" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:1fr 140px 120px; gap:10px; margin-bottom:12px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Khung giờ học</label>" +
                  "<input class='form-control' type='text' id='nc-time' value='17:30 - 19:00' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Phòng học</label>" +
                  "<input class='form-control' type='text' id='nc-room' value='Phòng 201' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Số giờ/buổi</label>" +
                  "<input class='form-control' type='number' step='0.5' min='0.5' id='nc-hours' value='1.5' required />" +
                "</div>" +
              "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Các ngày học cố định trong tuần (để tự đồng bộ lịch chấm công)</label>" +
                "<div style='display:flex; gap:6px; flex-wrap:wrap;'>" + weekdayBoxes + "</div>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Tạo lớp</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-new-class").addEventListener("submit", function (e) {
            e.preventDefault();
            var name = document.getElementById("nc-name").value.trim();
            var subj = document.getElementById("nc-subject").value.trim() || teacher.subject;
            var timeSlot = document.getElementById("nc-time").value.trim();
            var room = document.getElementById("nc-room").value.trim();
            var hours = parseFloat(document.getElementById("nc-hours").value) || 1.5;
            if (!name) return;

            var days = [];
            var dayNames = { 0: "Chủ nhật", 1: "Thứ 2", 2: "Thứ 3", 3: "Thứ 4", 4: "Thứ 5", 5: "Thứ 6", 6: "Thứ 7" };
            document.querySelectorAll("input[name='cls-weekdays']:checked").forEach(function (cb) {
              days.push(parseInt(cb.value, 10));
            });
            var schedText = (days.length ? days.map(function (d) { return dayNames[d]; }).join(" & ") : "Lịch linh hoạt") + " (" + timeSlot + ")";

            if (CLP.data.subjects.indexOf(subj) === -1) CLP.data.subjects.push(subj);
            var cid = "LOP_" + Date.now();
            CLP.data.classes.push({
              id: cid,
              branchId: teacher.branchId,
              name: name,
              subject: subj,
              teacherId: teacher.id,
              schedule: schedText,
              room: room,
              hoursPerSession: hours
            });

            days.forEach(function (wd) {
              CLP.data.attendance.teacherWeeklyTemplates.push({
                id: CLP.nextId("WK", CLP.data.attendance.teacherWeeklyTemplates),
                teacherId: teacher.id,
                weekday: wd,
                classId: cid,
                timeSlot: timeSlot,
                hours: hours,
                room: room,
                lessonTitle: "Giảng dạy lớp " + name
              });
            });

            CLP.state.teacherClassSelectedId = cid;
            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã tạo lớp " + name + ".");
            CLP.renderAll();
          });
        });
      }

      var btnAddStudents = container.querySelector("#btn-add-class-students");
      if (btnAddStudents) {
        btnAddStudents.addEventListener("click", function () {
          var cid = CLP.state.teacherClassSelectedId;
          if (!cid) return;
          CLP.openModal(
            "Thêm học sinh vào lớp " + CLP.getClassName(cid),
            "<form id='modal-form-add-students'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Nhập tên học sinh (có thể nhập nhiều em, mỗi dòng 1 họ tên)</label>" +
                "<textarea class='form-control' id='bulk-student-names' style='min-height:110px;' placeholder='VD:\nNguyễn Minh Anh\nTrần Gia Bảo\nLê Thị Thu Hà' required></textarea>" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:1fr 1fr; gap:10px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Trường đang học (áp dụng chung)</label>" +
                  "<input class='form-control' type='text' id='bulk-student-school' value='THCS / THPT' />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>SĐT liên hệ (tùy chọn)</label>" +
                  "<input class='form-control' type='text' id='bulk-student-phone' placeholder='09xx xxx xxx' />" +
                "</div>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Thêm học sinh</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-add-students").addEventListener("submit", function (e) {
            e.preventDefault();
            var raw = document.getElementById("bulk-student-names").value;
            var school = document.getElementById("bulk-student-school").value.trim() || "Đang cập nhật";
            var phone = document.getElementById("bulk-student-phone").value.trim() || "Đang cập nhật";
            var names = raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            if (!names.length) return;

            names.forEach(function (nm) {
              CLP.data.students.push({
                id: CLP.nextId("HS", CLP.data.students),
                name: nm,
                classId: cid,
                school: school,
                phone: phone,
                completionRate: 0,
                avgScore: 0
              });
            });

            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã thêm " + names.length + " học sinh vào lớp " + CLP.getClassName(cid) + ".");
            CLP.renderCurrent();
          });
        });
      }

      container.querySelectorAll("[data-remove-student]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var sid = btn.getAttribute("data-remove-student");
          var idx = CLP.data.students.findIndex(function (s) { return s.id === sid; });
          if (idx === -1) return;
          if (!window.confirm("Xóa học sinh \"" + CLP.data.students[idx].name + "\" khỏi danh sách lớp?")) return;
          CLP.data.students.splice(idx, 1);
          CLP.save();
          CLP.showToast("Đã xóa học sinh khỏi lớp.");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-write-note]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var sid = btn.getAttribute("data-write-note");
          var st = CLP.data.students.find(function (s) { return s.id === sid; });
          if (!st) return;

          var prevNotes = CLP.data.teacherNotes.filter(function (n) { return n.studentId === sid; }).slice(0, 4).map(function (n) {
            return "<div style='font-size:13px; padding:6px 0; border-bottom:1px solid var(--color-border);'><strong>" + CLP.esc(n.date) + ":</strong> " + CLP.esc(n.content) + "</div>";
          }).join("");

          CLP.openModal(
            "Nhận xét học sinh: " + st.name,
            "<form id='modal-form-teacher-note'>" +
              (prevNotes ? "<div style='margin-bottom:12px;'><div class='form-label' style='margin-bottom:6px;'>Nhận xét gần đây</div><div style='background:var(--color-bg); border:1px solid var(--color-border); border-radius:6px; padding:6px 10px;'>" + prevNotes + "</div></div>" : "") +
              "<div class='form-group'>" +
                "<label class='form-label' for='tn-content'>Nội dung nhận xét mới (Hiển thị cho Học sinh & Phụ huynh)</label>" +
                "<textarea class='form-control' id='tn-content' placeholder='VD: Em tiếp thu bài tốt, cần chú ý trình bày sạch sẽ hơn...' required></textarea>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
                "<button type='submit' class='btn btn-primary'>Gửi nhận xét</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-teacher-note").addEventListener("submit", function (e) {
            e.preventDefault();
            var content = document.getElementById("tn-content").value.trim();
            if (!content) return;
            CLP.data.teacherNotes.unshift({
              id: CLP.nextId("NX", CLP.data.teacherNotes),
              studentId: sid,
              teacherId: teacher.id,
              date: CLP.getTodayDateStr(),
              content: content
            });
            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã gửi nhận xét cho em " + st.name + ".");
            CLP.renderCurrent();
          });
        });
      });

      // Điểm danh học sinh trong lớp
      var attDateInput = container.querySelector("#cls-att-date");
      if (attDateInput) {
        attDateInput.addEventListener("change", function () {
          CLP.state.teacherAttendanceDate = attDateInput.value;
          CLP.renderCurrent();
        });
      }

      container.querySelectorAll("[data-load-att-date]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherAttendanceDate = btn.getAttribute("data-load-att-date");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll(".att-pill").forEach(function (pill) {
        pill.addEventListener("click", function () {
          var row = pill.closest("[data-att-student]");
          if (!row) return;
          var val = pill.getAttribute("data-att-val");
          row.querySelectorAll(".att-pill").forEach(function (p) {
            p.className = "att-pill";
          });
          pill.classList.add("active-" + val);
        });
      });

      var btnAllPresent = container.querySelector("#btn-mark-all-present");
      if (btnAllPresent) {
        btnAllPresent.addEventListener("click", function () {
          container.querySelectorAll("[data-att-student]").forEach(function (row) {
            row.querySelectorAll(".att-pill").forEach(function (p) {
              p.className = "att-pill" + (p.getAttribute("data-att-val") === "present" ? " active-present" : "");
            });
          });
        });
      }

      var btnSaveAtt = container.querySelector("#btn-save-class-attendance");
      if (btnSaveAtt) {
        btnSaveAtt.addEventListener("click", function () {
          var cid = CLP.state.teacherClassSelectedId;
          var dIso = document.getElementById("cls-att-date").value || CLP.getTodayInfo().iso;
          var note = document.getElementById("cls-att-note").value.trim();
          var records = {};
          container.querySelectorAll("[data-att-student]").forEach(function (row) {
            var sid = row.getAttribute("data-att-student");
            var active = row.querySelector("[class*='active-']");
            records[sid] = active ? active.getAttribute("data-att-val") : "present";
          });

          CLP.data.studentAttendance = CLP.data.studentAttendance || [];
          var existing = CLP.data.studentAttendance.find(function (l) {
            return l.classId === cid && l.dateIso === dIso;
          });
          if (existing) {
            existing.records = records;
            existing.note = note;
            existing.teacherId = teacher.id;
          } else {
            CLP.data.studentAttendance.push({
              id: CLP.nextId("DD", CLP.data.studentAttendance),
              dateIso: dIso,
              classId: cid,
              teacherId: teacher.id,
              note: note,
              records: records
            });
          }

          CLP.save();
          CLP.showToast("Đã lưu điểm danh ngày " + CLP.isoToDisplay(dIso) + ".");
          CLP.renderCurrent();
        });
      }

      // Thông báo / dặn dò lớp từ giáo viên
      var tAnnForm = container.querySelector("#form-teacher-class-ann");
      if (tAnnForm) {
        tAnnForm.addEventListener("submit", function (e) {
          e.preventDefault();
          var cid = CLP.state.teacherClassSelectedId;
          var cat = document.getElementById("t-ann-cat").value;
          var title = document.getElementById("t-ann-title").value.trim();
          var content = document.getElementById("t-ann-content").value.trim();
          if (!title || !content || !cid) return;

          CLP.data.announcements.unshift({
            id: CLP.nextId("TB", CLP.data.announcements),
            branchId: teacher.branchId,
            classId: cid,
            category: cat,
            title: title,
            content: content,
            createdAt: CLP.getTodayDateStr(),
            sender: teacher.name + " (GV)"
          });
          CLP.save();
          CLP.showToast("Đã gửi thông báo đến lớp " + CLP.getClassName(cid) + ".");
          CLP.renderCurrent();
        });
      }

      container.querySelectorAll("[data-delete-class-ann]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-delete-class-ann");
          var idx = CLP.data.announcements.findIndex(function (a) { return a.id === id; });
          if (idx !== -1) {
            CLP.data.announcements.splice(idx, 1);
            CLP.save();
            CLP.showToast("Đã xóa thông báo.");
            CLP.renderCurrent();
          }
        });
      });

      // 5. CHẤM CÔNG CỦA TÔI
      container.querySelectorAll("[data-goto-att-class]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherClassSelectedId = btn.getAttribute("data-goto-att-class");
          CLP.state.teacherClassTab = "attendance";
          CLP.state.teacherAttendanceDate = CLP.getTodayInfo().iso;
          CLP.navigate("my-classes");
        });
      });

      container.querySelectorAll("[data-checkin-ev]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var evId = btn.getAttribute("data-checkin-ev");
          var today = CLP.getTodayInfo();
          var ev = CLP.getTeacherEventsForDate(teacher.id, today.dateObj).find(function (item) { return item.id === evId; });
          if (!ev) return;

          var checkinKey = today.iso + "_" + teacher.id + "_" + ev.id;
          if (CLP.data.attendance.todayCheckins[checkinKey]) return;

          CLP.data.attendance.todayCheckins[checkinKey] = today.timeStr;
          CLP.data.attendance.teacherHistory.unshift({
            teacherId: teacher.id,
            evId: ev.id,
            dateIso: today.iso,
            date: today.display,
            className: CLP.getClassName(ev.classId),
            classId: ev.classId,
            timeSlot: ev.timeSlot,
            hours: ev.hours,
            checkedInTime: today.timeStr
          });

          var monthObj = CLP.data.attendance.months.find(function (m) { return m.key === today.monthKey; });
          if (!monthObj) {
            monthObj = {
              key: today.monthKey,
              label: "Tháng " + (today.dateObj.getMonth() + 1) + "/" + today.dateObj.getFullYear() + " (Hiện tại)",
              sampleDays: []
            };
            CLP.data.attendance.months.unshift(monthObj);
          }
          if (monthObj.sampleDays.indexOf(today.shortDate) === -1) {
            monthObj.sampleDays.push(today.shortDate);
            monthObj.sampleDays.sort();
          }
          if (!CLP.data.attendance.monthlyRecords[today.monthKey]) {
            CLP.data.attendance.monthlyRecords[today.monthKey] = {};
          }
          if (!CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id]) {
            CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id] = [];
          }
          CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id].push({
            date: today.shortDate,
            classId: ev.classId,
            hours: ev.hours,
            evId: ev.id
          });

          CLP.save();
          CLP.showToast("Đã chấm công lớp " + CLP.getClassName(ev.classId) + " (" + ev.hours + " giờ) lúc " + today.timeStr + ".");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-undo-checkin-ev]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var evId = btn.getAttribute("data-undo-checkin-ev");
          var today = CLP.getTodayInfo();
          var checkinKey = today.iso + "_" + teacher.id + "_" + evId;
          delete CLP.data.attendance.todayCheckins[checkinKey];
          if (teacher.id === "GV01") delete CLP.data.attendance.todayCheckins[today.iso + "_" + evId];

          CLP.data.attendance.teacherHistory = CLP.data.attendance.teacherHistory.filter(function (h) {
            return !((h.teacherId || "GV01") === teacher.id && h.date === today.display && h.evId === evId);
          });
          var mArr = CLP.data.attendance.monthlyRecords[today.monthKey] && CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id];
          if (mArr) {
            var idx = mArr.findIndex(function (r) { return r.date === today.shortDate && r.evId === evId; });
            if (idx !== -1) mArr.splice(idx, 1);
          }

          CLP.save();
          CLP.showToast("Đã hủy chấm công buổi học vừa chọn.");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-cal-mode]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherCalendarMode = btn.getAttribute("data-cal-mode");
          CLP.state.teacherCalendarOffset = 0;
          CLP.renderCurrent();
        });
      });

      var btnPrev = container.querySelector("#btn-cal-prev");
      var btnToday = container.querySelector("#btn-cal-today");
      var btnNext = container.querySelector("#btn-cal-next");
      if (btnPrev) btnPrev.addEventListener("click", function () { CLP.state.teacherCalendarOffset--; CLP.renderCurrent(); });
      if (btnToday) btnToday.addEventListener("click", function () { CLP.state.teacherCalendarOffset = 0; CLP.renderCurrent(); });
      if (btnNext) btnNext.addEventListener("click", function () { CLP.state.teacherCalendarOffset++; CLP.renderCurrent(); });

      var btnAddSched = container.querySelector("#btn-add-schedule");
      if (btnAddSched) {
        btnAddSched.addEventListener("click", function () {
          var myClasses = CLP.getTeacherClasses(teacher);
          var branchSameSubj = CLP.data.classes.filter(function (c) {
            return c.teacherId !== teacher.id && c.branchId === teacher.branchId && c.subject === teacher.subject;
          });
          var schedClasses = myClasses.concat(branchSameSubj);
          var classOpts = schedClasses.map(function (c) {
            return "<option value='" + CLP.esc(c.id) + "'>Lớp " + CLP.esc(c.name) + " (" + c.hoursPerSession + " giờ)</option>";
          }).join("");

          CLP.openModal(
            "Thêm buổi dạy bổ sung vào lịch",
            "<form id='modal-form-add-sched'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Chọn lớp</label>" +
                "<select class='form-control' id='sched-class'>" + classOpts + "</select>" +
              "</div>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Ngày dạy</label>" +
                "<input class='form-control' type='date' id='sched-date' value='" + CLP.getTodayInfo().iso + "' required />" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:1fr 120px; gap:10px; margin-bottom:12px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Khung giờ</label>" +
                  "<input class='form-control' type='text' id='sched-time' value='18:00 - 19:30' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Số giờ</label>" +
                  "<input class='form-control' type='number' step='0.5' min='0.5' id='sched-hours' value='1.5' required />" +
                "</div>" +
              "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Nội dung buổi dạy</label>" +
                "<input class='form-control' type='text' id='sched-lesson' placeholder='VD: Phụ đạo ôn thi giữa kỳ' required />" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Thêm vào lịch</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-add-sched").addEventListener("submit", function (e) {
            e.preventDefault();
            var cid = document.getElementById("sched-class").value;
            var cls = CLP.data.classes.find(function (c) { return c.id === cid; });
            CLP.data.attendance.customScheduleOverrides.push({
              id: "OV" + Date.now(),
              teacherId: teacher.id,
              sourceTemplateId: null,
              originalDateIso: null,
              dateIso: document.getElementById("sched-date").value,
              classId: cid,
              timeSlot: document.getElementById("sched-time").value.trim(),
              hours: parseFloat(document.getElementById("sched-hours").value) || 1.5,
              room: cls ? cls.room : "Phòng 201",
              lessonTitle: document.getElementById("sched-lesson").value.trim(),
              cancelled: false
            });
            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã thêm buổi dạy vào lịch cá nhân.");
            CLP.renderCurrent();
          });
        });
      }

      container.querySelectorAll("[data-adjust-ev]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var dIso = btn.getAttribute("data-adjust-date");
          var evId = btn.getAttribute("data-adjust-ev");
          var parts = dIso.split("-");
          var dObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
          var ev = CLP.getTeacherEventsForDate(teacher.id, dObj).find(function (item) { return item.id === evId; });
          if (!ev) return;

          CLP.openModal(
            "Điều chỉnh lịch dạy: " + ev.title,
            "<form id='modal-form-adjust-sched'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Chuyển sang ngày</label>" +
                "<input class='form-control' type='date' id='adj-date' value='" + CLP.esc(dIso) + "' required />" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:1fr 120px; gap:10px; margin-bottom:12px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Khung giờ</label>" +
                  "<input class='form-control' type='text' id='adj-time' value='" + CLP.esc(ev.timeSlot) + "' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Số giờ</label>" +
                  "<input class='form-control' type='number' step='0.5' min='0.5' id='adj-hours' value='" + ev.hours + "' required />" +
                "</div>" +
              "</div>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Nội dung buổi dạy</label>" +
                "<input class='form-control' type='text' id='adj-lesson' value='" + CLP.esc(ev.lessonTitle) + "' required />" +
              "</div>" +
              "<label class='quiz-option' style='padding:8px 10px;'>" +
                "<input type='checkbox' id='adj-cancel' />" +
                "<span style='font-size:13px; color:var(--color-danger-text);'>Báo hủy / nghỉ buổi dạy này</span>" +
              "</label>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
                "<button type='submit' class='btn btn-primary'>Lưu điều chỉnh</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-adjust-sched").addEventListener("submit", function (e) {
            e.preventDefault();
            var cancelled = document.getElementById("adj-cancel").checked;
            var newDate = document.getElementById("adj-date").value;
            var newTime = document.getElementById("adj-time").value.trim();
            var newHours = parseFloat(document.getElementById("adj-hours").value) || ev.hours;
            var newLesson = document.getElementById("adj-lesson").value.trim();

            var existingOv = CLP.data.attendance.customScheduleOverrides.find(function (ov) {
              return ov.id === ev.id || (ev.sourceTemplateId && ov.sourceTemplateId === ev.sourceTemplateId && ov.originalDateIso === dIso);
            });

            if (existingOv) {
              existingOv.dateIso = newDate;
              existingOv.timeSlot = newTime;
              existingOv.hours = newHours;
              existingOv.lessonTitle = newLesson;
              existingOv.cancelled = cancelled;
            } else {
              CLP.data.attendance.customScheduleOverrides.push({
                id: "OV" + Date.now(),
                teacherId: teacher.id,
                sourceTemplateId: ev.sourceTemplateId || null,
                originalDateIso: dIso,
                dateIso: newDate,
                classId: ev.classId,
                timeSlot: newTime,
                hours: newHours,
                room: ev.room,
                lessonTitle: newLesson,
                cancelled: cancelled
              });
            }

            CLP.save();
            CLP.closeModal();
            CLP.showToast(cancelled ? "Đã hủy buổi dạy trong lịch." : "Đã lưu điều chỉnh lịch dạy.");
            CLP.renderCurrent();
          });
        });
      });
    }
  };
})();
