/* ============================================================================
   GIAO DIỆN DÙNG CHUNG: XEM HỌC LIỆU, LÀM BÀI (POPUP TẬP TRUNG), XEM KẾT QUẢ
   ============================================================================ */

(function () {
  var L = window.CLP_LEARN;

  function C() { return window.CLP; }
  function esc(s) { return C().esc(s); }

  /* --------------------------------------------------------------------------
     XEM HỌC LIỆU (cửa sổ tập trung, nhiều tệp, toàn màn hình)
     opts.sideHtml: nội dung thêm bên dưới danh sách tệp (ghi chú HS...)
     opts.onBind(body): gắn sự kiện cho phần thêm
     -------------------------------------------------------------------------- */
  function openMaterialViewer(mat, opts) {
    opts = opts || {};
    var CLP = C();
    var files = mat.files || [];
    var classNames = L.materialClassIds(mat).map(function (id) { return CLP.getClassName(id); }).join(", ");

    var fileList = files.map(function (f, idx) {
      return "<button type='button' class='viewer-file" + (idx === 0 ? " active" : "") + "' data-viewer-file='" + idx + "'>" +
        "<span class='" + L.fileIconClass(f) + "'>" + L.fileIcon(f) + "</span>" +
        "<span class='viewer-file-name'>" + esc(f.fileName) + "</span>" +
      "</button>";
    }).join("");

    var html =
      "<div class='viewer-layout'>" +
        "<aside class='viewer-side'>" +
          "<div class='viewer-meta'>" +
            (mat.lessonDate ? "<div><span class='meta-label'>Ngày dạy:</span> " + esc(CLP.isoToDisplay(mat.lessonDate)) + "</div>" : "") +
            (mat.lesson ? "<div><span class='meta-label'>Chủ đề:</span> " + esc(mat.lesson) + "</div>" : "") +
            "<div><span class='meta-label'>Lớp:</span> " + esc(classNames || "—") + "</div>" +
          "</div>" +
          (mat.description ? "<div class='viewer-desc'>" + L.formatMathText(mat.description) + "</div>" : "") +
          (files.length ? "<div class='viewer-files-title'>" + esc(opts.filesTitle || "Tệp bài giảng") + " (" + files.length + ")</div><div class='viewer-files'>" + fileList + "</div>" +
            "<button type='button' class='btn btn-outline btn-sm btn-block' data-viewer-dl-all>Tải xuống tất cả</button>" : "") +
          (opts.sideHtml || "") +
        "</aside>" +
        "<section class='viewer-main' id='viewer-main'>" +
          (files.length ? "" : "<div class='empty-state'>Học liệu này chưa có tệp đính kèm.</div>") +
        "</section>" +
      "</div>";

    var body = CLP.openFocus(mat.title, html, { onClose: opts.onClose });
    var main = body.querySelector("#viewer-main");

    function show(idx) {
      body.querySelectorAll("[data-viewer-file]").forEach(function (b) {
        b.classList.toggle("active", Number(b.getAttribute("data-viewer-file")) === idx);
      });
      if (files[idx]) {
        window.CLP_STORAGE.mountFilePreview(main, files[idx].fileId, CLP.data, CLP.esc.bind(CLP));
      }
    }
    body.querySelectorAll("[data-viewer-file]").forEach(function (b) {
      b.addEventListener("click", function () { show(Number(b.getAttribute("data-viewer-file"))); });
    });
    var dlAll = body.querySelector("[data-viewer-dl-all]");
    if (dlAll) {
      dlAll.addEventListener("click", function () {
        files.forEach(function (f, i) { setTimeout(function () { L.downloadFile(f); }, i * 400); });
      });
    }
    if (files.length) show(0);
    if (typeof opts.onBind === "function") opts.onBind(body);
    return body;
  }

  /* --------------------------------------------------------------------------
     KHUNG XEM FILE ĐỀ GỐC (nhiều tệp thì có nút chuyển)
     -------------------------------------------------------------------------- */
  function paperPaneHtml(files) {
    var tabs = files.length > 1 ? "<div class='file-chips paper-tabs'>" + files.map(function (f, i) {
      return "<button type='button' class='file-chip' data-paper-tab='" + i + "' title='" + esc(f.fileName) + "'>" +
        "<span class='" + L.fileIconClass(f) + "'>" + L.fileIcon(f) + "</span>" +
        "<span class='file-chip-name'>" + esc(f.fileName) + "</span></button>";
    }).join("") + "</div>" : "";
    return tabs + "<div data-paper-view></div>";
  }

  // Chỗ đặt nút Mở tab mới / Toàn màn hình / Tải xuống: góc trên bên phải cửa sổ làm bài
  function fileActionsHost() {
    var bar = document.getElementById("focus-actions");
    if (!bar) return null;
    var host = bar.querySelector(".focus-file-actions");
    if (!host) {
      host = document.createElement("div");
      host.className = "focus-file-actions";
      bar.appendChild(host);
    }
    return host;
  }

  // opts.wholePage: nút "Toàn màn hình" phóng to cả cửa sổ làm bài (đề + phiếu trả lời chia đôi),
  // các nút của tệp đề nằm ở góc trên bên phải
  function mountPaper(root, files, opts) {
    opts = opts || {};
    var CLP = C();
    var view = root.querySelector("[data-paper-view]");
    if (!view || !files.length) return;
    function show(idx) {
      root.querySelectorAll("[data-paper-tab]").forEach(function (b) {
        b.classList.toggle("active", Number(b.getAttribute("data-paper-tab")) === idx);
      });
      window.CLP_STORAGE.mountFilePreview(view, files[idx].fileId, CLP.data, CLP.esc.bind(CLP),
        opts.wholePage ? { fullscreenTarget: document.getElementById("focus-overlay"), toolbarHost: fileActionsHost() } : null);
    }
    root.querySelectorAll("[data-paper-tab]").forEach(function (b) {
      b.addEventListener("click", function () { show(Number(b.getAttribute("data-paper-tab"))); });
    });
    show(0);
  }

  /* --------------------------------------------------------------------------
     KHỐI CÂU HỎI (dùng cho làm bài & xem lại)
     -------------------------------------------------------------------------- */
  function fmtPts(x) {
    return String(Math.round((Number(x) || 0) * 1000) / 1000).replace(".", ",");
  }

  // Câu Đúng/Sai: 1 mệnh đề (2 nút Đúng / Sai) hoặc nhiều ý a), b), c), d)
  function tfBodyHtml(q, idx, value, mode, showKey) {
    var n = L.tfCount(q);
    var v = L.tfNormalize(value, n);
    var key = L.tfNormalize(q.answer, n);
    var rows = "";
    for (var j = 0; j < n; j++) {
      var btns = ["T", "F"].map(function (val) {
        var selected = v.charAt(j) === val;
        var cls = "q-tf-btn " + (val === "T" ? "is-true" : "is-false") + (selected ? " selected" : "");
        if (showKey && key.charAt(j) === val) cls += " is-key";
        if (mode !== "answer" && showKey && selected && key.charAt(j) !== val) cls += " is-wrong";
        return "<button type='button' class='" + cls + "' data-q='" + idx + "' data-tf-j='" + j + "' data-tf-v='" + val + "'" + (mode !== "answer" ? " disabled" : "") + ">" + L.tfLabel(val) + "</button>";
      }).join("");
      rows += "<div class='q-tf-row'>" + (n > 1 ? "<span class='q-tf-letter'>" + L.TF_LETTERS[j] + ")</span>" : "") + btns + "</div>";
    }
    return "<div class='q-tf" + (n > 1 ? " q-tf-multi" : "") + "'>" + rows + "</div>";
  }

  function resultBadges(q, detail) {
    if (!detail) return "";
    if (detail.correct === true) return "<span class='badge badge-success'>Đúng</span>";
    if (detail.correct !== false) return "";
    if (q.kind === "tf" && detail.n > 1 && detail.right > 0) {
      return "<span class='badge badge-warning'>Đúng " + detail.right + "/" + detail.n + " ý · " + fmtPts(detail.points) + " đ</span>";
    }
    return "<span class='badge badge-danger'>Sai</span>";
  }

  function questionBlockHtml(q, idx, value, mode, detail, label) {
    // mode: "answer" (đang làm) | "review" (xem lại có/không có đáp án) | "key" (GV xem đáp án)
    var showKey = mode === "key" || (mode === "review" && detail && detail.showKey);
    var head =
      "<div class='q-head'>" +
        "<span class='q-num'>" + esc(label || ("Câu " + (idx + 1))) + "</span>" +
        (q.written ? "" : "<span class='badge badge-gray'>" + L.KIND_LABELS[q.kind] + "</span>") +
        "<span class='q-points'>" + fmtPts(q.points) + " điểm</span>" +
        resultBadges(q, detail) +
      "</div>";
    var text = q.text ? "<div class='q-text'>" + L.formatMathText(q.text) + "</div>" : "";
    var bodyHtml = "";

    if (q.kind === "mcq") {
      var count = q.options && q.options.length ? q.options.length : (q.optionCount || 4);
      var hasOptText = (q.options || []).some(function (o) { return o && String(o).trim(); });
      var opts = [];
      for (var i = 0; i < count; i++) {
        var letter = L.LETTERS[i];
        var selected = value === letter;
        var cls = "q-opt" + (hasOptText ? " q-opt-full" : "") + (selected ? " selected" : "");
        if (showKey && letter === q.answer) cls += " is-key";
        if (mode !== "answer" && selected && detail && detail.correct === false) cls += " is-wrong";
        opts.push(
          "<button type='button' class='" + cls + "' data-q='" + idx + "' data-opt='" + letter + "'" + (mode !== "answer" ? " disabled" : "") + ">" +
            "<span class='q-opt-letter'>" + letter + "</span>" +
            (hasOptText ? "<span class='q-opt-text'>" + L.formatMathText(q.options[i] || "") + "</span>" : "") +
          "</button>"
        );
      }
      bodyHtml = "<div class='q-opts" + (hasOptText ? " q-opts-full" : "") + "'>" + opts.join("") + "</div>";
    } else if (q.kind === "tf") {
      bodyHtml = tfBodyHtml(q, idx, value, mode, showKey);
    } else if (q.kind === "short") {
      if (mode === "answer") {
        bodyHtml = "<input type='text' class='form-control q-short' data-q-short='" + idx + "' value='" + esc(value || "") + "' placeholder='Đáp án cuối cùng' autocomplete='off' inputmode='decimal' />";
      } else {
        bodyHtml = "<div class='q-given" + (detail && detail.correct === false ? " is-wrong" : "") + "'>Trả lời: <strong>" + (value ? esc(value) : "<em>(bỏ trống)</em>") + "</strong></div>";
      }
      if (showKey) {
        bodyHtml += "<div class='q-key'>Đáp án: <strong>" + esc(String(q.answer || "").split("|").join("  hoặc  ")) + "</strong></div>";
      }
    } else {
      bodyHtml = "<div class='q-essay-note'>" + (q.written ? "Phần tự luận: làm" : "Làm") + " bài ra giấy, chụp ảnh và đính kèm ở phần <strong>Nộp ảnh bài làm</strong>.</div>";
      if (detail && typeof detail.essayPoints === "number") {
        bodyHtml += "<div class='q-key'>Giáo viên chấm: <strong>" + detail.essayPoints + " / " + (Number(q.points) || 0) + " điểm</strong></div>";
      }
    }

    if (showKey && q.kind === "mcq" && mode !== "answer") {
      bodyHtml += "<div class='q-key'>Đáp án đúng: <strong>" + esc(q.answer || "—") + "</strong></div>";
    }
    if (showKey && q.solution) {
      bodyHtml += "<div class='q-solution'><strong>Lời giải:</strong> " + L.formatMathText(q.solution) + "</div>";
    }

    // Phiếu trả lời theo file đề (không có nội dung câu): hiển thị gọn
    var compact = !q.text && (q.kind === "tf" || q.kind === "short" ||
      (q.kind === "mcq" && !(q.options || []).some(function (o) { return o && String(o).trim(); })));
    if (compact) {
      var wide = q.kind === "tf" && L.tfCount(q) > 1;
      return "<div class='q-block q-compact q-compact-" + q.kind + (wide ? " q-compact-tall" : "") + "' id='q-block-" + idx + "'>" +
        "<span class='q-num'>" + esc(label || ("Câu " + (idx + 1))) + "</span>" + bodyHtml + resultBadges(q, detail) + "</div>";
    }
    return "<div class='q-block' id='q-block-" + idx + "'>" + head + text + bodyHtml + "</div>";
  }

  // Danh sách câu, chia theo phần (I. Trắc nghiệm, II. Đúng/Sai, III. Trả lời ngắn, Tự luận) khi đề có nhiều phần
  var ROMAN = ["I", "II", "III", "IV", "V", "VI"];
  function groupedQuestionsHtml(ass, render, gopts) {
    gopts = gopts || {};
    var qs = ass.questions || [];
    var groups = [];
    qs.forEach(function (q) { if (groups.indexOf(q.kind) === -1) groups.push(q.kind); });
    var multi = groups.length > 1;
    var last = null;
    var part = 0;
    return qs.map(function (q, idx) {
      var head = "";
      if (multi && q.kind !== last) {
        last = q.kind;
        var hint = q.kind === "tf" ? "Chọn Đúng hoặc Sai cho " + (qs.some(function (x) { return x.kind === "tf" && L.tfCount(x) > 1; }) ? "từng ý." : "mỗi câu.") :
          (q.kind === "short" ? "Chỉ điền đáp án cuối cùng." : (q.kind === "mcq" ? "Chọn một phương án đúng." : (gopts.essayHint || "")));
        head = "<div class='q-part-title'><span>Phần " + ROMAN[part++] + ". " + esc(L.PART_TITLES[q.kind] || "") + "</span>" +
          (hint ? "<span class='q-part-hint'>" + hint + "</span>" : "") + "</div>";
      }
      return head + render(q, idx, L.questionLabel(ass, idx, multi));
    }).join("");
  }

  /* --------------------------------------------------------------------------
     POPUP LÀM BÀI (học sinh) / XEM TRƯỚC (giáo viên)
     opts: { studentId, preview, onSubmitted(sub) }
     -------------------------------------------------------------------------- */
  function openAssignmentRunner(ass, opts) {
    opts = opts || {};
    var CLP = C();
    var questions = ass.questions || [];
    var answers = {};
    var pendingFiles = [];
    var dirty = false;
    var upload = L.needsUpload(ass);
    var due = L.dueInfo(ass);
    var paper = L.paperFiles(ass);
    var hasPaper = paper.length > 0;

    var dropHtml = opts.preview ? "<div class='empty-state'>(Học sinh sẽ tải ảnh bài làm tại đây)</div>" :
      "<label class='file-drop-zone' id='runner-drop'>" +
        "<input type='file' id='runner-files' accept='" + L.WORK_ACCEPT + "' multiple />" +
        "<div><strong>Bấm để chụp / chọn ảnh bài làm</strong></div>" +
        "<div class='runner-hint'>hoặc kéo thả ảnh vào đây • chọn được nhiều ảnh hoặc PDF</div>" +
      "</label>" +
      "<div class='work-thumbs' id='runner-thumbs'></div>";

    // Phần tự luận của đề (làm ra giấy): gộp luôn ô nộp ảnh vào đây, không lặp thêm khung riêng
    var essayInline = upload && questions.some(function (q) { return q.kind === "essay" && q.written; });
    var essayDone = false;
    var qHtml = groupedQuestionsHtml(ass, function (q, idx, label) {
      if (essayInline && q.kind === "essay" && q.written) {
        if (essayDone) return "";
        essayDone = true;
        var pts = questions.filter(function (x) { return x.kind === "essay" && x.written; })
          .reduce(function (t, x) { return t + (Number(x.points) || 0); }, 0);
        return "<div class='q-block runner-upload runner-upload-inline' id='q-block-" + idx + "'>" +
          (pts ? "<div class='q-head'><span class='q-num'>Ảnh bài làm tự luận</span><span class='q-points'>" + fmtPts(pts) + " điểm</span></div>" : "") +
          dropHtml +
        "</div>";
      }
      return questionBlockHtml(q, idx, "", opts.preview ? "key" : "answer", null, label);
    }, { essayHint: essayInline ? "Làm ra giấy, chụp rõ từng trang rồi nộp ảnh tại đây." : "" });

    var uploadHtml = (upload && !essayInline) ? (
      "<div class='runner-upload'>" +
        "<div class='runner-section-title'>" + (questions.length ? "Nộp ảnh bài làm tự luận" : "Nộp ảnh bài làm") + "</div>" +
        "<p class='runner-hint'>Chụp rõ từng trang bài làm trên giấy (có thể chọn nhiều ảnh hoặc tệp PDF). Ảnh sẽ được tự động nén cho nhẹ.</p>" +
        dropHtml +
      "</div>"
    ) : "";

    var html =
      "<div class='runner" + (hasPaper ? " runner-split" : " runner-single") + (questions.length ? "" : " runner-paper-only") + "'>" +
        (hasPaper ? "<section class='runner-paper'>" + paperPaneHtml(paper) + "</section>" : "") +
        "<section class='runner-sheet'>" +
          (opts.preview ? "<div class='alert-inline alert-info'>Đây là màn hình học sinh sẽ thấy.</div>" : "") +
          "<div class='runner-info'>" +
            "<span class='badge " + (due.overdue ? "badge-danger" : (due.soon ? "badge-warning" : "badge-gray")) + "'>" + esc(due.label) + "</span>" +
            "<span class='badge badge-primary'>" + esc(L.compositionLabel(ass)) + "</span>" +
          "</div>" +
          (ass.description ? "<div class='runner-desc'>" + L.formatMathText(ass.description) + "</div>" : "") +
          (hasPaper && qHtml ? "<div class='runner-section-title'>Phiếu trả lời</div>" : "") +
          (qHtml ? "<div class='q-list'>" + qHtml + "</div>" : "") +
          uploadHtml +
          (opts.preview ? "" :
            "<div class='runner-footer'>" +
              "<div class='runner-progress' id='runner-progress'></div>" +
              "<button type='button' class='btn btn-primary' id='runner-submit'>Nộp bài</button>" +
            "</div>") +
        "</section>" +
      "</div>";

    var body = CLP.openFocus((opts.preview ? "Xem trước: " : "") + ass.title, html, {
      confirmClose: function () {
        return dirty ? "Bài làm chưa được nộp sẽ bị mất. Em vẫn muốn đóng?" : "";
      },
      onClose: function () {
        pendingFiles.forEach(function (p) { if (p.url) URL.revokeObjectURL(p.url); });
      }
    });

    mountPaper(body, paper, { wholePage: true });
    if (opts.preview) return;
    if (window.CLP_AI && ass.aiHint !== false && (hasPaper || ass.solutionFile || questions.length)) CLP_AI.mount(body.querySelector(".runner-sheet"), ass);

    function updateProgress() {
      var autoQs = questions.filter(function (q) { return q.kind !== "essay"; });
      var done = autoQs.filter(function (q) {
        return L.isAnswered(q, answers[questions.indexOf(q)]);
      }).length;
      var txt = autoQs.length ? "Đã trả lời " + done + "/" + autoQs.length + " câu" : "";
      if (upload) txt += (txt ? " • " : "") + pendingFiles.length + " ảnh bài làm";
      body.querySelector("#runner-progress").textContent = txt;
    }

    body.querySelectorAll(".q-opt").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var qi = btn.getAttribute("data-q");
        var letter = btn.getAttribute("data-opt");
        answers[qi] = answers[qi] === letter ? "" : letter;
        body.querySelectorAll(".q-opt[data-q='" + qi + "']").forEach(function (b) {
          b.classList.toggle("selected", b.getAttribute("data-opt") === answers[qi]);
        });
        dirty = true;
        updateProgress();
      });
    });
    body.querySelectorAll(".q-tf-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var qi = btn.getAttribute("data-q");
        var n = L.tfCount(questions[qi]);
        var j = Number(btn.getAttribute("data-tf-j"));
        var val = btn.getAttribute("data-tf-v");
        var cur = L.tfNormalize(answers[qi], n);
        var next = cur.slice(0, j) + (cur.charAt(j) === val ? "_" : val) + cur.slice(j + 1);
        answers[qi] = /^_+$/.test(next) ? "" : next;
        body.querySelectorAll(".q-tf-btn[data-q='" + qi + "'][data-tf-j='" + j + "']").forEach(function (b) {
          b.classList.toggle("selected", next.charAt(j) === b.getAttribute("data-tf-v"));
        });
        dirty = true;
        updateProgress();
      });
    });
    body.querySelectorAll("[data-q-short]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        answers[inp.getAttribute("data-q-short")] = inp.value;
        dirty = true;
        updateProgress();
      });
    });

    function renderThumbs() {
      var box = body.querySelector("#runner-thumbs");
      if (!box) return;
      box.innerHTML = pendingFiles.map(function (p, i) {
        var isImg = /^image\//.test(p.file.type || "");
        return "<div class='work-thumb'>" +
          (isImg ? "<img src='" + p.url + "' alt='Trang " + (i + 1) + "' />" : "<div class='work-thumb-file'>PDF<br/><small>" + esc(p.file.name) + "</small></div>") +
          "<span class='work-thumb-num'>Trang " + (i + 1) + "</span>" +
          "<button type='button' class='work-thumb-del' data-del-thumb='" + i + "' title='Xóa ảnh'>✕</button>" +
        "</div>";
      }).join("");
      box.querySelectorAll("[data-del-thumb]").forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.preventDefault();
          var i = Number(b.getAttribute("data-del-thumb"));
          if (pendingFiles[i] && pendingFiles[i].url) URL.revokeObjectURL(pendingFiles[i].url);
          pendingFiles.splice(i, 1);
          renderThumbs();
          updateProgress();
        });
      });
    }

    function addFiles(list) {
      var ok = L.filterPickedFiles(list, function (f) {
        return /^image\//.test(f.type || "") || /\.(pdf|jpe?g|png|webp|heic)$/i.test(f.name || "");
      }, function (msg) { CLP.showToast(msg); });
      ok.forEach(function (f) {
        pendingFiles.push({ file: f, url: /^image\//.test(f.type || "") ? URL.createObjectURL(f) : "" });
      });
      if (ok.length) dirty = true;
      renderThumbs();
      updateProgress();
    }

    var fileInput = body.querySelector("#runner-files");
    var drop = body.querySelector("#runner-drop");
    if (fileInput) {
      fileInput.addEventListener("change", function () {
        addFiles(fileInput.files);
        fileInput.value = "";
      });
      drop.addEventListener("dragover", function (e) { e.preventDefault(); drop.classList.add("is-dragover"); });
      drop.addEventListener("dragleave", function () { drop.classList.remove("is-dragover"); });
      drop.addEventListener("drop", function (e) {
        e.preventDefault();
        drop.classList.remove("is-dragover");
        if (e.dataTransfer) addFiles(e.dataTransfer.files);
      });
    }

    updateProgress();

    body.querySelector("#runner-submit").addEventListener("click", function () {
      var btn = this;
      var autoQs = questions.map(function (q, i) { return { q: q, i: i }; }).filter(function (x) { return x.q.kind !== "essay"; });
      var blank = autoQs.filter(function (x) { return !L.isAnswered(x.q, answers[x.i]); }).length;
      var warn = [];
      if (blank) warn.push("Còn " + blank + " câu chưa trả lời (hoặc chưa chọn đủ Đúng/Sai cho các ý).");
      if (!questions.length && !pendingFiles.length) {
        CLP.showToast("Em hãy chụp hoặc chọn ảnh bài làm trước khi nộp.");
        return;
      }
      if (upload && !pendingFiles.length) warn.push("Em chưa đính kèm ảnh bài làm tự luận.");
      var msg = (warn.length ? warn.join("\n") + "\n\n" : "") + "Em chắc chắn muốn nộp bài?";
      if (!window.confirm(msg)) return;

      btn.disabled = true;
      btn.textContent = "Đang nộp...";
      L.saveFiles(pendingFiles.map(function (p) { return p.file; }), { compressImages: true }).then(function (metas) {
        var sub = saveSubmission(ass, opts.studentId, answers, metas);
        dirty = false;
        CLP.closeFocus(true);
        CLP.showToast(sub.status === "graded" ? "Đã nộp bài! Điểm: " + sub.score + "/10" : "Đã nộp bài! Chờ giáo viên chấm.");
        if (typeof opts.onSubmitted === "function") opts.onSubmitted(sub);
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = "Nộp bài";
        CLP.showToast((err && err.message) || "Không lưu được bài làm.");
      });
    });
  }

  function saveSubmission(ass, studentId, answers, metas) {
    var CLP = C();
    var stamp = L.nowStamp();
    var graded = L.gradeAuto(ass, answers);
    var manual = L.needsUpload(ass);
    var cleanAnswers = {};
    Object.keys(answers).forEach(function (k) {
      if (answers[k] !== undefined && String(answers[k]).trim() !== "") cleanAnswers[k] = String(answers[k]).trim();
    });

    var sub = L.getSubmission(studentId, ass.id);
    if (sub) {
      L.deleteFiles(sub.files);
      L.deleteFiles(sub.feedbackFiles);
      sub.attempt = (sub.attempt || 1) + 1;
    } else {
      sub = { id: CLP.nextId("SUB", CLP.data.studentSubmissions), studentId: studentId, assignmentId: ass.id, attempt: 1 };
      CLP.data.studentSubmissions.push(sub);
    }
    sub.answers = cleanAnswers;
    sub.files = metas || [];
    sub.submittedAt = stamp.iso;
    sub.date = stamp.date;
    sub.autoPoints = graded.autoPoints;
    sub.autoMax = graded.autoMax;
    sub.correctCount = graded.details.filter(function (d) { return d.correct; }).length;
    sub.totalCount = graded.details.filter(function (d) { return d.kind !== "essay"; }).length;
    sub.essayPoints = [];
    sub.feedbackFiles = [];
    sub.teacherComment = "";
    sub.gradedAt = null;
    sub.autoGraded = false;
    if (manual) {
      sub.status = "submitted";
      sub.score = null;
    } else {
      sub.status = "graded";
      sub.autoGraded = true;
      sub.score = L.computeScore(ass, graded.autoPoints, []);
      sub.gradedAt = stamp.iso;
    }
    CLP.save();
    return sub;
  }

  /* --------------------------------------------------------------------------
     XEM LẠI BÀI LÀM (dùng cho học sinh xem kết quả & giáo viên chấm bài)
     opts.showKey: hiện đáp án & lời giải
     -------------------------------------------------------------------------- */
  function reviewQuestionsHtml(ass, sub, showKey) {
    var graded = L.gradeAuto(ass, sub.answers || {});
    var essayIdx = 0;
    return groupedQuestionsHtml(ass, function (q, idx, label) {
      var d = graded.details[idx];
      var detail = { correct: q.kind === "essay" ? null : d.correct, showKey: showKey, right: d.right, n: d.n, points: d.points };
      if (q.kind === "essay") {
        var pts = sub.essayPoints ? sub.essayPoints[idx] : undefined;
        if (sub.status === "graded" && typeof pts === "number") detail.essayPoints = pts;
        essayIdx++;
      }
      // Ẩn đúng/sai khi không được phép xem đáp án
      if (!showKey && q.kind !== "essay") detail.correct = null;
      return questionBlockHtml(q, idx, (sub.answers || {})[idx], "review", detail, label);
    });
  }

  function workFilesHtml(files, title) {
    if (!files || !files.length) return "";
    return "<div class='runner-section-title'>" + esc(title) + " (" + files.length + ")</div>" +
      "<div class='work-pages'>" + files.map(function (f, i) {
        return "<div class='work-page'>" +
          "<div class='work-page-head'><span>Trang " + (i + 1) + "</span>" +
            "<button type='button' class='btn btn-outline btn-sm' data-rotate-page='" + i + "'>Xoay ↻</button></div>" +
          "<div class='work-page-view' data-work-page='" + f.fileId + "'></div>" +
        "</div>";
      }).join("") + "</div>";
  }

  function mountWorkFiles(root) {
    var CLP = C();
    root.querySelectorAll("[data-work-page]").forEach(function (el) {
      window.CLP_STORAGE.mountFilePreview(el, el.getAttribute("data-work-page"), CLP.data, CLP.esc.bind(CLP));
    });
    root.querySelectorAll("[data-rotate-page]").forEach(function (btn) {
      var deg = 0;
      btn.addEventListener("click", function () {
        deg = (deg + 90) % 360;
        var page = btn.closest(".work-page");
        var img = page && page.querySelector("img");
        if (img) {
          img.style.transform = "rotate(" + deg + "deg)";
          img.classList.toggle("is-sideways", deg % 180 !== 0);
        }
      });
    });
  }

  function canSeeKey(ass, sub) {
    var policy = ass.showAnswers || "after-submit";
    if (policy === "never") return false;
    if (policy === "after-graded") return sub && sub.status === "graded";
    return Boolean(sub);
  }

  function scoreSummaryHtml(ass, sub) {
    var st = L.submissionStatus(sub);
    var manual = L.needsUpload(ass);
    var scoreTxt = typeof sub.score === "number" ? "<span class='score-big'>" + sub.score + "</span><span class='score-max'>/10</span>" : "<span class='score-pending'>Chờ chấm</span>";
    var autoTxt = sub.totalCount ? "Phần chấm tự động: " + fmtPts(sub.autoPoints) + "/" + fmtPts(sub.autoMax) + " điểm (đúng hoàn toàn " + sub.correctCount + "/" + sub.totalCount + " câu)" : "";
    return "<div class='score-card'>" +
      "<div class='score-main'>" + scoreTxt + "</div>" +
      "<div class='score-meta'>" +
        "<span class='badge " + st.badge + "'>" + st.label + "</span>" +
        (autoTxt ? "<div>" + esc(autoTxt) + "</div>" : "") +
        (manual && sub.status !== "graded" ? "<div>Bài đang chờ giáo viên chấm.</div>" : "") +
        "<div class='muted'>Nộp lúc " + esc(L.formatStamp(sub.submittedAt)) + (sub.attempt > 1 ? " • Lần nộp thứ " + sub.attempt : "") + "</div>" +
      "</div>" +
    "</div>";
  }

  function feedbackHtml(sub) {
    if (sub.status !== "graded" || (!sub.teacherComment && !(sub.feedbackFiles || []).length)) return "";
    return "<div class='feedback-box'>" +
      "<div class='runner-section-title'>Nhận xét của giáo viên</div>" +
      (sub.teacherComment ? "<div class='feedback-text'>" + L.formatMathText(sub.teacherComment) + "</div>" : "") +
      ((sub.feedbackFiles || []).length ? workFilesHtml(sub.feedbackFiles, "Lời giải / chữa bài của giáo viên") : "") +
    "</div>";
  }

  // Học sinh xem kết quả bài đã nộp
  function openSubmissionResult(ass, sub, opts) {
    opts = opts || {};
    var CLP = C();
    var showKey = canSeeKey(ass, sub);
    var canRedo = ass.allowResubmit !== false;
    var solutionBlock = "";
    if (showKey && (ass.solutionText || (ass.solutionFile && ass.solutionFile.fileId))) {
      solutionBlock = "<div class='feedback-box'>" +
        "<div class='runner-section-title'>Lời giải chung của bài</div>" +
        (ass.solutionText ? "<div class='feedback-text'>" + L.formatMathText(ass.solutionText) + "</div>" : "") +
        (ass.solutionFile && ass.solutionFile.fileId ? "<div class='work-page-view' data-work-page='" + ass.solutionFile.fileId + "'></div>" : "") +
      "</div>";
    }
    var paper = L.paperFiles(ass);
    var hasPaper = paper.length > 0;
    var hasQuestions = (ass.questions || []).length > 0;
    var html =
      "<div class='runner" + (hasPaper ? " runner-split" : " runner-single") + (hasQuestions ? "" : " runner-paper-only") + "'>" +
        (hasPaper ? "<section class='runner-paper'>" + paperPaneHtml(paper) + "</section>" : "") +
        "<section class='runner-sheet'>" +
          scoreSummaryHtml(ass, sub) +
          (canRedo ? "<div class='result-redo-top'><button type='button' class='btn btn-primary btn-sm' data-result-redo='1'>Làm lại bài</button><span class='muted'>Bài mới sẽ thay bài đã nộp.</span></div>" : "") +
          feedbackHtml(sub) +
          (!showKey ? "<div class='alert-inline alert-info'>" + ((ass.showAnswers || "after-submit") === "never" ? "Giáo viên không công bố đáp án cho bài này." : "Đáp án sẽ hiện sau khi giáo viên chấm xong.") + "</div>" : "") +
          (hasQuestions ? "<div class='runner-section-title'>Bài làm của em</div>" +
            "<div class='q-list'>" + reviewQuestionsHtml(ass, sub, showKey) + "</div>" : "") +
          workFilesHtml(sub.files, "Ảnh bài làm đã nộp") +
          solutionBlock +
          (canRedo ? "<div class='runner-footer'><span class='runner-progress'>Muốn luyện lại? Bài mới sẽ thay bài đã nộp.</span><button type='button' class='btn btn-outline' id='result-redo'>Làm lại bài</button></div>" : "") +
        "</section>" +
      "</div>";
    var body = CLP.openFocus("Kết quả: " + ass.title, html, { onClose: opts.onClose });
    mountPaper(body, paper, { wholePage: true });
    mountWorkFiles(body);
    body.querySelectorAll("#result-redo, [data-result-redo]").forEach(function (redo) {
      redo.addEventListener("click", function () {
        if (sub.status === "graded" && !sub.autoGraded && !window.confirm("Bài này giáo viên đã chấm. Làm lại sẽ thay bài cũ và cần giáo viên chấm lại. Tiếp tục?")) return;
        CLP.closeFocus(true);
        if (typeof opts.onRedo === "function") opts.onRedo();
      });
    });
  }

  window.CLP_LEARN_UI = {
    openMaterialViewer: openMaterialViewer,
    paperPaneHtml: paperPaneHtml,
    mountPaper: mountPaper,
    questionBlockHtml: questionBlockHtml,
    openAssignmentRunner: openAssignmentRunner,
    reviewQuestionsHtml: reviewQuestionsHtml,
    workFilesHtml: workFilesHtml,
    mountWorkFiles: mountWorkFiles,
    scoreSummaryHtml: scoreSummaryHtml,
    openSubmissionResult: openSubmissionResult,
    canSeeKey: canSeeKey
  };
})();
