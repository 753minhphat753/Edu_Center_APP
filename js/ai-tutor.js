/* ============================================================================
   ai-tutor.js — Trợ lý AI gợi ý khi làm bài (Gemini qua Cloudflare Worker)
   - Khóa API nằm ở Worker, không có trong trang web này.
   - Gửi POST JSON: { messages:[{role:"user"|"model",text}], context:{...} }
   - Worker trả về JSON: { reply: "..." } (hoặc { error: "..." })
   ============================================================================ */
(function () {
  "use strict";

  var DEFAULT_URL = "https://trungnam-ai-tutor.dangminhphat753.workers.dev/";
  var URL_KEY = "CLP_AI_TUTOR_URL";
  var HINT_LIMIT = 15; // số lượt hỏi tối đa mỗi lần mở bài

  function getUrl() {
    try { return window.localStorage.getItem(URL_KEY) || DEFAULT_URL; } catch (e) { return DEFAULT_URL; }
  }
  function setUrl(u) {
    try { window.localStorage.setItem(URL_KEY, u); } catch (e) { /* bỏ qua */ }
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function ask(payload) {
    return fetch(getUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || data.error) throw new Error(data.error || "Trợ lý AI đang bận, em thử lại sau nhé.");
        return String(data.reply || data.text || "");
      });
    });
  }

  /* ---------------- Đọc file đề + file đáp án cho AI ----------------
     - PDF, ảnh: gửi nguyên file (Gemini tự đọc chữ, hình, công thức).
     - Word: Gemini không đọc được .docx, nên lấy chữ + ảnh nhúng bên trong để gửi.
     Đọc một lần mỗi lần mở bài, các lượt hỏi sau dùng lại. */
  var MAX_FILE_CHARS = 13 * 1024 * 1024; // tổng dung lượng file gửi đi (base64), dưới giới hạn ~18MB của Worker
  var AI_TYPES = /^(application\/pdf|image\/(png|jpeg|webp|heic|heif))$/i;

  function mimeOf(meta, rec) {
    var t = (rec && rec.type) || meta.fileType || meta.type || "";
    var n = (meta.fileName || meta.name || "").toLowerCase();
    if (!t || t === "application/octet-stream") {
      if (/\.pdf$/.test(n)) t = "application/pdf";
      else if (/\.jpe?g$/.test(n)) t = "image/jpeg";
      else if (/\.png$/.test(n)) t = "image/png";
      else if (/\.webp$/.test(n)) t = "image/webp";
    }
    return t;
  }

  function loadFilesForAI(metas, role) {
    // role: "đề" | "đáp án"; trả về { texts:[], files:[], notes:[] }
    var S = window.CLP_STORAGE;
    var out = { texts: [], files: [], notes: [], chars: 0 };
    var chain = Promise.resolve();
    (metas || []).forEach(function (meta) {
      if (!meta || !meta.fileId) return;
      chain = chain.then(function () {
        return S.getFile(meta.fileId, window.CLP && window.CLP.data);
      }).then(function (rec) {
        var name = meta.fileName || meta.name || rec && rec.name || "file";
        if (!rec || !rec.blob) { out.notes.push("Không mở được file " + role + " \"" + name + "\"."); return; }
        var mime = mimeOf(meta, rec);
        if (/\.docx$/i.test(name)) {
          return S.extractDocxForAI(rec.blob).then(function (r) {
            out.texts.push("[Nội dung file " + role + " \"" + name + "\" (đọc từ Word, công thức dạng ảnh có thể bị thiếu)]\n" + r.text);
            r.images.forEach(function (img, k) {
              if (!AI_TYPES.test(img.mimeType)) return;
              if (out.chars + img.data.length > MAX_FILE_CHARS) return;
              out.chars += img.data.length;
              out.files.push({ name: name + " – Hình " + (k + 1), mimeType: img.mimeType, data: img.data });
            });
          });
        }
        if (AI_TYPES.test(mime)) {
          return S.blobToBase64(rec.blob).then(function (data) {
            if (out.chars + data.length > MAX_FILE_CHARS) { out.notes.push("File " + role + " \"" + name + "\" quá lớn nên AI không đọc được."); return; }
            out.chars += data.length;
            out.files.push({ name: name, mimeType: mime, data: data });
          });
        }
        out.notes.push("File " + role + " \"" + name + "\" có định dạng AI chưa đọc được (chỉ đọc PDF, ảnh, Word .docx).");
      }).catch(function () {
        out.notes.push("Không đọc được file " + role + " \"" + (meta.fileName || meta.name || "") + "\".");
      });
    });
    return chain.then(function () { return out; });
  }

  function buildBaseContext(ass) {
    var L = window.CLP_LEARN || {};
    var qs = ass.questions || [];
    var sheet = [], key = [], legacy = [];
    var mcqLabels = [];
    var tfLabels = [], shortLabels = [];
    qs.forEach(function (q, i) {
      var label = L.questionLabel ? L.questionLabel(ass, i) : "Câu " + (i + 1);
      if (q.kind === "mcq") {
        mcqLabels.push(label);
        if (q.answer) key.push(label + ": " + q.answer);
        if (q.text) legacy.push(label + ": " + q.text + (q.options && q.options.length ? " | Phương án: " + q.options.join(" / ") : ""));
      } else if (q.kind === "tf" && q.num) {
        tfLabels.push(label);
        var n = L.tfCount ? L.tfCount(q) : 4;
        var ans = L.tfNormalize ? L.tfNormalize(q.answer, n) : String(q.answer || "");
        if (ans) key.push(label + " (Đúng/Sai): " + ans.split("").map(function (c, j) {
          return (n > 1 ? (L.TF_LETTERS || [])[j] + ") " : "") + (c === "T" ? "Đúng" : (c === "F" ? "Sai" : "?"));
        }).join(", "));
      } else if (q.kind === "short" && q.num && !q.text) {
        shortLabels.push(label);
        if (q.answer) key.push(label + " (trả lời ngắn): " + q.answer);
      } else if (!q.written) {
        legacy.push(label + " (" + q.kind + "): " + (q.text || ""));
        if (q.answer || q.solution) key.push(label + ": " + (q.answer || "") + (q.solution ? " — " + q.solution : ""));
      }
    });
    if (mcqLabels.length) sheet.push("Phiếu trắc nghiệm trên web: " + mcqLabels[0] + (mcqLabels.length > 1 ? " đến " + mcqLabels[mcqLabels.length - 1] : "") + ", mỗi câu chọn A/B/C/D.");
    if (tfLabels.length) sheet.push("Phần Đúng/Sai trên web: " + tfLabels.join(", ") + ", học sinh chọn Đúng hoặc Sai cho từng ý.");
    if (shortLabels.length) sheet.push("Phần trả lời ngắn trên web: " + shortLabels.join(", ") + ", học sinh chỉ điền đáp án cuối cùng.");
    if (qs.some(function (q) { return q.written; })) sheet.push("Phần tự luận: học sinh làm ra giấy rồi chụp ảnh nộp.");
    if (legacy.length) sheet.push(legacy.join("\n"));
    return {
      title: ass.title || "",
      description: ass.description || "",
      questions: sheet.join("\n"),
      teacherKey: key.length ? "Đáp án giáo viên nhập trên web:\n" + key.join("\n") : "",
      solutionText: ass.solutionText || ""
    };
  }

  function buildContext(ass) {
    var L = window.CLP_LEARN || {};
    var base = buildBaseContext(ass);
    var papers = L.paperFiles ? L.paperFiles(ass) : (ass.files || []);
    var keys = ass.solutionFile ? [ass.solutionFile] : [];
    return loadFilesForAI(papers, "đề").then(function (p) {
      return loadFilesForAI(keys, "đáp án").then(function (k) {
        var keyText = [base.teacherKey, base.solutionText ? "Lời giải chung của giáo viên:\n" + base.solutionText : ""].concat(k.texts).filter(Boolean).join("\n\n");
        return {
          title: base.title,
          description: base.description,
          questions: base.questions,
          paperText: p.texts.join("\n\n"),
          paperNote: p.notes.concat(k.notes).join("\n"),
          paperFiles: p.files,
          keyFiles: k.files,
          answerKey: keyText
        };
      });
    });
  }

  /* Nút "Hỏi AI" ở góc trên bên phải cửa sổ làm bài; bấm vào mở khung chat nhỏ
     ở góc dưới, nằm trên cột phiếu trả lời (bên phải), không che đề.
     container: phần tử .runner-sheet (trong cửa sổ làm bài) */
  function mount(container, ass) {
    if (!container || ass.aiHint === false) return;
    var history = [];
    var used = 0;
    var ctxPromise = null; // đọc file một lần, dùng lại cho các lượt hỏi
    var host = container.closest(".focus-body") || container.parentNode;

    var fab = document.createElement("button");
    fab.type = "button";
    fab.className = "btn btn-primary btn-sm ai-fab";
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-controls", "ai-panel");
    fab.title = "Hỏi trợ lý AI";
    fab.innerHTML = "<span class='ai-fab-icon' aria-hidden='true'>💬</span> Hỏi AI";

    var box = document.createElement("div");
    box.className = "ai-tutor ai-panel hidden";
    box.id = "ai-panel";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Trợ lý AI gợi ý");
    box.innerHTML =
      "<div class='ai-panel-head'>" +
        "<div><div class='ai-panel-title'>Trợ lý AI gợi ý</div>" +
        "<div class='ai-panel-sub' id='ai-left'></div></div>" +
        "<button type='button' class='ai-panel-close' id='ai-close' title='Thu nhỏ'>✕</button>" +
      "</div>" +
      "<div class='ai-log' id='ai-log'>" +
        "<div class='ai-msg ai-bot'>Chào em! Khi bị kẹt ở câu nào, em cứ hỏi nhé. Trợ lý chỉ gợi ý từng bước, không cho đáp án.</div>" +
      "</div>" +
      "<div class='ai-form'>" +
        "<input type='text' id='ai-input' placeholder='Em đang vướng ở câu nào?' maxlength='500' />" +
        "<button type='button' class='btn btn-primary' id='ai-send'>Gửi</button>" +
      "</div>";

    host.appendChild(box);
    var bar = document.getElementById("focus-actions");
    if (bar) bar.insertBefore(fab, bar.firstChild);
    else { fab.classList.add("ai-fab-float"); host.appendChild(fab); }

    var log = box.querySelector("#ai-log");
    var input = box.querySelector("#ai-input");
    var send = box.querySelector("#ai-send");
    var left = box.querySelector("#ai-left");

    function updateLeft() {
      var n = Math.max(0, HINT_LIMIT - used);
      left.textContent = "Còn " + n + "/" + HINT_LIMIT + " lượt hỏi";
    }

    // Đặt khung chat khớp với cột phiếu trả lời để không che đề
    function place() {
      var r = container.getBoundingClientRect();
      var vw = window.innerWidth || document.documentElement.clientWidth;
      var right = Math.max(12, vw - r.right);
      var width = Math.min(420, Math.max(280, r.width - 8));
      if (width > vw - 24) width = vw - 24;
      box.style.right = right + "px";
      box.style.width = width + "px";
      if (!bar) fab.style.right = right + "px";
    }

    function setOpen(open) {
      box.classList.toggle("hidden", !open);
      fab.classList.toggle("is-open", open);
      fab.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        place();
        log.scrollTop = log.scrollHeight;
        input.focus();
      }
    }

    fab.addEventListener("click", function () { setOpen(box.classList.contains("hidden")); });
    box.querySelector("#ai-close").addEventListener("click", function () { setOpen(false); fab.focus(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.stopPropagation(); setOpen(false); fab.focus(); }
    });
    function onResize() {
      if (!document.body.contains(box)) { window.removeEventListener("resize", onResize); document.removeEventListener("fullscreenchange", onResize); return; }
      place();
    }
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onResize);
    place();
    updateLeft();

    function add(role, text) {
      var d = document.createElement("div");
      d.className = "ai-msg ai-" + role;
      d.textContent = text;
      log.appendChild(d);
      log.scrollTop = log.scrollHeight;
      return d;
    }

    function submit() {
      var text = input.value.trim();
      if (!text || send.disabled) return;
      if (used >= HINT_LIMIT) { add("bot", "Em đã dùng hết lượt gợi ý cho bài này rồi."); return; }
      used++;
      updateLeft();
      input.value = "";
      add("user", text);
      var wait = add("bot", "Đang suy nghĩ...");
      send.disabled = true;
      history.push({ role: "user", text: text });
      if (!ctxPromise) {
        wait.textContent = "Đang đọc đề và đáp án...";
        ctxPromise = buildContext(ass).catch(function (e) { ctxPromise = null; throw e; });
      }
      ctxPromise.then(function (ctx) {
        wait.textContent = "Đang suy nghĩ...";
        return ask({
          messages: history.slice(-30),
          context: Object.assign({}, ctx, { hintCount: used, hintLimit: HINT_LIMIT })
        });
      }).then(function (reply) {
        wait.textContent = reply || "(Không có phản hồi)";
        history.push({ role: "model", text: reply });
        log.scrollTop = log.scrollHeight;
      }).catch(function (err) {
        used--;
        updateLeft();
        history.pop();
        wait.textContent = err && err.message ? err.message : "Không kết nối được trợ lý AI.";
      }).then(function () { send.disabled = false; input.focus(); });
    }

    send.addEventListener("click", submit);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } });
  }

  window.CLP_AI = { mount: mount, getUrl: getUrl, setUrl: setUrl, DEFAULT_URL: DEFAULT_URL, esc: esc };
})();
