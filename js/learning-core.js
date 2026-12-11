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
    tf: "Đúng/Sai",
    short: "Trả lời ngắn",
    essay: "Tự luận"
  };

  // Tiêu đề từng phần của phiếu trả lời (theo cấu trúc đề mới của Bộ GD&ĐT)
  var PART_TITLES = {
    mcq: "Trắc nghiệm nhiều lựa chọn",
    tf: "Trắc nghiệm Đúng / Sai",
    short: "Trả lời ngắn",
    essay: "Tự luận"
  };
  var TF_LETTERS = ["a", "b", "c", "d", "e", "f"];
  // Thang điểm Đúng/Sai của Bộ GD (câu 4 ý): đúng 1 ý 10%, 2 ý 25%, 3 ý 50%, 4 ý 100%
  var TF_BGD_LADDER = [0, 0.1, 0.25, 0.5, 1];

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
  // Dòng không thuộc câu hỏi nào: tiêu đề phần, tên trường, họ tên, "HẾT", lưu ý cho giám thị...
  function isNoiseLine(line, norm) {
    var n = norm.toLowerCase().trim();
    if (/^[ivx]+\s*[.)]\s*phan\b/.test(n)) return true;            // I. PHẦN TRẮC NGHIỆM
    if (/^phan\s+(trac nghiem|tu luan|\d+)/.test(n)) return true;
    if (/^[-–—_\s]*het[-–—_\s]*$/.test(n)) return true;            // —— HẾT ——
    if (/^(ho va ten|ho ten|sbd|so bao danh|thoi gian)\b/.test(n)) return true;
    if (/^(de kiem tra|de thi|huong dan cham|nam hoc|mon\s*:|lop\s*:)/.test(n)) return true;
    if (/^(hoc sinh khong duoc|giam thi|luu y\b)/.test(n)) return true;
    if (/^chon\b.*\b(phuong an|dap an)\b/.test(n)) return true;   // "Chọn một phương án đúng..."
    if (/^TRƯỜNG\b/.test(line.trim())) return true;                 // TRƯỜNG THCS ……
    return false;
  }

  function parseQuestionText(raw) {
    var text = String(raw || "").replace(/\r\n?/g, "\n").replace(/ /g, " ");
    var lines = text.split("\n");
    var questions = [];
    var cur = null;
    var section = "q";
    var HEAD_RE = /^(?:cau|bai|question|q)\s*(\d+)\s*(\((?:[^)]*)\))?\s*[:.)\-]?\s*/i;
    var hasHeads = lines.some(function (l) { return HEAD_RE.test(stripAccents(l.trim()).toLowerCase()); });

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
      var head = norm.match(HEAD_RE);
      if (!head && isNoiseLine(line, norm)) return;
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
        if (hasHeads) return; // phần đầu đề (tên trường, họ tên...) trước "Câu 1" thì bỏ qua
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

  /* --------------------------------------------------------------------------
     ĐỌC FILE ĐÁP ÁN (không cần AI)
     Nhận các dạng thường gặp:
       - Bảng:     Câu | 1 | 2 | 3 ...   rồi   Đáp án | B | C | A ...
       - Một dòng: 1.A  2.B  3.C   hoặc  1-A; 2-B   hoặc  Câu 1: A
       - Dãy chữ:  Đáp án: A B C D A ...
       - Tự luận:  "Bài 1 ..." + các dòng lời giải bên dưới
     Trả về { mcq:{số:"B"}, short:{số:"13"}, solutions:{số bài:"lời giải"}, mcqPoints }
     -------------------------------------------------------------------------- */
  function parseAnswerKey(raw) {
    var lines = String(raw || "").replace(/\r\n?/g, "\n").replace(/ /g, " ").split("\n");
    var res = { mcq: {}, short: {}, solutions: {}, mcqPoints: null };
    var used = {};
    var LET = /^[A-F]$/;
    function plain(l) { return stripAccents(l).toLowerCase().trim(); }

    // điểm mỗi câu trắc nghiệm: "mỗi câu đúng 0,25 điểm"
    lines.forEach(function (l) {
      var m = plain(l).match(/moi cau[^0-9]{0,20}([0-9]+(?:[.,][0-9]+)?)\s*(?:d\b|diem)/);
      if (m && res.mcqPoints === null) res.mcqPoints = parseFloat(m[1].replace(",", "."));
    });

    // a) bảng ngang: hàng "Câu | 1 | 2..." ngay trên hàng "Đáp án | B | C..."
    for (var i = 0; i + 1 < lines.length; i++) {
      var h = lines[i].split("\t").map(function (c) { return c.trim(); });
      var v = lines[i + 1].split("\t").map(function (c) { return c.trim(); });
      if (h.length >= 3 && v.length === h.length && /^(cau|stt|bai)$/.test(plain(h[0])) && /^(dap an|da|kq|ket qua)$/.test(plain(v[0]))) {
        var nums = h.slice(1);
        if (nums.every(function (x) { return /^\d{1,3}$/.test(x); })) {
          nums.forEach(function (num, k) {
            var val = v[k + 1];
            if (!val) return;
            if (LET.test(val.toUpperCase())) res.mcq[parseInt(num, 10)] = val.toUpperCase();
            else res.short[parseInt(num, 10)] = val;
          });
          used[i] = used[i + 1] = true;
        }
      }
    }

    // b) cặp "số + chữ cái" nằm trên cùng một dòng, hoặc mỗi hàng bảng dọc: "1<Tab>B"
    var PAIR = /(?:^|[\s;,|])(?:cau\s*)?(\d{1,3})\s*[.:)\-–=]?\s*([A-F])(?=$|[\s;,.|)])/gi;
    lines.forEach(function (l, idx) {
      if (used[idx]) return;
      var t = plain(l);
      if (!t || /^bai\b/.test(t)) return;
      var found = [];
      var m;
      PAIR.lastIndex = 0;
      while ((m = PAIR.exec(t))) found.push({ n: parseInt(m[1], 10), a: m[2].toUpperCase(), len: m[0].length });
      if (!found.length) return;
      var consumed = found.reduce(function (s2, f) { return s2 + f.len; }, 0);
      var total = t.replace(/\s+/g, "").length;
      var ratio = consumed ? (found.reduce(function (s2, f) { return s2 + String(f.n).length + 1; }, 0)) / total : 0;
      if ((found.length >= 2 && ratio >= 0.6) || (found.length === 1 && ratio >= 0.9)) {
        found.forEach(function (f) { res.mcq[f.n] = f.a; });
        used[idx] = true;
      }
    });

    // c) dãy chữ không có số: "Đáp án: A B C D A..."
    lines.forEach(function (l, idx) {
      if (used[idx]) return;
      var m = plain(l).match(/^dap an(?: trac nghiem)?\s*[:\-]?\s*([a-f](?:[\s,;.\-–]*[a-f]){2,})\s*$/);
      if (!m) return;
      m[1].replace(/[^a-f]/g, "").toUpperCase().split("").forEach(function (ch, k) {
        if (!res.mcq[k + 1]) res.mcq[k + 1] = ch;
      });
      used[idx] = true;
    });

    // d) lời giải tự luận: từ dòng "Bài n" đến dòng "Bài n+1" / "Lưu ý"
    var curN = 0;
    var buf = [];
    function closeBlock() {
      if (curN && buf.length) res.solutions[curN] = buf.join("\n").trim();
      buf = [];
    }
    lines.forEach(function (l, idx) {
      var t = plain(l);
      var m = t.match(/^bai\s*(\d+)\b/);
      if (m) { closeBlock(); curN = parseInt(m[1], 10); var rest = l.trim().replace(/^[^\s]+\s*\d+\s*[.:)]?\s*(\([^)]*\))?\s*/i, "").trim(); if (rest) buf.push(rest.replace(/\t+/g, " — ")); return; }
      if (/^luu y\b/.test(t) || /^(ii|iii|iv|v)\s*[.)]\s*phan/.test(t)) { closeBlock(); curN = 0; return; }
      if (!curN || used[idx] || !t) return;
      buf.push(l.trim().replace(/\t+/g, " — "));
    });
    closeBlock();
    return res;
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

  // Giá trị số của đáp án đã chuẩn hóa: "12", "-2.5", "3/4" -> số; không phải số -> NaN
  function shortNumber(n) {
    var m = String(n).match(/^(-?\d+(?:\.\d+)?)(?:\/(-?\d+(?:\.\d+)?))?$/);
    if (!m) return NaN;
    var v = parseFloat(m[1]);
    if (m[2] !== undefined) {
      var d = parseFloat(m[2]);
      if (!d) return NaN;
      v = v / d;
    }
    return v;
  }

  // Đáp án ngắn có thể có nhiều đáp án đúng, ngăn cách bằng dấu |
  // Số được so theo giá trị: 0,5 = 0.5 = 1/2 ; 2,50 = 2,5
  function checkShortAnswer(given, key) {
    if (given === undefined || given === null || String(given).trim() === "") return false;
    var g = normalizeShort(given);
    var gn = shortNumber(g);
    return String(key || "").split("|").some(function (k) {
      var nk = normalizeShort(k);
      if (!nk) return false;
      if (g === nk) return true;
      var kn = shortNumber(nk);
      return !isNaN(gn) && !isNaN(kn) && Math.abs(gn - kn) < 1e-9;
    });
  }

  /* ---------- Đúng / Sai ----------
     q.statements: số ý (1 = một mệnh đề; 4 = ý a, b, c, d)
     q.answer / bài làm: chuỗi mỗi ký tự một ý: "T" đúng, "F" sai, "_" chưa chọn. VD "TFFT" */
  function tfCount(q) {
    return Math.max(1, Math.min(TF_LETTERS.length, Number(q && q.statements) || 4));
  }

  function tfChar(ch) {
    var c = stripAccents(String(ch || "")).toUpperCase();
    if (c === "T" || c === "D") return "T";
    if (c === "F" || c === "S") return "F";
    return "_";
  }

  function tfNormalize(val, n) {
    var out = "";
    var src = String(val || "");
    for (var i = 0; i < n; i++) out += tfChar(src.charAt(i));
    return out;
  }

  // Chấm một câu Đúng/Sai: trả về { right: số ý đúng, n, points }
  function gradeTf(q, given) {
    var n = tfCount(q);
    var key = tfNormalize(q.answer, n);
    var g = tfNormalize(given, n);
    var right = 0;
    for (var i = 0; i < n; i++) if (key.charAt(i) !== "_" && key.charAt(i) === g.charAt(i)) right++;
    var pts = Number(q.points) || 0;
    var ratio;
    if (n === 1) ratio = right;
    else if (n === 4 && q.tfScoring !== "even") ratio = TF_BGD_LADDER[right];
    else ratio = right / n;
    return { right: right, n: n, points: Math.round(pts * ratio * 1000) / 1000 };
  }

  function tfLabel(v) {
    return v === "T" ? "Đúng" : (v === "F" ? "Sai" : "—");
  }

  // Câu đã được trả lời đủ chưa (dùng cho đếm tiến độ, cảnh báo bỏ trống)
  function isAnswered(q, val) {
    if (val === undefined || val === null) return false;
    if (q.kind === "tf") return tfNormalize(val, tfCount(q)).indexOf("_") === -1;
    return String(val).trim() !== "";
  }

  function questionStats(ass) {
    var qs = ass.questions || [];
    var stats = { mcq: 0, tf: 0, short: 0, essay: 0, total: qs.length, maxPoints: 0, essayPoints: 0 };
    qs.forEach(function (q) {
      stats[q.kind] = (stats[q.kind] || 0) + 1;
      stats.maxPoints += Number(q.points) || 0;
      if (q.kind === "essay") stats.essayPoints += Number(q.points) || 0;
    });
    return stats;
  }

  // Nhãn hiển thị của câu: trắc nghiệm đánh số theo đề (bắt đầu từ ass.mcqStart), phần viết tay riêng
  // plain = true: bỏ hậu tố phần (dùng khi đã có tiêu đề "Phần II...", "Phần III..." phía trên)
  function questionLabel(ass, idx, plain) {
    var qs = (ass && ass.questions) || [];
    var q = qs[idx];
    if (!q) return "Câu " + (idx + 1);
    if (q.written) return "Phần tự luận";
    if (q.num) {
      var mixed = qs.some(function (x) { return x.num && x.kind !== q.kind; });
      var suffix = !plain && mixed ? (q.kind === "tf" ? " (Đ/S)" : (q.kind === "short" ? " (TLN)" : "")) : "";
      return "Câu " + q.num + suffix;
    }
    if (q.kind === "mcq" && ass.mcqStart) {
      var k = 0;
      for (var i = 0; i < idx; i++) if (qs[i].kind === "mcq") k++;
      return "Câu " + (Number(ass.mcqStart) + k);
    }
    return "Câu " + (idx + 1);
  }

  function compositionLabel(ass) {
    var st = questionStats(ass);
    var parts = [];
    var written = (ass.questions || []).some(function (q) { return q.written; });
    if (st.mcq) parts.push(st.mcq + " trắc nghiệm");
    if (st.tf) parts.push(st.tf + " đúng/sai");
    if (st.short) parts.push(st.short + " trả lời ngắn");
    if (written) { st.essay--; parts.push("phần tự luận"); }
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
      } else if (q.kind === "tf") {
        autoMax += pts;
        var t = gradeTf(q, given);
        d.right = t.right;
        d.n = t.n;
        d.correct = t.right === t.n;
        d.points = t.points;
        autoPoints += t.points;
      }
      if (d.correct && q.kind !== "tf") {
        d.points = pts;
        autoPoints += pts;
      }
      details.push(d);
    });
    return { details: details, autoPoints: roundScore(autoPoints), autoMax: roundScore(autoMax) };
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
    PART_TITLES: PART_TITLES,
    TF_LETTERS: TF_LETTERS,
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
    parseAnswerKey: parseAnswerKey,
    normalizeShort: normalizeShort,
    checkShortAnswer: checkShortAnswer,
    tfCount: tfCount,
    tfChar: tfChar,
    tfNormalize: tfNormalize,
    tfLabel: tfLabel,
    gradeTf: gradeTf,
    isAnswered: isAnswered,
    questionStats: questionStats,
    compositionLabel: compositionLabel,
    questionLabel: questionLabel,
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
