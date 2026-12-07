/* ============================================================================
   LÕI HỌC LIỆU & BÀI TẬP (dùng chung cho Giáo viên và Học sinh)
   - Mô hình dữ liệu học liệu / bài tập / bài nộp
   - Đọc đề theo mẫu văn bản ("Câu 1: ... A. ... Đáp án: B")
   - Chấm tự động trắc nghiệm & câu trả lời ngắn
   - Lưu nhiều tệp (nén ảnh), hiển thị danh sách tệp
   ============================================================================ */

(function () {
  var LETTERS = ["A", "B", "C", "D", "E", "F"];

  var KIND_LABELS = {
    mcq: "Trắc nghiệm",
    short: "Trả lời ngắn",
    essay: "Tự luận"
  };

  // Định dạng tệp được phép đăng (chưa hỗ trợ slide / video / audio trong đợt này)
  var MATERIAL_ACCEPT = ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.gif,application/pdf,image/*";
  var WORK_ACCEPT = "image/*,.pdf,application/pdf";
  var MAX_FILE_MB = 40;

  function stripAccents(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[đĐ]/g, function (ch) { return ch === "đ" ? "d" : "D"; });
  }

  function esc(str) {
    return window.CLP ? window.CLP.esc(str) : String(str || "");
  }

  // Hiển thị nội dung đề: giữ xuống dòng, đổi 2^3 / x^{n+1} thành chỉ số trên
  function formatMathText(raw) {
    var html = esc(raw || "");
    html = html.replace(/\^\{([^}]+)\}/g, "<sup>$1</sup>");
    html = html.replace(/\^(-?[0-9a-zA-Z]+)/g, "<sup>$1</sup>");
    return html;
  }

  function isAllowedMaterialFile(file) {
    var n = (file.name || "").toLowerCase();
    return /\.(pdf|docx?|png|jpe?g|webp|gif)$/.test(n) || /^image\//.test(file.type || "");
  }

  function fileIcon(meta) {
    var kind = window.CLP_STORAGE ? window.CLP_STORAGE.fileKind(meta.fileName, meta.fileType) : "other";
    if (kind === "pdf") return "PDF";
    if (kind === "docx" || kind === "doc") return "W";
    if (kind === "image") return "IMG";
    return "FILE";
  }

  function fileIconClass(meta) {
    var kind = window.CLP_STORAGE ? window.CLP_STORAGE.fileKind(meta.fileName, meta.fileType) : "other";
    return "file-ico file-ico-" + (kind === "doc" ? "docx" : kind);
  }

  /* --------------------------------------------------------------------------
     LƯU TỆP
     -------------------------------------------------------------------------- */
  // Lưu danh sách File vào IndexedDB, trả về danh sách thông tin tệp
  function saveFiles(fileList, opts) {
    opts = opts || {};
    var storage = window.CLP_STORAGE;
    var CLP = window.CLP;
    var files = Array.prototype.slice.call(fileList || []);
    var results = [];
    return files.reduce(function (p, file) {
      return p.then(function () {
        var prep = opts.compressImages ? storage.compressImage(file) : Promise.resolve(file);
        return prep.then(function (ready) {
          return storage.saveFile(ready, CLP.data);
        }).then(function (meta) {
          results.push(meta);
        });
      });
    }, Promise.resolve()).then(function () {
      return results;
    });
  }

  function deleteFiles(metas) {
    var storage = window.CLP_STORAGE;
    (metas || []).forEach(function (m) {
      if (m && m.fileId) storage.deleteFile(m.fileId, window.CLP.data);
    });
  }

  function downloadFile(meta) {
    var storage = window.CLP_STORAGE;
    var CLP = window.CLP;
    if (!meta || !meta.fileId) return;
    storage.getFile(meta.fileId, CLP.data).then(function (rec) {
      if (rec && rec.blob) {
        storage.triggerDownload(rec.blob, rec.name || meta.fileName);
        CLP.showToast("Đang tải xuống: " + (rec.name || meta.fileName));
      } else {
        CLP.showToast("Không tìm thấy tệp trong trình duyệt này.");
      }
    });
  }

  function fileChipsHtml(files, attr) {
    if (!files || !files.length) return "";
    var storage = window.CLP_STORAGE;
    return "<div class='file-chips'>" + files.map(function (f, idx) {
      return "<button type='button' class='file-chip' " + attr + "='" + idx + "' title='" + esc(f.fileName) + "'>" +
        "<span class='" + fileIconClass(f) + "'>" + fileIcon(f) + "</span>" +
        "<span class='file-chip-name'>" + esc(f.fileName) + "</span>" +
        "<span class='file-chip-size'>" + esc(storage.formatBytes(f.fileSize)) + "</span>" +
      "</button>";
    }).join("") + "</div>";
  }

  // Chọn tệp: kiểm tra định dạng & dung lượng, trả về danh sách hợp lệ
  function filterPickedFiles(fileList, checker, onReject) {
    var ok = [];
    Array.prototype.slice.call(fileList || []).forEach(function (f) {
      if (checker && !checker(f)) {
        onReject("Không hỗ trợ tệp \"" + f.name + "\" trong đợt này (chỉ PDF, Word, Ảnh).");
        return;
      }
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        onReject("Tệp \"" + f.name + "\" quá lớn (tối đa " + MAX_FILE_MB + " MB).");
        return;
      }
      ok.push(f);
    });
    return ok;
  }

  /* --------------------------------------------------------------------------
     ĐỌC ĐỀ THEO MẪU VĂN BẢN
     --------------------------------------------------------------------------
     Câu 1: Nội dung câu hỏi (2 điểm)
     A. ...   B. ...   C. ...   D. ...
     Đáp án: B
     Lời giải: ...
     Câu 2: ... (không có A/B/C/D, có "Đáp án: 13")  -> Trả lời ngắn
     Câu 3 (tự luận): ...                           -> Tự luận (chụp bài nộp)
     -------------------------------------------------------------------------- */
  function parseQuestionText(raw) {
    var text = String(raw || "").replace(/\r\n?/g, "\n").replace(/ /g, " ");
    var lines = text.split("\n");
    var questions = [];
    var cur = null;
    var section = "q";

    function newQuestion(content, tagEssay) {
      flush();
      cur = { text: content, options: [], answer: "", points: 1, solution: "", essayTag: tagEssay, hasAnswerLine: false };
      section = "q";
    }

    function flush() {
      if (!cur) return;
      var q = cur;
      var pts = q.text.match(/\(\s*(\d+(?:[.,]\d+)?)\s*(?:đ|điểm|d|diem)\s*\)/i);
      if (pts) {
        q.points = parseFloat(pts[1].replace(",", ".")) || 1;
        q.text = q.text.replace(pts[0], "").trim();
      }
      var kind = "essay";
      if (q.options.filter(Boolean).length >= 2) kind = "mcq";
      else if (q.hasAnswerLine && !q.essayTag) kind = "short";
      if (q.essayTag) kind = "essay";
      var out = {
        kind: kind,
        text: q.text.trim(),
        options: kind === "mcq" ? q.options.map(function (o) { return o || ""; }) : [],
        answer: kind === "essay" ? "" : String(q.answer || "").trim(),
        points: q.points,
        solution: q.solution.trim()
      };
      if (kind === "mcq") {
        var letter = out.answer.toUpperCase().replace(/[^A-F]/g, "").charAt(0);
        out.answer = letter && LETTERS.indexOf(letter) < out.options.length ? letter : "";
      }
      if (out.text || out.options.length) questions.push(out);
      cur = null;
    }

    lines.forEach(function (rawLine) {
      var line = rawLine.normalize("NFC").trim();
      if (!line) return;
      var norm = stripAccents(line);

      // Đầu câu hỏi: "Câu 1:", "Câu 1.", "Bài 2:", "Question 3"
      var head = norm.match(/^(?:cau|bai|question|q)\s*(\d+)\s*(\((?:[^)]*)\))?\s*[:.)\-]?\s*/i);
      if (head) {
        var rest = line.slice(head[0].length).trim();
        var tagText = head[2] ? stripAccents(head[2]).toLowerCase() : "";
        var essay = /tu luan|essay/.test(tagText);
        var pointsTag = head[2] && /\d/.test(head[2]) && !essay ? " " + head[2] : "";
        newQuestion(rest + pointsTag, essay);
        if (/\((?:tu luan|essay)\)/i.test(stripAccents(rest))) {
          cur.essayTag = true;
          cur.text = cur.text.replace(/\((?:tự luận|tu luan|essay)\)/i, "").trim();
        }
        return;
      }

      if (!cur) {
        newQuestion(line, false);
        return;
      }

      var ans = norm.match(/^(?:dap an(?: dung)?|da|answer|ket qua)\s*[:\-]\s*(.*)$/i);
      if (ans) {
        cur.hasAnswerLine = true;
        cur.answer = line.slice(line.length - ans[1].length).trim();
        section = "ans";
        return;
      }

      var sol = norm.match(/^(?:loi giai|huong dan(?: giai)?|giai thich|hd)\s*[:\-]\s*(.*)$/i);
      if (sol) {
        cur.solution = line.slice(line.length - sol[1].length).trim();
        section = "sol";
        return;
      }

      // Phương án: có thể nhiều phương án trên 1 dòng: "A. 3   B. 4   C. 5   D. 6"
      if (/^\*?\s*[A-F]\s*[.)]\s*/.test(line)) {
        var parts = line.split(/\s+(?=\*?[A-F]\s*[.)]\s)/);
        parts.forEach(function (part) {
          var m = part.match(/^(\*?)\s*([A-F])\s*[.)]\s*(.*)$/);
          if (!m) return;
          var idx = LETTERS.indexOf(m[2]);
          var optText = m[3].trim();
          if (m[1] === "*" || /\(\*\)\s*$/.test(optText)) {
            cur.answer = m[2];
            cur.hasAnswerLine = true;
            optText = optText.replace(/\s*\(\*\)\s*$/, "");
          }
          cur.options[idx] = optText;
        });
        section = "opt";
        return;
      }

      if (section === "q") cur.text += "\n" + line;
      else if (section === "sol") cur.solution += "\n" + line;
      else if (section === "opt") {
        var last = cur.options.length - 1;
        if (last >= 0) cur.options[last] += " " + line;
      }
    });
    flush();
    return questions;
  }

  var TEMPLATE_TEXT =
    "Câu 1: Tập hợp A = {x ∈ N | x < 4} có bao nhiêu phần tử?\n" +
    "A. 3\nB. 4\nC. 5\nD. 6\n" +
    "Đáp án: B\n" +
    "Lời giải: A = {0; 1; 2; 3} nên có 4 phần tử.\n\n" +
    "Câu 2: Tính 2^3 + 5 = ?\n" +
    "Đáp án: 13\n\n" +
    "Câu 3 (tự luận): Tìm ƯCLN(36, 48) và trình bày cách làm. (2 điểm)\n";

  /* --------------------------------------------------------------------------
     CHẤM ĐIỂM
     -------------------------------------------------------------------------- */
  function normalizeShort(str) {
    return stripAccents(String(str || ""))
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/,/g, ".")
      .replace(/[{}]/g, "")
      .replace(/;/g, ",");
  }

  // Đáp án ngắn có thể có nhiều đáp án đúng, ngăn cách bằng dấu |
  function checkShortAnswer(given, key) {
    if (given === undefined || given === null || String(given).trim() === "") return false;
    var g = normalizeShort(given);
    return String(key || "").split("|").some(function (k) {
      var nk = normalizeShort(k);
      if (!nk) return false;
      if (g === nk) return true;
      var gn = parseFloat(g);
      var kn = parseFloat(nk);
      return !isNaN(gn) && !isNaN(kn) && /^-?[\d.]+$/.test(g) && /^-?[\d.]+$/.test(nk) && Math.abs(gn - kn) < 1e-9;
    });
  }

  function questionStats(ass) {
    var qs = ass.questions || [];
    var stats = { mcq: 0, short: 0, essay: 0, total: qs.length, maxPoints: 0, essayPoints: 0 };
    qs.forEach(function (q) {
      stats[q.kind] = (stats[q.kind] || 0) + 1;
      stats.maxPoints += Number(q.points) || 0;
      if (q.kind === "essay") stats.essayPoints += Number(q.points) || 0;
    });
    return stats;
  }

  function compositionLabel(ass) {
    var st = questionStats(ass);
    var parts = [];
    if (st.mcq) parts.push(st.mcq + " trắc nghiệm");
    if (st.short) parts.push(st.short + " trả lời ngắn");
    if (st.essay) parts.push(st.essay + " tự luận");
    return parts.join(" • ") || "Làm theo file đề";
  }

  // Chấm phần tự động; trả về chi tiết từng câu
  function gradeAuto(ass, answers) {
    answers = answers || {};
    var details = [];
    var autoPoints = 0;
    var autoMax = 0;
    (ass.questions || []).forEach(function (q, idx) {
      var given = answers[idx];
      var pts = Number(q.points) || 0;
      var d = { index: idx, kind: q.kind, given: given, correct: null, points: 0, max: pts };
      if (q.kind === "mcq") {
        autoMax += pts;
        d.correct = Boolean(given) && String(given).toUpperCase() === String(q.answer || "").toUpperCase() && Boolean(q.answer);
      } else if (q.kind === "short") {
        autoMax += pts;
        d.correct = checkShortAnswer(given, q.answer);
      }
      if (d.correct) {
        d.points = pts;
        autoPoints += pts;
      }
      details.push(d);
    });
    return { details: details, autoPoints: autoPoints, autoMax: autoMax };
  }

  function roundScore(x) {
    return Math.round(x * 100) / 100;
  }

  // Điểm thang 10 = (điểm tự động + điểm tự luận GV chấm) / tổng điểm x 10
  function computeScore(ass, autoPoints, essayPoints) {
    var st = questionStats(ass);
    if (!st.maxPoints) return 0;
    var essaySum = (essayPoints || []).reduce(function (s, v) { return s + (Number(v) || 0); }, 0);
    return roundScore(Math.min(10, ((autoPoints + essaySum) / st.maxPoints) * 10));
  }

  function hasEssay(ass) {
    return (ass.questions || []).some(function (q) { return q.kind === "essay"; });
  }

  // Bài cần học sinh nộp ảnh và giáo viên chấm tay: có tự luận, hoặc chỉ giao file đề
  function needsUpload(ass) {
    return !(ass.questions || []).length || hasEssay(ass);
  }

  // File đề của bài tập (dữ liệu cũ chỉ có một tệp ở ass.file)
  function paperFiles(ass) {
    if (ass.files && ass.files.length) return ass.files;
    return ass.file && ass.file.fileId ? [ass.file] : [];
  }

  /* --------------------------------------------------------------------------
     TRUY VẤN DỮ LIỆU
     -------------------------------------------------------------------------- */
  function materialClassIds(m) {
    if (Array.isArray(m.classIds) && m.classIds.length) return m.classIds;
    return m.classId ? [m.classId] : [];
  }

  function materialsForClass(classId) {
    return window.CLP.data.materials.filter(function (m) {
      return materialClassIds(m).indexOf(classId) !== -1;
    });
  }

  function assignmentsForClass(classId) {
    return window.CLP.data.assignments.filter(function (a) {
      return (a.assignedClassIds || []).indexOf(classId) !== -1;
    });
  }

  function getSubmission(studentId, assignmentId) {
    return window.CLP.data.studentSubmissions.find(function (s) {
      return s.studentId === studentId && s.assignmentId === assignmentId;
    }) || null;
  }

  function submissionStatus(sub) {
    if (!sub) return { key: "todo", label: "Chưa nộp", badge: "badge-gray" };
    if (sub.status === "graded") return { key: "graded", label: "Đã chấm", badge: "badge-success" };
    return { key: "submitted", label: "Chờ chấm", badge: "badge-warning" };
  }

  function todayIso() {
    return window.CLP.getTodayInfo().iso;
  }

  function dueInfo(ass) {
    if (!ass.dueDate) return { label: "Không giới hạn", overdue: false, soon: false };
    var t = todayIso();
    var overdue = ass.dueDate < t;
    var d1 = new Date(ass.dueDate + "T00:00:00");
    var d0 = new Date(t + "T00:00:00");
    var days = Math.round((d1 - d0) / 86400000);
    var label = "Hạn: " + window.CLP.isoToDisplay(ass.dueDate);
    if (days === 0) label += " (hôm nay)";
    else if (days === 1) label += " (ngày mai)";
    else if (overdue) label += " (đã quá hạn)";
    return { label: label, overdue: overdue, soon: days >= 0 && days <= 1 };
  }

  function nowStamp() {
    var info = window.CLP.getTodayInfo();
    return { iso: new Date().toISOString(), display: info.display + " " + info.timeStr, date: info.display };
  }

  function formatStamp(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    var p = function (n) { return n < 10 ? "0" + n : String(n); };
    return p(d.getHours()) + ":" + p(d.getMinutes()) + " " + p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear();
  }

  window.CLP_LEARN = {
    LETTERS: LETTERS,
    KIND_LABELS: KIND_LABELS,
    MATERIAL_ACCEPT: MATERIAL_ACCEPT,
    WORK_ACCEPT: WORK_ACCEPT,
    TEMPLATE_TEXT: TEMPLATE_TEXT,
    stripAccents: stripAccents,
    formatMathText: formatMathText,
    isAllowedMaterialFile: isAllowedMaterialFile,
    fileIcon: fileIcon,
    fileIconClass: fileIconClass,
    saveFiles: saveFiles,
    deleteFiles: deleteFiles,
    downloadFile: downloadFile,
    fileChipsHtml: fileChipsHtml,
    filterPickedFiles: filterPickedFiles,
    parseQuestionText: parseQuestionText,
    normalizeShort: normalizeShort,
    checkShortAnswer: checkShortAnswer,
    questionStats: questionStats,
    compositionLabel: compositionLabel,
    gradeAuto: gradeAuto,
    computeScore: computeScore,
    hasEssay: hasEssay,
    needsUpload: needsUpload,
    paperFiles: paperFiles,
    materialClassIds: materialClassIds,
    materialsForClass: materialsForClass,
    assignmentsForClass: assignmentsForClass,
    getSubmission: getSubmission,
    submissionStatus: submissionStatus,
    todayIso: todayIso,
    dueInfo: dueInfo,
    nowStamp: nowStamp,
    formatStamp: formatStamp
  };
})();
