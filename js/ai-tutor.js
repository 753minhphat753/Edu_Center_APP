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
  var HINT_LIMIT = 5; // số lượt hỏi tối đa mỗi lần mở bài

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

  function buildContext(ass, hintCount) {
    var qs = ass.questions || [];
    var lines = [], key = [];
    qs.forEach(function (q, i) {
      lines.push("Câu " + (i + 1) + " (" + (q.kind || "") + "): " + (q.text || ""));
      if (q.kind === "mcq" && q.options) lines.push("  Phương án: " + JSON.stringify(q.options));
      if (q.answer || q.solution) key.push("Câu " + (i + 1) + ": " + (q.answer || "") + (q.solution ? " — " + q.solution : ""));
    });
    return {
      title: ass.title || "",
      description: ass.description || "",
      questions: lines.join("\n"),
      answerKey: key.join("\n"),
      hintCount: hintCount
    };
  }

  /* Gắn khung chat vào cuối phiếu làm bài. container: phần tử .runner-sheet */
  function mount(container, ass) {
    if (!container || ass.aiHint === false) return;
    var history = [];
    var used = 0;
    var box = document.createElement("div");
    box.className = "ai-tutor";
    box.innerHTML =
      "<div class='runner-section-title'>Trợ lý AI gợi ý</div>" +
      "<p class='runner-hint'>Hỏi khi em bị kẹt. Trợ lý chỉ gợi ý từng bước, không cho đáp án. Tối đa " + HINT_LIMIT + " lượt.</p>" +
      "<div class='ai-log' id='ai-log'></div>" +
      "<div class='ai-form'>" +
        "<input type='text' id='ai-input' placeholder='Em đang vướng ở câu nào?' maxlength='500' />" +
        "<button type='button' class='btn btn-outline' id='ai-send'>Gửi</button>" +
      "</div>";
    var footer = container.querySelector(".runner-footer");
    container.insertBefore(box, footer || null);

    var log = box.querySelector("#ai-log");
    var input = box.querySelector("#ai-input");
    var send = box.querySelector("#ai-send");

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
      input.value = "";
      add("user", text);
      var wait = add("bot", "Đang suy nghĩ...");
      send.disabled = true;
      history.push({ role: "user", text: text });
      ask({
        messages: history.slice(-20),
        context: buildContext(ass, used)
      }).then(function (reply) {
        wait.textContent = reply || "(Không có phản hồi)";
        history.push({ role: "model", text: reply });
      }).catch(function (err) {
        used--;
        history.pop();
        wait.textContent = err && err.message ? err.message : "Không kết nối được trợ lý AI.";
      }).then(function () { send.disabled = false; });
    }

    send.addEventListener("click", submit);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } });
  }

  window.CLP_AI = { mount: mount, getUrl: getUrl, setUrl: setUrl, DEFAULT_URL: DEFAULT_URL, esc: esc };
})();
