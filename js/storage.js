/* ============================================================================
   LƯU TRỮ DỮ LIỆU & TỆP TIN TRÊN TRÌNH DUYỆT - CONNECTED LEARNING PLATFORM
   - localStorage: lưu toàn bộ dữ liệu lớp học, bài tập, điểm số, chấm công
   - IndexedDB: lưu tệp tin tải lên thật (PDF, Word, PPT, Ảnh, Audio, Video...)
   - Xuất / Nhập sao lưu JSON (kèm cả tệp đính kèm), xuất Word (.doc) & Excel (.csv)
   ============================================================================ */

(function () {
  var DATA_KEY = "CLP_TRUNGNAM_DATA_V3";
  var UI_KEY = "CLP_TRUNGNAM_UI_V3";
  var DB_NAME = "CLP_FILES_DB_V2";
  var DB_VERSION = 1;
  var STORE_NAME = "files";

  var dbPromise = null;
  var activeObjectUrls = [];

  function revokeActiveUrls() {
    while (activeObjectUrls.length) {
      var url = activeObjectUrls.pop();
      try { URL.revokeObjectURL(url); } catch (e) {}
    }
  }

  function registerObjectUrl(blob) {
    var url = URL.createObjectURL(blob);
    activeObjectUrls.push(url);
    return url;
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      if (!window.indexedDB) {
        resolve(null);
        return;
      }
      try {
        var req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "id" });
          }
        };
        req.onsuccess = function (e) {
          resolve(e.target.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (err) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function arrayBufferToBase64(buffer) {
    var bytes = new Uint8Array(buffer);
    var chunkSize = 0x8000;
    var chunks = [];
    for (var i = 0; i < bytes.length; i += chunkSize) {
      chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize)));
    }
    return btoa(chunks.join(""));
  }

  function base64ToArrayBuffer(base64) {
    var binary = atob(base64);
    var len = binary.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function readFileAsArrayBuffer(file) {
    return new Promise(function (resolve, reject) {
      if (typeof file.arrayBuffer === "function") {
        file.arrayBuffer().then(resolve).catch(reject);
        return;
      }
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error || new Error("Không thể đọc tệp")); };
      reader.readAsArrayBuffer(file);
    });
  }

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function guessMimeType(name, providedType) {
    if (providedType) return providedType;
    var lower = (name || "").toLowerCase();
    if (lower.endsWith(".pdf")) return "application/pdf";
    if (lower.endsWith(".png")) return "image/png";
    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
    if (lower.endsWith(".webp")) return "image/webp";
    if (lower.endsWith(".gif")) return "image/gif";
    if (lower.endsWith(".txt")) return "text/plain;charset=utf-8";
    if (lower.endsWith(".json")) return "application/json;charset=utf-8";
    if (lower.endsWith(".csv")) return "text/csv;charset=utf-8";
    if (lower.endsWith(".doc")) return "application/msword";
    if (lower.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    if (lower.endsWith(".ppt")) return "application/vnd.ms-powerpoint";
    if (lower.endsWith(".pptx")) return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    if (lower.endsWith(".xls")) return "application/vnd.ms-excel";
    if (lower.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    if (lower.endsWith(".mp3")) return "audio/mpeg";
    if (lower.endsWith(".mp4")) return "video/mp4";
    return "application/octet-stream";
  }

  function saveInlineFallback(record) {
    try {
      var data = loadData();
      if (!data) return false;
      data.inlineFiles = data.inlineFiles || {};
      data.inlineFiles[record.id] = {
        id: record.id,
        name: record.name,
        type: record.type,
        size: record.size,
        base64: arrayBufferToBase64(record.buffer),
        createdAt: record.createdAt
      };
      saveData(data);
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadData() {
    try {
      var raw = window.localStorage.getItem(DATA_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function saveData(data) {
    try {
      window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadUiState() {
    try {
      var raw = window.localStorage.getItem(UI_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveUiState(stateObj) {
    try {
      window.localStorage.setItem(UI_KEY, JSON.stringify(stateObj));
    } catch (e) {}
  }

  function saveFile(file, existingDataRef) {
    var fileId = "FILE_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    var mime = guessMimeType(file.name, file.type);

    return readFileAsArrayBuffer(file).then(function (buffer) {
      var record = {
        id: fileId,
        name: file.name,
        type: mime,
        size: file.size || buffer.byteLength,
        buffer: buffer,
        createdAt: new Date().toISOString()
      };

      return openDb().then(function (db) {
        if (!db) {
          if (record.size <= 1500000 && existingDataRef) {
            existingDataRef.inlineFiles = existingDataRef.inlineFiles || {};
            existingDataRef.inlineFiles[fileId] = {
              id: fileId,
              name: record.name,
              type: record.type,
              size: record.size,
              base64: arrayBufferToBase64(buffer),
              createdAt: record.createdAt
            };
          } else {
            saveInlineFallback(record);
          }
          return { fileId: fileId, fileName: record.name, fileSize: record.size, fileType: record.type };
        }

        return new Promise(function (resolve, reject) {
          var tx = db.transaction(STORE_NAME, "readwrite");
          var store = tx.objectStore(STORE_NAME);
          var req = store.put(record);
          req.onsuccess = function () {
            resolve({ fileId: fileId, fileName: record.name, fileSize: record.size, fileType: record.type });
          };
          req.onerror = function () {
            if (record.size <= 1500000 && saveInlineFallback(record)) {
              resolve({ fileId: fileId, fileName: record.name, fileSize: record.size, fileType: record.type });
            } else {
              reject(new Error("Không thể lưu tệp vào trình duyệt."));
            }
          };
        });
      });
    });
  }

  function getFile(fileId, dataRef) {
    if (!fileId) return Promise.resolve(null);

    if (dataRef && dataRef.inlineFiles && dataRef.inlineFiles[fileId]) {
      var inf = dataRef.inlineFiles[fileId];
      var buf = base64ToArrayBuffer(inf.base64);
      return Promise.resolve({
        id: inf.id,
        name: inf.name,
        type: inf.type,
        size: inf.size,
        buffer: buf,
        blob: new Blob([buf], { type: inf.type || "application/octet-stream" }),
        createdAt: inf.createdAt
      });
    }

    return openDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, "readonly");
        var store = tx.objectStore(STORE_NAME);
        var req = store.get(fileId);
        req.onsuccess = function () {
          var rec = req.result;
          if (!rec) {
            resolve(null);
            return;
          }
          rec.blob = new Blob([rec.buffer], { type: rec.type || guessMimeType(rec.name) });
          resolve(rec);
        };
        req.onerror = function () {
          resolve(null);
        };
      });
    });
  }

  function deleteFile(fileId, dataRef) {
    if (!fileId) return Promise.resolve();
    if (dataRef && dataRef.inlineFiles && dataRef.inlineFiles[fileId]) {
      delete dataRef.inlineFiles[fileId];
    }
    return openDb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(fileId);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    });
  }

  function listAllFiles(dataRef) {
    var list = [];
    if (dataRef && dataRef.inlineFiles) {
      Object.keys(dataRef.inlineFiles).forEach(function (k) {
        list.push(dataRef.inlineFiles[k]);
      });
    }
    return openDb().then(function (db) {
      if (!db) return list;
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, "readonly");
        var req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = function () {
          var rows = req.result || [];
          rows.forEach(function (rec) {
            if (!list.some(function (x) { return x.id === rec.id; })) {
              list.push({
                id: rec.id,
                name: rec.name,
                type: rec.type,
                size: rec.size,
                base64: arrayBufferToBase64(rec.buffer),
                createdAt: rec.createdAt
              });
            }
          });
          resolve(list);
        };
        req.onerror = function () { resolve(list); };
      });
    });
  }

  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename || "tai-lieu";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  }

  function exportWordDoc(filename, title, bodyHtml) {
    var safeName = (filename || "tai-lieu").replace(/\.(pdf|docx?|txt)$/i, "") + ".doc";
    var html =
      "\ufeff<!DOCTYPE html>" +
      "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>" +
      "<head><meta charset='utf-8'><title>" + title + "</title>" +
      "<style>" +
      "body { font-family: 'Times New Roman', Arial, sans-serif; font-size: 13pt; line-height: 1.5; color: #111827; margin: 24px; }" +
      "h1 { font-size: 17pt; color: #1e3a8a; margin-bottom: 6px; }" +
      ".meta { font-size: 11pt; color: #475569; margin-bottom: 16px; border-bottom: 1px solid #cbd5e1; padding-bottom: 8px; }" +
      ".box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 10px 12px; margin: 10px 0; }" +
      ".q-item { margin-bottom: 14px; }" +
      ".q-title { font-weight: bold; margin-bottom: 4px; }" +
      ".opt { margin-left: 18px; }" +
      ".ans-right { font-weight: bold; color: #065f46; }" +
      ".exp { margin-left: 18px; margin-top: 4px; font-style: italic; color: #334155; }" +
      "</style></head><body>" +
      bodyHtml +
      "</body></html>";

    var blob = new Blob([html], { type: "application/msword;charset=utf-8" });
    triggerDownload(blob, safeName);
  }

  function exportCsv(filename, headers, rows) {
    function csvCell(val) {
      var str = val === null || val === undefined ? "" : String(val);
      return '"' + str.replace(/"/g, '""') + '"';
    }
    var lines = [headers.map(csvCell).join(",")];
    rows.forEach(function (r) {
      lines.push(r.map(csvCell).join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    triggerDownload(blob, filename || "bang-diem.csv");
  }

  function exportJson(filename, obj) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json;charset=utf-8" });
    triggerDownload(blob, filename || "du-lieu.json");
  }

  function exportFullBackup(data) {
    return listAllFiles(data).then(function (files) {
      var payload = {
        app: "ConnectedLearningPlatform",
        version: 1,
        exportedAt: new Date().toISOString(),
        data: data,
        files: files
      };
      var now = new Date();
      var stamp = now.getFullYear() + "-" +
        String(now.getMonth() + 1).padStart(2, "0") + "-" +
        String(now.getDate()).padStart(2, "0");
      exportJson("CLP_SaoLuu_" + stamp + ".json", payload);
      return files.length;
    });
  }

  function importFullBackup(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(reader.result);
          if (!parsed || parsed.app !== "ConnectedLearningPlatform" || !parsed.data) {
            reject(new Error("Tệp sao lưu không đúng định dạng của Connected Learning Platform."));
            return;
          }
          var files = Array.isArray(parsed.files) ? parsed.files : [];
          openDb().then(function (db) {
            if (!db) {
              if (files.length) {
                parsed.data.inlineFiles = parsed.data.inlineFiles || {};
                files.forEach(function (f) {
                  parsed.data.inlineFiles[f.id] = f;
                });
              }
              saveData(parsed.data);
              resolve({ data: parsed.data, fileCount: files.length });
              return;
            }
            var tx = db.transaction(STORE_NAME, "readwrite");
            var store = tx.objectStore(STORE_NAME);
            store.clear();
            files.forEach(function (f) {
              store.put({
                id: f.id,
                name: f.name,
                type: f.type,
                size: f.size,
                buffer: base64ToArrayBuffer(f.base64),
                createdAt: f.createdAt || new Date().toISOString()
              });
            });
            tx.oncomplete = function () {
              saveData(parsed.data);
              resolve({ data: parsed.data, fileCount: files.length });
            };
            tx.onerror = function () {
              reject(new Error("Lỗi khi khôi phục tệp đính kèm."));
            };
          });
        } catch (err) {
          reject(new Error("Không thể đọc tệp JSON: " + err.message));
        }
      };
      reader.onerror = function () {
        reject(new Error("Lỗi đọc tệp sao lưu."));
      };
      reader.readAsText(file, "utf-8");
    });
  }

  function resetAllStorage() {
    try {
      window.localStorage.removeItem(DATA_KEY);
      window.localStorage.removeItem(UI_KEY);
    } catch (e) {}
    return openDb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    });
  }

  // ---------------------------------------------------------------------------
  // THƯ VIỆN NGOÀI (tải khi cần, cần Internet): xem Word & đọc chữ từ .docx
  // ---------------------------------------------------------------------------
  var LIBS = {
    jszip: "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
    docxPreview: "https://cdn.jsdelivr.net/npm/docx-preview@0.3.7/dist/docx-preview.min.js",
    mammoth: "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js",
    pdfjs: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js",
    pdfjsWorker: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js"
  };
  var scriptPromises = {};

  function loadScript(url) {
    if (scriptPromises[url]) return scriptPromises[url];
    scriptPromises[url] = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = url;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () {
        delete scriptPromises[url];
        reject(new Error("Không tải được thư viện (kiểm tra kết nối Internet)."));
      };
      document.head.appendChild(s);
    });
    return scriptPromises[url];
  }

  function ensureDocxPreview() {
    if (window.docx && window.docx.renderAsync) return Promise.resolve(window.docx);
    return loadScript(LIBS.jszip)
      .then(function () { return loadScript(LIBS.docxPreview); })
      .then(function () { return window.docx; });
  }

  function ensurePdfJs() {
    if (window.pdfjsLib && window.pdfjsLib.getDocument) return Promise.resolve(window.pdfjsLib);
    return loadScript(LIBS.pdfjs).then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIBS.pdfjsWorker;
      return window.pdfjsLib;
    });
  }

  // Điện thoại / máy tính bảng: trình duyệt thường không hiển thị PDF nhúng,
  // nên dựng từng trang PDF thành ảnh bằng PDF.js.
  function preferPdfJs() {
    try {
      return window.matchMedia("(max-width: 900px)").matches || window.matchMedia("(pointer: coarse)").matches;
    } catch (e) {
      return false;
    }
  }

  function renderPdfPages(blob, box) {
    return ensurePdfJs().then(function (pdfjs) {
      return blob.arrayBuffer().then(function (buf) {
        return pdfjs.getDocument({ data: buf }).promise;
      });
    }).then(function (pdf) {
      box.innerHTML = "";
      var width = Math.max(280, box.clientWidth - 16);
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      var chain = Promise.resolve();
      for (var n = 1; n <= pdf.numPages; n++) {
        (function (pageNo) {
          chain = chain.then(function () {
            return pdf.getPage(pageNo).then(function (page) {
              var base = page.getViewport({ scale: 1 });
              var scale = width / base.width;
              var vp = page.getViewport({ scale: scale * ratio });
              var canvas = document.createElement("canvas");
              canvas.className = "pdf-page";
              canvas.width = Math.floor(vp.width);
              canvas.height = Math.floor(vp.height);
              canvas.style.width = Math.floor(vp.width / ratio) + "px";
              box.appendChild(canvas);
              return page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
            });
          });
        })(n);
      }
      return chain;
    });
  }

  // Đổi HTML (từ mammoth) thành chữ thường: bảng -> mỗi hàng 1 dòng, các ô cách nhau bằng Tab;
  // chỉ số trên (3²) -> 3^2 để web hiển thị lại thành chỉ số trên.
  function htmlToPlainText(html, images) {
    var doc = new DOMParser().parseFromString("<div>" + html + "</div>", "text/html");
    var out = [];
    function inline(node) {
      var s = "";
      node.childNodes.forEach(function (c) {
        if (c.nodeType === 3) s += c.nodeValue;
        else if (c.nodeName === "SUP") {
          var t = c.textContent.trim();
          if (t) s += /^[0-9a-zA-Z+\-−]+$/.test(t) ? "^" + t.replace(/−/g, "-") : "^{" + t + "}";
        } else if (c.nodeName === "BR") s += "\n";
        else if (c.nodeName === "IMG") {
          var m = /^data:([^;]+);base64,(.*)$/.exec(c.getAttribute("src") || "");
          if (images && m) { images.push({ mimeType: m[1], data: m[2] }); s += " [Hình " + images.length + "] "; }
        } else s += inline(c);
      });
      return s;
    }
    function walk(node) {
      node.childNodes.forEach(function (c) {
        if (c.nodeType !== 1) return;
        var n = c.nodeName;
        if (n === "TABLE") {
          c.querySelectorAll("tr").forEach(function (tr) {
            var cells = Array.prototype.map.call(tr.children, function (td) {
              var paras = td.querySelectorAll("p");
              var t = paras.length ? Array.prototype.map.call(paras, inline).join(" ") : inline(td);
              return t.replace(/\s*\n\s*/g, " ").trim();
            });
            out.push(cells.join("\t"));
          });
        } else if (/^(P|H[1-6]|LI)$/.test(n)) {
          inline(c).split("\n").forEach(function (l) { out.push(l); });
        } else walk(c);
      });
    }
    walk(doc.body.firstChild);
    return out.join("\n");
  }

  // Đọc chữ từ tệp .docx: giữ bảng và chỉ số trên; nếu lỗi thì quay về đọc chữ thô
  function extractDocxText(file) {
    return loadScript(LIBS.mammoth).then(function () {
      return readFileAsArrayBuffer(file);
    }).then(function (buffer) {
      return window.mammoth.convertToHtml({ arrayBuffer: buffer }).then(function (res) {
        var txt = htmlToPlainText((res && res.value) || "");
        if (txt.trim()) return txt;
        return window.mammoth.extractRawText({ arrayBuffer: buffer }).then(function (r) { return (r && r.value) || ""; });
      });
    });
  }

  // Đọc file Word cho Trợ lý AI: chữ (giữ bảng, chỉ số trên) + các ảnh nhúng trong file.
  // Trong chữ có đánh dấu [Hình 1], [Hình 2]... đúng chỗ ảnh xuất hiện.
  function extractDocxForAI(file) {
    return loadScript(LIBS.mammoth).then(function () {
      return readFileAsArrayBuffer(file);
    }).then(function (buffer) {
      return window.mammoth.convertToHtml({ arrayBuffer: buffer });
    }).then(function (res) {
      var images = [];
      var text = htmlToPlainText((res && res.value) || "", images);
      return { text: text, images: images };
    });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result || "").replace(/^data:[^,]*,/, "")); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(blob);
    });
  }

  // Nén ảnh chụp bài làm trước khi lưu (giảm dung lượng, vẫn đọc rõ chữ)
  function compressImage(file, maxDim, quality) {
    maxDim = maxDim || 1600;
    quality = quality || 0.82;
    if (!file || !/^image\/(jpeg|png|webp|heic|heif)/i.test(file.type || "")) {
      return Promise.resolve(file);
    }
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth;
        var h = img.naturalHeight;
        var scale = Math.min(1, maxDim / Math.max(w, h));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(function (blob) {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          var baseName = (file.name || "anh").replace(/\.[^.]+$/, "");
          try {
            resolve(new File([blob], baseName + ".jpg", { type: "image/jpeg" }));
          } catch (e) {
            blob.name = baseName + ".jpg";
            resolve(blob);
          }
        }, "image/jpeg", quality);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  }

  function fileKind(name, type) {
    var lower = (name || "").toLowerCase();
    type = type || guessMimeType(name);
    if (type.indexOf("image/") === 0) return "image";
    if (type === "application/pdf" || lower.endsWith(".pdf")) return "pdf";
    if (lower.endsWith(".docx")) return "docx";
    if (lower.endsWith(".doc")) return "doc";
    if (type.indexOf("text/") === 0) return "text";
    return "other";
  }

  // Đổi chữ nút "Toàn màn hình" <-> "Thoát toàn màn hình" theo trạng thái thật
  function syncFullscreenButtons() {
    var on = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    document.querySelectorAll("[data-preview-full]").forEach(function (b) {
      b.textContent = on ? "Thoát toàn màn hình" : "Toàn màn hình";
    });
  }
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("fullscreenchange", syncFullscreenButtons);
    document.addEventListener("webkitfullscreenchange", syncFullscreenButtons);
  }

  // Gắn trình xem tệp thật vào một vùng HTML.
  // options.toolbar (mặc định true): hiện thanh tên tệp + nút Tải xuống + Toàn màn hình
  function mountFilePreview(targetEl, fileId, dataRef, escFn, options) {
    if (!targetEl || !fileId) return;
    options = options || {};
    escFn = escFn || function (s) { return String(s || ""); };
    targetEl.innerHTML = "<div class='file-preview-loading'>Đang mở tệp...</div>";
    getFile(fileId, dataRef).then(function (rec) {
      if (!rec) {
        targetEl.innerHTML = "<div class='file-preview-note'>Không tìm thấy dữ liệu tệp trong trình duyệt này (tệp có thể được tải lên từ máy khác).</div>";
        return;
      }
      var kind = fileKind(rec.name, rec.type);
      var url = registerObjectUrl(rec.blob);
      var actionsHtml =
        (kind === "pdf" ? "<button type='button' class='btn btn-outline btn-sm' data-preview-open>Mở tab mới</button>" : "") +
        "<button type='button' class='btn btn-outline btn-sm' data-preview-full>Toàn màn hình</button>" +
        "<button type='button' class='btn btn-primary btn-sm' data-preview-dl title='Tải xuống " + escFn(rec.name) + " (" + formatBytes(rec.size) + ")'>Tải xuống</button>";
      // options.toolbarHost: đặt các nút vào thanh có sẵn (vd. góc trên bên phải cửa sổ làm bài) cho gọn
      var host = options.toolbarHost || null;
      var toolbar = (options.toolbar === false || host) ? "" :
        "<div class='file-attached-bar'>" +
          "<div class='file-attached-name'><strong>" + escFn(rec.name) + "</strong> <span class='badge badge-gray'>" + formatBytes(rec.size) + "</span></div>" +
          "<div class='file-attached-actions'>" + actionsHtml + "</div>" +
        "</div>";

      var viewer = "";
      if (kind === "image") {
        viewer = "<div class='file-viewer file-viewer-image'><img src='" + url + "' alt='" + escFn(rec.name) + "' /></div>";
      } else if (kind === "pdf" && preferPdfJs()) {
        viewer = "<div class='file-viewer file-viewer-pdfjs'><div class='file-preview-loading'>Đang dựng trang PDF...</div></div>";
      } else if (kind === "pdf") {
        viewer = "<div class='file-viewer'><iframe class='file-viewer-frame' src='" + url + "#view=FitH' title='" + escFn(rec.name) + "'></iframe></div>";
      } else if (kind === "docx") {
        viewer = "<div class='file-viewer file-viewer-docx'><div class='file-preview-loading'>Đang dựng trang Word...</div></div>";
      } else if (kind === "text") {
        viewer = "<div class='file-viewer'><pre class='file-preview-text'>Đang đọc nội dung...</pre></div>";
      } else {
        viewer = "<div class='file-preview-note'>Không xem trực tiếp được định dạng này" +
          (kind === "doc" ? " (Word đời cũ .doc — hãy lưu lại thành <strong>.docx</strong> hoặc <strong>PDF</strong> để xem trên web)" : "") +
          ". Bấm <strong>Tải xuống</strong> để mở bằng phần mềm trên máy.</div>";
      }

      targetEl.innerHTML = toolbar + viewer;
      if (host) host.innerHTML = actionsHtml;
      var btnRoot = host || targetEl;

      var dlBtn = btnRoot.querySelector("[data-preview-dl]");
      if (dlBtn) dlBtn.addEventListener("click", function () { triggerDownload(rec.blob, rec.name); });
      var openBtn = btnRoot.querySelector("[data-preview-open]");
      if (openBtn) openBtn.addEventListener("click", function () { window.open(url, "_blank"); });
      var fullBtn = btnRoot.querySelector("[data-preview-full]");
      if (fullBtn) {
        fullBtn.addEventListener("click", function () {
          // options.fullscreenTarget: phóng to cả trang (vd. đề + phiếu trả lời) thay vì chỉ khung xem tệp
          var v = options.fullscreenTarget || targetEl.querySelector(".file-viewer") || targetEl;
          if (document.fullscreenElement || document.webkitFullscreenElement) {
            if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          } else if (v.requestFullscreen) {
            v.requestFullscreen().catch(function () {});
          } else if (v.webkitRequestFullscreen) {
            v.webkitRequestFullscreen();
          }
        });
        syncFullscreenButtons();
      }

      if (kind === "text") {
        var pre = targetEl.querySelector(".file-preview-text");
        var txtReader = new FileReader();
        txtReader.onload = function () { if (pre) pre.textContent = txtReader.result; };
        txtReader.readAsText(rec.blob, "utf-8");
      }

      var pdfBox = targetEl.querySelector(".file-viewer-pdfjs");
      if (pdfBox) {
        renderPdfPages(rec.blob, pdfBox).catch(function () {
          pdfBox.innerHTML = "<div class='file-preview-note'>Không dựng được trang PDF trên thiết bị này (cần Internet để tải trình xem). Bấm <strong>Mở tab mới</strong> hoặc <strong>Tải xuống</strong> để xem.</div>";
        });
      }

      if (kind === "docx") {
        var box = targetEl.querySelector(".file-viewer-docx");
        ensureDocxPreview().then(function (docxLib) {
          box.innerHTML = "";
          return docxLib.renderAsync(rec.blob, box, null, {
            className: "docx",
            inWrapper: true,
            ignoreWidth: false,
            breakPages: true,
            experimental: true
          });
        }).catch(function () {
          box.innerHTML = "<div class='file-preview-note'>Không dựng được trang Word (cần Internet để tải trình xem, hoặc tệp có định dạng đặc biệt). Bấm <strong>Tải xuống</strong> để mở bằng Word.</div>";
        });
      }
    });
  }

  window.CLP_STORAGE = {
    loadData: loadData,
    saveData: saveData,
    loadUiState: loadUiState,
    saveUiState: saveUiState,
    saveFile: saveFile,
    getFile: getFile,
    deleteFile: deleteFile,
    formatBytes: formatBytes,
    triggerDownload: triggerDownload,
    exportWordDoc: exportWordDoc,
    exportCsv: exportCsv,
    exportJson: exportJson,
    exportFullBackup: exportFullBackup,
    importFullBackup: importFullBackup,
    resetAllStorage: resetAllStorage,
    mountFilePreview: mountFilePreview,
    fileKind: fileKind,
    compressImage: compressImage,
    extractDocxText: extractDocxText,
    htmlToPlainText: htmlToPlainText,
    extractDocxForAI: extractDocxForAI,
    blobToBase64: blobToBase64,
    ensureDocxPreview: ensureDocxPreview,
    revokeActiveUrls: revokeActiveUrls
  };
})();
